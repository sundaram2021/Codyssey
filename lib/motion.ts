import { rm } from "node:fs/promises"
import sharp from "sharp"
import { art, cutsFor } from "./cinema"
import { positions } from "./documentary"
import type { Shot, Snapshot } from "./contracts"
import { score } from "./audio"

export function timings(s: Shot, speech: number) {
  if (s.production) return positions(s.narration, s.production.cuts).map((p) => 0.25 + p * speech)
  let previous = 0
  return cutsFor(s).map(({ cue }, i) => {
    const n = s.narration.indexOf(cue)
    const p = n < 0 ? i * 0.32 : n / s.narration.length
    previous = i === 0 ? 0 : Math.min(i === 1 ? 0.48 : 0.82, Math.max(previous + 0.16, p))
    return 0.18 + speech * previous
  })
}
export async function motion(
  cwd: string,
  data: Snapshot,
  s: Shot,
  index: number,
  total: number,
  speech: number,
  length: number,
  signal?: AbortSignal,
) {
  const cuts = cutsFor(s),
    times = timings(s, speech)
  const rate = 5,
    count = Math.ceil(length * rate) + 1
  const file = (n: number) => cwd + "/exposure" + n + ".jpg"
  let stage = 0
  for (let i = 0; i < count; i++) {
    signal?.throwIfAborted()
    const t = i / rate
    while (stage + 1 < times.length && times[stage + 1] <= t) stage++
    const start = stage ? times[stage] : 0
    const span = (times[stage + 1] ?? length) - start
    const fraction = Math.min(1, Math.max(0, (t - start) / Math.max(0.001, span)))
    const p = 0.5 - 0.5 * Math.cos(fraction * Math.PI)
    const svg = art(data, s, stage, index, p, cuts)
    await sharp(Buffer.from(svg)).jpeg({ quality: 95, chromaSubsampling: "4:4:4" }).toFile(file(i))
  }
  await rm(file(count), { force: true }) // End the sequence even when the preceding shot ran longer.
  await score(cwd, s, speech, length, index, times)
  const intro = index === 0 ? "fade=in:d=0.45," : ""
  const end = index === total - 1 ? `fade=out:st=${length - 0.36}:d=0.36,` : ""
  const filter =
    `[0:v]framerate=fps=30:scene=8,${intro}${end}format=yuv420p[film];` +
    "[1:a]aresample=48000,adelay=250:all=1,apad[vo];[2:a]aresample=48000[bed];" +
    "[vo][bed]amix=inputs=2:duration=shortest:normalize=0[mix]"
  return [
    "-framerate",
    String(rate),
    "-start_number",
    "0",
    "-i",
    "exposure%d.jpg",
    "-i",
    "voice.wav",
    "-i",
    "score.wav",
    "-filter_complex_threads",
    "2",
    "-filter_complex",
    filter,
    "-map",
    "[film]",
    "-map",
    "[mix]",
  ]
}
