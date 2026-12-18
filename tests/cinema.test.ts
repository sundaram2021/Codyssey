import { test, expect } from "bun:test"
import { art } from "../lib/cinema"
import { plan } from "../lib/crew"
import { dispatchPrompt, directorPrompt, writerPrompt, reviewPrompt, designPrompt } from "../lib/prompts"
import type { Shot } from "../lib/contracts"

const data = {
  sha: "a".repeat(40),
  total: 1,
  history: "",
  files: [{ path: "src/<unsafe>.go", text: "func main() {\n  go work()\n}" }],
}
const source: Shot = {
  visual: "source",
  title: "Who runs first?",
  narration: "First main starts work. Then either can run.",
  file: 0,
  line: 2,
}
const steps = ["First", "starts", "either"].map((cue) => ({ label: cue, value: "<text>", cue }))
const trace: Shot = { ...source, visual: "trace", diagram: { kind: "trace", steps } }
test("every renderer escapes content and omits production counters", () => {
  for (const visual of ["opening", "source", "trace", "fork", "architecture", "history"] as const) {
    const scene = visual === "source" || visual === "opening" ? source : trace
    const svg = art(data, { ...scene, visual }, 2)
    expect(svg).not.toMatch(/SCENE|CHAPTER|01\s*\/|<unsafe>|<text>/)
    if (visual === "source") expect(svg).toContain("src/&lt;unsafe&gt;.go")
    if (scene === trace) expect(svg).toContain("&lt;text&gt;")
    for (const word of source.title.split(" ")) expect(svg).toContain(word)
  }
})

import { storyboard, screenplay, type Cut, type Passage, type Production } from "../lib/documentary"
import { breakdown } from "../lib/screenplay"
const direction = { visual: "Turn the page", onScreen: "Two calls", sound: "bell" as const, hold: 1.5 }
const line: Passage = { title: source.title, file: 0, line: 2, narration: source.narration, direction }
const story = {
  film: "One call",
  question: "What happens?",
  resolution: "A scheduled worker",
  image: "A letter",
  guide: "letter" as const,
}
const cuts: Cut[] = [
  { view: "city", focus: 0, camera: "withdraw", cue: "First", labels: ["main", "work"] },
  { view: "source", focus: 0, camera: "still", cue: "Then", labels: ["work"] },
]
const production: Production = { direction, cuts, story, act: "Work" }
test("director validates both small and long film budgets", () => {
  const chapter = {
    arrival: "start",
    departure: "finish",
    focus: "run",
    writer: "teach",
    reviewer: "check",
    title: "The call",
    files: [0],
    seconds: 90,
  }
  expect(plan.safeParse({ story, chapters: [chapter], minutes: 1.5 }).success).toBeTrue()
  expect(plan.safeParse({ story, chapters: [chapter], minutes: 35 }).success).toBeFalse()
  expect(plan.safeParse({ story, chapters: [chapter], minutes: 91 }).success).toBeFalse()
  expect(screenplay.safeParse({ shots: [line] }).success).toBeTrue()
  expect(screenplay.safeParse({ shots: [{ ...line, direction: { ...direction, hold: 4 } }] }).success).toBeFalse()
})
test("storyboard preserves reviewed voice and rejects invented cues, layouts and unsafe inputs", () => {
  const schema = storyboard([line])
  const accept = (tracks: unknown[]) => schema.safeParse({ tracks }).success
  expect(accept([cuts])).toBeTrue()
  expect(accept([cuts.slice(0, 1)])).toBeTrue()
  expect(accept([cuts, cuts])).toBeFalse()
  expect(accept([[cuts[1], cuts[0]]])).toBeFalse()
  for (const patch of [
    { cue: "absent" },
    { focus: 2 },
    { view: "split" },
    { view: "shell" },
    { camera: "arbitrary" },
    { labels: ["01/13"] },
    { cmd: "exit" },
    { labels: [] },
    { color: "#fff" },
  ]) {
    expect(accept([[cuts[0], { ...cuts[1], ...patch }]])).toBeFalse()
  }
})
test("a production changes the actual artwork and exports the measured handoff", () => {
  const s = { ...source, production }
  const city = art(data, s, 0)
  expect(city).toContain("Two calls")
  expect(city).not.toContain("src/&lt;unsafe")
  expect(art(data, s, 1)).toContain("src/&lt;unsafe")
  expect(art(data, s, 0, 0, 0.2)).not.toBe(city)
  expect(breakdown(data, s, 4, 10, 16, true)).toContain("00:00:04.250  city")
  expect(breakdown(data, s, 4, 10, 16, true)).toContain("NARRATOR (V.O.)")
})
test("each crew role knows its production contract", () => {
  for (const field of ["instruction:", "scope:", "evidence:", "challenge:"]) expect(dispatchPrompt).toContain(field)
  expect(directorPrompt).toContain("matching value or condition")
  for (const p of [writerPrompt, reviewPrompt]) expect(p).toContain("direction.visual")
  for (const k of ["city", "queue", "press", "terminal", "split", "route", "ledger", "shelves", "source", "detail"])
    expect(designPrompt).toContain(k)
})

import { firstMatch, tape } from "../lib/values"
test("first-match animation computes both slices, including absent and zero-length separators", () => {
  expect(firstMatch("a:b:c", ":")).toEqual({ before: "a", after: "b:c", found: true, index: 1 })
  expect(firstMatch("a:", ":")).toMatchObject({ after: "", found: true })
  expect(firstMatch("a", ":")).toMatchObject({ after: "", found: false, index: -1 })
  expect(firstMatch("a", "")).toMatchObject({ before: "", after: "a", found: true, index: 0 })
  const c: Cut = { ...cuts[0], view: "tape", labels: ["a&b::c", "::"] }
  expect(tape(c, 1)).not.toContain("found = true")
  expect(tape({ ...c, focus: 1 }, 1)).toContain("a&amp;b")
  expect(storyboard([line]).safeParse({ tracks: [[{ ...c, labels: ["one"] }]] }).success).toBeFalse()
})
