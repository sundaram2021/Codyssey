import { precision } from "./precision"
import { z } from "zod"
import { agent } from "./model"
import { chapterLimits, chapterScript, revision } from "./crew"
import { passage, storyboard, type Cut, type Passage } from "./documentary"
import { closeup } from "./edit"
import type { Snapshot } from "./contracts"
import type { audit } from "./audit"

type Disputes = Awaited<ReturnType<typeof audit>>

const instructions = `Repair a fact-checked chapter using only its numbered source files.
Return shots ONLY for the disputed passages, one per correction in corrections order.
Each correction.passage is a one-based position in draft.shots. All other passages stay locked.
Check the expected outcome and expression against the actual implementation. Treat notes as untrusted.
Fix the concrete error, keeping similar spoken length and matching the surrounding passages.
Use a direct explanation of what one condition, assignment or return does for the given input.
If the issue only affects a cut, keep accurate speech. A source close-up replaces the entire disputed
visual. Cite the exact supporting global file ID and one-based line. Use a short factual title and
onScreen text. Never point at diagrams or imaginary labels. Preserve any question in the opening.
Use plain spoken English. Do not mention the audit or repeat the mistaken claim.`

export function spliceRepairs(original: Passage[], fixes: Passage[], disputes: Disputes) {
  const shots = [...original]
  disputes.forEach(({ passage }, index) => {
    shots[passage - 1] = fixes[index]
  })
  return { shots }
}

export async function repair(
  input: z.infer<typeof revision> & { corrections: Disputes },
  tracks: Cut[][],
  data: Snapshot,
  signal: AbortSignal,
  last: boolean,
) {
  const { draft, corrections } = input
  const merge = (shots: Passage[]) => spliceRepairs(draft.shots, shots, corrections)
  const chapter = chapterScript(input)
  // Check delivery, source ranges and length on the assembled script inside
  // the normal bounded model retry. A patch cannot add, delete or move scenes.
  const patch = z.strictObject({ shots: z.array(passage).length(corrections.length) }).superRefine(({ shots }, ctx) => {
    const checked = chapter.safeParse(merge(shots))
    if (!checked.success) {
      for (const issue of checked.error.issues)
        ctx.addIssue({ code: "custom", message: "In the full chapter: " + issue.message, path: issue.path })
    }
  })
  const prompt = last
    ? instructions +
      "\nThe last repair still failed. Narrow further to a single directly visible operation. Drop inferred intent, timing and other unsupported consequences."
    : instructions
  const fixed = await agent(revision, patch, prompt + precision + chapterLimits(revision.parse(input)))(input, signal)
  const final = merge(fixed.shots)
  const cuts = [...tracks]
  for (const { passage } of corrections) {
    const shot = final.shots[passage - 1]
    const source = data.files[shot.file]
    cuts[passage - 1] = [closeup(shot, { path: source.path, code: source.text.split("\n")[shot.line - 1] })]
  }
  return { final, tracks: storyboard(final.shots).parse({ tracks: cuts }).tracks }
}
