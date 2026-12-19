import { review } from "./crew"
import { suggestion } from "./optional"
import { critique, score, type feedback } from "./storyroom"
import type { Log } from "./contracts"
import type { z } from "zod"

type Brief = Parameters<typeof review>[0]
type Script = Awaited<ReturnType<typeof review>>
type Rating = z.infer<typeof feedback>

export function preferRevision(original: Rating, revision: Rating) {
  return (
    score(revision) >= score(original) &&
    revision.ear.clarity >= original.ear.clarity &&
    revision.ear.continuity >= original.ear.continuity &&
    revision.eye.visual >= original.eye.visual
  )
}

// For a single short chapter, source review and the blind audience use the
// same writer's draft. Neither waits for or sees the other's assessment.
// Compare two independently reviewed scripts, never the unchecked draft.
export async function readings(input: Brief, signal: AbortSignal, log: Log) {
  const stop = new AbortController()
  const shared = AbortSignal.any([signal, stop.signal])
  const rate = (script: Script) => critique(script.shots, input, shared, () => {})
  const assess = async (script: Script) => {
    const rating = await suggestion(log, "Audience", "Keeping the checked reading", shared, () => rate(script))
    return { script, rating }
  }
  try {
    log("Audience", "Checking the narration and visuals alongside source review")
    const [first, second] = await Promise.all([
      review(input, shared).then(assess),
      suggestion(log, "Story editor", "Keeping the source review", shared, async () => {
        const feedback = await rate(input.draft)
        log("Story editor", "Testing a second reading against the same sources")
        return assess(await review({ ...input, feedback }, shared))
      }),
    ])
    const takeSecond = first.rating && second?.rating && preferRevision(first.rating, second.rating)
    const chosen = takeSecond && second ? second : first
    const rating = chosen.rating
    log(
      "Audience",
      rating
        ? `Editorial estimate ${score(rating)}/100 · clarity ${rating.ear.clarity}/10 · visual teaching ${rating.eye.visual}/10`
        : "Source review completed without an audience score",
      "done",
    )
    log("Story editor", takeSecond ? "Kept the revised reading" : "Kept the first source review", "done")
    return chosen.script
  } catch (error) {
    stop.abort()
    throw error
  }
}
