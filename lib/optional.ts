import { ContextLimit, InvalidCandidate } from "./model"
import type { Log } from "./contracts"

// Only use for creative suggestions. Source checks, factual corrections,
// moderation, cancellation and authentication must always propagate.
export async function suggestion<T>(
  log: Log,
  tool: string,
  fallback: string,
  signal: AbortSignal,
  work: () => Promise<T>,
) {
  try {
    return await work()
  } catch (error) {
    signal.throwIfAborted()
    if (!(error instanceof InvalidCandidate || error instanceof ContextLimit)) throw error
    log(tool, fallback, "done")
    return undefined
  }
}
