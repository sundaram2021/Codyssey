import { location, type Focus } from "./location"
import { cleanEvidence } from "./policy"
import { z } from "zod"
import { Daytona, Sandbox } from "@daytonaio/sdk"
import { repository, snapshot, type Log } from "./contracts"

import { scan, selection } from "./catalog"
const input = z.strictObject({
  repo: z.string().regex(/^[a-zA-Z0-9_-]+\/[a-zA-Z0-9._-]+$/),
  prefixes: z.array(z.string().regex(/^[a-zA-Z0-9_][a-zA-Z0-9_./-]{0,150}$/)).max(12),
})
const options = z.strictObject({ ephemeral: z.literal(true), autoStopInterval: z.literal(10) })
const command = z.strictObject({ cmd: z.string().min(1), timeout: z.literal(480) })
const file = z.literal("/tmp/catalog.json")
export async function collect(
  name: string,
  log: Log,
  paths: string[] = [],
  signal = new AbortController().signal,
  topic = "",
  focus?: Focus,
  revision?: string,
) {
  const pin =
    revision &&
    z
      .string()
      .regex(/^[0-9a-f]{40}$/)
      .parse(revision)
  const { repo, prefixes } = input.parse({ repo: name, prefixes: paths })
  signal.throwIfAborted()
  if (repository("github.com/" + repo) !== repo) throw Error("Invalid repository")
  log("Daytona", "Opening an ephemeral sandbox")
  const client = new Daytona(
    z.strictObject({ apiKey: z.string().min(1) }).parse({ apiKey: process.env.DAYTONA_API_KEY }),
  )
  const box = await client.create(options.parse({ ephemeral: true, autoStopInterval: 10 }))
  try {
    z.instanceof(Sandbox).parse(box)
    log("Daytona", "Sandbox ready", "done")
    log("Git", "Reading " + repo + " and its recent history")
    const cmd =
      "GIT_TERMINAL_PROMPT=0 git -c http.followRedirects=false clone -q --no-checkout --depth 40 https://github.com/" +
      repo +
      ".git /tmp/source && cd /tmp/source && " +
      (pin
        ? "(git cat-file -e " +
          pin +
          " || git fetch -q --depth 1 origin " +
          pin +
          ") && git update-ref --no-deref HEAD " +
          pin +
          " && "
        : "") +
      "python3 - " +
      selection(prefixes, topic, location.optional().parse(focus)) +
      " <<'PY'\n" +
      scan +
      "\nPY"
    signal.throwIfAborted()
    const args = command.parse({ cmd, timeout: 480 })
    const result = z
      .object({ exitCode: z.int() })
      .parse(await box.process.executeCommand(args.cmd, undefined, undefined, args.timeout))
    signal.throwIfAborted()
    if (result.exitCode === 42) throw Error("Use the default branch or its current commit")
    if (result.exitCode !== 0) throw Error("Could not read this public repository")
    const raw = await box.fs.downloadFile(file.parse("/tmp/catalog.json"))
    z.instanceof(Buffer).parse(raw)
    const parsed = JSON.parse(raw.toString("utf8"))
    if (parsed?.files?.length === 0) throw Error("No readable source matched this request")
    const data = cleanEvidence(snapshot.parse(parsed))
    if (pin && data.sha !== pin) throw Error("Revision mismatch")
    if (!data.files.length) throw Error("No readable source matched this request")
    log("Git", data.files.length + " of " + data.total + " tracked paths selected · " + data.sha.slice(0, 8), "done")
    return data
  } finally {
    z.void().parse(await client.delete(z.instanceof(Sandbox).parse(box)))
  }
}
