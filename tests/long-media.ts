// Opt-in integration check, using two actual short 30 fps segments on a local
// disk repeatedly to stress the muxer. Does not spend any model credits.
import { copyFile, mkdtemp, rm } from "node:fs/promises"
import { resolve } from "node:path"
import { tmpdir } from "node:os"
import { master, segment } from "../lib/master"
import { duration, captions, media } from "../lib/media"
import type { Entry } from "../lib/chapters"
const cwd = await mkdtemp(tmpdir() + "/codyssey-long-")
const signal = AbortSignal.timeout(1800000)
try {
  const parts: string[] = [],
    subs: string[] = [],
    index: Entry[] = []
  const lengths: number[] = []
  for (let i = 0; i < 2; i++) {
    await copyFile(resolve(process.argv[2 + i]), cwd + "/" + i + ".mkv")
    lengths.push(Math.round((await duration(cwd + "/" + i + ".mkv")) * 30) / 30)
  }
  const count = Number(process.argv[4] ?? "160")
  if (!Number.isInteger(count) || count < 2 || count > 384) throw Error("Specify 2 to 384 passages")
  let start = 0
  for (let i = 0; i < count; i++) {
    const j = i % 2
    const end = start + lengths[j]
    parts.push(segment(j, lengths[j]))
    subs.push(...captions("Timing fixture " + i, start + 0.25, end - 0.3, subs.length))
    index.push({
      start,
      end,
      repository: undefined,
      title: "Test",
      act: "Group " + Math.floor(i / 10),
      narration: "Test",
      path: "fixture.ts",
      line: 1,
      sha: "1".repeat(40),
    })
    start = end
  }
  if (start <= 1800 || start >= 5399)
    throw Error("Select lengths and count totalling more than 30 minutes and less than 5,399 seconds.")
  await master(cwd, index, parts, subs, console.log, signal)
  const probe = JSON.parse(
    await media(
      {
        tool: "ffprobe",
        cwd,
        timeout: 20000,
        args: ["-v", "error", "-show_streams", "-show_chapters", "-of", "json", "film.mp4"],
      },
      signal,
    ),
  )
  console.log(
    "Planned duration",
    start,
    "track lengths",
    probe.streams.map((s: { duration: string }) => s.duration),
  )
  if (probe.chapters.length !== Math.ceil(count / 10) || Math.abs(Number(probe.chapters.at(-1).end_time) - start) > 0.1)
    throw Error("Chapter clock drift")
} finally {
  await rm(cwd, { recursive: true, force: true })
}
