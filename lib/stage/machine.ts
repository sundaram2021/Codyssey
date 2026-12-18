import { amber, bead, dot, ease, glow, ice, label, path, slate, snow, soft, type Pen, type Point } from "./paint"
import type { Cut } from "../documentary"

// Orthographic turntable. Project the corners again for each change in azimuth,
// including traces on the top surface and anchors for the screen-space labels.
function bench(g: Pen, x: number, y: number, angle: number, pitch: number, scale: number) {
  const a = Math.cos(angle),
    b = Math.sin(angle)
  function at(u: number, v: number, h: number): Point {
    return [x + scale * (u * a - v * b), y + scale * ((u * b + v * a) * Math.sin(pitch) - h * Math.cos(pitch))]
  }
  function plate(u: number, v: number, h: number, w: number, d: number, thickness: number, live: boolean) {
    const corners = (z: number) => [at(u - w, v - d, z), at(u + w, v - d, z), at(u + w, v + d, z), at(u - w, v + d, z)]
    const bottom = corners(h - thickness),
      top = corners(h)
    const rim = live ? ice : "#7693a7"
    const side = (i: number, j: number, fill: string) => path(g, [top[i], top[j], bottom[j], bottom[i]], rim, 1.3, fill)
    side(1, 2, live ? "#145052" : "#152434")
    side(2, 3, live ? "#1a7378" : "#243e52")
    const coating = g.createLinearGradient(...top[0], ...top[2])
    coating.addColorStop(0, live ? "#218888" : "#38536b")
    coating.addColorStop(0.55, live ? "#19616a" : "#263e55")
    coating.addColorStop(1, live ? "#2f9995" : "#49667c")
    path(g, top, rim, live ? 3 : 1.6, coating)
    for (let i = -0.8; i <= 0.83; i += 0.16)
      path(
        g,
        [at(u + w * i, v + d, h - 3), at(u + w * i, v + d, h - thickness + 3)],
        live ? "#87e6da" : "#748fa7",
        3 * scale,
      )
  }
  return { at, plate }
}

export function layers(g: Pen, c: Cut, p: number, zoom: number) {
  const { labels, focus } = c
  const n = labels.length
  const gap = Math.min(148, 380 / Math.max(1, n - 1))
  const open = ease(0.18 + p * 1.8)
  const pitch = 0.37 + 0.2 * (1 - open) + p * 0.035
  const { at, plate } = bench(g, 640, 540, 0.47 + p * 0.32, pitch, zoom)
  const level = (j: number) => ((n - 1) / 2 - j) * (38 + (gap - 38) * open)
  for (const u of [-300, 300])
    for (const v of [-180, 180]) path(g, [at(u, v, level(n - 1) - 62), at(u, v, level(0) + 52)], "#6897a37a", 2)
  for (let j = n - 1; j >= 0; j--) {
    const live = focus === j,
      z = level(j),
      w = live ? 339 : 326
    plate(0, 0, z, w, 202, 26, live)
    for (let k = 0; k < 13; k++) {
      const u = -262 + 42 * k
      const pins = [at(u, -179, z), at(u, -111, z), at(u * 0.6, -69, z)]
      path(g, pins, live ? "#83ded7" : "#738fa7", 2)
      dot(g, ...pins[0], 3, live ? snow : soft)
      path(g, [at(u, 176, z), at(u, 125, z), at(u * 0.62, 58, z)], live ? "#69c7be" : "#688599", 2)
    }
    plate(0, 0, z + 22, 170, 82, 20, live)
    for (let k = 0; k < 7; k++)
      for (let l = 0; l < 3; l++) {
        const u = k * 43 - 127,
          v = l * 48 - 47
        path(
          g,
          [
            at(u - 16, v - 16, z + 23),
            at(u + 16, v - 16, z + 23),
            at(u + 16, v + 16, z + 23),
            at(u - 16, v + 16, z + 23),
          ],
          live ? "#77e1d6" : "#567288",
          1,
          live ? "#173b46" : "#1a3348",
        )
      }
  }
  for (let j = 0; j < n; j++) {
    const live = focus === j
    const anchor = at(326, -202, level(j))
    const y = 524 + (j - (n - 1) / 2) * Math.min(155, 535 / Math.max(1, n - 1))
    path(g, [anchor, [1110, anchor[1]], [1190, y], [1240, y]], live ? amber : slate, live ? 3 : 2)
    if (live) bead(g, ...anchor, 9)
    else dot(g, ...anchor, 5, soft)
    label(g, labels[j], 1270, y + 13, live ? 44 : 36, live ? snow : soft, 550)
  }
}

export function pipeline(g: Pen, c: Cut, p: number, zoom: number, from: number) {
  const n = c.labels.length,
    dx = Math.min(510, 1510 / Math.max(1, n - 1))
  const x = (i: number) => 960 + dx * (i - (n - 1) / 2)
  const stop = c.focus,
    start = Math.max(0, Math.min(stop, from))
  const pos = start + (stop - start) * ease(p * 1.65)
  const size = Math.min(1.15, dx / 394) * zoom
  const queue = c.view === "queue"
  const y = 535
  for (let k = -3; k <= 3; k++) {
    path(
      g,
      [
        [x(0) - 130, y + k * 11],
        [x(n - 1) + 130, y + k * 11],
      ],
      "#344e62",
      3,
    )
    if (n > 1)
      path(
        g,
        [
          [x(0), y + k * 11],
          [x(pos), y + k * 11],
        ],
        k === 0 ? amber : "#348381",
        k === 0 ? 6 : 2,
      )
  }
  for (let i = 0; i < n; i++) {
    const active = i === stop
    const lift = active ? 36 * ease(p * 2) : 0
    const { at, plate } = bench(g, x(i), y, 0.45 + 0.21 * p, 0.58, size)
    plate(0, 0, 0, 132, 110, 36, false)
    for (let k = 0; k < (queue ? 1 : 3); k++) {
      const level = 32 + (30 + lift / 2) * k + lift / 3
      plate(0, 0, level, 109, 87, 24, active)
      for (let j = 0; j < 6; j++)
        path(g, [at(-83 + j * 31, -56, level), at(-83 + j * 31, 56, level)], active ? "#8ae6de" : "#7392a6", 3)
    }
    const roof = queue ? 32 + lift / 3 : 92 + (lift * 4) / 3
    if (active) {
      glow(g, x(i), at(0, 0, roof)[1], 125)
      bead(g, ...at(0, 0, roof + 8))
    }
    const y2 = y + 160
    path(
      g,
      [
        [x(i), y + 112],
        [x(i), y2],
      ],
      active ? amber : slate,
    )
    label(g, c.labels[i], x(i), y2 + 56, 43, active ? snow : soft, dx - 22, "center")
  }
  if (start < stop && pos < stop - 0.05) bead(g, x(pos), y, 13)
}
