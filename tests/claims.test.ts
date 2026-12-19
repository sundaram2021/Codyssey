import { test, expect } from "bun:test"
import { empiricalClaim, sourceOnly } from "../lib/claims"
import { continuousShots } from "../lib/pacing"
import type { Shot } from "../lib/contracts"
import type { Cut } from "../lib/documentary"

const state = (cue: string, labels: string[]): Cut => ({
  cue,
  labels,
  focus: labels.length - 1,
  camera: "still",
  view: "state",
})
const example: Shot = {
  file: 0,
  line: 1,
  title: "The cap",
  narration: "Two slots are available. The terminal reports three workers. Which one waits? The third caller waits.",
  production: {
    story: { film: "Capacity", question: "Who waits?", image: "Two slots", resolution: "One waits", guide: "folio" },
    act: "One call",
    direction: { visual: "Count workers", onScreen: "3 workers", hold: 0.5, sound: "keys" },
    cuts: [
      state("Two slots", ["slots=2"]),
      state("three workers", ["slots=2", "workers=3"]),
      state("The third caller", ["slots=2", "workers=3", "wait=1"]),
    ],
  },
}

test("distinguish a hypothetical from a reported observation and an unmeasured frequency", () => {
  expect(empiricalClaim("Suppose the dashboard shows 7 errors.")).toBe(false)
  expect(empiricalClaim("If the terminal prints two lines, which one came first?")).toBe(false)
  expect(empiricalClaim("The dashboard shows 7 errors.")).toBe(true)
  expect(empiricalClaim("This path is usually blocked.")).toBe(true)
  expect(empiricalClaim("When the counter reaches two, we stop.")).toBe(false)
})

test("source-only replay removes the observation, its camera cue and later copies of its values", () => {
  const clean = sourceOnly(example)
  expect(clean.narration).toBe("Two slots are available. Which one waits? The third caller waits.")
  expect(clean.production?.cuts).toEqual([
    state("Two slots", ["slots=2"]),
    state("The third caller", ["slots=2", "wait=1"]),
  ])
  expect(clean.production?.direction.onScreen).toBe("Which one waits?")
  expect(sourceOnly(clean)).toBe(clean)
  expect(example.production?.cuts).toHaveLength(3)
  expect(() => sourceOnly({ ...example, narration: "The logs show three failures." })).toThrow()
})

test("stay on counted objects only when the next cue repeats exactly their total", () => {
  const labels = ["First=4", "Leaving=1", "New=2"]
  const scene = (n: number) => ({
    ...example,
    production: {
      ...example.production!,
      cuts: [
        { ...state("Two slots", labels), view: "fleet" as const },
        state("The third caller", ["visible=" + n, ...labels]),
      ],
    },
  })
  expect(continuousShots([scene(7)])[0].production?.cuts).toHaveLength(1)
  expect(continuousShots([scene(8)])[0].production?.cuts).toHaveLength(2)
})
