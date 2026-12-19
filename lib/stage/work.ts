import type { Cut } from "../documentary"
import { amber, bead, dot, ease, ice, label, path, slate, snow, soft, type Pen, type Point } from "./paint"
import { tint } from "./palette"

export function crowd(g: Pen, c: Cut, p: number, prior?: Cut) {
  const [number, noun, outcome] = c.labels
  const count = Number(number)
  if (!Number.isInteger(count) || count < 1 || count > 1000) return
  const cols = Math.ceil(Math.sqrt(count * 1.6)),
    rows = Math.ceil(count / cols)
  const gap = Math.min(108, 730 / cols, 455 / rows)
  const held = prior?.view === "crowd" && prior.labels[0] === number
  const lit = held ? count : Math.max(1, Math.round(count * ease(p * 1.7)))
  // Batch dots into two paths. One point per caller even when the example is large.
  for (const live of [false, true]) {
    g.beginPath()
    for (let j = live ? 0 : lit; j < (live ? lit : count); j++) {
      const x = 550 + ((j % cols) - (cols - 1) / 2) * gap
      const y = 530 + (Math.floor(j / cols) - (rows - 1) / 2) * gap
      g.moveTo(x + gap * 0.3, y)
      g.arc(x, y, gap * 0.3, 0, Math.PI * 2)
    }
    g.fillStyle = tint(g, live ? ice : slate + "50")
    g.fill()
  }
  label(g, number + " " + noun, 550, 834, 45, snow, 770, "center", "bold")
  for (let i = -3; i <= 3; i++) {
    const at = (t: number): Point => [972 + t * 307, 530 + i * 64 * (1 - ease(t))]
    path(
      g,
      Array.from({ length: 49 }, (_, k) => at(k / 48)),
      slate,
      3,
    )
    const step = ease((p - 0.18 - Math.abs(i) * 0.04) * 1.65)
    if (step > 0) dot(g, ...at(step), 8, amber)
  }
  bead(g, 1279, 530, 11)
  label(g, outcome, 1556, 562, outcome === "?" ? 130 : 78, snow, 440, "center", "bold")
}

export function lanes(g: Pen, c: Cut, p: number, prior?: Cut) {
  const n = c.labels.length
  const states = ["#", "-", "+"]
  const colors = [ice, amber, snow]
  for (const [i, row] of c.labels.entries()) {
    const [name, steps] = row.split("=")
    if (!steps) continue
    const y = 490 + (i - (n - 1) / 2) * Math.min(177, 448 / (n - 1))
    const last = prior?.view === "lanes" && prior.labels.find((l) => l.startsWith(name + "="))
    const width = 1250 / steps.length
    label(g, name, 420, y + 16, 47, c.focus === i ? snow : soft, 305, "right")
    for (const [j, key] of [...steps].entries()) {
      const x = 489 + width * j,
        mid = x + width / 2
      const k = states.indexOf(key)
      const old = last && last.split("=")[1]?.[j] === key
      const progress = old ? 1 : ease(p * 2.25 - j / steps.length)
      path(
        g,
        [
          [x + 5, y],
          [x + width - 5, y],
        ],
        slate,
        2,
      )
      if (k < 0) continue
      const right = x + 6 + (width - 12) * progress
      if (k === 2) {
        dot(g, mid, y, progress * 14, snow)
      } else {
        g.setLineDash(k === 1 ? [15, 10] : [])
        path(
          g,
          [
            [x + 6, y],
            [right, y],
          ],
          colors[k],
          k === 1 ? 8 : 25,
        )
        g.setLineDash([])
      }
    }
  }
  for (const [i, title] of ["working", "waiting", "done"].entries()) {
    const x = 546 + i * 405
    dot(g, x, 832, 10, colors[i])
    label(g, title, x + 30, 845, 35, soft, 320, "left", "body")
  }
}
