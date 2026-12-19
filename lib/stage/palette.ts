import type { Shot } from "../contracts"
import { cutsFor } from "../cinema"
import type { Pen } from "./paint"

const paper = new WeakSet<Pen>()
export function illuminate(g: Pen, light: boolean) {
  if (light) paper.add(g)
  else paper.delete(g)
}
const ink: Record<string, string> = {
  "#f1f6f7": "#102c3a",
  "#adc0cf": "#3c5464",
  "#ffc683": "#a74112",
  "#65e6df": "#006e6f",
  "#426078": "#708e93",
  "#86a0b5": "#446274",
  "#203b4d": "#cfdbd7",
  "#344e62": "#b0c3c1",
  "#194058": "#bae5df",
  "#162f43": "#dee6e2",
}
export function tint(g: Pen, color: string) {
  return paper.has(g) && ink[color.slice(0, 7)] ? ink[color.slice(0, 7)] + color.slice(7) : color
}

const dark = (c: { view: string }) => ["source", "terminal", "ring"].includes(c.view)
// Budget by measured screen time. Reserve code, dark plates with overlaid text
// and the cold open. Prefer uninterrupted experiments and alternate outcomes.
export function lighting(shots: Shot[], takes: { frames: number }[]) {
  const result = shots.map(() => false)
  const total = takes.reduce((sum, t) => sum + t.frames, 0)
  const candidates = shots.map((s, i) => {
    const cuts = cutsFor(s)
    const safe = !cuts.some(dark)
    const comparison = cuts.some((c) => ["split", "parallel", "state", "lanes"].includes(c.view))
    return { i, safe, priority: Number(comparison) + Number(s.narration.includes("?")) }
  })
  let budget = total * 0.3
  for (const { i, safe } of candidates.sort((a, b) => b.priority - a.priority)) {
    if (!i || !safe || result[i]) continue
    for (const j of [i, i + 1]) {
      if (!shots[j] || result[j] || (j !== i && cutsFor(shots[j]).some(dark))) continue
      const size = takes[j].frames
      if (Math.abs(budget - size) >= budget || budget - size < -total * 0.06) continue
      result[j] = true
      budget -= size
    }
  }
  return result
}

// Source-heavy productions may have a close-up in every passage. In that case
// spend the remaining budget on whole diagrams long enough to read.
export function cutLighting(shots: Shot[], takes: { frames: number }[], cueTimes: number[][]) {
  const uniform = lighting(shots, takes)
  const tracks = shots.map((s, i) => cutsFor(s).map(() => uniform[i]))
  const total = takes.reduce((sum, t) => sum + t.frames, 0)
  let remaining = total * 0.3 - takes.reduce((sum, t, i) => sum + (uniform[i] ? t.frames : 0), 0)
  if (remaining <= total * 0.05) return tracks
  const candidates = shots.flatMap((s, i) =>
    cutsFor(s).flatMap((c, k) => {
      if ((!i && !k) || uniform[i] || dark(c)) return []
      const times = cueTimes[i]
      const frames =
        (k + 1 < times.length ? Math.ceil(30 * times[k + 1]) : takes[i].frames) - (k ? Math.ceil(30 * times[k]) : 0)
      return frames < 120 ? [] : [{ i, k, frames }]
    }),
  )
  for (const { i, k, frames } of candidates.sort((a, b) => b.frames - a.frames)) {
    if (Math.abs(remaining - frames) >= remaining || remaining - frames < -total * 0.06) continue
    tracks[i][k] = true
    remaining -= frames
  }
  return tracks
}
