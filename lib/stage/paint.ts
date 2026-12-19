import { tint } from "./palette"
import { createCanvas, type SKRSContext2D } from "@napi-rs/canvas"
export type Pen = SKRSContext2D
export type Point = [number, number]
export const snow = "#f1f6f7",
  soft = "#adc0cf",
  amber = "#ffc683",
  ice = "#65e6df",
  slate = "#426078"
export const ease = (f: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, f)))
export function path(
  g: Pen,
  points: Point[],
  color: string,
  w = 2,
  fill?: string | ReturnType<Pen["createLinearGradient"]>,
) {
  g.beginPath()
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  if (fill) {
    g.closePath()
    g.fillStyle = typeof fill === "string" ? tint(g, fill) : fill
    g.fill()
  }
  if (w) {
    g.lineWidth = w
    g.strokeStyle = tint(g, color)
    g.stroke()
  }
}
export function dot(g: Pen, x: number, y: number, r: number, color: string) {
  g.beginPath()
  g.arc(x, y, r, 0, 2 * Math.PI)
  g.fillStyle = tint(g, color)
  g.fill()
}
export function glow(g: Pen, x: number, y: number, r: number, c = ice) {
  const a = g.createRadialGradient(x, y, 0, x, y, r)
  a.addColorStop(0, c + "5c")
  a.addColorStop(0.45, c + "19")
  a.addColorStop(1, c + "00")
  g.fillStyle = a
  g.fillRect(x - r, y - r, 2 * r, 2 * r)
}
export function label(
  g: Pen,
  s: string,
  x: number,
  y: number,
  size: number,
  color = snow,
  width = 1650,
  align: "center" | "left" | "right" = "left",
  face: "mono" | "body" | "bold" = "mono",
) {
  const font = face === "mono" ? "DejaVu Sans Mono" : "DejaVu Sans"
  g.font = (face === "bold" ? "bold " : "") + size + 'px "' + font + '"'
  g.textAlign = align
  g.fillStyle = tint(g, color)
  const clean = s.replace(/[\x00-\x1f]/g, " ")
  const measured = g.measureText(clean).width
  if (measured > width) g.font = (face === "bold" ? "bold " : "") + (size * width) / measured + 'px "' + font + '"'
  g.fillText(clean, x, y)
  return Math.min(width, measured)
}
export function background(paper = false) {
  const b = createCanvas(1920, 1080)
  const g = b.getContext("2d")
  const light = g.createRadialGradient(1020, 470, 50, 960, 490, 1070)
  light.addColorStop(0, paper ? "#fffdf7" : "#193145")
  light.addColorStop(0.65, paper ? "#f5f2e9" : "#0c1c2c")
  light.addColorStop(1, paper ? "#e1ede8" : "#060e19")
  g.fillStyle = light
  g.fillRect(0, 0, 1920, 1080)
  for (let j = 0; j < 19; j++) for (let i = 0; i < 36; i++) dot(g, i * 56 + 9, j * 56 + 7, 1.3, "#5984a035")
  return b
}
export function bead(g: Pen, x: number, y: number, r = 12, c = amber) {
  glow(g, x, y, 68, c)
  dot(g, x, y, r + 5, c + "51")
  dot(g, x, y, r, c)
  dot(g, x - 2, y - 2, r * 0.6, "#fffbe8")
}
