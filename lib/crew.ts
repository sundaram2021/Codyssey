import { empiricalClaim, sentences } from "./claims"
import { oneStory, shortTarget } from "./short"
import { experiment, listeningChecks } from "./experiment"
import { section } from "./insights"
import { teaching, feedback } from "./storyroom"
import { editTracks, closeup } from "./edit"
import { corrections } from "./audit"
import { z } from "zod"
import { agent, InvalidCandidate } from "./model"
import { story, screenplay, storyboard, passage, cut } from "./documentary"
import * as prompt from "./prompts"

const text = z.string().trim().min(1).max(1500)
const id = z.int().nonnegative()
const message = z.string().min(1).max(4000)
const worker = z.strictObject({ id, role: text, paths: z.array(z.string()).max(12000) })
const assignment = { instruction: text, scope: text, evidence: text, challenge: text }
const mission = z.strictObject({ id, ...assignment })
const repository = z.string().min(1).max(144)
const dispatch = z.strictObject({ goal: text, example: text, assignments: z.array(mission).min(1).max(7) })
const file = z.strictObject({ file: id, path: z.string(), text: z.string().min(1) })
const report = z.strictObject({
  facts: z.array(text).max(24),
  files: z.array(id).max(32),
  gaps: z.array(text).max(6),
})
const chapter = z.strictObject({
  title: text.max(100),
  seconds: z.int().min(1).max(420),
  arrival: text,
  departure: text,
  focus: text,
  files: z.array(id).min(1).max(24),
  writer: text,
  reviewer: text,
})
export const plan = z
  .strictObject({
    story,
    minutes: z.number().positive().max(90),
    chapters: z.array(chapter).min(1).max(24),
  })
  .superRefine(({ minutes, chapters }, ctx) => {
    if (Math.abs(chapters.reduce((sum, c) => sum + c.seconds, 0) - minutes * 60) > Math.max(2, minutes * 1.2))
      ctx.addIssue({ code: "custom", path: ["chapters"], message: "Sum chapter seconds to minutes times sixty" })
  })
export const script = screenplay
const brief = z.strictObject({
  teaching: teaching.optional(),
  experiment: experiment.optional(),
  story,
  route: z.array(chapter.pick({ title: true, arrival: true, departure: true })).max(24),
  covered: z.array(text).max(384),
  repository,
  message,
  goal: text,
  example: text,
  chapter,
  position: id,
  total: z.int().positive(),
  words: z.int().positive(),
  previous: z.string(),
  sources: z.array(file).min(1),
  history: z.string(),
})
export const assign = agent(
  z.strictObject({ repository, message, workers: z.array(worker).min(1).max(7) }),
  dispatch,
  prompt.dispatchPrompt,
)
const investigation = z.strictObject({
  message,
  goal: text,
  example: text,
  role: text,
  ...assignment,
  repository,
  files: z.array(file),
  history: z.string(),
})
export function investigate(input: z.infer<typeof investigation>, signal: AbortSignal) {
  const ids = new Set(input.files.map((f) => f.file))
  const scoped = report.refine((r) => r.files.every((n) => ids.has(n)), {
    message: "Use only the supplied file IDs. For Git history, return an empty files array.",
  })
  return section("Research", input.files.length, () =>
    agent(investigation, scoped, prompt.researchPrompt)(input, signal),
  )
}
const treatment = z.strictObject({
  repository,
  message,
  dispatch,
  sharedExample: text.optional(),
  reports: z.array(report.extend({ id })).max(8),
  originals: z.array(file).max(12000),
})
export function planFilm(input: z.infer<typeof treatment>, signal: AbortSignal) {
  const ids = new Set([...input.reports.flatMap((r) => r.files), ...input.originals.map((f) => f.file)])
  const target = shortTarget(input.message)
  const instructions = target
    ? prompt.directorPrompt +
      "\nFor this focused film deliver exactly ONE chapter of " +
      target +
      " seconds. One setup, one experiment, one replay in the same chapter. Select only the necessary files."
    : prompt.directorPrompt
  const scoped = plan.refine((p) => p.chapters.every((c) => c.files.every((id) => ids.has(id))), {
    message: "Every chapter must use only supplied original or reported file IDs.",
  })
  return section("Director", input.originals.length, () =>
    agent(treatment, scoped, instructions)(input, signal).then((result) => oneStory(result, target)),
  )
}
// Keep chapter-specific constraints inside the agent's bounded validation/retry loop.
export function chapterScript(input: z.infer<typeof brief>) {
  return script.superRefine(({ shots }, ctx) => {
    if (shots.some((s) => /^(scene|slide|chapter|step)\s*\d|^\d+\s*\/\s*\d+/i.test(s.title)))
      ctx.addIssue({ code: "custom", path: ["shots"], message: "Remove presentation counters" })
    if (input.experiment) listeningChecks(shots, input.words, input.position === 1, ctx)
    const count = shots.reduce((n, s) => n + s.narration.split(/\s+/).length, 0)
    if (Math.abs(count - input.words) > Math.max(15, input.words * (input.teaching ? 0.14 : 0.28)))
      ctx.addIssue({ code: "custom", path: ["shots"], message: "Adjust total spoken words to " + input.words })
    for (const [i, shot] of shots.entries()) {
      if (input.experiment && sentences(shot.narration).some(m => empiricalClaim(m[0])))
        ctx.addIssue({
          code: "custom",
          path: ["shots", i, "narration"],
          message: "Only source was inspected. Replace unmeasured frequency or reported tool output with an explicit conditional example. Update the picture to agree.",
        })
      const source = input.sources.find((f) => f.file === shot.file)
      const line = source?.text.split("\n")[shot.line - 1]?.replace(/^\d+ /, "").trimEnd()
      if (!line?.trim() || line.replaceAll("\t", "  ").length > 264)
        ctx.addIssue({
          code: "custom",
          path: ["shots", i],
          message: "Cite a supplied nonempty line up to 264 characters",
        })
    }
  })
}
const revision = brief.extend({ draft: script, corrections, feedback: feedback.optional() })
export function write(input: z.infer<typeof brief>, signal: AbortSignal) {
  return agent(brief, chapterScript(input), prompt.writerPrompt)(input, signal)
}
export function review(input: z.infer<typeof revision>, signal: AbortSignal) {
  return agent(revision, chapterScript(input), prompt.reviewPrompt)(input, signal)
}

const designInput = z.strictObject({
  experiment: experiment.optional(),
  story,
  act: text,
  lines: z.array(passage).min(1).max(16),
  anchors: z.array(z.object({ path: z.string(), code: z.string() })).max(16),
  previous: z.string().max(420),
  opening: cut.nullable(),
  finale: z.boolean(),
  corrections,
  offset: z.int().nonnegative(),
  count: z.int().positive(),
})
// Short batches keep one mistimed cue from invalidating an entire act.
// All batches still pass the same global concurrency gate and full chapter audit.
export async function design(input: Omit<z.infer<typeof designInput>, "offset" | "count">, signal: AbortSignal) {
  const stop = new AbortController()
  const shared = AbortSignal.any([stop.signal, signal])
  const count = input.lines.length
  const size = Math.ceil(count / Math.ceil(count / 5))
  const batches = Array.from({ length: Math.ceil(count / size) }, async (_, i) => {
    const offset = i * size
    const lines = input.lines.slice(offset, offset + size)
    const payload = {
      ...input,
      lines,
      offset,
      count,
      anchors: input.anchors.slice(offset, offset + size),
      previous: offset ? input.lines[offset - 1].direction.visual : input.previous,
      finale: input.finale && offset + size >= count,
    }
    try {
      return await agent(designInput, storyboard(lines), prompt.designPrompt, (raw) =>
        editTracks(raw, lines, payload.anchors),
      )(payload, shared)
    } catch (error) {
      // This optional creative step can fall back to the reviewed source.
      // Refusals, provider errors and cancellation always propagate.
      if (!(error instanceof InvalidCandidate)) throw error
      return storyboard(lines).parse({ tracks: lines.map((l, i) => [closeup(l, payload.anchors[i])]) })
    }
  })
  try {
    const results = await Promise.all(batches)
    return { tracks: results.flatMap((r) => r.tracks) }
  } catch (error) {
    stop.abort()
    throw error
  }
}
