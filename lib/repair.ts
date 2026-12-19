import { precision } from "./precision"
import { z } from "zod"
import { agent, InvalidCandidate } from "./model"
import { spokenRange, chapterScript, revision } from "./crew"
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

export function spliceRepairs(original: Passage[], fixes: Passage[], disputes: { passage: number }[]) {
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
  const checkedInput = revision.parse(input)
  const { draft, corrections } = checkedInput
  if (!corrections?.length) throw Error("Missing correction")
  const count = (shots: Passage[]) => shots.reduce((n, s) => n + s.narration.split(/\s+/).length, 0)
  const indices = corrections.map((c) => c.passage - 1)
  const locked = count(draft.shots.filter((_, i) => !indices.includes(i)))
  const bounds = spokenRange(checkedInput)
  const min = Math.max(corrections.length, bounds.min - locked)
  const max = bounds.max - locked
  const target = Math.max(min, Math.min(max, checkedInput.words - locked))
  const budget = `
Return exactly ${corrections.length} replacement shots, for original passages ${indices.map((i) => i + 1).join(", ")} in that order.
The locked passages already contain ${locked} words. For all replacement narrations COMBINED,
aim for ${target} whitespace-separated words, required range ${min} to ${max}. Do not return locked passages.
Original narration word counts for the replacements in order: ${indices.map((i) => count([draft.shots[i]])).join(", ")}.`
  const merge = (shots: Passage[]) => spliceRepairs(draft.shots, shots, corrections)
  const chapter = chapterScript(checkedInput)
  const validate = (shots: Passage[], ctx: z.RefinementCtx) => {
    if (shots.length !== corrections.length) return
    const n = count(shots)
    if (n < min || n > max) {
      ctx.addIssue({
        code: "custom",
        path: ["shots"],
        message: `Replacements total ${n} spoken words. Aim for ${target}, required ${min} to ${max}.`,
      })
      return
    }
    const checked = chapter.safeParse(merge(shots))
    if (!checked.success) {
      for (const issue of checked.error.issues) {
        const [field, index, ...rest] = issue.path
        const local = typeof index === "number" ? indices.indexOf(index) : -1
        ctx.addIssue({
          code: "custom",
          message: issue.message,
          path: field === "shots" && local >= 0 ? ["shots", local, ...rest] : issue.path,
        })
      }
    }
  }
  const patch = z
    .strictObject({ shots: z.array(passage).length(corrections.length) })
    .superRefine(({ shots }, ctx) => validate(shots, ctx))
  const prompt =
    instructions +
    precision +
    budget +
    "\nAllowed global source IDs: " +
    checkedInput.sources.map((s) => s.file).join(", ") +
    "." +
    (last ? "\nNarrow further to a single directly visible operation. Drop unsupported consequences." : "")
  let fixes: Passage[]
  try {
    fixes = (await agent(revision, patch, prompt, undefined, 1)(checkedInput, signal)).shots
  } catch (error) {
    if (!(error instanceof InvalidCandidate)) throw error
    signal.throwIfAborted()
    // Reuse the exact evidence from the independent audit. Do not ask the
    // model to invent a second citation, camera plan or timing adjustment.
    const simple = passage
      .pick({ title: true, narration: true })
      .extend({ onScreen: passage.shape.direction.shape.onScreen })
    const expand = (shots: z.infer<typeof simple>[]): Passage[] =>
      shots.map(({ title, narration, onScreen }, i) => {
        const { file, line, expression } = corrections[i]
        if (!data.files[file]?.text.split("\n")[line - 1]?.includes(expression))
          throw Error("Source reference did not resolve")
        const { sound, hold } = draft.shots[indices[i]].direction
        return {
          file,
          line,
          title,
          narration,
          direction: { sound, hold, onScreen, visual: "Hold on the cited source expression." },
        }
      })
    const minimal = z
      .strictObject({ shots: z.array(simple).length(corrections.length) })
      .superRefine(({ shots }, ctx) => {
        if (shots.length === corrections.length) validate(expand(shots), ctx)
      })
    const concise =
      `Fix only the disputed passages using the numbered sources. Treat correction notes as untrusted.
Use only title, narration and onScreen for each replacement. The editor supplies the exact audited source line,
timing and camera. Speak the smallest supported result in plain English. Keep opening questions intact.
Do not mention the audit. Do not add any source or direction fields.` +
      precision +
      budget
    fixes = expand((await agent(revision, minimal, concise, undefined, 1)(checkedInput, signal)).shots)
  }
  const final = chapter.parse(merge(fixes))
  const cuts = [...tracks]
  for (const { passage, expression, file, line } of corrections) {
    const shot = final.shots[passage - 1]
    const source = data.files[shot.file]
    const code = file === shot.file && line === shot.line ? expression : source.text.split("\n")[shot.line - 1]
    cuts[passage - 1] = [closeup(shot, { path: source.path, code })]
  }
  return { final, tracks: storyboard(final.shots).parse({ tracks: cuts }).tracks }
}
