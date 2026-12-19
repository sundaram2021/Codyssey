import { readFile, writeFile } from "node:fs/promises"
import type { Shot } from "./contracts"
import type { Take } from "./voice"

// Match only the exact sentence breaks recorded by narrate.py. The start
// of the next sentence is measured, even if internal words were interpolated.
export function breathPlan(shots: Shot[], takes: Take[], target?: number) {
  if (!target || target > 5399) return
  const spoken = takes.reduce((n, t) => n + t.speech, 0)
  const budget = target - shots.reduce((n, s) => n + 0.7 + (s.production?.direction.hold ?? 0), 0)
  const gap = budget * 0.89 - spoken
  if (gap <= 0 || gap > target * 0.045) return
  const breaks = shots.map(({ narration }) => {
    const rows = narration.trim().split(/(?<=[.!?])\s+(?=[A-Z0-9])/)
    let index = 0
    return rows.slice(0, -1).map((row) => {
      index += row.split(/\s+/).length
      return { index, limit: row.endsWith("?") ? 0.28 : 0.18 }
    })
  })
  const room = breaks.flat().reduce((n, point) => n + point.limit, 0)
  if (room <= 0) return
  // The scheduler can spend a small remainder on existing reading holds.
  const share = Math.min(1, gap / room)
  return breaks.map((points) => points.map(({ index, limit }) => ({ index, seconds: limit * share })))
}

// Input is the Python wave writer's mono 16-bit PCM. Insert only at a
// boundary with an existing pause. Move subtitles and cuts by identical samples.
export function spacePCM(wav: Buffer, take: Take, breaks: { index: number; seconds: number }[]) {
  if (
    wav.toString("ascii", 0, 4) !== "RIFF" ||
    wav.toString("ascii", 36, 40) !== "data" ||
    wav.readUInt16LE(20) !== 1 ||
    wav.readUInt16LE(22) !== 1 ||
    wav.readUInt16LE(34) !== 16 ||
    wav.readUInt32LE(40) !== wav.length - 44
  )
    throw Error("Unexpected narration format")
  const rate = wav.readUInt32LE(24)
  const parts: Buffer[] = [Buffer.from(wav.subarray(0, 44))]
  const starts = [...take.starts]
  let cursor = 44,
    added = 0
  for (const { index, seconds } of breaks) {
    const offset = 44 + 2 * Math.round(rate * take.starts[index])
    if (!Number.isFinite(offset) || offset <= cursor || offset >= wav.length) throw Error("Invalid speech clock")
    const frames = Math.ceil(seconds * rate)
    parts.push(wav.subarray(cursor, offset), Buffer.alloc(frames * 2))
    cursor = offset
    added += frames
    for (let j = index; j < starts.length; j++) starts[j] += frames / rate
  }
  parts.push(wav.subarray(cursor))
  const audio = Buffer.concat(parts)
  audio.writeUInt32LE(audio.length - 8, 4)
  audio.writeUInt32LE(audio.length - 44, 40)
  return { audio, timing: { starts, speech: take.speech + added / rate } }
}

export async function spaceSentences(cwd: string, shots: Shot[], takes: Take[], target?: number) {
  const plan = breathPlan(shots, takes, target)
  if (!plan) return takes
  const result = [...takes]
  for (const [i, points] of plan.entries()) {
    if (!points.length) continue
    const path = cwd + "/" + i + ".wav"
    const { audio, timing } = spacePCM(await readFile(path), takes[i], points)
    await writeFile(path, audio)
    result[i] = timing
  }
  return result
}
