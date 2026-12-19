import { expect, test } from "bun:test"
import { breathPlan, spacePCM } from "../lib/breath"
import { schedule } from "../lib/voice"

const scene = {
  file: 0,
  line: 1,
  title: "Example",
  narration: "Who waits? Both callers. Now they resume.",
}
const take = { speech: 8, starts: [0, 1, 2, 3, 4, 5, 6] }
function fixture() {
  const wav = Buffer.alloc(44 + 8000 * 2, 0x32)
  wav.write("RIFF")
  wav.write("data", 36)
  wav.writeUInt16LE(1, 20)
  wav.writeUInt16LE(1, 22)
  wav.writeUInt32LE(1000, 24)
  wav.writeUInt16LE(16, 34)
  wav.writeUInt32LE(wav.length - 44, 40)
  return wav
}

test("a small shortfall gets sentence pauses without changing speech samples or camera sync", () => {
  const plan = breathPlan([scene], [take], 10)![0]
  expect(plan.map((t) => t.index)).toEqual([2, 4])
  expect(plan[0].seconds).toBeGreaterThan(plan[1].seconds)
  expect(plan[0].seconds).toBeLessThanOrEqual(0.28)
  const wav = fixture()
  const { audio, timing } = spacePCM(wav, take, plan)
  const first = Math.ceil(plan[0].seconds * 1000)
  expect(timing.starts[1]).toBe(1)
  expect(timing.starts[2]).toBeCloseTo(2 + first / 1000)
  expect(timing.starts[6] - 6).toBeCloseTo(timing.speech - 8)
  expect(audio.readUInt32LE(4)).toBe(audio.length - 8)
  expect(audio.readUInt32LE(40)).toBe(audio.length - 44)
  expect(audio.subarray(44, 4044)).toEqual(wav.subarray(44, 4044))
  expect(audio.subarray(4044, 4044 + 2 * first)).toEqual(Buffer.alloc(2 * first))
  expect(audio.subarray(-8000)).toEqual(wav.subarray(-8000))
  expect(schedule([scene], [timing], 10)[0].frames).toBe(300)
})

test("never pad large gaps, change an already fitting recording or accept malformed PCM", () => {
  for (const target of [undefined, 8, 9, 20, 5400]) expect(breathPlan([scene], [take], target)).toBeUndefined()
  expect(() => spacePCM(Buffer.alloc(44), take, [])).toThrow()
  expect(() => spacePCM(fixture(), take, [{ index: 100, seconds: 0.1 }])).toThrow()
})
