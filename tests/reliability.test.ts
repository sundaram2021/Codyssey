import { expect, test, spyOn } from "bun:test"
import { z } from "zod"
import { capacity, Gate, Overloaded } from "../lib/gate"
import { POST } from "../app/api/film/route"
import { targets, expire } from "../lib/jobs"
import { partition, validateShots } from "../lib/direct"
import { excerpt } from "../lib/frame"
import { captions, media } from "../lib/media"
import { agent } from "../lib/model"
import { mkdtemp, rm, writeFile, readdir } from "node:fs/promises"
import { tmpdir } from "node:os"

const signal = new AbortController().signal
function post(body: string, origin = "http://localhost") {
  return POST(
    new Request("http://localhost/api/film", { method: "POST", body, headers: { host: "localhost", origin } }),
  )
}
test("100 simultaneous jobs preserve FIFO and reject overload", async () => {
  const gate = new Gate(2, 24)
  let peak = 0
  const order: number[] = []
  const outcomes = await Promise.allSettled(
    Array.from({ length: 100 }, (_, i) =>
      gate.run(signal, async () => {
        peak = Math.max(peak, gate.running)
        order.push(i)
        await Bun.sleep(1)
        return i
      }),
    ),
  )
  expect(peak).toBe(2)
  expect(order).toEqual(Array.from({ length: 26 }, (_, i) => i))
  expect(outcomes.filter((r) => r.status === "rejected" && r.reason instanceof Overloaded)).toHaveLength(74)
  expect(gate.running + gate.queued).toBe(0)
})
test("queued cancellation and worker failure both release slots", async () => {
  const gate = new Gate(1, 1)
  const cancel = new AbortController()
  const first = gate.run(signal, async () => {
    await Bun.sleep(5)
    throw Error("failed")
  })
  const second = gate.run(cancel.signal, async () => 42)
  cancel.abort()
  expect(gate.queued).toBe(0)
  const third = gate.run(signal, async () => 7)
  const result = await Promise.allSettled([first, second, third])
  expect(result.map((r) => r.status)).toEqual(["rejected", "rejected", "fulfilled"])
  expect(await third).toBe(7)
  expect(gate.running).toBe(0)
})
test("saturated API returns retryable 429 before starting providers", async () => {
  const release = Promise.withResolvers<void>()
  const tasks = Array.from({ length: 26 }, () => capacity.jobs.run(signal, () => release.promise))
  try {
    const res = await post(JSON.stringify({ message: "hello" }))
    expect(res.status).toBe(429)
    expect(res.headers.get("Retry-After")).toBe("60")
  } finally {
    release.resolve()
    await Promise.all(tasks)
  }
})
test("request limits and cross origin rejection", async () => {
  expect((await post("x".repeat(20000))).status).toBe(400)
  expect((await post("{")).status).toBe(400)
  expect((await post("{}", "null")).status).toBe(403)
  expect((await post("{}", "https://other.invalid")).status).toBe(403)
})
test("explicit Go paths survive repository filtering", () => {
  expect(
    targets("Explain github.com/golang/go src/strings/strings.go and src/internal/stringslite/strings.go"),
  ).toEqual(["src/strings/strings.go", "src/internal/stringslite/strings.go"])
})
test("large manifests partition exactly once within seven roles", () => {
  const files = Array.from({ length: 2000 }, (_, n) => ({ path: String(n), text: "ok" }))
  const groups = partition({ files, sha: "1".repeat(40), history: "", total: 2000 })
  expect(groups.length).toBe(7)
  expect(new Set(groups.flatMap((g) => g.files.map((f) => f.file))).size).toBe(2000)
})
test("agent parses inputs before fetch and rejects unexpected output fields", async () => {
  const mock = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async () =>
        Response.json({
          choices: [{ message: { content: '{"ok":true,"ignored":1}' } }],
        }),
      { preconnect: fetch.preconnect },
    ),
  )
  try {
    const call = agent(z.strictObject({ id: z.int().positive() }), z.strictObject({ ok: z.boolean() }), "Test")
    await expect(call({ id: -1 }, signal)).rejects.toThrow()
    expect(mock).not.toHaveBeenCalled()
    await expect(call({ id: 1 }, signal)).rejects.toThrow("invalid result")
    expect(mock).toHaveBeenCalledTimes(3)
  } finally {
    mock.mockRestore()
  }
})
test("media tool refuses invalid timeout before spawn", async () => {
  await expect(media({ tool: "piper", cwd: ".", args: ["bad"], timeout: -1 }, signal)).rejects.toThrow()
})
test("focus line wraps without losing content and empty lines fail closed", () => {
  const text = "x".repeat(260)
  const rows = excerpt("a\nb\nc\nd\ne\n" + text + "\nf", 6)
  expect(
    rows
      .filter((r) => r.active)
      .map((r) => r.code)
      .join(""),
  ).toEqual(text)
  expect(() => excerpt("  ", 1)).toThrow()
  expect(() =>
    validateShots(
      [{ file: 0, line: 1, title: "ok", narration: "test" }],
      { files: [{ path: "a", text: "hello" }], sha: "0".repeat(40), history: "", total: 1 },
      new Set([1]),
    ),
  ).toThrow()
})
test("caption boundaries match voice duration", () => {
  const sub = captions("test ".repeat(35), 10.25, 18.55, 3)
  expect(sub[0]).toStartWith("4\n00:00:10,250")
  expect(sub.at(-1)).toContain("00:00:18,550")
})
test("expiry removes only old UUID movies", async () => {
  const root = await mkdtemp(tmpdir() + "/studio-")
  try {
    await writeFile(root + "/" + crypto.randomUUID() + ".mp4", "")
    await writeFile(root + "/keep.mp4", "")
    await expire(root)
    expect(await readdir(root)).toHaveLength(2)
    await expire(root, Date.now() + 90000000)
    expect(await readdir(root)).toEqual(["keep.mp4"])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
