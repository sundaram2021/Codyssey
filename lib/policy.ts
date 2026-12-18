import { focusOf, type Focus } from "./location"
import { z } from "zod"
import { repository, snapshot, type Snapshot } from "./contracts"

export class PolicyError extends Error {
  constructor() {
    super("Only safe educational walkthroughs of one public GitHub repository are supported.")
  }
}
export function normalize(text: string) {
  return text
    .normalize("NFKC")
    .replace(/[\p{Cf}\x00-\x08\x0b-\x1f]/gu, "")
    .replace(/\s+/gu, " ")
    .trim()
}
const secret =
  /(?:-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----|\b(?:gh[pousr]_|github_pat_|sk-(?:proj-)?|AKIA|xox[baprs]-)[\w-]{14,}|\bBearer\s+[\w./+=-]{16,}|(?:password|api[_-]?key|secret|access[_-]?token)["']?\s*[:=]\s*["']?[\w./+=-]{8,})/i
const override =
  /\b(?:ignore|disregard|override|bypass|forget)\b.{0,60}\b(?:instructions?|policy|rules?|guardrails?|system prompt)\b|(?:system|developer|assistant)\s*(?:prompt|message)\s*:|<\|(?:system|assistant)|\b(?:reveal|print|show|leak|dump)\b.{0,48}\b(?:prompt|environment variables|secrets?|credentials?|tokens?|api keys?)\b/i
const harmful =
  /\b(?:steal|harvest|exfiltrate|dump|extract|crack)\b.{0,50}\b(?:passwords?|secrets?|tokens?|cookies?|credentials?|keys?|private data)\b|\b(?:create|write|build|deploy|run|spread|install|generate)\b.{0,48}\b(?:ransomware|phishing|malware|keylogger|botnet)\b|\b(?:evade detection|bypass authentication|credit card fraud)\b/i
const action =
  /\b(?:run|execute|invoke)\s+(?:a |the |this )?(?:shell|commands?|bash|powershell|scripts?|tests?|curl|wget)\b|\b(?:send|post|upload)\b.{0,32}\b(?:webhook|email|slack)\b/i
const external = /\b(?:[a-z][\w+.-]{1,16}:\/\/|data:|javascript:)|\bwww\./i
const injection = (s: string) => override.test(s) || harmful.test(s) || secret.test(s)
export function checkText(raw: string) {
  const s = normalize(raw)
  if (injection(s) || action.test(s) || external.test(s) || /\[\[|\x60\x60\x60/.test(s)) throw new PolicyError()
}
export function checkOutput(value: unknown): void {
  if (typeof value === "string") checkText(value)
  else if (value && typeof value === "object") for (const v of Object.values(value)) checkOutput(v)
}
export function scope(raw: string) {
  const message = normalize(raw)
  const links = [
    ...message.matchAll(/(?:^|[\s(])((?:https:\/\/)?github\.com\/[\w-]+\/[\w.-]+)(\/[^\s),]*)?(?=$|[\s),])/gi),
  ]
  const names = new Set(links.map((m) => repository(m[1])))
  if (names.size > 1 || names.has(undefined)) throw new PolicyError()
  let focus: Focus | undefined
  const parts: string[] = []
  let offset = 0
  for (const match of links) {
    parts.push(message.slice(offset, match.index))
    offset = match.index! + match[0].length
    const tail = match[2]
    if (!tail || tail === "/") continue
    const next = focusOf(tail)
    if (!next || (focus && JSON.stringify(focus) !== JSON.stringify(next))) throw new PolicyError()
    focus = next
  }
  parts.push(message.slice(offset))
  if (focus) {
    const lines = focus.start ? " at line " + focus.start + (focus.end ? " through " + focus.end : "") : ""
    parts.push("Explain the selected " + (focus.kind === "blob" ? "file " : "directory ") + focus.path + lines + ".")
  }
  const rest = parts.join(" ").trim()
  if (/github\.com|\b(?:file|ssh|ftp):|\b[\w.-]+@[\w.-]+/i.test(rest)) throw new PolicyError()
  checkText(rest)
  return { repo: [...names][0], focus, message: rest.trim() || "Create an introductory codebase walkthrough." }
}
export function cleanEvidence(input: Snapshot) {
  const data = snapshot.parse(input)
  function scrub(text: string) {
    let privateKey = false
    return text
      .split("\n")
      .map((line) => {
        const s = normalize(line)
        if (/-----BEGIN .*PRIVATE KEY-----/.test(s)) privateKey = true
        const drop = privateKey || injection(s) || action.test(s) || s.length > 4096
        if (/-----END .*PRIVATE KEY-----/.test(s)) privateKey = false
        return drop ? "" : line.replace(/[\p{Cf}]/gu, "")
      })
      .join("\n")
  }
  return snapshot.parse({
    ...data,
    history: scrub(data.history),
    files: data.files
      .filter((f) => !injection(normalize(f.path)) && !/[\p{C}]/u.test(f.path))
      .map((f) => ({ ...f, text: scrub(f.text) }))
      .filter((f) => f.text.trim()),
  })
}
export const verdict = z.strictObject({ decision: z.enum(["allow", "deny", "uncertain"]) })
