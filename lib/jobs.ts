import { observe, recordSources } from "./insights"
import { requestedLength } from "./voice"
import { voiceModel } from "./voice"
import { access, readdir, stat, unlink } from "node:fs/promises"
import { collect } from "./collect"
import { direct, type ApprovedChapter } from "./direct"
import { render, storage } from "./render"
import { scope } from "./policy"
import { approveRequest } from "./moderation"
import { type Activity, type Log } from "./contracts"
import { z } from "zod"

export async function expire(folder: string, now = Date.now()) {
  const files = await readdir(folder).catch(() => [])
  for (const name of files) {
    if (!/\.(mp4|txt|json|vtt|jpg)$/.test(name) || !z.uuid().safeParse(name.slice(0, name.lastIndexOf("."))).success)
      continue
    const path = folder + "/" + name
    const info = await stat(path).catch(() => null)
    if (info && now - info.mtimeMs > 86400000) await unlink(path).catch(() => {})
  }
}
export function targets(message: string) {
  return [
    ...new Set(
      message.match(
        /\b(?:[\w.-]+\/)+[\w.-]+\.(?:go|tsx?|[cm]?jsx?|py|rs|java|c|cc|cpp|h|hpp|rb|md|cs|swift|kt|sql|php|vue|proto|sh|lua|toml|ya?ml|zig|dart|svelte|scala|exs?)\b/g,
      ) ?? [],
    ),
  ]
    .filter((p) => !p.includes("..") && !p.includes("github.com/") && p.length <= 150 && /^[\w]/.test(p))
    .slice(0, 12)
}
export async function produce(
  raw: string,
  signal: AbortSignal,
  emit: (a: Activity) => void,
  onApproved?: ApprovedChapter,
  reader = collect,
) {
  return observe(emit, async () => {
    const { repo, message, focus } = scope(raw)
    const log: Log = (tool, detail, state = "started") => emit({ tool, detail, state })
    if (!repo)
      return log(
        "Codyssey",
        "Which public GitHub repository should I use? Send one github.com/owner/repo link and the topic for your video.",
        "ask",
      )
    if (process.env.SUBQ_API_KEY) {
      log("Scope", "Checking the walkthrough request")
      await approveRequest(message, signal)
      log("Scope", "Public code walkthrough", "done")
    }
    if (!process.env.SUBQ_API_KEY || (reader === collect && !process.env.DAYTONA_API_KEY))
      return log("Setup", "Add SUBQ_API_KEY and DAYTONA_API_KEY to the Next.js server environment.", "error")
    await access(voiceModel()).catch(() => {
      throw Error("Missing voice")
    })
    await expire(storage)
    const data = await reader(repo, log, focus ? [] : targets(message), signal, message, focus)
    recordSources(data, repo)
    const shots = await direct(data, message, log, signal, repo, onApproved)
    const id = await render(data, shots, log, signal, repo, requestedLength(message))
    emit({ tool: "Codyssey", detail: repo, state: "ready", url: "/api/film/" + id })
  })
}
