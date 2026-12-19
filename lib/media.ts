import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { z } from "zod"
import { MAX_SECONDS } from "./contracts"
const run = promisify(execFile)
const invoke = z.strictObject({
  tool: z.enum(["ffmpeg", "ffprobe", "piper", "voice"]),
  args: z.array(z.string().max(5000)).min(1).max(90),
  cwd: z.string().min(1),
  timeout: z.int().positive().max(7200000),
})
export async function media(input: z.input<typeof invoke>, signal: AbortSignal) {
  const { tool, args, cwd, timeout } = invoke.parse(input)
  signal.throwIfAborted()
  const exe = tool === "voice" || tool === "piper" ? process.env.PYTHON || "python3" : tool
  const out = await run(exe, tool === "piper" ? ["-m", "piper", ...args] : args, {
    cwd,
    signal,
    timeout,
    killSignal: "SIGKILL",
  })
  return z.object({ stdout: z.string(), stderr: z.string() }).parse(out).stdout
}
export async function duration(path: string, signal = new AbortController().signal) {
  const stdout = await media(
    {
      tool: "ffprobe",
      cwd: process.cwd(),
      timeout: 20000,
      args: ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path],
    },
    signal,
  )
  return z.coerce.number().positive().parse(stdout.trim())
}
export async function verify(cwd: string, signal: AbortSignal) {
  const stdout = await media(
    {
      tool: "ffprobe",
      cwd,
      timeout: 30000,
      args: ["-v", "error", "-show_streams", "-show_format", "-of", "json", "film.mp4"],
    },
    signal,
  )
  const probe = z
    .object({
      format: z.object({ duration: z.coerce.number().positive().max(MAX_SECONDS) }),
      streams: z.array(
        z.object({
          codec_name: z.string(),
          duration: z.coerce.number().positive().optional(),
          width: z.number().optional(),
          height: z.number().optional(),
        }),
      ),
    })
    .parse(JSON.parse(stdout))
  const video = probe.streams.find((s) => s.codec_name === "h264" && s.width === 1920 && s.height === 1080)
  const audio = probe.streams.find((s) => s.codec_name === "aac")
  if (!probe.streams.some((s) => s.codec_name === "mov_text")) throw Error("Missing captions")
  if (!video?.duration || !audio?.duration || Math.abs(video.duration - audio.duration) > 0.15)
    throw Error("Track verification failed")
  await media(
    {
      tool: "ffmpeg",
      cwd,
      timeout: 1800000,
      args: ["-v", "error", "-xerror", "-i", "film.mp4", "-f", "null", "-"],
    },
    signal,
  )
}
export function captions(text: string, start: number, end: number, offset: number, starts?: number[]) {
  // Fit whole phrases to the speech clock. Minimize orphan words and
  // mid-clause breaks without showing the answer alongside a question.
  const tokens = text.trim().split(/\s+/)
  const next: number[] = []
  const costs = Array<number>(tokens.length + 1).fill(0)
  for (let i = tokens.length - 1; i >= 0; i--) {
    costs[i] = Infinity
    let width = 0
    for (let j = i; j < tokens.length; j++) {
      width += tokens[j].length + Number(j > i)
      if (width > 48 && j > i) break
      const last = j === tokens.length - 1
      const punctuation = /[.!?]$/.test(tokens[j])
      const penalty = last || punctuation ? 0 : /[,;:]$/.test(tokens[j]) ? 2 : 6
      const short = starts && (starts[j + 1] ?? end - start) - starts[i] < 0.85
      const cost = costs[j + 1] + penalty + 3 + ((width - 34) / 14) ** 2 + (short ? 8 : 0)
      if (cost < costs[i]) {
        costs[i] = cost
        next[i] = j + 1
      }
      if (/\?$/.test(tokens[j]) || (starts && starts[j + 1] - starts[j] > 1.2 && punctuation)) break
    }
  }
  const lines: string[] = []
  for (let i = 0; i < tokens.length; i = next[i]) lines.push(tokens.slice(i, next[i]).join(" "))
  function time(n: number) {
    return new Date(Math.round(1000 * n)).toISOString().slice(11, 23).replace(".", ",")
  }
  let elapsed = 0
  let index = 0
  const length = lines.join(" ").length + 1
  return lines.map((line, i) => {
    const a = start + (starts?.[index] ?? ((end - start) * elapsed) / length)
    index += line.split(" ").length
    elapsed += line.length + 1
    return [
      offset + i + 1,
      time(a) + " --> " + time(start + (starts?.[index] ?? ((end - start) * elapsed) / length)),
      line,
      "",
    ].join("\n")
  })
}
