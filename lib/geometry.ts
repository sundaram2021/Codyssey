// Orthographic projection of a wound torus. Back-facing fibers recede into the dark.
const range = (count: number, draw: (i: number) => string) => Array.from({ length: count }, (_, i) => draw(i)).join("")
const { cos, sin, PI } = Math
const tau = 2 * PI
const point = (x: number, y: number) => x.toFixed(1) + "," + y.toFixed(1)
export function helix(phase: number) {
  return range(110, i => {
    const u = i / 110 * tau
    const path = range(221, j => {
      const a = j / 220 * tau
      const b = u + 3 * a + phase
      const radius = 386 + 148 * cos(b) + 44 * sin(3 * a + phase)
      const z = 163 * sin(b) + 88 * cos(a * 2 + phase)
      const x = radius * cos(a)
      const y = radius * sin(a) * .65 + z * .76
      return (j ? "L" : "M") + point(x * .84 + y * .54, y * .84 - x * .54)
    })
    return `<path d="${path}" stroke="${i % 23 === 0 ? "#ffdcb0" : "url(#fiber)"}" opacity="${.28 + .22 * sin(u) + (i % 7 ? 0 : .32)}"/>`
  })
}
export function dust(seed: number) {
  let state = 91 + seed
  const random = () => (state = state * 16807 % 2147483647) / 2147483647
  return range(820, () => {
    const x = 1920 * random(), y = 1080 * random()
    return `<circle cx="${x}" cy="${y}" r="${random() ** 6 * 1.6 + .4}" opacity="${random() * .55}"/>`
  })
}
export const gradients = `<defs>
 <linearGradient id="fiber" x2=".7" y2="1">
 <stop stop-color="#4588c5"/><stop offset=".33" stop-color="#c2fbff"/>
 <stop offset=".65" stop-color="#437cbe"/><stop offset=".92" stop-color="#f8c893"/><stop offset="1" stop-color="#52749d"/></linearGradient>
 <radialGradient id="deep" cx=".72" cy=".42" r=".72">
 <stop stop-color="#122f4c"/><stop offset=".46" stop-color="#0a192b"/><stop offset="1" stop-color="#04080f"/></radialGradient>
 <linearGradient id="metal" x2=".8" y2=".6"><stop stop-color="#447599"/><stop offset=".43" stop-color="#12314c"/><stop offset="1" stop-color="#071121"/></linearGradient>
 <linearGradient id="light"><stop stop-color="#7ad9ff" stop-opacity=".22"/><stop offset="1" stop-color="#599acf" stop-opacity="0"/></linearGradient>
 <radialGradient id="glow"><stop stop-color="#fff7de"/><stop offset=".1" stop-color="#ffc687" stop-opacity=".8"/><stop offset="1" stop-color="#ff901a" stop-opacity="0"/></radialGradient>
 </defs>`

export function beacon(x: number, y: number) {
  return `<g transform="translate(${x} ${y})"><circle r="65" fill="url(#glow)" opacity=".65"/>
    <circle r="16" fill="none" stroke="#f6c897"/><circle r="7" fill="#fff2cf"/></g>`
}
export function plate(y: number, live: boolean, layer: number) {
  const outline = "M-386 0L0 -150L386 0L0 150Z"
  const traces = range(14, i => {
    const x = 12 + i * 11, d = (layer * 17 + i * 9) % 72
    return `<path d="M${x} 0v${d}l28 28v${152 - d}" stroke-width="1.5"/><circle cx="${x}" cy="${d}" r="2"/>`
  })
  return `<g transform="translate(1340 ${y})">
   <path d="M-386 0v22L0 172L386 22V0" fill="#071a2c" stroke="#5086a4"/>
   <path d="${outline}" fill="url(#metal)" stroke="${live ? "#ffddb0" : "#7acdf6"}" stroke-width="2"/>
   <g transform="matrix(1 .39 -1 .39 0 -140)" stroke="${live ? "#ffe2b0" : "#7dcaff"}" opacity="${live ? .94 : .35}">
   ${traces}<g transform="translate(360 360) rotate(180)">${traces}</g>
   <rect x="115" y="115" width="130" height="130" fill="#06182c" stroke-width="6" stroke-dasharray="3 4"/>
   <rect x="127" y="127" width="106" height="106" fill="url(#metal)"/></g>
   ${live ? beacon(0, 0) : ""}</g>`
}
