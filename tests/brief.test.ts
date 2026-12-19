import { expect, test } from "bun:test"
import { spokenRange, chapterLimits, chapterScript } from "../lib/crew"
const teaching = {
  stakes: "one",
  prediction: "one",
  experiment: "one",
  misconception: "one",
  callback: "one",
  vocabulary: "one",
}
const sources = [{ file: 414, path: "private path", text: "1 return 1" }]
const input = { words: 144, teaching, sources }
test("chapter prompts carry numeric constraints and global IDs without copying raw source", () => {
  const prompt = chapterLimits(input)
  expect(prompt).toContain("144 spoken words")
  expect(prompt).toContain("124 to 164")
  expect(prompt).toContain("file IDs: 414")
  expect(prompt).not.toContain("private path")
  expect(prompt).not.toContain("return 1")
  expect(spokenRange({ words: 10 })).toEqual({ min: 1, max: 25 })
})
test("the same word window drives validation and measured repair feedback", () => {
  const schema = chapterScript({
    ...input,
    chapter: {
      title: "test",
      focus: "test",
      seconds: 60,
      files: [414],
      arrival: "one",
      departure: "one",
      writer: "one",
      reviewer: "one",
    },
    goal: "one",
    example: "one",
    repository: "org/repo",
    route: [],
    covered: [],
    history: "",
    previous: "",
    message: "test",
    position: 1,
    total: 1,
    story: { film: "film", resolution: "end", question: "why?", guide: "folio", image: "image" },
  })
  const check = (count: number, file = 414) =>
    schema.safeParse({
      shots: [
        {
          file,
          line: 1,
          title: "return",
          narration: Array(count).fill("one").join(" "),
          direction: { visual: "example", onScreen: "return", sound: "silence", hold: 0 },
        },
      ],
    })
  expect(check(123).error?.message).toContain("Counted 123 spoken words")
  expect(check(124).success).toBe(true)
  expect(check(164).success).toBe(true)
  expect(check(165).error?.message).toContain("124 to 164")
  expect(check(144, 0).error?.message).toContain("Unknown file ID 0. Use one of 414")
})
