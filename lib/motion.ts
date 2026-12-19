import { cutLighting } from "./stage/palette"
import { createCanvas } from "@napi-rs/canvas"
import { writeFile } from "node:fs/promises"
import { spawn } from "node:child_process"
import { cutsFor } from "./cinema"
import { positions } from "./documentary"
import type { Shot, Snapshot } from "./contracts"
import { score } from "./audio"
import { studio } from "./stage"
import { wordClock, type Recording } from "./voice"

export function timings(s: Shot, speech: number, starts?: number[]) {
  if (s.production)
    return positions(s.narration, s.production.cuts).map(
      (p, i) => 0.25 + (starts ? wordClock(s.narration, starts, Math.round(p * s.narration.length)) : p * speech),
    )
  let previous = 0
  return cutsFor(s).map(({ cue }, i) => {
    const n = s.narration.indexOf(cue)
    const p = n < 0 ? i * 0.32 : n / s.narration.length
    previous = i === 0 ? 0 : Math.min(i === 1 ? 0.48 : 0.82, Math.max(previous + 0.16, p))
    return 0.18 + speech * previous
  })
}

// One canvas per job, a bounded stream per passage. No lossy JPEG intermediates
// or frame interpolation across cuts. FFmpeg never receives model filter text.
export function encoder(cwd: string, data: Snapshot, shots: Shot[], signal: AbortSignal, takes: Recording[]) {
  const paint = studio(shots.map(cutsFor))
  const clocks = shots.map((s, i) => timings(s, takes[i].speech, takes[i].starts))
  const light = cutLighting(shots, takes, clocks)
  const last = createCanvas(1920, 1080)
  const previous = last.getContext("2d")
  return async (index: number, take: Recording) => {
    const { speech, length, frames, speed } = take
    const s = shots[index],
      cuts = cutsFor(s),
      times = clocks[index]
    const draw = paint(data, s, cuts, shots[index - 1]?.production?.cuts.at(-1), light[index])
    if (!index) await writeFile(cwd + "/poster.jpg", draw(0, 0.82).toBuffer("image/jpeg", 89))
    await score(cwd, s, speech, length, index, times)
    const intro = index === 0 ? "fade=in:d=0.3," : ""
    const end = index === shots.length - 1 ? "fade=out:st=" + (length - 0.36) + ":d=0.36," : ""
    const filter =
      "[0:v]" +
      intro +
      end +
      "format=yuv420p[film];" +
      "[1:a]aresample=48000," +
      (speed !== 1 ? "atempo=" + speed + "," : "") +
      "adelay=250:all=1,apad[vo];" +
      "[2:a]aresample=48000[bed];[vo][bed]amix=inputs=2:duration=shortest:normalize=0[mix]"
    const args = [
      "-v",
      "error",
      "-y",
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgba",
      "-s",
      "1920x1080",
      "-r",
      "30",
      "-i",
      "pipe:0",
      "-i",
      index + ".wav",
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
      "-t",
      String(length),
      "-c:v",
      "libx264",
      "-threads",
      "4",
      "-preset",
      "veryfast",
      "-crf",
      "16",
      "-c:a",
      "pcm_s16le",
      index + ".mkv",
    ]
    signal.throwIfAborted()
    const child = spawn("ffmpeg", args, {
      cwd,
      signal,
      timeout: 900000,
      killSignal: "SIGKILL",
      stdio: ["pipe", "ignore", "ignore"],
    })
    const done = new Promise<void>((ok, fail) => {
      child.once("error", fail)
      child.stdin.on("error", fail)
      child.once("close", (code) => (code === 0 ? ok() : fail(Error("Video encoder stopped"))))
    })
    async function pixels() {
      let stage = 0
      for (let i = 0; i < frames; i++) {
        signal.throwIfAborted()
        const t = i / 30
        while (stage + 1 < times.length && times[stage + 1] <= t) stage++
        const start = stage ? times[stage] : 0
        const span = (times[stage + 1] ?? length) - start
        const pic = draw(stage, (t - start) / Math.max(0.001, span))
        if (index && light[index][0] !== light[index - 1].at(-1) && i < 8) {
          const ctx = pic.getContext("2d")
          ctx.save()
          ctx.globalAlpha = 1 - (i + 1) / 8
          ctx.drawImage(last, 0, 0)
          ctx.restore()
        }
        if (i === frames - 1 && light[index].at(-1) !== light[index + 1]?.[0]) previous.drawImage(pic, 0, 0)
        // The canvas owns this 8 MB RGBA buffer. Wait for the pipe to finish
        // using it before drawing again, avoiding a 15 GB copy per minute.
        await new Promise<void>((resolve, reject) => {
          child.stdin.write(pic.data(), (error) => (error ? reject(error) : resolve()))
        })
      }
      child.stdin.end()
    }
    try {
      await Promise.all([pixels(), done])
    } finally {
      if (child.exitCode === null && !child.killed) child.kill("SIGKILL")
    }
  }
}
