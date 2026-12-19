import { sourceBudget } from "./insights"
import { ContextLimit } from "./model"
import type { Snapshot } from "./contracts"

// Carry original text across partition boundaries so the director can inspect
// both sides of a handoff. Bound the serialized size, including escaped source,
// independently of the research partitions. The cap is bytes, not a token guess.
export function evidence(data: Snapshot, cited: Set<number>, budget = sourceBudget()) {
  const files = data.files.map(({ path, text }, file) => ({ path, text, file }))
  files.sort((a, b) => Number(cited.has(b.file)) - Number(cited.has(a.file)))
  const selected: typeof files = []
  for (const f of files) {
    const size = Buffer.byteLength(JSON.stringify(f)) + 1
    if (size > budget) continue
    budget -= size
    selected.push(f)
  }
  return selected
}

// Prefer a whole selected tree when it fits. Only an explicit size rejection
// merits a smaller payload. All investigators' reports survive this retry.
export async function reconcile<T>(
  data: Snapshot,
  cited: Set<number>,
  plan: (originals: ReturnType<typeof evidence>) => Promise<T>,
) {
  const budget = sourceBudget()
  const full = evidence(data, cited, budget)
  try {
    return await plan(full)
  } catch (error) {
    if (!(error instanceof ContextLimit)) throw error
    const reduced = evidence(data, cited, Math.min(3000000, Math.floor(budget / 2)))
    if (reduced.length >= full.length) throw error
    return plan(reduced)
  }
}
