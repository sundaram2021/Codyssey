import { test, expect, spyOn } from "bun:test"
import { consistentCount, finishTracks } from "../lib/continuity"
import { numberedSources, verifiedExperiment, listeningChecks, type Experiment } from "../lib/experiment"
import { direct } from "../lib/direct"
import { screenplay, type Passage, type Cut } from "../lib/documentary"

const data = {
  files: [{ path: "queue.go", text: "if room {\n\nwake()\n}" }],
  total: 1,
  sha: "a".repeat(40),
  history: "",
}
const event = { file: 0, line: 1, cause: "Space opens", change: "One waiter can wake" }
const trial: Experiment = {
  participant: "The waiting writer",
  startingPoint: "Full queue",
  events: [event, { ...event, line: 3, cause: "Signal", change: "Writer wakes" }],
  outcome: "The send proceeds",
  changeOneThing: "Nobody reads",
  alternateOutcome: "The writer stays parked",
  groups: ["Queued", "Waiting", "Sent"],
}
const sources = numberedSources(data, new Set([0]))
const line: Passage = {
  file: 0,
  line: 3,
  title: "Room for one",
  narration: "Will the writer wait? Make space and see what the next call does.",
  direction: { visual: "Watch the waiter", onScreen: "Queue", sound: "silence", hold: 0.5 },
}
const cut: Cut = {
  view: "state",
  labels: ["Sent=1", "Queued=2", "Waiting=0"],
  focus: 0,
  cue: "Will",
  camera: "approach",
}

test("the chapter experiment can only point to nonempty lines in the assigned original files", () => {
  const check = verifiedExperiment(sources)
  expect(sources[0].text).toBe("1 if room {\n\n3 wake()\n4 }")
  expect(check.parse(trial)).toEqual(trial)
  for (const bad of [{ line: 2 }, { line: 5 }, { file: 1 }]) {
    expect(check.safeParse({ ...trial, events: [event, { ...event, ...bad }] }).success).toBe(false)
  }
  expect(check.safeParse({ ...trial, groups: ["old", "New", "new"] }).success).toBe(false)
  expect(check.safeParse({ ...trial, groups: [] }).success).toBe(true)
})

test("separate design batches keep the same object order and focus without adding overlapping counts", () => {
  expect(consistentCount(cut, trial.groups)).toMatchObject({
    view: "fleet",
    focus: 2,
    labels: ["Queued=2", "Waiting=0", "Sent=1"],
  })
  for (const labels of [
    ["Total=3", "Queued=2", "Waiting=0"],
    ["Sent=23", "Queued=2", "Waiting=0"],
    ["Sent=1", "Queued=2", "Waiting=?"],
  ]) {
    const c = { ...cut, labels }
    expect(consistentCount(c, trial.groups)).toBe(c)
  }
})

test("a source focus absent from the actual line is repaired before fact checking", () => {
  const tracks: Cut[][] = [[cut, { ...cut, view: "source", labels: ["sleep()"], cue: "Make space" }]]
  finishTracks([line], tracks, data, trial)
  expect(tracks[0][0].view).toBe("fleet")
  expect(tracks[0][1]).toMatchObject({ cue: "Make space", labels: ["wake()"], view: "source" })
})

test("reject an old narration mismatch, a delayed question and an oversized paragraph", () => {
  const check = screenplay.superRefine(({ shots }, ctx) => listeningChecks(shots, 720, true, ctx))
  const normal = Array(15).fill(line)
  expect(check.safeParse({ shots: normal }).success).toBe(true)
  for (const narration of [
    "Draw ten circles. What happened?",
    "The slashed row is extra. Why?",
    "No question anywhere.",
    "Wait? " + "a ".repeat(67),
  ]) {
    expect(check.safeParse({ shots: normal.map(() => ({ ...line, narration })) }).success).toBe(false)
  }
})

test("the shared example reaches the director and writer only with a matching source lead", async () => {
  const assignments = [0, 1].map((id) => ({
    id,
    instruction: "trace",
    scope: "queue",
    evidence: "line",
    challenge: "wake",
  }))
  const story = {
    film: "A waiting writer",
    image: "A queue",
    question: "Who wakes?",
    resolution: "Writer wakes",
    guide: "letter",
  }
  const chapter = {
    seconds: 5,
    files: [0],
    title: "Room",
    arrival: "Writer",
    departure: "Awake",
    focus: "Call",
    writer: "Tell",
    reviewer: "Check",
  }
  const original = { ...line, narration: "Who wakes? The writer wakes." }
  for (const match of [true, false]) {
    const outputs: unknown[] = [
      { goal: "Trace", example: "tentative", assignments },
      { files: [], facts: [], gaps: [] },
      { files: [0], facts: ["wake()"], gaps: [] },
      { minutes: 5 / 60, story, chapters: [chapter] },
      { shots: [original] },
      { shots: [original] },
      { tracks: [[{ ...cut, view: "source", labels: ["wake()"], cue: "Who wakes?" }]] },
      { checks: [{ file: 0, line: 3, expression: "wake()", expected: "Awake", correction: "" }] },
      { decision: "allow" },
    ]
    const inputs: Record<string, unknown>[] = []
    const mock = spyOn(globalThis, "fetch").mockImplementation(
      Object.assign(
        async (_url: unknown, init?: RequestInit) => {
          inputs.push(JSON.parse(JSON.parse(String(init?.body)).messages[1].content))
          return Response.json({ choices: [{ message: { content: JSON.stringify(outputs.shift()) } }] })
        },
        { preconnect: fetch.preconnect },
      ),
    )
    try {
      const result = await direct(
        data,
        "Explain this",
        () => {},
        new AbortController().signal,
        "demo/queue",
        undefined,
        {
          sources: [{ file: 0, ...data.files[0] }],
          result: {
            answer: "supported sequence",
            steps: [{ file: 0, expression: match ? "wake()" : "absent()", effect: "awake" }],
            gaps: [],
          },
        },
      )
      expect(result).toHaveLength(1)
      expect(inputs[3].sharedExample).toBe(match ? "supported sequence" : undefined)
      expect(inputs[4].example).toBe(match ? "supported sequence" : "tentative")
      expect(inputs[7]).not.toHaveProperty("sharedExample")
    } finally {
      mock.mockRestore()
    }
  }
})
