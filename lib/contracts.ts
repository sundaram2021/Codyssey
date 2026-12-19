import { production } from "./documentary"
import { z } from "zod"

export const request = z.strictObject({
  message: z.string().trim().min(1).max(4000),
})
export function repository(text: string) {
  const match = text.match(/(?:^|\s|\()(?:https?:\/\/)?github\.com\/([\w-]{1,39})\/([\w.-]{1,100})(?=[?#\s/),]|$)/i)
  if (!match) return
  const name = match[2].replace(/\.+$/, "").replace(/\.git$/i, "")
  if (name && !name.startsWith("-")) return match[1] + "/" + name
}
export const event = z.strictObject({
  tool: z.string(),
  detail: z.string(),
  state: z.enum(["started", "done", "error", "ready", "ask"]),
  url: z
    .string()
    .regex(/^\/api\/film\/[0-9a-f-]{36}$/)
    .optional(),
})
export type Activity = z.infer<typeof event>
export type Log = (tool: string, detail: string, state?: Activity["state"]) => void
export const snapshot = z.strictObject({
  sha: z.string().regex(/^[a-f0-9]{40}$/),
  total: z.int().nonnegative(),
  eligible: z.int().nonnegative().optional(),
  history: z.string().max(30000),
  files: z
    .array(z.strictObject({ path: z.string().min(1).max(4096), text: z.string().min(1).max(1000000) }))
    .min(1)
    .max(12000),
})
export type Snapshot = z.infer<typeof snapshot>
export const diagram = z.strictObject({
  kind: z.enum(["architecture", "trace"]),
  steps: z
    .array(
      z.strictObject({
        label: z.string().trim().min(1).max(18),
        value: z.string().trim().min(1).max(26),
        cue: z.string().trim().min(1).max(60),
      }),
    )
    .length(3),
})
export const shot = z.strictObject({
  production: production.optional(),
  visual: z.enum(["opening", "source", "architecture", "trace", "fork", "history"]).optional(),
  diagram: diagram.optional(),
  file: z.number().int().nonnegative(),
  line: z.number().int().positive(),
  title: z.string().trim().min(1).max(54),
  narration: z.string().trim().min(15).max(850),
})
export type Shot = z.infer<typeof shot>
export const MAX_SECONDS = 5400
