import { test, expect, spyOn } from "bun:test"
import { editTracks } from "../lib/edit"
import { storyboard } from "../lib/documentary"
import { design } from "../lib/crew"
import { PolicyError } from "../lib/policy"
const line = {
  title: "The answer",
  file: 0,
  line: 1,
  narration:
    "One. Two. A line with more than enough words to wait before we reveal the final value in this example. Now the answer is two.",
  direction: { visual: "Read", onScreen: "Answer", sound: "silence" as const, hold: 0 },
}
const anchor = { code: "return 2", path: "main.go" }
const cut = { cue: "One.", view: "detail", labels: ["answer"], focus: 0, camera: "still" }
const run = (cues: string[]) =>
  storyboard([line]).parse(editTracks({ tracks: [cues.map((cue) => ({ ...cut, cue }))] }, [line], [anchor])).tracks[0]
test("editing removes clustered and invented cuts and never advances a reveal", () => {
  expect(run(["One.", "Two.", "invented", "Now the answer", "two."]).map((c) => c.cue)).toEqual([
    "One.",
    "Now the answer",
  ])
  expect(run([line.narration])[0].cue.length).toBeLessThanOrEqual(72)
  expect(run(["Wrong opening", "Now the answer"])[0]).toMatchObject({ view: "source", labels: ["return 2"] })
})
test("a failed camera proposal can fall back to cited source while an explicit refusal always stops", async () => {
  let denied = false
  const mock = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async () =>
        Response.json({
          choices: [{ message: { content: JSON.stringify(denied ? { decision: "deny" } : { tracks: [] }) } }],
        }),
      { preconnect: fetch.preconnect },
    ),
  )
  const run = () =>
    design(
      {
        story: { film: "A", guide: "letter", image: "A", question: "B", resolution: "C" },
        lines: [line],
        act: "Act",
        anchors: [anchor],
        previous: "",
        opening: null,
        finale: true,
      },
      new AbortController().signal,
    )
  try {
    expect((await run()).tracks[0][0]).toMatchObject({ view: "source", labels: ["return 2"] })
    denied = true
    await expect(run()).rejects.toThrow(PolicyError)
    expect(mock).toHaveBeenCalledTimes(4)
  } finally {
    mock.mockRestore()
  }
})
