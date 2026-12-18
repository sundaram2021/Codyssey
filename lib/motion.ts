import { writeFile } from "node:fs/promises"
import { esc, frame, raster } from "./frame"
import type { Shot, Snapshot } from "./contracts"

export function timings(s: Shot, speech: number) {
  const narration = s.narration.toLowerCase()
  let prior = 0
  return [0, 1, 2].map((n) => {
    const cue = s.diagram?.steps[n]?.cue.toLowerCase()
    const at = cue ? narration.indexOf(cue) : -1
    const ratio = at < 0 ? n * 0.32 : at / narration.length
    const frac = n === 0 ? 0 : Math.min(n === 1 ? 0.48 : 0.82, Math.max(prior + 0.16, ratio))
    prior = frac
    return Number((0.18 + speech * frac).toFixed(3))
  })
}
function card(n: number, label: string, value: string) {
  const accent = n === 2 ? "#ffb67e" : "#a2d6cb"
  const size = Math.min(35, Math.floor(638 / value.length))
  return raster(`<svg width="560" height="154" xmlns="http://www.w3.org/2000/svg">
 <circle cx="28" cy="77" r="19" fill="#182325" stroke="${accent}" stroke-width="2"/>
 <circle cx="28" cy="77" r="6" fill="${accent}"/>
 <path d="M48 77H76" stroke="${accent}" stroke-width="2"/>
 <rect x="76" y="2" width="462" height="150" rx="16" fill="${n === 2 ? "#332923" : "#202f32"}" stroke="${accent}" stroke-opacity=".55"/>
 <g font-family="DejaVu Sans Mono">
 <text x="104" y="53" font-size="20" fill="${accent}">0${n + 1}  /  ${esc(label.toUpperCase())}</text>
 <text x="104" y="111" font-size="${size}" fill="#fff7eb">${esc(value)}</text>
 </g></svg>`)
}
// Only bounded numeric timing and layout constants enter filter expressions.
export async function motion(
  cwd: string,
  data: Snapshot,
  s: Shot,
  index: number,
  total: number,
  speech: number,
  length: number,
) {
  const file = data.files[s.file]
  const steps = s.diagram?.steps ?? [
    { label: "File", value: file.path.split("/").at(-1)!.slice(-26) },
    { label: "Focus", value: "Line " + s.line },
    { label: "Revision", value: data.sha.slice(0, 8) },
  ]
  const times = timings(s, speech)
  const inputs: string[] = []
  const filters: string[] = []
  await writeFile(cwd + "/frame.png", await frame(data, s, index, total))
  for (const [n, step] of steps.entries()) {
    await writeFile(cwd + "/card" + n + ".png", await card(n, step.label, step.value))
    inputs.push("-loop", "1", "-framerate", "30", "-i", "card" + n + ".png")
    const t = times[n]
    filters.push(`[${n + 2}:v]format=rgba,fade=t=in:st=${t}:d=0.32:alpha=1[c${n}]`)
    const x = `1316+36*pow(max(0,1-(t-${t})/0.48),3)`
    filters.push(
      `${n ? "[v" + n + "]" : "[0:v]"}[c${n}]overlay=x='${x}':y=${348 + n * 196}:enable='gte(t,${t})'[v${n + 1}]`,
    )
  }
  filters.push(`color=c=0xffb487:s=1920x6:r=30[bar]`)
  filters.push(`[v3][bar]overlay=x='-1920+1920*(${index}+min(t/${length},1))/${total}':y=1074[progress]`)
  filters.push(`[progress]fade=in:d=0.22,fade=out:st=${length - 0.3}:d=0.3,format=yuv420p[film]`)
  return [
    ...inputs,
    "-filter_complex_threads",
    "2",
    "-filter_complex",
    filters.join(";"),
    "-map",
    "[film]",
    "-map",
    "1:a",
  ]
}
