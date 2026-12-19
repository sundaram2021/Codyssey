import { expect, test } from "bun:test"
import { spliceRepairs } from "../lib/repair"
import type { Passage } from "../lib/documentary"

const original: Passage[] = [1, 2, 3, 4].map((line) => ({
  title: "Line " + line,
  file: 0,
  line,
  narration: "Read the cited expression.",
  direction: { visual: "Read the code", onScreen: "return", sound: "keys", hold: 0 },
}))

test("multiple factual repairs preserve intervening scenes, source IDs and the original draft", () => {
  const disputes = [2, 4].map((passage) => ({
    passage,
    file: 0,
    line: passage,
    expression: "return",
    expected: "returns two",
    correction: "Use two",
    cuts: undefined,
  }))
  const fixes = disputes.map(({ passage }) => ({ ...original[passage - 1], narration: "This branch returns two." }))
  const { shots } = spliceRepairs(original, fixes, disputes)
  expect(shots).toEqual([original[0], fixes[0], original[2], fixes[1]])
  expect(shots[2]).toBe(original[2])
  expect(original[1].narration).toBe("Read the cited expression.")
})

import { spyOn } from "bun:test"
import { repair } from "../lib/repair"
import { closeup } from "../lib/edit"
import { PolicyError } from "../lib/policy"
const text = "return 1\nreturn 2\nreturn 3\nreturn 4"
const data = { history: "", total: 1, sha: "a".repeat(40), files: [{ path: "a.go", text }] }
const input = {
  words: 16,
  repository: "example/code",
  goal: "Predict",
  message: "Explain this",
  example: "Call it",
  history: "",
  previous: "",
  route: [],
  covered: [],
  position: 1,
  total: 1,
  chapter: {
    title: "A call",
    seconds: 8,
    focus: "A call",
    arrival: "input",
    departure: "output",
    files: [0],
    writer: "trace",
    reviewer: "check",
  },
  story: { film: "Result", guide: "folio" as const, question: "Which value?", image: "a call", resolution: "Two" },
  sources: [{ file: 0, path: "a.go", text: "1 return 1\n2 return 2\n3 return 3\n4 return 4" }],
  draft: { shots: original },
  corrections: [
    {
      passage: 4,
      file: 0,
      line: 2,
      expression: "return 2",
      expected: "Returns two",
      correction: "Use two",
      cuts: undefined,
    },
  ],
}
const tracks = original.map((s) => [closeup(s, { path: "a.go", code: "return" })])
const signal = new AbortController().signal
function fake(outputs: object[]) {
  const requests: { content: string }[][] = []
  const mock = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (_: unknown, init?: RequestInit) => {
        requests.push(JSON.parse(String(init?.body)).messages)
        return Response.json({ choices: [{ message: { content: JSON.stringify(outputs.shift()) } }] })
      },
      { preconnect: fetch.preconnect },
    ),
  )
  return { requests, restore: () => mock.mockRestore() }
}
test("only disputed words count toward the repair budget, with patch-local errors and an audited fallback", async () => {
  const { requests, restore } = fake([
    { shots: [{ ...original[3], line: 500 }] },
    { shots: [] },
    { shots: [{ title: "Result", narration: "too long ".repeat(20), onScreen: "Two" }] },
    { shots: [{ title: "Result", narration: "This function returns two.", onScreen: "Two" }] },
  ])
  try {
    const result = await repair(input, tracks, data, signal, false)
    expect(requests[0][0].content).toContain("aim for 4 whitespace-separated words, required range 1 to 19")
    expect(requests[1][2].content).toContain("shots.0 Line 500")
    expect(requests[3][2].content).toContain("Replacements total 40 spoken words")
    expect(result.final.shots.slice(0, 3)).toEqual(original.slice(0, 3))
    expect(result.final.shots[3]).toMatchObject({
      file: 0,
      line: 2,
      direction: { sound: "keys", hold: 0, onScreen: "Two" },
    })
    expect(result.tracks[3][0]).toMatchObject({ view: "source", labels: ["return 2"] })
  } finally {
    restore()
  }
})
test("a refusal never triggers simplified repair", async () => {
  const { requests, restore } = fake([{ decision: "deny" }])
  try {
    await expect(repair(input, tracks, data, signal, false)).rejects.toBeInstanceOf(PolicyError)
    expect(requests).toHaveLength(1)
  } finally {
    restore()
  }
})
