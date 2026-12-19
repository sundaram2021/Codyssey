import { suggestion } from "./optional"
import { repeatedPassages } from "./pacing"
import type { Shot } from "./contracts"
import { review } from "./crew"
import { critique, score } from "./storyroom"
import type { Log } from "./contracts"

export async function editChapter(
  input: Parameters<typeof review>[0],
  signal: AbortSignal,
  log: Log,
  canRewrite: boolean,
  earlier: Shot[] = [],
) {
  const approved = await review(input, signal)
  if (!input.teaching) return approved
  log("Audience", "Reviewing the spoken script and visual directions separately")
  const initial = await suggestion(log, "Audience", "Using the reviewed script without an audience score", signal, () =>
    critique(approved.shots, input, signal, log),
  )
  if (!initial) return approved
  const repeated = repeatedPassages(approved.shots, earlier)
  if (repeated.length) {
    initial.ear.repair = (
      "Passages " +
      repeated.join(", ") +
      " repeat a title or extended phrase. Replace repeated teaching with a new consequence. " +
      initial.ear.repair
    ).slice(0, 600)
  }
  const weak =
    repeated.length > 0 ||
    score(initial) < 85 ||
    initial.ear.clarity < 8 ||
    initial.ear.continuity < 8 ||
    initial.ear.originality < 7 ||
    initial.eye.visual < 7
  if (!canRewrite || !weak) return approved
  // Never resurrect a disputed take. Both candidates must see the same corrections,
  // and the selected one still goes through camera design and the independent audit.
  if (input.corrections?.length) log("Story editor", "Checking the repaired explanation against its listening target")
  log("Story editor", "Rewriting unclear or predictable passages")
  const attempt = await suggestion(log, "Story editor", "Keeping the reviewed script", signal, async () => {
    const revision = await review({ ...input, draft: approved, feedback: initial }, signal)
    const revised = await critique(revision.shots, input, signal, log)
    return { revision, revised }
  })
  if (!attempt) return approved
  const { revision, revised } = attempt
  const keep =
    repeatedPassages(revision.shots, earlier).length <= repeated.length &&
    score(revised) >= score(initial) &&
    revised.ear.clarity >= initial.ear.clarity &&
    revised.ear.continuity >= initial.ear.continuity &&
    revised.eye.visual >= initial.eye.visual
  log("Story editor", keep ? "Kept the revised reading" : "Retained the stronger first reading", "done")
  return keep ? revision : approved
}
