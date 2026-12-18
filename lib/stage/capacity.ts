import type { Cut } from "../documentary"
import { amber, ease, ice, label, path, slate, snow, soft, type Pen } from "./paint"

function read(raw: string) {
  const [title, value] = raw.split("=")
  const [used, limit] = value.split("/").map(Number)
  return { title, used, limit }
}
// One light per slot, never a rounded percentage. Keep rows stable while the
// occupancy changes, including when the capacity is larger than one row.
export function capacityStudy(g: Pen, c: Cut, p: number, before?: Cut) {
  const n = c.labels.length
  const center = (j: number) => 518 + (j - (n - 1) / 2) * Math.min(201, 490 / Math.max(1, n - 1))
  for (const [j, raw] of c.labels.entries()) {
    const { title, used, limit } = read(raw)
    const prior =
      before?.view === "capacity"
        ? before.labels.map(read).find((r) => r.title === title && r.limit === limit)
        : undefined
    const from = prior?.used ?? used
    const fill = from + (used - from) * ease(p * 1.6)
    const cols = Math.min(25, limit),
      rows = Math.ceil(limit / cols)
    const gap = Math.min(132, 1070 / cols, 141 / rows)
    const on = j === c.focus ? amber : ice
    const y = center(j)
    label(g, title, 120, y + 14, 42, j === c.focus ? snow : soft, 380)
    label(g, Math.round(fill) + " / " + limit, 1800, y + 14, 42, on, 220, "right")
    for (let i = 0; i < limit; i++) {
      const left = 535 + gap * (i % cols)
      const top = y + gap * (Math.floor(i / cols) - rows / 2)
      const w = gap * 0.83,
        h = gap * 0.8
      const x = left + gap * 0.1,
        b = top + gap * 0.1
      g.fillStyle = "#0e1c2a"
      g.fillRect(x, b, w, h)
      path(
        g,
        [
          [x, b],
          [x, b + h],
          [x + w, b + h],
          [x + w, b],
          [x, b],
        ],
        slate,
        1.5,
      )
      const progress = Math.min(1, Math.max(0, fill - i))
      if (progress > 0) {
        const gradient = g.createLinearGradient(x, b, x, b + h)
        gradient.addColorStop(0, on)
        gradient.addColorStop(1, on + "92")
        g.fillStyle = gradient
        g.fillRect(x + 2, b + 2 + (h - 4) * (1 - progress), w - 4, (h - 4) * progress)
      }
    }
  }
}
