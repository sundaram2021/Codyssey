import { writeFile } from "node:fs/promises"
import { media, verify } from "./media"
import { chapters, type Entry } from "./chapters"
import type { Log } from "./contracts"

// Override Matroska's millisecond-rounded duration on every demux boundary.
// A fraction of a millisecond per join is visible across hundreds of passages.
export function segment(i: number, length: number) {
  return "file '" + i + ".mkv'\nduration " + length.toFixed(6)
}

export async function master(
  cwd: string,
  index: Entry[],
  parts: string[],
  subs: string[],
  log: Log,
  signal: AbortSignal,
) {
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
        "-f",
        "ffmetadata",
        "-i",
        "chapters.txt",
        "-map_chapters",
        "2",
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
}
