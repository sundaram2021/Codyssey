import { breakdown } from "./screenplay"
import { mkdir, mkdtemp, rm, writeFile, rename, statfs } from "node:fs/promises"
import { resolve } from "node:path"
import { randomUUID } from "node:crypto"
import { z } from "zod"
import { MAX_SECONDS, shot, snapshot, type Shot, type Log, type Snapshot } from "./contracts"
import { encoder } from "./motion"
import { record } from "./voice"
import { chapters, entry, type Entry } from "./chapters"
import { cleanEvidence, checkOutput } from "./policy"
import { captions, duration, media, verify } from "./media"
import { capacity } from "./gate"
export { duration } from "./media"
export const storage = resolve(".films")

export async function render(input: Snapshot, script: Shot[], log: Log, signal: AbortSignal, repository?: string) {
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
      const index: Entry[] = []
      const parts: string[] = [],
        subs: string[] = [],
        scriptLines: string[] = []
      let seconds = 0
      try {
        log("Renderer", "Recording narration and measuring speech")
        const takes=await record(cwd,shots,signal)
        const encode=encoder(cwd,data,shots,signal)
        for (const [i, s] of shots.entries()) {
          signal.throwIfAborted()
          const disk = await statfs(cwd)
          if (disk.bavail * disk.bsize < 1024 ** 3) throw Error("Insufficient disk")
          const tool = "Renderer"
          const {speech,length,starts}=takes[i]
          if (seconds + length > MAX_SECONDS) throw Error("Film exceeds 90 minutes")
          log(tool, "Encoding " + (i+1) + " of " + shots.length + " · " + s.title)
          await encode(i,takes[i])
          subs.push(...captions(s.narration, seconds + 0.25, seconds + 0.25 + speech, subs.length, starts))
          parts.push("file '" + i + ".mkv'")
          const start = seconds
          seconds += length
          index.push(entry(data,s,start,seconds,repository))
          scriptLines.push(breakdown(data, s, start, speech, seconds, i === 0, starts))
          log(tool, "Rendered · " + Math.round(length) + " seconds", "done")
        }
        log("Renderer", "Assembling captions and mastering audio")
        await writeFile(cwd + "/chapters.txt", chapters(index))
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
              "-f","ffmetadata","-i","chapters.txt","-map_chapters","2",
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
        const manifest = storage + "/" + id + ".json"
        const sidecar = storage + "/" + id + ".txt"
        try {
          await writeFile(manifest,JSON.stringify(index))
          if (scriptLines.some(Boolean)) await writeFile(sidecar, scriptLines.join("\n"))
          await rename(cwd + "/film.mp4", storage + "/" + id + ".mp4")
        } catch (error) {
          await rm(manifest,{force:true})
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
