import { amber, bead, dot, ease, ice, label, path, slate, snow, soft, type Pen, type Point } from "./paint"
import type { Cut } from "../documentary"
import { firstMatch } from "../values"

export function fork(g: Pen, c: Cut, p: number) {
  const parallel = c.view === "parallel",
    n = c.labels.length - 1
  label(g, c.labels[0], 526, 552, 49, c.focus === 0 ? snow : soft, 431, "right")
  const start: Point = [620, 534]
  for (let i = 1; i <= n; i++) {
    const y = 534 + (i - 1 - (n - 1) / 2) * Math.min(310, 520 / Math.max(1, n - 1))
    const live = i === c.focus || parallel
    const color = live ? ice : slate
    const at = (t: number): Point => [start[0] + 535 * t, 534 + (y - 534) * ease(t)]
    const route = Array.from({ length: 61 }, (_, j) => at(j / 60))
    path(g, route, "#203b4d", 18)
    path(g, route, color, 3)
    const pos = ease(p * 1.6)
    if (live) {
      path(g, route.slice(0, 1 + Math.round(pos * 60)), amber, 5)
      bead(g, ...at(pos))
    }
    dot(g, 1155, y, 8, live ? amber : slate)
    label(g, c.labels[i], 1220, y + 14, 45, i === c.focus || (parallel && !c.focus) ? snow : soft, 595)
  }
  bead(g, ...start, 15, c.focus ? ice : amber)
}

export function valueStudy(g: Pen, c: Cut, p: number) {
  const n = c.labels.length,
    gap = Math.min(174, 540 / Math.max(1, n - 1))
  for (const [i, text] of c.labels.entries()) {
    const live = c.focus === i
    const y = 510 + (i - (n - 1) / 2) * gap
    const w = label(g, text, 960, y + 30, n === 1 ? 122 : n <= 3 ? 76 : 53, live ? snow : soft, 1490, "center")
    if (live) {
      const end = 960 - w / 2 + w * ease(p * 2.6)
      path(
        g,
        [
          [960 - w / 2, y + 55],
          [end, y + 55],
        ],
        amber,
        5,
      )
      bead(g, end, y + 55, 6)
    }
  }
}

export function tapeStudy(g: Pen, c: Cut, p: number) {
  const [input, raw] = c.labels,
    sep = raw === '""' ? "" : raw
  const { index, found, before, after } = firstMatch(input, sep)
  const size = Math.min(100, 1510 / input.length)
  const x = (j: number) => 960 + size * (j - input.length / 2)
  const show = c.focus === 1
  const travel = show ? 1 : ease(p * 1.5)
  const head = x((found ? index : input.length) * travel + (found && sep.length ? 0.5 : 0))
  label(g, "separator    " + JSON.stringify(sep), 960, 279, 38, soft, 1450, "center")
  Array.from(input).forEach((ch, i) => {
    const on = travel === 1 && found && i >= index && i < index + sep.length
    label(g, ch, x(i + 0.5), 457, size * 1.15, on ? amber : snow, size, "center")
    path(
      g,
      [
        [x(i) + 3, 498],
        [x(i + 1) - 3, 498],
      ],
      on ? amber : slate,
      5,
    )
  })
  bead(g, head, 341, 10)
  if (travel === 1) label(g, "index = " + index, 960, 564, 39, amber, 750, "center")
  if (!show) return
  for (const [i, v] of [before, after].entries()) {
    const center = i ? 1370 : 550
    label(g, i ? "after" : "before", center, 676, 32, soft, 700, "center")
    label(g, JSON.stringify(v), center, 763, 70, snow, 730, "center")
  }
  label(g, "found = " + found, 960, 846, 40, ice, 620, "center")
}
