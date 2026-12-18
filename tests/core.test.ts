import { expect, test } from "bun:test"
import { event, repository, request, MAX_SECONDS } from "../lib/contracts"
import { validateShots } from "../lib/direct"

test("extracts a public repository from a request", () => {
  expect(repository("Explain https://github.com/sundaram2021/Codyssey.git.")).toBe("sundaram2021/Codyssey")
  expect(repository("github.com/a/b/tree/main")).toBe("a/b")
})
test("rejects other hosts, traversal and shell metacharacters", () => {
  for (const url of ["https://xgithub.com/a/b", "github.com/../bad", "github.com/x/y;echo", "github.com/a/.."])
    expect(repository(url)).toBeUndefined()
})
test("validates incoming requests and activity", () => {
  expect(request.safeParse({ message: "  " }).success).toBe(false)
  expect(request.safeParse({ message: "a".repeat(4001) }).success).toBe(false)
  expect(event.safeParse({ tool: "git", state: "maybe", detail: "" }).success).toBe(false)
})
test("rejects invalid citations", () => {
  const sample = { total: 1, history: "", sha: "0".repeat(40), files: [{ path: "a", text: "ok\n" }] }
  const shot = { file: 0, line: 1, narration: "example", title: "example" }
  expect(validateShots([shot], sample)).toEqual([shot])
  for (const ref of [{ file: 1 }, { line: 0 }, { line: 2 }, { line: 3 }])
    expect(() => validateShots([{ ...shot, ...ref }], sample)).toThrow()
  expect(MAX_SECONDS).toBe(90 * 60)
})

test("authored code stays within 200 lines", async () => {
  const files = new Bun.Glob("**/*.{ts,tsx,mjs,cjs,go,sh,css,yml}")
  for await (const path of files.scan({ dot: true })) {
    if (/^(node_modules|\.next|\.films|\.git)\//.test(path)) continue
    const text = await Bun.file(path).text()
    expect(text.trimEnd().split("\n").length, path).toBeLessThanOrEqual(200)
  }
})
