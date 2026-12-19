import { execFile } from "node:child_process"
import { mkdtemp, readFile, rm, stat } from "node:fs/promises"
import { promisify } from "node:util"
import { z } from "zod"
import { scan, selection } from "./catalog"
import { repository, snapshot, type Log, type Snapshot } from "./contracts"
import { location, type Focus } from "./location"
import { checkText, cleanEvidence } from "./policy"

const run = promisify(execFile)
const prefix = z
  .string()
  .regex(/^[a-zA-Z0-9_][a-zA-Z0-9_./-]{0,150}$/)
  .refine((value) => !value.split("/").some((segment) => segment === "." || segment === ".."))

// For the private, disposable worker only. Nothing is checked out or executed
// from the requested repository, and child processes inherit no provider keys.
export async function localCollect(
  name: string,
  log: Log,
  paths: string[] = [],
  signal = new AbortController().signal,
  topic = "",
  focus?: Focus,
  revision?: string,
): Promise<Snapshot> {
  signal.throwIfAborted()
  if (!/^[\w-]{1,39}\/[\w.-]{1,100}$/.test(name) || repository("github.com/" + name) !== name)
    throw Error("Invalid repository")
  const prefixes = z.array(prefix).max(12).parse(paths)
  const pin = z
    .string()
    .regex(/^[0-9a-f]{40}$/)
    .optional()
    .parse(revision)
  checkText(z.string().max(5000).parse(topic))
  const query = selection(prefixes, topic, location.optional().parse(focus))
  const stop = AbortSignal.any([signal, AbortSignal.timeout(480_000)])
  const root = await mkdtemp("/tmp/codyssey-source-")
  const cwd = root + "/source"
  const options = {
    cwd,
    env: {
      NODE_ENV: "production" as const,
      PATH: "/usr/local/bin:/usr/bin:/bin",
      HOME: root,
      LANG: "C.UTF-8",
      GIT_CONFIG_NOSYSTEM: "1",
      GIT_CONFIG_GLOBAL: "/dev/null",
      GIT_TERMINAL_PROMPT: "0",
      GIT_ALLOW_PROTOCOL: "https",
    },
    signal: stop,
    timeout: 480_000,
    maxBuffer: 256 * 1024,
    killSignal: "SIGKILL" as const,
  }
  const git = (args: string[], dir = cwd) =>
    run("git", ["-c", "http.followRedirects=false", "-c", "core.hooksPath=/dev/null", ...args], {
      ...options,
      cwd: dir,
    })
  try {
    log("Git", "Reading " + name + " and its recent history")
    try {
      await git(
        ["clone", "-q", "--no-checkout", "--depth", "40", "--", "https://github.com/" + name + ".git", cwd],
        root,
      )
      if (pin) {
        try {
          await git(["cat-file", "-e", pin + "^{commit}"])
        } catch {
          stop.throwIfAborted()
          await git(["fetch", "-q", "--depth", "1", "origin", pin])
        }
        await git(["update-ref", "--no-deref", "HEAD", pin])
      }
      await run("python3", ["-I", "-c", scan.replace("/tmp/catalog.json", "catalog.json"), query], options)
    } catch (error) {
      stop.throwIfAborted()
      if ((error as { code?: number }).code === 42) throw Error("Use the default branch or its current commit")
      throw Error("Could not read this public repository")
    }
    const file = cwd + "/catalog.json"
    if ((await stat(file)).size > 80 * 1024 * 1024) throw Error("Could not read this public repository")
    const parsed = JSON.parse(await readFile(file, { encoding: "utf8", signal: stop }))
    if (!parsed?.files?.length) throw Error("No readable source matched this request")
    const data = cleanEvidence(snapshot.parse(parsed))
    if (pin && data.sha !== pin) throw Error("Revision mismatch")
    stop.throwIfAborted()
    log("Git", data.files.length + " of " + data.total + " tracked paths selected · " + data.sha.slice(0, 8), "done")
    return data
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}
