import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { mkdir, mkdtemp, rm, writeFile, rename } from "node:fs/promises"
import { resolve } from "node:path"
import { randomUUID } from "node:crypto"
import { MAX_SECONDS, type Shot, type Log, type Snapshot } from "./contracts"
import { frame } from "./frame"

const run = promisify(execFile)
export const storage = resolve(".films")
export async function duration(path: string) {
  const { stdout } = await run("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "csv=p=0",
    path,
  ])
  const seconds = Number(stdout)
  if (!Number.isFinite(seconds) || seconds <= 0) throw Error("Invalid media")
  return seconds
}
export async function render(data: Snapshot, shots: Shot[], log: Log, signal: AbortSignal) {
  await mkdir(storage, { recursive: true })
  const cwd = await mkdtemp(storage + "/render-")
  const id = randomUUID()
  const model = resolve(process.env.PIPER_MODEL || "en_US-lessac-medium.onnx")
  const parts: string[] = []
  let seconds = 0
  try {
    for (const [i, s] of shots.entries()) {
      signal.throwIfAborted()
      const tool = "Scene " + (i + 1) + " / " + shots.length
      log(tool, "Piper · " + s.title)
      await run(
        process.env.PYTHON || "python3",
        ["-m", "piper", "-m", model, "-f", "voice.wav", "--", s.narration],
        { cwd, signal, timeout: 120000 },
      )
      const length = (await duration(cwd + "/voice.wav")) + 0.6
      if (seconds + length > MAX_SECONDS - 1) {
        log(tool, "Duration limit reached before this scene", "done")
        break
      }
      await writeFile(cwd + "/frame.png", await frame(data, s, i, shots.length))
      const motion =
        "scale=2112:-1,zoompan=z='1+0.018*on/" +
        Math.ceil(length * 24) +
        "':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s=1920x1080:fps=24,fade=in:d=0.3,fade=out:st=" +
        (length - 0.35) +
        ":d=0.35,format=yuv420p"
      log(tool, "FFmpeg · " + data.files[s.file].path + "#L" + s.line)
      await run(
        "ffmpeg",
        [
          "-v",
          "error",
          "-y",
          "-loop",
          "1",
          "-framerate",
          "24",
          "-i",
          "frame.png",
          "-i",
          "voice.wav",
          "-vf",
          motion,
          "-af",
          "apad",
          "-t",
          String(length),
          "-c:v",
          "libx264",
          "-threads",
          "4",
          "-preset",
          "veryfast",
          "-crf",
          "18",
          "-c:a",
          "aac",
          "-ar",
          "48000",
          i + ".mp4",
        ],
        { cwd, signal },
      )
      parts.push("file '" + i + ".mp4'")
      seconds += await duration(cwd + "/" + i + ".mp4")
      log(tool, "Rendered · " + Math.round(length) + " seconds", "done")
    }
    log("FFmpeg", "Joining " + parts.length + " scenes")
    await writeFile(cwd + "/list.txt", parts.join("\n"))
    await run(
      "ffmpeg",
      [
        "-v",
        "error",
        "-f",
        "concat",
        "-safe",
        "1",
        "-i",
        "list.txt",
        "-c",
        "copy",
        "-movflags",
        "+faststart",
        "film.mp4",
      ],
      { cwd, signal },
    )
    if ((await duration(cwd + "/film.mp4")) > MAX_SECONDS) throw Error("Duration exceeds 90 minutes")
    await rename(cwd + "/film.mp4", storage + "/" + id + ".mp4")
    log("FFmpeg", "1080p master ready", "done")
    return id
  } finally {
    await rm(cwd, { recursive: true, force: true })
  }
}
