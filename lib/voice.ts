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
export function schedule(shots: Shot[], recordings: Take[]) {
  const pauses = shots.map((s) => 0.7 + (s.production?.direction.hold ?? 0))
  const room = MAX_SECONDS - 1 - pauses.reduce((a, b) => a + b, 0) - shots.length / 30
  const speed = Math.max(1, recordings.reduce((sum, t) => sum + t.speech, 0) / room)
  // A modest tempo correction preserves pitch. Refuse to rush a severely overlong script.
  if (speed > 1.14) throw Error("Film exceeds 90 minutes")
  return recordings.map((take, i) => {
    if (
      take.starts.length !== shots[i].narration.split(/\s+/).length ||
      take.starts.some((v, k) => v >= take.speech || (k > 0 && v <= take.starts[k - 1]))
    )
      throw Error("Invalid speech clock")
    const speech = take.speech / speed
    const frames = Math.ceil((speech + pauses[i]) * 30)
    return { speech, starts: take.starts.map((t) => t / speed), speed, frames, length: frames / 30 }
  })
}
export type Recording = ReturnType<typeof schedule>[number]

export async function record(cwd: string, shots: Shot[], signal: AbortSignal) {
  await writeFile(cwd + "/narration.json", JSON.stringify(shots.map((s) => s.narration)))
  await media({ tool: "voice", cwd, timeout: 7200000, args: [resolve("scripts/narrate.py"), voiceModel()] }, signal)
  const raw = JSON.parse(await readFile(cwd + "/timing.json", "utf8"))
  return schedule(shots, z.array(take).length(shots.length).parse(raw))
}

export function wordClock(narration: string, starts: number[], offset: number) {
  const matches = [...narration.matchAll(/\S+/g)]
  const i = matches.findIndex((m) => m.index! + m[0].length > offset)
  return starts[i < 0 ? starts.length - 1 : i]
}
