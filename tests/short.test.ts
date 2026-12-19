import { expect, test } from "bun:test"
import { oneStory, shortTarget } from "../lib/short"
import { plan } from "../lib/crew"

const chapter = {
  title: "What happens next?",
  seconds: 100,
  arrival: "Two callers",
  departure: "A result",
  focus: "One value",
  files: [2, 3],
  writer: "Show what happens.",
  reviewer: "Check the count.",
}
const example = plan.parse({
  story: {
    film: "The second call",
    question: "Who waits?",
    guide: "letter",
    image: "A queue",
    resolution: "Both receive a value",
  },
  minutes: 5,
  chapters: [chapter, { ...chapter, files: [3, 5] }, { ...chapter, files: [6], departure: "Revisit the question" }],
})

test("a focused question stays with one writer without losing evidence across chapters", () => {
  const target = shortTarget("What happens if these calls overlap? Explain in five minutes.")
  expect(target).toBe(300)
  const joined = plan.parse(oneStory(example, target))
  expect(joined.chapters).toHaveLength(1)
  expect(joined.chapters[0]).toMatchObject({
    files: [2, 3, 5, 6],
    seconds: 300,
    arrival: "Two callers",
    departure: "Revisit the question",
  })
  expect(example.chapters).toHaveLength(3)
})

test("the short path preserves explicit chapter requests, tours and larger evidence sets", () => {
  for (const message of [
    "an overview in 3 minutes",
    "two chapters in 5 minutes",
    "five minutes in three parts",
    "in under five minutes",
    "explain in 10 minutes",
  ]) {
    expect(shortTarget(message)).toBeUndefined()
    expect(oneStory(example, shortTarget(message))).toBe(example)
  }
  const many = {
    ...example,
    chapters: example.chapters.map((c, i) => ({ ...c, files: Array.from({ length: 10 }, (_, j) => 10 * i + j) })),
  }
  expect(oneStory(many, 300)).toBe(many)
})
