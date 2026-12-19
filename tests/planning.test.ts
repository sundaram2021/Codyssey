import { expect, spyOn, test } from "bun:test"
import { assign, investigate, planFilm, chapterScript } from "../lib/crew"
import { PolicyError } from "../lib/policy"
const signal = new AbortController().signal
const story = {
  film: "One call",
  question: "Which branch?",
  guide: "letter" as const,
  image: "Request",
  resolution: "Reply",
}
const chapter = {
  title: "One call",
  seconds: 60,
  arrival: "Request",
  departure: "Reply",
  focus: "Return",
  files: [414],
  writer: "Follow",
  reviewer: "Check",
}
const dispatch = {
  goal: "Trace",
  example: "Call",
  assignments: [{ id: 0, instruction: "Inspect", scope: "a.go", evidence: "return", challenge: "Check" }],
}
const input = {
  repository: "demo/example",
  message: "Explain the example.",
  originals: Array.from({ length: 415 }, (_, file) => ({ file, path: file + ".go", text: "x".repeat(1200) })),
  reports: [{ id: 0, files: [414], facts: ["Returns"], gaps: [] }],
  dispatch,
}
function stub(outputs: object[]) {
  const seen: (typeof input)[] = []
  const mock = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (_url: unknown, init?: RequestInit) => {
        seen.push(JSON.parse(JSON.parse(String(init?.body)).messages[1].content))
        return Response.json({ choices: [{ message: { content: JSON.stringify(outputs.shift()) } }] })
      },
      { preconnect: fetch.preconnect },
    ),
  )
  return { seen, restore: () => mock.mockRestore() }
}
test("a malformed large director response narrows to whole, cited originals, preserving global IDs and all worker reports", async () => {
  const valid = { story, minutes: 1, chapters: [chapter] }
  const invalid = { ...valid, chapters: [{ ...chapter, files: [999] }] }
  const { seen, restore } = stub([invalid, valid])
  try {
    expect(await planFilm(input, signal)).toEqual(valid)
    expect(seen.map((s) => s.originals.length)).toEqual([415, 1])
    expect(seen[1].originals).toEqual([input.originals[414]])
    expect(seen[1].reports).toEqual(input.reports)
  } finally {
    restore()
  }
})
test("a refusal never triggers a narrowed director request", async () => {
  const { seen, restore } = stub([{ decision: "deny" }])
  try {
    await expect(planFilm(input, signal)).rejects.toBeInstanceOf(PolicyError)
    expect(seen).toHaveLength(1)
  } finally {
    restore()
  }
})
test("the dispatch step repairs an unassigned worker", async () => {
  const { seen, restore } = stub([{ ...dispatch, assignments: [{ ...dispatch.assignments[0], id: 99 }] }, dispatch])
  try {
    expect(
      await assign(
        { message: "Explain", repository: "demo/example", workers: [{ id: 0, role: "Research", paths: ["a.go"] }] },
        signal,
      ),
    ).toEqual(dispatch)
    expect(seen).toHaveLength(2)
  } finally {
    restore()
  }
})
test("long chapters without a rehearsal still need supported claims and a spoken opening", () => {
  const check = chapterScript({
    ...input,
    story,
    route: [],
    covered: [],
    goal: dispatch.goal,
    example: dispatch.example,
    chapter: { ...chapter, seconds: 120 },
    position: 1,
    total: 1,
    words: 288,
    previous: "",
    sources: [input.originals[414]],
    history: "",
  })
  const result = check.safeParse({
    shots: [
      {
        file: 414,
        line: 1,
        title: "Reply",
        narration: "The logs show 14 messages.",
        direction: { onScreen: "Reply", visual: "Reply", sound: "keys", hold: 0 },
      },
    ],
  })
  expect(result.error?.message).toContain("Only source was inspected")
  expect(result.error?.message).toContain("Ask a short question")
  expect(check.safeParse({ shots: [] }).success).toBe(false)
})

test("a source investigator cannot mistake the partition index for a global file ID", async () => {
  const correct = { facts: ["returns"], files: [414], gaps: [] }
  const { seen, restore } = stub([{ ...correct, files: [0] }, correct])
  try {
    const { id, ...assignment } = dispatch.assignments[0]
    const result = await investigate(
      {
        ...assignment,
        message: input.message,
        goal: dispatch.goal,
        example: dispatch.example,
        role: "Source agent",
        repository: input.repository,
        history: "",
        files: [input.originals[414]],
      },
      signal,
    )
    expect(result).toEqual(correct)
    expect(seen).toHaveLength(2)
  } finally {
    restore()
  }
})
test("a reduced plan cannot choose arbitrary IDs from the larger discarded input", async () => {
  const bad = { story, minutes: 1, chapters: [{ ...chapter, files: [42] }] }
  const { seen, restore } = stub([{}, bad, bad])
  try {
    await expect(planFilm(input, signal)).rejects.toThrow("invalid result")
    expect(seen.map((p) => p.originals.length)).toEqual([415, 1, 1])
  } finally {
    restore()
  }
})
