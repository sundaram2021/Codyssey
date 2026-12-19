import { test, expect, spyOn } from "bun:test"
import { prepareExample, planLesson } from "../lib/lesson"
import { PolicyError } from "../lib/policy"
import { suggestion } from "../lib/optional"
import { InvalidCandidate } from "../lib/model"
import { progress } from "../components/progress"
import type { Activity, Log } from "../lib/contracts"

const story = {
  film: "Tracking a request",
  question: "What changes?",
  guide: "folio" as const,
  image: "Request",
  resolution: "Returns a result",
}
const signal = new AbortController().signal
const example = {
  question: story.question,
  hypothesis: story.resolution,
  story,
  focus: "a".repeat(1500),
  sources: [{ file: 414, path: "request.go", text: "1 return value" }],
}
const steps: Activity[] = []
const log: Log = (tool, detail, state = "started") => {
  steps.push({ tool, detail, state })
}

test("a full length director focus reaches rehearsal and malformed optional notes can be omitted", async () => {
  const responses: unknown[] = [{}, {}, {}, {}, {}, {}, { decision: "deny" }]
  const mock = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async () => Response.json({ choices: [{ message: { content: JSON.stringify(responses.shift()) } }] }),
      { preconnect: fetch.preconnect },
    ),
  )
  try {
    const lesson = { story, goal: "Teach one thing", route: [], example: "One request", message: "Explain it" }
    expect(await planLesson(lesson, log, signal)).toBeUndefined()
    expect(await prepareExample(example, log, signal)).toBeUndefined()
    expect(mock).toHaveBeenCalledTimes(6)
    expect(steps.map((s) => s.state)).toEqual(["started", "done", "started", "done"])
    expect(steps.at(-1)?.tool).toBe("Rehearsal")
    await expect(prepareExample(example, log, signal)).rejects.toBeInstanceOf(PolicyError)
  } finally {
    mock.mockRestore()
  }
})

test("optional suggestions never consume cancellation, authentication or fact-check errors", async () => {
  for (const error of [Error("SubQ HTTP 403"), Error("Unresolved factual conflict"), new PolicyError()]) {
    await expect(
      suggestion(log, "test", "", signal, async () => {
        throw error
      }),
    ).rejects.toBe(error)
  }
  const abort = AbortSignal.abort(new Error("stopped"))
  await expect(
    suggestion(log, "test", "", abort, async () => {
      throw new InvalidCandidate()
    }),
  ).rejects.toThrow("stopped")
})

test("415-file token metrics never obscure a failed walkthrough step or parallel research", () => {
  const workers: Activity[] = Array.from({ length: 6 }, (_, i) => ({
    tool: "Source agent " + (i + 1),
    detail: "Research",
    state: i < 3 ? "done" : "started",
  }))
  const context: Activity = {
    tool: "Context",
    detail: "Largest input",
    state: "done",
    insights: { selected: 415, largest: 3433782, calls: 10, totalInput: 7000000 },
  }
  expect(progress([...workers, context]).detail).toContain("3 of 6")
  const view = progress([
    { tool: "Rehearsal", state: "started", detail: "Checking example" },
    context,
    { tool: "Studio", state: "error", detail: "Try again" },
  ])
  expect(view.phase).toBe(2)
  expect(view.current?.tool).toBe("Rehearsal")
  expect(view.stats?.selected).toBe(415)
})

test("retry and reconnect messages keep the active script stage", () => {
  const task: Activity = { tool: "Writer 1", detail: "Writing", state: "started" }
  for (const note of [
    { tool: "Recovery", state: "done", detail: "Repairing a response" },
    { tool: "Studio", state: "started", detail: "Reconnecting" },
  ] as Activity[]) {
    const view = progress([task, note])
    expect(view.phase).toBe(2)
    expect(view.detail).toBe(note.detail)
    expect(view.current).toBe(task)
  }
})
