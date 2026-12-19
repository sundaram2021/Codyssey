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
