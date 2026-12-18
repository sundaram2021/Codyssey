import { expect, test, spyOn } from "bun:test"
import { z } from "zod"
import { agent, retryDelay, ContextLimit } from "../lib/model"
import { reconcile } from "../lib/evidence"

test("the director tries all selected source first and shrinks only on size rejection", async () => {
  const files = Array.from({ length: 200 }, (_, i) => ({ path: i + ".go", text: "q".repeat(38000) }))
  const data = { files, total: 200, sha: "1".repeat(40), history: "" }
  const seen: number[] = []
  const first = await reconcile(data, new Set([199]), async (block) => {
    seen.push(block.length)
    if (seen.length === 1) throw new ContextLimit()
    return block[0].file
  })
  expect(seen[0]).toBe(200)
  expect(seen).toHaveLength(2)
  expect(seen[1]).toBeLessThan(80)
  expect(first).toBe(199)
  let attempts = 0
  await expect(
    reconcile(data, new Set(), async () => {
      attempts++
      throw Error("SubQ HTTP 403")
    }),
  ).rejects.toThrow("403")
  expect(attempts).toBe(1)
})

test("model context and unrelated API errors remain distinct", async () => {
  const reasons = ["context_length_exceeded", "validation_error"]
  const stub = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async () => Response.json({ error: { code: reasons.shift(), message: "sensitive" } }, { status: 400 }),
      { preconnect: fetch.preconnect },
    ),
  )
  try {
    const invoke = agent(z.strictObject({}), z.strictObject({ x: z.number() }), "Example")
    const signal = new AbortController().signal
    await expect(invoke({}, signal)).rejects.toBeInstanceOf(ContextLimit)
    await expect(invoke({}, signal)).rejects.toThrow("SubQ HTTP 400")
    expect(stub).toHaveBeenCalledTimes(2)
  } finally {
    stub.mockRestore()
  }
})

test("rate-limit backoff understands delays in seconds and absolute dates", () => {
  expect(retryDelay("43")).toBe(43000)
  expect(retryDelay(new Date(54000).toUTCString(), 4000)).toBe(50000)
  expect(retryDelay("nonsense")).toBe(0)
  expect(retryDelay(null)).toBe(0)
})
