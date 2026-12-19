import { expect, test, spyOn } from "bun:test"
import { meter } from "../lib/usage"
import { observe, insights, recordSources, recordMap, section, sourceBudget } from "../lib/insights"
import { event } from "../lib/contracts"
import { grounded } from "../lib/trace"
import { retrieve } from "./retrieval"
import { planFilm } from "../lib/crew"
import { storyboard } from "../lib/documentary"
import { entry } from "../lib/chapters"
const sample = {
  sha: "a".repeat(40),
  total: 8,
  eligible: 3,
  files: [{ path: "x.go", text: "alpha\nbeta" }],
  history: "",
}
const shot = { file: 0, line: 1, title: "A branch", narration: "Which branch would be taken?" }
test("request accounting isolates renders, skips missing usage and distinguishes peak from total", async () => {
  const run = (input: number) =>
    observe(
      (a) => event.parse(a),
      async () => {
        recordSources(sample)
        expect(insights()?.calls).toBe(0)
        const first = insights()
        await section("Repository map", 3, async () => {
          await Bun.sleep(3)
          meter({ prompt_tokens: input, completion_tokens: 12 }, 0, 1)
        })
        meter(undefined, 0, 1)
        meter({ prompt_tokens: 12 }, 0, 1)
        recordMap(3, 2, 4, input * 2)
        expect(first?.calls).toBe(0)
        expect(sourceBudget()).toBe(7300000)
        expect(entry(sample, shot, 0, 4).insights).toMatchObject({
          sha: sample.sha,
          peakRole: "Repository map",
          peakFiles: 3,
          matched: 2,
          lines: 2,
        })
        expect(entry(sample, shot, 4, 7).insights).toBeUndefined()
        return insights()
      },
    )
  const [first, other] = await Promise.all([run(123456), run(45678)])
  expect(first).toMatchObject({ totalInput: 123468, calls: 2, largest: 123456, mapTokens: 123456 })
  expect(other?.totalInput).toBe(45690)
  expect(insights()).toBeUndefined()
  expect(sourceBudget(20, 1)).toBe(10037500)
})

test("short retrieval retains original line numbers for a distant definition", () => {
  const sources = [
    { file: 7, path: "controller.go", text: "noop\n".repeat(4500) + "func IsPodActive() bool { return true }" },
  ]
  const snippets = retrieve(sources, "explain IsPodActive", 20000)
  const steps = [
    { file: 7, expression: "func IsPodActive", effect: "filter" },
    { file: 8, expression: "func IsPodActive", effect: "invented" },
    { file: 7, expression: "imaginary", effect: "missing" },
  ]
  expect(grounded({ answer: "result", steps, gaps: [] }, snippets)).toEqual([
    { ...steps[0], line: 4501, path: "controller.go" },
  ])
})

test("a supplied original can become chapter evidence without a research nomination", async () => {
  const story = { film: "Test", question: "Who calls it?", guide: "letter", image: "Work", resolution: "Returns" }
  const chapter = {
    title: "Start",
    focus: "Call",
    arrival: "Entry",
    departure: "Done",
    files: [9],
    writer: "write",
    reviewer: "check",
    seconds: 60,
  }
  const stub = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async () =>
        Response.json({
          choices: [{ message: { content: JSON.stringify({ story, minutes: 1, chapters: [chapter] }) } }],
        }),
      { preconnect: fetch.preconnect },
    ),
  )
  try {
    const input = {
      repository: "a/b",
      message: "explain",
      originals: [{ file: 9, ...sample.files[0] }],
      reports: [{ id: 0, files: [], facts: [], gaps: [] }],
      dispatch: {
        goal: "trace",
        example: "call",
        assignments: [{ id: 0, instruction: "read", scope: "public", challenge: "proof", evidence: "call" }],
      },
    }
    const result = await planFilm(input, new AbortController().signal)
    expect(result.chapters[0].files).toEqual([9])
    await expect(planFilm({ ...input, originals: [] }, new AbortController().signal)).rejects.toThrow()
  } finally {
    stub.mockRestore()
  }
})

test("fleet diagrams accept only bounded disjoint count labels", () => {
  const schema = storyboard([{ ...shot, direction: { visual: "Pods", onScreen: "Count", sound: "keys", hold: 0.4 } }])
  const valid = (labels: string[]) =>
    schema.safeParse({ tracks: [[{ view: "fleet", cue: "Which", focus: 0, labels, camera: "still" }]] }).success
  expect(valid(["Old=9", "Leaving=1", "New=3"])).toBe(true)
  expect(valid(["Old=99", "Leaving=1", "New=3"])).toBe(false)
  expect(valid(["Old=9", "Leaving=-1", "New=3"])).toBe(false)
})
