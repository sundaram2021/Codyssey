import { expect, test } from "bun:test"
import { execFileSync } from "node:child_process"
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { selection, scan } from "../lib/catalog"
import { scope, PolicyError } from "../lib/policy"

const base = "https://github.com/golang/go"

test("accept default-branch file, folder and line-range links as data only", () => {
  const result = scope("Explain " + base + "/blob/master/src/runtime/chan.go#L42-L91 for a new Go developer")
  expect(result.repo).toBe("golang/go")
  expect(result.focus).toMatchObject({ ref: "master", kind: "blob", path: "src/runtime/chan.go", start: 42, end: 91 })
  expect(scope(base + "/blob/main/a#L38001").focus?.start).toBe(38001)
  expect(result.message).toContain("42 through 91")
  expect(result.message).not.toContain("github.com")
  expect(scope(base + "/tree/master/src/runtime/").focus?.path).toBe("src/runtime")
  expect(scope(base + "/").repo).toBe("golang/go")
  for (const path of [
    "blob/main/file.ts#L9-L2",
    "blob/main/file.ts#L0",
    "blob/main/../file.ts",
    "blob/main/a.ts?token=key",
    "tree/main/app#L9",
    "blob/main/file.ts;rm",
    "blob/-bad/main.ts",
    "tree/main/a%20b",
    "blob/main/a#L1000001",
  ]) {
    expect(() => scope(base + "/" + path)).toThrow(PolicyError)
  }
})

test("line anchors drive real Git extraction even if the query mentions no symbol", async () => {
  const cwd = await mkdtemp(tmpdir() + "/codyssey-ref-")
  const git = (...args: string[]) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim()
  try {
    git("init", "-q", "-b", "main")
    await mkdir(cwd + "/src")
    await writeFile(cwd + "/src/worker.go", "// ordinary line\n".repeat(5000) + "return job\n")
    await writeFile(cwd + "/src/sibling.go", "return other\n")
    await writeFile(cwd + "/entry.go", "return project\n")
    git("add", ".")
    git("-c", "user.name=Tester", "-c", "user.email=t@example.org", "commit", "-qm", "fixture")
    const read = async (path: string) => {
      const { focus, message } = scope(base + "/" + path)
      execFileSync("python3", ["-", selection([], message, focus)], {
        cwd,
        input: scan.replace("/tmp/catalog.json", "catalog.json"),
      })
      return Bun.file(cwd + "/catalog.json").json()
    }
    const selected = await read("blob/main/src/worker.go#L5001")
    expect(selected.files).toHaveLength(1)
    expect(selected.files[0].text.split("\n")[5000]).toBe("return job")
    expect((await read("blob/main/src/worker.go#L5002")).files).toHaveLength(0)
    expect((await read("tree/" + git("rev-parse", "HEAD") + "/src")).files).toHaveLength(2)
    await expect(read("tree/different/src")).rejects.toThrow()
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
})
