import { amber, ice, soft, snow, slate, label, path, ease, dot, type Pen, type Point } from "./paint"
import { tint } from "./palette"
import type { Cut } from "../documentary"

function groups(c: Cut) {
  return c.labels.map((l) => {
    const [name, raw] = l.split("=")
    return { name, count: Number(raw) }
  })
}

// Keep slots stable while a member changes state. The middle group is drawn
// with dashed geometry too, so the state change is visible without colour.
export function fleet(g: Pen, c: Cut, p: number, previous?: Cut) {
  const rows = groups(c)
  const members = rows.flatMap((row, i) => Array.from({ length: Math.min(24, Math.max(0, row.count)) }, () => i))
  const n = members.length
  if (n > 24) return
  const colors = [soft, amber, ice]
  const prior =
    previous?.view === "fleet"
      ? groups(previous).flatMap((r, i) => Array.from({ length: Math.min(24, r.count) }, () => i))
      : []
  const cols = n > 15 ? 6 : 5
  const gap = cols === 6 ? 132 : 169
  const size = gap * 0.39
  const left = 146
  const origin = left + gap / 2
  const height = gap * 1.04
  const y0 = cols === 6 ? 315 : 349
  for (let j = 0; j < n; j++) {
    const group = members[j]
    const x = origin + (j % cols) * gap,
      y = y0 + Math.floor(j / cols) * height
    const a = prior[j] === group ? 1 : ease(p * 3.6 - (prior.length ? 0 : j * 0.098))
    const color = colors[group]
    g.save()
    g.translate(x, y + 30 * (1 - a))
    g.scale(0.82 + 0.18 * a, 0.82 + 0.18 * a)
    g.globalAlpha = 0.32 + 0.68 * a
    const hex = (r: number, dy = 0): Point[] =>
      Array.from({ length: 7 }, (_, i) => [r * Math.sin((i * Math.PI) / 3), r * Math.cos((i * Math.PI) / 3) + dy])
    path(g, hex(size, 7), slate, 1, slate + "20")
    if (group === 1) g.setLineDash([10, 6])
    path(g, hex(size), color, group === c.focus ? 4 : 2, tint(g, color) + (group === c.focus ? "33" : "17"))
    g.setLineDash([])
    if (group === 1) {
      g.beginPath()
      g.arc(0, 0, size * 0.57, -Math.PI / 2, -Math.PI / 2 + Math.PI * (1.9 - p * 0.9))
      g.lineWidth = 3
      g.strokeStyle = tint(g, amber)
      g.stroke()
    }
    label(g, String(j + 1).padStart(2, "0"), 0, 11, size * 0.47, group === c.focus ? color : snow, 80, "center", "mono")
    g.restore()
  }
  label(g, "TOTAL", 1130, 298, 29, soft)
  label(g, String(n), 1123, 450, 163, snow, 495, "left", "bold")
  for (const [i, r] of rows.entries()) {
    const y = 555 + i * 104
    path(
      g,
      [
        [1130, y - 51],
        [1760, y - 51],
      ],
      slate + "70",
      2,
    )
    dot(g, 1143, y, 10, colors[i])
    label(g, r.name, 1183, y + 14, 41, i === c.focus ? snow : soft, 400, "left", "body")
    label(g, String(r.count), 1748, y + 15, 46, colors[i], 110, "right")
  }
}
