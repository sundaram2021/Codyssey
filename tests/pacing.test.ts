import { countRows } from "../lib/stage/state"
import { expect, test } from "bun:test"
import { continuousShots, noteFrom, repeatedPassages } from "../lib/pacing"
import { fleetLayouts, slots } from "../lib/stage/fleet"
import { captions } from "../lib/media"
import { chapters } from "../lib/chapters"
import type { Cut } from "../lib/documentary"
import type { Shot } from "../lib/contracts"

const group = (a: number, b: number, c: number, cue = "Which"): Cut => ({
  view: "fleet",
  labels: ["Old=" + a, "Leaving=" + b, "New=" + c],
  camera: "still",
  focus: 1,
  cue,
})
const example: Shot = {
  file: 0,
  line: 1,
  title: "One last request",
  narration: "Which one stays? The new one stays.",
  production: {
    act: "One request",
    story: { guide: "letter", image: "Two", film: "Queue", resolution: "One", question: "How many?" },
    direction: { sound: "piano", onScreen: "New = 1", hold: 0.3, visual: "Count" },
    cuts: [group(1, 0, 0), group(1, 0, 0, "one"), group(0, 1, 1, "The new")],
  },
}

test("one stable slot per newcomer through a delayed exit and its replay", () => {
  const cuts = [group(10, 0, 2), group(9, 1, 2), group(9, 1, 3), group(9, 0, 3)]
  const layouts = fleetLayouts([cuts.slice(0, 2), cuts.slice(2)])
  const actual = cuts.map((c) => slots(c, layouts.get(c)))
  expect(actual.map((a) => a[9])).toEqual([0, 1, 1, -1])
  expect(actual.map((a) => a[10])).toEqual([2, 2, 2, 2])
  expect(actual.map((a) => a.filter((x) => x !== -1).length)).toEqual([12, 12, 13, 12])
  const larger = [group(23, 1, 0), group(0, 0, 24)]
  expect(slots(larger[1], fleetLayouts([larger]).get(larger[1]))).toHaveLength(24)
})

test("merge duplicate animations without moving the reveal, footer or captions before a question", () => {
  const [s] = continuousShots([example])
  const cuts = s.production!.cuts
  expect(cuts.map((c) => c.cue)).toEqual(["Which", "The new"])
  expect(noteFrom(s, cuts)).toBe(1)
  expect(noteFrom(s, [cuts[0]])).toBe(1)
  expect(example.production!.cuts).toHaveLength(3)
  const subs = captions(s.narration, 0, 4, 0, [0, 0.3, 0.5, 2, 2.3, 2.5, 3])
  expect(subs[0]).toContain("00:00:02,000\nWhich one stays?")
  expect(subs[0]).not.toContain("The new")
  expect(subs[1]).toContain("The new one stays.")
})

test("extended phrase reuse and recycled titles trigger review, short callbacks can remain", () => {
  const before = [{ title: "Two doors", narration: "Our first visitor has to wait until the second door opens." }]
  expect(
    repeatedPassages(
      [
        { title: "Two doors!", narration: "Someone else arrives." },
        { title: "Another door", narration: "The first visitor has to wait until the second door opens." },
        { title: "Go back", narration: "Remember our first visitor?" },
      ],
      before,
    ),
  ).toEqual([1, 2])
})

test("a single continuous lesson still has seekable chapter markers", () => {
  const entries = Array.from({ length: 5 }, (_, i) => ({
    title: "Moment " + i,
    act: "One lesson",
    start: i * 60,
    end: (i + 1) * 60,
    narration: "Example",
    sha: "0".repeat(40),
    path: "a.go",
    line: 1,
    repository: "demo/example",
  }))
  expect(chapters(entries).match(/\[CHAPTER\]/g)).toHaveLength(5)
  entries[4].act = "Closing"
  expect(chapters(entries).match(/\[CHAPTER\]/g)).toHaveLength(2)
})

test("only small literal state values receive separate count marks", () => {
  const state = { ...group(9, 1, 3), view: "state" as const }
  expect(countRows(state)).toEqual([9, 1, 3])
  for (const value of ["?", "1.5", "25", "-1", "1/2", "0xff", "9 → 10"])
    expect(countRows({ ...state, labels: ["size=" + value] })).toBeUndefined()
})
