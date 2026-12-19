import { continuousShots } from "./pacing"
import { breakdown } from "./screenplay"
import { mkdir, mkdtemp, rm, writeFile, rename, statfs } from "node:fs/promises"
import { resolve } from "node:path"
import { randomUUID } from "node:crypto"
import { z } from "zod"
import { MAX_SECONDS, shot, snapshot, type Shot, type Log, type Snapshot } from "./contracts"
import { encoder } from "./motion"
import { record } from "./voice"
import { entry, type Entry } from "./chapters"
import { cleanEvidence, checkOutput } from "./policy"
import { master, segment } from "./master"
import { captions } from "./media"
import { capacity } from "./gate"
export { duration } from "./media"
export const storage = resolve(".films")

export async function render(
  input: Snapshot,
  script: Shot[],
  log: Log,
  signal: AbortSignal,
  repository?: string,
  target?: number,
) {
  return capacity.media.run(
    signal,
    async () => {
      const { data, shots: approved } = z
        .strictObject({ data: snapshot, shots: z.array(shot).min(1).max(384) })
        .parse({ data: cleanEvidence(input), shots: script })
      checkOutput(approved)
      const shots = continuousShots(approved)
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
        const takes = await record(cwd, shots, signal, target)
        const encode = encoder(cwd, data, shots, signal, takes)
        const secondsPlanned = Math.round(takes.reduce((sum, t) => sum + t.length, 0))
        log("Voice", "Measured " + secondsPlanned + " seconds across " + shots.length + " passages", "done")
        for (const [i, s] of shots.entries()) {
          signal.throwIfAborted()
          const disk = await statfs(cwd)
          if (disk.bavail * disk.bsize < 1024 ** 3) throw Error("Insufficient disk")
          const tool = "Renderer"
          const { speech, length, starts } = takes[i]
          if (seconds + length > MAX_SECONDS) throw Error("Film exceeds 90 minutes")
          log(tool, "Encoding " + (i + 1) + " of " + shots.length + " · " + s.title)
          await encode(i, takes[i])
          subs.push(...captions(s.narration, seconds + 0.25, seconds + 0.25 + speech, subs.length, starts))
          parts.push(segment(i, length))
          const start = seconds
          seconds += length
          index.push(entry(data, s, start, seconds, repository))
          scriptLines.push(breakdown(data, s, start, speech, seconds, i === 0, starts))
          log(tool, "Rendered · " + Math.round(length) + " seconds", "done")
        }
        log("Renderer", "Assembling captions and mastering audio")
        await master(cwd, index, parts, subs, log, signal)
        signal.throwIfAborted()
        const poster = storage + "/" + id + ".jpg"
        const manifest = storage + "/" + id + ".json"
        const vtt = storage + "/" + id + ".vtt"
        const sidecar = storage + "/" + id + ".txt"
        try {
          await rename(cwd + "/poster.jpg", poster)
          await writeFile(manifest, JSON.stringify(index))
          await writeFile(vtt, "WEBVTT\n\n" + subs.join("\n").replace(/(\d\d:\d\d:\d\d),(\d{3})/g, "$1.$2"))
          if (scriptLines.some(Boolean)) await writeFile(sidecar, scriptLines.join("\n"))
          await rename(cwd + "/film.mp4", storage + "/" + id + ".mp4")
        } catch (error) {
          await rm(poster, { force: true })
          await rm(vtt, { force: true })
          await rm(manifest, { force: true })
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
