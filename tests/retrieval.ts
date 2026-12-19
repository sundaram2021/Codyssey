import type { Source } from "../lib/trace"

// The small baseline can retrieve late definitions. Rank overlapping windows using
// query-term rarity and a modest path bonus. Keep original file IDs and line offsets.
export function retrieve(sources: Source[], query: string, budget = 340000) {
  const words = (v: string) =>
    v
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .toLowerCase()
      .match(/[a-z0-9]+/g) ?? []
  const terms = [
    ...new Set(
      words(query).filter(
        (w) =>
          w.length > 2 &&
          !/^(what|the|with|for|and|why|from|show|how|can|was|are|its|where|does|during|each|that)$/.test(w),
      ),
    ),
  ]
  const windows = sources.flatMap(({ text, path, file }) => {
    const lines = text.split("\n")
    return Array.from({ length: Math.ceil(lines.length / 64) }, (_, i) => {
      const start = Math.max(0, i * 64 - 10)
      const end = Math.min(lines.length, (i + 1) * 64 + 10)
      const snippet = lines.slice(start, end).join("\n")
      const tokens = new Set(words(snippet))
      const matched = terms.filter((w) => tokens.has(w))
      return { file, path, start, end, lines, matched, bytes: Buffer.byteLength(snippet) }
    })
  })
  const weights = new Map(
    terms.map((t) => [t, Math.log(1 + windows.length / (1 + windows.filter((w) => w.matched.includes(t)).length))]),
  )
  const ranked = windows
    .map((w) => ({
      ...w,
      score: w.matched.reduce((n, t) => n + weights.get(t)! * (w.path.toLowerCase().includes(t) ? 1.4 : 1), 0),
    }))
    .sort((a, b) => b.score - a.score)
  const picked = new Map<number, { path: string; lines: string[] }>()
  let available = budget
  for (const w of ranked) {
    if (!w.score || w.bytes > available) continue
    const row = picked.get(w.file) ?? { path: w.path, lines: [] }
    for (let i = w.start; i < w.end; i++) row.lines[i] = w.lines[i]
    available -= w.bytes
    picked.set(w.file, row)
  }
  return [...picked]
    .map(([file, { path, lines }]) => ({ file, path, text: lines.join("\n") }))
    .filter((s) => s.text.trim())
}
