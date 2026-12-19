import { review } from "./crew"
import { critique, score } from "./storyroom"
import type { Log } from "./contracts"

export async function editChapter(
  input: Parameters<typeof review>[0],
  signal: AbortSignal,
  log: Log,
  canRewrite: boolean,
) {
  const approved = await review(input, signal)
  if (!input.teaching) return approved
  log("Audience", "Reviewing the spoken script and visual directions separately")
  const initial = await critique(approved.shots, input, signal, log)
  const weak =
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
  const revision = await review({ ...input, draft: approved, feedback: initial }, signal)
  const revised = await critique(revision.shots, input, signal, log)
  const keep = score(revised) >= score(initial) && revised.ear.clarity >= initial.ear.clarity
  log("Story editor", keep ? "Kept the revised reading" : "Retained the stronger first reading", "done")
  return keep ? revision : approved
}
