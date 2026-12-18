import { z } from "zod"

export const request = z.object({
  message: z.string().trim().min(1).max(4000),
  repo: z.string().optional(),
})
export function repository(text: string) {
  const match = text.match(
    /(?:^|\s|\()(?:https?:\/\/)?github\.com\/([\w-]{1,39})\/([\w.-]{1,100})(?=[?#\s/),]|$)/i,
  )
  if (!match) return
  const name = match[2].replace(/\.+$/, "").replace(/\.git$/i, "")
  if (name && !name.startsWith("-")) return match[1] + "/" + name
}
export const event = z.object({
  tool: z.string(),
  detail: z.string(),
  state: z.enum(["started", "done", "error", "ready", "ask"]),
  url: z.string().optional(),
})
export type Activity = z.infer<typeof event>
export type Log = (tool: string, detail: string, state?: Activity["state"]) => void
export const snapshot = z.object({
  sha: z.string().regex(/^[a-f0-9]{40}$/),
  total: z.number(),
  history: z.string(),
  files: z.array(z.object({ path: z.string(), text: z.string() })).min(1),
})
export type Snapshot = z.infer<typeof snapshot>
export const shot = z.object({
  file: z.number().int().nonnegative(),
  line: z.number().int().positive(),
  title: z.string().min(1).max(54),
  narration: z.string().min(15).max(850),
})
export type Shot = z.infer<typeof shot>
export const MAX_SECONDS = 5400
