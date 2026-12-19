import { AsyncLocalStorage } from "node:async_hooks"
import { z } from "zod"

export const usage = z.object({
  prompt_tokens: z.int().nonnegative(),
  completion_tokens: z.int().nonnegative().optional(),
  prompt_tokens_details: z.object({ cached_tokens: z.int().nonnegative().optional() }).nullish(),
})
export type Reading = { input: number; output?: number; cached?: number; elapsedMs: number; attempt: number }
type Sink = (reading: Reading) => void
const observers = new AsyncLocalStorage<Sink>()
export function measure<T>(sink: Sink, work: () => Promise<T>) {
  return observers.run(sink, work)
}
export function meter(raw: unknown, start: number, attempt: number) {
  const value = usage.safeParse(raw)
  if (!value.success) return
  const u = value.data
  observers.getStore()?.({
    input: u.prompt_tokens,
    output: u.completion_tokens,
    cached: u.prompt_tokens_details?.cached_tokens,
    elapsedMs: Math.round(performance.now() - start),
    attempt,
  })
}
