import { esc } from "./frame"
import type { Story } from "./documentary"

// Ink, paper and oxidised copper. Keep the warmest ink for the object in motion.
export const ink = "#101619",
  paper = "#d8d2c0",
  copper = "#cb996c",
  cool = "#77968f",
  mist = "#a3aea6"
export const repeat = (n: number, draw: (i: number) => string) => Array.from({ length: n }, (_, i) => draw(i)).join("")
export const group = (x: number, y: number, content: string, transform = "") =>
  `<g transform="translate(${x} ${y}) ${transform}">${content}</g>`
export const line = (d: string, color = cool, width = 2, fill = "none") =>
  `<path d="${d}" stroke="${color}" stroke-width="${width}" fill="${fill}" stroke-linejoin="round"/>`
export const ring = (x: number, y: number, r: number, c = cool, fill = "none", w = 2) =>
  `<circle cx="${x}" cy="${y}" r="${r}" stroke="${c}" stroke-width="${w}" fill="${fill}"/>`
export function type(x: number, y: number, value: string, px = 34, c = paper, max = 1580, anchor = "start", serif = false) {
  const size = Math.min(px, max / Math.max(1, value.length * (serif ? 0.72 : 0.61)))
  return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-family="DejaVu ${serif ? "Serif" : "Sans Mono"}"
    font-size="${size}" fill="${c}">${esc(value)}</text>`
}
export const defs = `<defs>
<linearGradient id="night" x2="0" y2="1"><stop stop-color="#0d1215"/><stop offset=".61" stop-color="#233234"/>
<stop offset="1" stop-color="#0e1416"/></linearGradient>
<radialGradient id="lamp"><stop stop-color="#ce9062" stop-opacity=".38"/><stop offset="1" stop-color="#bf885a" stop-opacity="0"/></radialGradient>
<pattern id="etch" width="7" height="7" patternUnits="userSpaceOnUse">
<path d="M0 7L7 0" stroke="#a4b2a3" stroke-opacity=".25" stroke-width="1.3"/></pattern>
<pattern id="grain" width="89" height="91" patternUnits="userSpaceOnUse">
${repeat(103, (i) => `<path d="M${(i * 17) % 89} ${(i * i) % 91}h1" stroke="#bcb7a5" opacity=".13"/>`)}</pattern></defs>`
export const halo = (x: number, y: number, r = 150) => ring(x, y, r, "none", "url(#lamp)")
export function guide(kind: Story["guide"], x: number, y: number, t: number, scale = 1) {
  const sway = 3 * Math.sin(t * 6)
  const letter = line("M-45 -29H45V29H-45Z M-45 -29L0 5L45 -29", copper, 3, "#513d2c") + ring(0, 4, 9, copper, "#7c5035")
  const book =
    line("M-44 -28L-32 -36H45V20L36 29H-44Z M-44 -28H36V29 M-29 -28V29", copper, 3, "#493d30") +
    line("M-15 -7H22M-15 4H14", paper)
  const cloak =
    line("M-46 53Q-62 -35 -24 -44Q-9 -77 21 -59Q42 -52 40 -19L58 -8Q50 12 29 14L41 53Z", "#a48460", 3, "#101617") +
    line("M-27 -43Q-37 -85 -6 -60M-37 4Q-11 17 30 3L45 18Q5 32 -40 14Z", copper, 2, "#955e43") +
    ring(23, -27, 4, paper, paper) +
    ring(53, -9, 4, ink, ink) +
    line("M-22 53v8h14M19 53v8h13", copper, 5) +
    group(-25, 27, letter, "scale(.53)") +
    line("M26 20L55 26V7", copper, 3) +
    halo(55, 33, 55) +
    line("M48 23h14v21H48Z", copper, 2, "#d5ad79")
  return group(x, y + sway, kind === "courier" ? cloak : kind === "letter" ? letter : book, `scale(${scale})`)
}
export function hills(t: number) {
  return repeat(4, (j) => {
    const d = repeat(
      54,
      (i) => `L${i * 42 - 120} ${390 + j * 83 + Math.sin(i * 0.31 + j * 3 + t * 0.08) * 61 + Math.sin(i * 0.95) * 14}`,
    )
    return line(
      "M-120 1110" + d + "V1120Z",
      ["#354346", "#303f40", "#243435", "#1c292b"][j],
      1,
      ["#303e40", "#29393c", "#1e3034", "#172427"][j],
    )
  })
}
export function skyline(t: number, focus: number, n: number) {
  const x = n === 1 ? 960 : 200 + (1520 * focus) / Math.max(1, n - 1)
  const city = repeat(47, (i) => {
    const h = 50 + ((i * 173) % 189),
      w = 36 + ((i * 9) % 32)
    return group(
      i * 45 - 70,
      681 - h,
      line(`M0 ${h}V0L${w / 2} -18L${w} 0V${h}`, "#435653", 1, "#152124") +
        repeat(Math.floor(h / 21), (k) => line(`M9 ${12 + 20 * k}h6m9 0h6`, (i + k * 3) % 7 ? "#344345" : "#8e7154", 6)),
    )
  })
  const district = repeat(n, (i) => {
    const h = 175 + ((i * 159) % 120),
      live = i === focus
    return group(
      n === 1 ? 960 : 200 + (1520 * i) / Math.max(1, n - 1),
      698 - h,
      line(`M-98 ${h}V0H98V${h}`, "#536563", 2, "#111c20") +
        line("M-110 0L-49 -68H54L108 0Z", "#697973", 2, "url(#etch)") +
        line("M-22 -67V-113H23V-67M-27 -113L0 -144L27 -113Z", cool, 2, ink) +
        repeat(7, (z) => line(`M${-78 + z * 26} 26v39m0 19v22`, live ? copper : "#3a5151", 9)) +
        line(`M-30 ${h}v-50a30 30 0 0 1 60 0v50`, live ? copper : cool, 2, live ? "#966a48" : ink),
    )
  })
  return (
    halo(1470, 340, 340) +
    ring(1470, 340, 116, "none", "#8d846f") +
    hills(t) +
    city +
    district +
    halo(x, 626, 235) +
    line("M-110 699H2020V1100H-110Z", "#525f59", 4, "#11191b") +
    repeat(14, (i) => group(i * 158 - 124, 806, line("M0 0V-22a70 70 0 0 1 140 0V0", "#3b4947", 4)))
  )
}
