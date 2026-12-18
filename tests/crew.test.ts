import { test, expect, spyOn } from "bun:test"
import { direct } from "../lib/direct"
import { z } from "zod"

const data = {
  files: [{ path: "a.go", text: "return 2" }],
  sha: "a".repeat(40),
  total: 1,
  history: "123 add function",
}
const signal = new AbortController().signal
const shots = [
  {
    direction: { visual: "Type the return statement", onScreen: "return 2", sound: "keys", hold: 0.2 },
    file: 0,
    line: 1,
    title: "The return value",
    narration: "The function returns two.",
  },
]
const story = {
  film: "Inside a call",
  guide: "folio",
  image: "Return to the call",
  question: "What comes back?",
  resolution: "Two",
}
const tracks = [[{ cue: "The function", view: "terminal", camera: "still", labels: ["return 2"], focus: 0 }]]
const chapter = {
  seconds: 5,
  arrival: "A call",
  departure: "A return value",
  title: "Follow a call",
  focus: "Return value",
  files: [0],
  writer: "Explain two",
  reviewer: "Check two",
}
const brief = { scope: "assigned materials", evidence: "line or commit", challenge: "verify result" }
const assignments = [
  { id: 0, instruction: "Identify history", ...brief },
  { id: 1, instruction: "Trace the return value", ...brief },
]
const manifest = { example: "Call a function", goal: "Predict its result", assignments }
const input = z.object({ messages: z.array(z.object({ content: z.string() })) })
function fake(outputs: object[]) {
  const requests: Record<string, unknown>[] = []
  const mock = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (_url: unknown, init?: RequestInit) => {
        const body = input.parse(JSON.parse(String(init?.body)))
        requests.push(z.record(z.string(), z.unknown()).parse(JSON.parse(body.messages[1].content)))
        return Response.json({ choices: [{ message: { content: JSON.stringify(outputs.shift()) } }] })
      },
      { preconnect: fetch.preconnect },
    ),
  )
  return { requests, restore: () => mock.mockRestore() }
}
test("orchestrator scopes evidence and sends writer and reviewer their briefs", async () => {
  const history = { facts: ["123 adds a function"], files: [], gaps: [] }
  const code = { facts: ["returns 2"], files: [0], gaps: [] }
  const { requests, restore } = fake([
    manifest,
    history,
    code,
    { minutes: 5 / 60, story, chapters: [chapter] },
    { shots },
    { shots },
    { tracks },
    { decision: "allow" },
  ])
  try {
    expect(await direct(data, "Explain this", () => {}, signal)).toMatchObject([
      { production: { story, cuts: tracks[0], direction: shots[0].direction } },
    ])
    expect(requests[1]).toMatchObject({ files: [], history: data.history, instruction: "Identify history" })
    expect(requests[2]).toMatchObject({ history: "", instruction: "Trace the return value" })
    expect(requests[3]).toMatchObject({ reports: [{ id: 0 }, { id: 1 }] })
    expect(requests[4]).toMatchObject({ chapter, position: 1, story, words: 10, covered: [] })
    expect(requests[6]).toMatchObject({ story, lines: shots })
    expect(requests[7]).toMatchObject({ scenes: [{ scene: { production: { cuts: tracks[0] } } }] })
    expect(requests[5]).toMatchObject({ chapter, draft: { shots } })
  } finally {
    restore()
  }
})
test("duplicate worker IDs cannot leave a researcher unassigned", async () => {
  const { restore } = fake([{ ...manifest, assignments: [assignments[0], assignments[0]] }])
  try {
    await expect(direct(data, "Explain this", () => {}, signal)).rejects.toThrow("Incomplete crew assignment")
  } finally {
    restore()
  }
})
test("invalid model output gets a bounded retry", async () => {
  const { requests, restore } = fake([{}, { ...manifest, assignments: [assignments[0]] }])
  try {
    await expect(direct(data, "Explain this", () => {}, signal)).rejects.toThrow("Incomplete crew assignment")
    expect(requests).toHaveLength(2)
  } finally {
    restore()
  }
})

test("missing visual direction and an invalid line are repaired before publication", async () => {
  const { requests, restore } = fake([
    manifest,
    { facts: [], files: [], gaps: ["missing"] },
    { facts: ["returns 2"], files: [0], gaps: [] },
    { minutes: 5 / 60, story, chapters: [chapter] },
    { shots: [{ ...shots[0], direction: undefined }] },
    { shots },
    { shots: [{ ...shots[0], line: 99 }] },
    { shots },
    { tracks },
    { decision: "allow" },
  ])
  try {
    expect(await direct(data, "Explain this", () => {}, signal, "example/project")).toMatchObject([
      { production: { story, cuts: tracks[0], direction: shots[0].direction } },
    ])
    expect(requests[1]).toMatchObject(brief)
    expect(requests[4].repository).toBe("example/project")
    expect(requests).toHaveLength(10)
  } finally {
    restore()
  }
})
