import { spaceSentences } from "./breath"
import { resolve } from "node:path"
import { readFile, writeFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { z } from "zod"
import { MAX_SECONDS, type Shot } from "./contracts"
import { media } from "./media"

export function voiceModel() {
  if (process.env.PIPER_MODEL) return resolve(process.env.PIPER_MODEL)
  return resolve(existsSync(".voices/timed.onnx") ? ".voices" : "en_US-lessac-medium.onnx")
}
const take = z.strictObject({
  speech: z.number().positive(),
  starts: z.array(z.number().nonnegative()).min(1),
})
export type Take = z.infer<typeof take>
// Accept explicit durations without treating a repository name or an upper bound as a target.
export function requestedLength(message: string) {
  const clean = message.replace(/(?:https?:\/\/)?github\.com\/\S+/gi, "")
  const match = clean.match(
    /\b(\d{1,2}(?:\.\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|sixty|ninety)[ -]*(?:minutes?|mins?)\b/i,
  )
  if (!match || /(?:under|at most|up to|less than|longer than|maximum of)\s*$/i.test(clean.slice(0, match.index)))
    return
  const values: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
    seven: 7,
    eight: 8,
    nine: 9,
    ten: 10,
    fifteen: 15,
    twenty: 20,
    thirty: 30,
    sixty: 60,
    ninety: 90,
  }
  const minutes = values[match[1].toLowerCase()] ?? Number(match[1])
  if (minutes > 0 && minutes <= 90) return Math.round(minutes * 60)
}

export function schedule(shots: Shot[], recordings: Take[], target?: number) {
  const pauses = shots.map((s) => 0.7 + (s.production?.direction.hold ?? 0))
  const room = MAX_SECONDS - 1 - pauses.reduce((a, b) => a + b, 0) - shots.length / 30
  const speechTotal = recordings.reduce((sum, t) => sum + t.speech, 0)
  const available = target && target <= MAX_SECONDS - 1 ? target - pauses.reduce((a, b) => a + b, 0) : 0
  let ideal = available > 0 ? speechTotal / available : 0
  // A close miss can use a reading beat on a question or a source close-up.
  // Never fill a large shortfall with silence or spread it over unrelated shots.
  if (ideal > 0 && ideal < 0.89) {
    const spare = available - speechTotal / 0.89
    const capacity = shots.map((s, i) => {
      const source = s.production?.cuts.at(-1)?.view
      const room = Math.max(0, 3.7 - pauses[i])
      return Math.min(
        room,
        s.narration.endsWith("?") ? 0.8 : source === "source" || source === "terminal" ? 0.55 : 0.24,
      )
    })
    const space = capacity.reduce((a, b) => a + b, 0)
    if (spare <= space && space > 0) {
      for (const [i, extra] of capacity.entries()) pauses[i] += (spare * extra) / space
      ideal = 0.89
    }
  }
  const fit = ideal >= 0.89 && ideal <= 1.14
  const speed = fit ? ideal : Math.max(1, speechTotal / room)
  let elapsed = 0,
    previous = 0
  // A modest tempo correction preserves pitch. Refuse to rush a severely overlong script.
  if (speed > 1.14) throw Error("Film exceeds 90 minutes")
  return recordings.map((take, i) => {
    if (
      take.starts.length !== shots[i].narration.split(/\s+/).length ||
      take.starts.some((v, k) => v >= take.speech || (k > 0 && v <= take.starts[k - 1]))
    )
      throw Error("Invalid speech clock")
    const speech = take.speech / speed
    elapsed += (speech + pauses[i]) * 30
    const frames = fit ? Math.round(elapsed) - previous : Math.ceil((speech + pauses[i]) * 30)
    previous += frames
    return { speech, starts: take.starts.map((t) => t / speed), speed, frames, length: frames / 30 }
  })
}
export type Recording = ReturnType<typeof schedule>[number]

export async function record(cwd: string, shots: Shot[], signal: AbortSignal, target?: number) {
  await writeFile(cwd + "/narration.json", JSON.stringify(shots.map((s) => s.narration)))
  await media({ tool: "voice", cwd, timeout: 7200000, args: [resolve("scripts/narrate.py"), voiceModel()] }, signal)
  const raw = JSON.parse(await readFile(cwd + "/timing.json", "utf8"))
  const measured = z.array(take).length(shots.length).parse(raw)
  return schedule(shots, await spaceSentences(cwd, shots, measured, target), target)
}

export function wordClock(narration: string, starts: number[], offset: number) {
  const matches = [...narration.matchAll(/\S+/g)]
  const i = matches.findIndex((m) => m.index! + m[0].length > offset)
  return starts[i < 0 ? starts.length - 1 : i]
}
