import type { Snapshot } from "./contracts"

// Carry original text across partition boundaries so the director can inspect
// both sides of a handoff. Bound the serialized size, including escaped source,
// independently of the research partitions. The cap is bytes, not a token guess.
export function evidence(data: Snapshot, cited: Set<number>, budget = 3000000) {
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
