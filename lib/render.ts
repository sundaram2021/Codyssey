import { breakdown } from "./screenplay"
import { mkdir, mkdtemp, rm, writeFile, rename, statfs } from "node:fs/promises"
import { resolve } from "node:path"
import { randomUUID } from "node:crypto"
import { z } from "zod"
import { MAX_SECONDS, shot, snapshot, type Shot, type Log, type Snapshot } from "./contracts"
import { motion } from "./motion"
import { cleanEvidence, checkOutput } from "./policy"
import { captions, duration, media, verify } from "./media"
import { capacity } from "./gate"
export { duration } from "./media"
export const storage = resolve(".films")

export async function render(input: Snapshot, script: Shot[], log: Log, signal: AbortSignal) {
  return capacity.media.run(
    signal,
    async () => {
      const { data, shots } = z
        .strictObject({ data: snapshot, shots: z.array(shot).min(1).max(384) })
        .parse({ data: cleanEvidence(input), shots: script })
      checkOutput(shots)
      await mkdir(storage, { recursive: true })
      const cwd = await mkdtemp(storage + "/render-")
      const id = z.uuid().parse(randomUUID())
      const model = resolve(process.env.PIPER_MODEL || "en_US-lessac-medium.onnx")
      const parts: string[] = [],
        subs: string[] = [],
        scriptLines: string[] = []
      let seconds = 0
      try {
        log("Renderer", "Encoding narration and code scenes")
        for (const [i, s] of shots.entries()) {
          signal.throwIfAborted()
          const disk = await statfs(cwd)
          if (disk.bavail * disk.bsize < 1024 ** 3) throw Error("Insufficient disk")
          const tool = "Renderer"
          log(tool, "Piper · " + s.title)
          await media(
            { tool: "piper", args: ["-m", model, "-f", "voice.wav", "--", s.narration], cwd, timeout: 120000 },
            signal,
          )
          const speech = await duration(cwd + "/voice.wav", signal)
          const length = Math.ceil((speech + 0.7 + (s.production?.direction.hold ?? 0)) * 30) / 30
          if (seconds + length > MAX_SECONDS - 1) throw Error("Film exceeds 90 minutes")
          const layers = await motion(cwd, data, s, i, shots.length, speech, length, signal)
          log(tool, "FFmpeg · " + data.files[s.file].path + "#L" + s.line)
          await media(
            {
              tool: "ffmpeg",
              cwd,
              timeout: 300000,
              args: [
                "-v",
                "error",
                "-y",
                ...layers,
                "-t",
                String(length),
                "-c:v",
                "libx264",
                "-threads",
                "3",
                "-preset",
                "veryfast",
                "-tune",
                "stillimage",
                "-crf",
                "16",
                "-c:a",
                "pcm_s16le",
                i + ".mkv",
              ],
            },
            signal,
          )
          subs.push(...captions(s.narration, seconds + 0.25, seconds + 0.25 + speech, subs.length))
          parts.push("file '" + i + ".mkv'")
          const start = seconds
          seconds += await duration(cwd + "/" + i + ".mkv", signal)
          scriptLines.push(breakdown(data, s, start, speech, seconds, i === 0))
          log(tool, "Rendered · " + Math.round(length) + " seconds", "done")
        }
        log("Renderer", "Assembling captions and mastering audio")
        await writeFile(cwd + "/list.txt", parts.join("\n"))
        await writeFile(cwd + "/voice.srt", subs.join("\n"))
        await media(
          {
            tool: "ffmpeg",
            cwd,
            timeout: 1800000,
            args: [
              "-v",
              "error",
              "-f",
              "concat",
              "-safe",
              "1",
              "-i",
              "list.txt",
              "-i",
              "voice.srt",
              "-map",
              "0:v",
              "-map",
              "0:a",
              "-map",
              "1:s",
              "-c:v",
              "copy",
              "-af",
              "loudnorm=I=-16:TP=-1.5:LRA=9",
              "-ar",
              "48000",
              "-c:a",
              "aac",
              "-b:a",
              "160k",
              "-c:s",
              "mov_text",
              "-metadata:s:s:0",
              "language=eng",
              "-movflags",
              "+faststart",
              "film.mp4",
            ],
          },
          signal,
        )
        log("Renderer", "Decoding master and verifying track timing")
        await verify(cwd, signal)
        signal.throwIfAborted()
        const sidecar = storage + "/" + id + ".txt"
        try {
          if (scriptLines.some(Boolean)) await writeFile(sidecar, scriptLines.join("\n"))
          await rename(cwd + "/film.mp4", storage + "/" + id + ".mp4")
        } catch (error) {
          await rm(sidecar, { force: true })
          throw error
        }
        log("Renderer", "1080p master verified", "done")
        return id
      } finally {
        await rm(cwd, { recursive: true, force: true })
      }
    },
    (n) => log("Renderer", "Waiting for encoder · position " + n),
  )
}
