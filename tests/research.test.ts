import { test, expect, spyOn } from "bun:test"
import { researchFilm, combine } from "../lib/research"
const file = { path: "main.go", text: "return 42\n".repeat(46000) }
const data = { files: [file, { path: "test.go", text: "check()" }], history: "recent", total: 2, sha: "a".repeat(40) }
const goal = "Predict the result"
const story = { film: "Answer", guide: "folio" as const, image: "Result", question: "What happens?", resolution: "42" }
const chapter = {
  files: [1],
  writer: "Explain it",
  reviewer: "Check it",
  title: "Return",
  focus: "test",
  arrival: "question",
  departure: "answer",
  seconds: 60,
}
const plan = { story, chapters: [chapter], minutes: 1 }
const trace = { answer: "42", steps: [{ file: 0, expression: "return 42", effect: "returns the answer" }], gaps: [] }
const map = { sources: data.files.map((f, file) => ({ ...f, file })), result: trace }
test("the independent plan retains the map's original file IDs and falls back on incomplete evidence", () => {
  expect(combine(plan, map, 2)?.chapters[0].files).toEqual([1, 0])
  expect(combine(plan, map, 3)).toBeUndefined()
  expect(combine(plan, { ...map, result: { ...trace, steps: [] } }, 2)).toBeUndefined()
  expect(
    combine({ ...plan, chapters: [{ ...chapter, files: Array.from({ length: 24 }, (_, i) => i + 1) }] }, map, 2),
  ).toBeUndefined()
})
test("large focused jobs overlap mapping, planning and research, and pass every report on to writing", async () => {
  let release!: () => void
  const wait = new Promise<void>((ok) => {
    release = ok
  })
  let attempts = 0
  const fetcher = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (_: unknown, init?: RequestInit) => {
        const input = JSON.parse(JSON.parse(String(init?.body)).messages[1].content)
        const send = (object: unknown) => Response.json({ choices: [{ message: { content: JSON.stringify(object) } }] })
        if (input.sources) {
          await wait
          expect(input.sources).toEqual(map.sources)
          expect(input.history).toBe(data.history)
          attempts++
          const { seconds, ...brief } = chapter
          return send({
            story,
            chapter: brief,
            trace: {
              ...trace,
              steps: [
                ...trace.steps,
                { file: 1, expression: "check()", effect: "check" },
                { file: 0, expression: "return", effect: "exit" },
              ],
            },
            lesson: {
              stakes: "test",
              prediction: "42",
              experiment: "call",
              misconception: "none",
              callback: "answer",
              vocabulary: "answer",
            },
          })
        }
        if (input.workers)
          return send({
            goal,
            example: "42",
            assignments: [0, 1].map((id) => ({
              id,
              scope: "files",
              instruction: "read",
              evidence: "code",
              challenge: "counterexample",
            })),
          })
        if (input.originals) throw Error("The full tree was sent a second time")
        release()
        return send({ files: input.files.length ? [1] : [], facts: ["a fact"], gaps: [] })
      },
      { preconnect: fetch.preconnect },
    ),
  )
  try {
    const result = await researchFilm(data, "explain in one minute", "org/repo", () => {}, new AbortController().signal)
    expect(attempts).toBe(1)
    expect(result.research?.map((r) => r.id)).toEqual([0, 1, 2])
    expect(result.plan.chapters[0].files).toEqual([1, 0])
    expect(result.example).toBe("42")
  } finally {
    release()
    fetcher.mockRestore()
  }
})
