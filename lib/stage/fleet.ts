import { amber, ice, soft, snow, slate, label, path, ease, dot, type Pen, type Point } from "./paint"
import { tint } from "./palette"
import type { Cut } from "../documentary"

function groups(c: Cut) {
  return c.labels.map((l) => {
    const [name, raw] = l.split("=")
    return { name, count: Number(raw) }
  })
}

// With three disjoint populations the middle one represents departures.
// Reserve their places across a replay so newcomers do not inherit the
// departing object's number. Fall back to compact rows for large populations.
export function fleetLayouts(tracks: Cut[][]) {
  const sizes = new Map<string, { left: number; right: number }>()
  const frames = new Map<Cut, { left: number; right: number }>()
  for (const c of tracks.flat()) {
    if (c.view !== "fleet") continue
    const rows = groups(c)
    const key = JSON.stringify(rows.map((r) => r.name))
    const layout = sizes.get(key) ?? { left: 0, right: 0 }
    layout.left = Math.max(layout.left, rows[0].count + rows[1].count)
    layout.right = Math.max(layout.right, rows[2].count)
    sizes.set(key, layout)
    frames.set(c, layout)
  }
  return frames
}
type Layout = { left: number; right: number }

export function slots(c: Cut, layout?: Layout) {
  const [a, b, d] = groups(c).map((r) => Math.min(24, r.count))
  const start = layout && layout.left + layout.right <= 24 ? layout.left : a + b
  return [
    ...Array(a).fill(0),
    ...Array(b).fill(1),
    ...Array(Math.max(0, start - a - b)).fill(-1),
    ...Array(d).fill(2),
  ] as number[]
}

export function fleet(g: Pen, c: Cut, p: number, previous?: Cut, layout?: Layout) {
  const rows = groups(c)
  const members = slots(c, layout)
  const n = rows.reduce((sum, row) => sum + row.count, 0)
  if (n > 24) return
  const colors = [soft, amber, ice]
  const prior =
    previous?.view === "fleet" && groups(previous).every((r, i) => r.name === rows[i].name)
      ? slots(previous, layout)
      : []
  const sizeHint = layout ? layout.left + layout.right : n
  const cols = sizeHint > 15 ? 6 : 5
  const gap = cols === 6 ? 132 : 169
  const size = gap * 0.39
  const left = 146
  const origin = left + gap / 2
  const height = gap * 1.04
  const y0 = cols === 6 ? 315 : 349
  for (let j = 0; j < members.length; j++) {
    const group = members[j]
    if (group < 0) continue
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
  // Keep the arithmetic beside the objects even when captions are on.
  let x = 1390
  for (const [i, row] of rows.entries()) {
    if (i) x += label(g, "+", x, 404, 38, soft) + 12
    x += label(g, String(row.count), x, 404, 44, colors[i]) + 12
  }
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
