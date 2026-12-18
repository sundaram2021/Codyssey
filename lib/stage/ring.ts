import type { Cut } from "../documentary"
import { amber, bead, dot, ease, ice, label, path, slate, snow, soft, type Pen, type Point } from "./paint"

// A logical circular ordering, intentionally agnostic about the hash function.
// Draw the same physical indices throughout a head movement or a slot update.
export function ring(g: Pen, c: Cut, p: number, before?: Cut) {
  const n = c.labels.length
  const prior = before?.view === "ring" && before.labels.length === n ? before : undefined
  const from = prior?.focus ?? c.focus
  const distance = (n + c.focus - from) % n
  const progress = ease(p * 1.75)
  const head = from + progress * distance
  const at = (i: number, r: number, dy = 0): Point => {
    const angle = (i / n) * 2 * Math.PI - Math.PI / 2
    return [668 + r * Math.cos(angle), 522 + r * 0.65 * Math.sin(angle) + dy]
  }
  function arc(start: number, end: number, r: number, dy = 0) {
    return Array.from({ length: 41 }, (_, k) => at(start + ((end - start) * k) / 40, r, dy))
  }
  for (const radius of [242, 258, 421, 428]) path(g, arc(0, n, radius, 50), slate, 1.2)
  for (let i = 0; i < n * 20; i++) {
    path(g, [at(i / 20, 430, 49), at(i / 20, i % 5 === 0 ? 447 : 438, 49)], i % 5 === 0 ? soft : slate, 1.5)
  }
  const levels = Array.from({ length: n }, (_, i) => i).sort((a, b) => at(a, 300)[1] - at(b, 300)[1])
  for (const i of levels) {
    const active = i === c.focus
    const lift = 32 * ((i === from ? 1 - progress : 0) + (active ? progress : 0))
    const base = 40 - lift
    const outline = (dy: number) => [...arc(i - 0.478, i + 0.478, 400, dy), ...arc(i + 0.478, i - 0.478, 280, dy)]
    const color = active ? ice : "#7196ac"
    for (let j = 36; j >= 3; j -= 3)
      path(g, outline(base + j), active ? "#145858" : "#193448", 2, active ? "#145858" : "#193448")
    const surface = g.createLinearGradient(280, 200, 1050, 820)
    surface.addColorStop(0, active ? "#36aca3" : "#49677e")
    surface.addColorStop(1, active ? "#166371" : "#203749")
    path(g, outline(base), color, 2, surface)
    const [x, y] = at(i, 340, base)
    const outgoing = prior && prior.labels[i] !== c.labels[i] && progress < 0.5
    const text = outgoing ? prior.labels[i] : c.labels[i]
    label(g, text, x, y + 14, 46, snow, 132, "center")
    dot(g, ...at(i - 0.38, 306, base), 4, active ? amber : slate)
  }
  const a = at(head, 207)
  path(g, [[668, 522], a], amber, 5)
  bead(g, ...a, 10)
  bead(g, 668, 522, 15, ice)
  const gap = Math.min(128, 514 / (n - 1))
  for (let i = 0; i < n; i++) {
    const y = 530 + gap * (i - (n - 1) / 2)
    const active = i === c.focus
    const changed = prior && prior.labels[i] !== c.labels[i]
    const text = changed && progress < 0.5 ? prior.labels[i] : c.labels[i]
    dot(g, 1258, y, active ? 9 : 5, active ? amber : slate)
    label(g, "[" + i + "]", 1305, y + 14, 41, active ? ice : soft, 132)
    label(g, text, 1450, y + 14, 45, active ? snow : soft, 360)
  }
}
