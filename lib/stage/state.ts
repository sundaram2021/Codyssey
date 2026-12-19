import { tint } from "./palette"
import type { Cut } from "../documentary"
import { amber, bead, ease, ice, label, path, slate, snow, soft, type Pen } from "./paint"

// These represent the director's example, never a fabricated execution trace.
export function state(g: Pen, c: Cut, p: number, previous?: Cut) {
  const n = c.labels.length
  const dy = Math.min(147, 535 / Math.max(n - 1, 1))
  for (const [j, item] of c.labels.entries()) {
    const y = 520 + (j - (n - 1) / 2) * dy
    const live = j === c.focus
    const split = item.indexOf("=")
    const key = item.slice(0, split).trim(),
      value = item.slice(split + 1).trim()
    const was = previous?.view === "state" ? previous.labels.find((l) => l.split("=")[0].trim() === key) : undefined
    const changed = was !== undefined && was !== item
    const v = changed ? ease(p * 3.8) : 1
    label(g, key, 784, y + 16, 48, live ? ice : soft, 638, "right")
    path(
      g,
      [
        [842, y],
        [974, y],
      ],
      live ? amber : slate,
      3,
    )
    if (live) bead(g, 842 + 132 * ease(p * 2), y, 7)
    if (changed && was) {
      g.globalAlpha = 1 - v
      label(g, was.slice(was.indexOf("=") + 1).trim(), 1032, y + 16 - 52 * v, 51, soft, 721)
    }
    g.globalAlpha = v
    label(g, value, 1032, y + 16 + 52 * (1 - v), 51, live ? snow : soft, 721)
    g.globalAlpha = 1
  }
}

export function buffer(g: Pen, c: Cut, p: number, previous?: Cut) {
  const n = c.labels.length,
    dx = Math.min(330, 1580 / n)
  const center = (i: number) => 960 + dx * (i - (n - 1) / 2)
  const prior = previous?.view === "buffer" && previous.labels.length === n ? previous.focus : c.focus
  const x = center(prior + (c.focus - prior) * ease(p * 2))
  for (const [j, key] of c.labels.entries()) {
    const live = j === c.focus
    g.fillStyle = tint(g, live ? "#194058" : "#162f43")
    g.fillRect(center(j) - dx / 2 + 4, 436, dx - 8, 171)
    path(
      g,
      [
        [center(j) - dx / 2 + 4, 608],
        [center(j) + dx / 2 - 4, 608],
      ],
      live ? ice : slate,
      4,
    )
    label(g, String(j), center(j), 681, 34, live ? ice : soft, dx - 32, "center")
    label(g, key, center(j), 541, 54, live ? snow : soft, dx - 32, "center")
  }
  path(
    g,
    [
      [x, 320],
      [x, 407],
      [x - 18, 389],
      [x, 407],
      [x + 18, 389],
    ],
    amber,
    5,
  )
  bead(g, x, 320)
}
