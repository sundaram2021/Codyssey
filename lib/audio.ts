import { writeFile } from "node:fs/promises"
import type { Shot } from "./contracts"

// Construct a mono cue stem. The renderer never accepts audio files or filter text from a model.
export async function score(cwd: string, s: Shot, speech: number, length: number, index: number, times: number[]) {
  const rate = 24000,
    samples = new Float32Array(Math.ceil(length * rate))
  const { sound = "silence" } = s.production?.direction ?? {}
  const until = Math.floor((speech + 0.24) * rate)
  function note(start: number, hz: number, seconds: number, level: number, attack = 0.016) {
    const at = Math.round(start * rate)
    const count = Math.min(until - at, Math.floor(seconds * rate))
    for (let j = 0; j < count; j++) {
      const t = j / rate,
        w = 2 * Math.PI * hz * t
      const env = (1 - Math.exp(-t / attack)) * Math.exp((-4 * t) / seconds) * Math.min(1, (count - j) / 1800)
      samples[at + j] += level * env * (Math.sin(w) + 0.32 * Math.sin(2.002 * w) + 0.16 * Math.sin(3.01 * w))
    }
  }
  const question = s.narration.includes("?")
  const root = question ? 73.416 : index ? 65.406 : 55
  const reveal = times.length > 1 ? times.at(-1)! : 0
  if (sound === "keys") {
    for (const at of times) {
      note(at, 428, 0.072, 0.048, 0.001)
      note(at + 0.025, 1172, 0.052, 0.018, 0.001)
    }
  } else if (sound === "piano") {
    note(0.02, root * 2, 5, 0.042)
    note(0.93, root * 3, 4, 0.027)
    note(2.08, root * (question ? 4.5 : 4), 5, 0.022)
  } else if (sound === "pulse") {
    for (let i = 0.1; i < (question ? speech * 0.68 : speech); i += question ? 1.18 : 1.8)
      note(i, root, 0.85, 0.037, 0.055)
  } else if (sound === "bell") {
    note(reveal + 0.04, root * 6, 2.4, 0.028)
    note(reveal + 0.05, root * 9, 1.6, 0.014)
  }
  const buf = Buffer.alloc(44 + samples.length * 2)
  buf.write("RIFF", 0)
  buf.writeUInt32LE(buf.length - 8, 4)
  buf.write("WAVEfmt ", 8)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(rate, 24)
  buf.writeUInt32LE(rate * 2, 28)
  buf.writeUInt16LE(2, 32)
  buf.writeUInt16LE(16, 34)
  buf.write("data", 36)
  buf.writeUInt32LE(buf.length - 44, 40)
  samples.forEach((a, i) => buf.writeInt16LE(Math.round(a * 32767), 44 + i * 2))
  await writeFile(cwd + "/score.wav", buf)
}
