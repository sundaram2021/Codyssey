import { AsyncLocalStorage } from "node:async_hooks"
import type { Activity, Snapshot, Insights } from "./contracts"
import { measure, type Reading } from "./usage"

type Session = { stats: Insights; update: () => void; sampleBytes?: number }
const current = new AsyncLocalStorage<Session>()
const scope = new AsyncLocalStorage<{ role: string; files: number }>()
export function section<T>(role: string, files: number, work: () => Promise<T>) {
  return scope.run({ role, files }, work)
}
export function recordSources(data: Snapshot, repo?: string) {
  const state = current.getStore()
  if (!state) return
  Object.assign(state.stats, {
    repository: repo,
    sha: data.sha,
    tracked: data.total,
    eligible: data.eligible,
    selected: data.files.length,
    bytes: data.files.reduce((n, f) => n + Buffer.byteLength(f.text), 0),
    lines: data.files.reduce((n, f) => n + f.text.trimEnd().split("\n").length, 0),
  })
  state.update()
}

export function recordMap(supplied: number, matched: number, proposed: number, bytes: number, refs?: Insights["refs"]) {
  const state = current.getStore()
  if (!state) return
  state.sampleBytes = bytes
  Object.assign(state.stats, { supplied, matched, proposed, refs })
  state.update()
}

export function insights() {
  const stats = current.getStore()?.stats
  return stats?.sha ? { ...stats } : undefined
}

export function observe<T>(emit: (a: Activity) => void, work: () => Promise<T>) {
  const stats: Insights = { calls: 0, largest: 0, totalInput: 0 }
  const update = () => {
    if (!stats.sha) return
    emit({
      tool: "Context",
      state: "done",
      detail: stats.largest ? "Largest input · " + stats.largest.toLocaleString("en-US") + " tokens" : "Catalog ready",
      insights: { ...stats },
    })
  }
  function add(reading: Reading) {
    stats.calls++
    stats.totalInput += reading.input
    const source = scope.getStore()
    if (reading.input > stats.largest) {
      stats.largest = reading.input
      stats.peakRole = source?.role
      stats.peakFiles = source?.files
    }
    if (source?.role === "Repository map") stats.mapTokens = reading.input
    update()
  }
  return current.run({ stats, update }, () => measure(add, work))
}

// Estimate source capacity only. Never display this approximation as measured usage.
// Reserve room for reports, system instructions, 32K output and repairs.
export function sourceBudget(sampleBytes = current.getStore()?.sampleBytes, tokens = current.getStore()?.stats.mapTokens) {
  const bytesPerToken = sampleBytes && tokens ? sampleBytes / tokens : 2.75
  return Math.min(10_037_500, Math.floor((4_000_000 - 350_000) * bytesPerToken))
}
