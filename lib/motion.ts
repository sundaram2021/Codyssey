import { gradients } from "./geometry"
import { art } from "./cinema"
import { writeFile } from "node:fs/promises"
import { raster } from "./frame"
import type { Shot, Snapshot } from "./contracts"

export function timings(s: Shot, speech: number) {
  const narration = s.narration
  let prior = 0
  return [0, 1, 2].map((n) => {
    const cue = s.diagram?.steps[n]?.cue
    const at = cue ? narration.indexOf(cue) : -1
    const ratio = at < 0 ? n * 0.32 : at / narration.length
    const frac = n === 0 ? 0 : Math.min(n === 1 ? 0.48 : 0.82, Math.max(prior + 0.16, ratio))
    prior = frac
    return Number((0.18 + speech * frac).toFixed(3))
  })
}

// All filenames and expressions come from the renderer. Model text is escaped in SVG only.
export async function motion(
  cwd: string, data: Snapshot, s: Shot, index: number, total: number, speech: number, length: number,
) {
  const times = timings(s, speech)
  const view = s.visual ?? s.diagram?.kind ?? "source"
  const filters: string[] = [], inputs: string[] = []
  let layer = "0:v"
  const still = async (name: string, svg: string) => {
    await writeFile(cwd + "/" + name, await raster(svg))
    inputs.push("-loop", "1", "-framerate", "30", "-i", name)
  }
  if (view === "opening") {
    // Interpolate geometry independently of the type. Never transform source code.
    const count = Math.min(48, Math.ceil(length * 5))
    for (let i = 0; i < count; i++) {
      const stage = times.slice(1).filter(t => t <= i * length / count).length
      const svg = art(data, s, stage, index, i / count * 1.5)
      await writeFile(cwd + "/intro" + i + ".png", await raster(svg))
    }
    inputs.push("-framerate", String(count / length), "-start_number", "0", "-i", "intro%d.png")
    filters.push("[0:v]tpad=stop_mode=clone:stop_duration=1,framerate=fps=30[opener]")
    layer = "opener"
  } else {
    await still("frame.png", art(data,s,0,index))
    if (view !== "source" && s.diagram) {
      for (const n of [1,2]) {
        await still("stage" + n + ".png", art(data,s,n,index))
        filters.push(`[${n+1}:v]format=rgba,fade=in:st=${times[n]}:d=0.35:alpha=1[c${n}]`)
        filters.push(`[${layer}][c${n}]overlay=0:0[v${n}]`)
        layer = "v" + n
      }
      const progress = (n: number) => `clip((t-${times[n]}+0.65)/0.76,0,1)`
      const move = `(${progress(1)}+${progress(2)})`
      const x = view === "architecture" ? "1340" : "325+635*" + move
      const y = view === "architecture" ? "340+209*" + move : "560"
      if (view !== "fork") {
        await still("spark.png",`<svg width="140" height="140" xmlns="http://www.w3.org/2000/svg">
          ${gradients}<circle cx="70" cy="70" r="70" fill="url(#glow)"/></svg>`)
        filters.push(`[${layer}][4:v]overlay=x='${x}-70':y='${y}-70'[signal]`)
        layer = "signal"
      }
    }
  }
  inputs.splice(inputs.indexOf("-i") + 2, 0, "-i", "voice.wav")
  const fade = index === 0 ? "fade=in:d=0.45," : ""
  const end = index === total-1 ? `fade=out:st=${length-.4}:d=0.4,` : ""
  filters.push(`[${layer}]${fade}${end}format=yuv420p[film]`)
  return [...inputs,"-filter_complex_threads","2","-filter_complex",filters.join(";"),"-map","[film]","-map","1:a"]
}
