import { precision } from "./precision"
import { empiricalClaim, sentences } from "./claims"
import { experiment, listeningChecks } from "./experiment"
import { teaching, feedback } from "./storyroom"
import { editTracks, closeup } from "./edit"
import { corrections } from "./audit"
import { z } from "zod"
import { agent, InvalidCandidate } from "./model"
import { story, screenplay, storyboard, passage, cut } from "./documentary"
import * as prompt from "./prompts"

import { chapter, text, id, message, repository, file, report } from "./planning"
export { plan, assign, investigate, planFilm } from "./planning"

export const script = screenplay
const brief = z.strictObject({
  research: z.array(report.extend({ id })).max(8).optional(),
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
// Keep chapter-specific constraints inside the agent's bounded validation/retry loop.
export function chapterScript(input: z.infer<typeof brief>) {
  return script.superRefine(({ shots }, ctx) => {
    if (shots.some((s) => /^(scene|slide|chapter|step)\s*\d|^\d+\s*\/\s*\d+/i.test(s.title)))
      ctx.addIssue({ code: "custom", path: ["shots"], message: "Remove presentation counters" })
    const checkDelivery = !!input.experiment || input.chapter.seconds >= 110
    if (checkDelivery && shots.length) listeningChecks(shots, input.words, input.position === 1, ctx)
    const count = shots.reduce((n, s) => n + s.narration.split(/\s+/).length, 0)
    if (Math.abs(count - input.words) > Math.max(15, input.words * (input.teaching ? 0.14 : 0.28)))
      ctx.addIssue({ code: "custom", path: ["shots"], message: "Adjust total spoken words to " + input.words })
    for (const [i, shot] of shots.entries()) {
      if (checkDelivery && sentences(shot.narration).some((m) => empiricalClaim(m[0])))
        ctx.addIssue({
          code: "custom",
          path: ["shots", i, "narration"],
          message:
            "Only source was inspected. Replace unmeasured frequency or reported tool output with an explicit conditional example. Update the picture to agree.",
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
export const revision = brief.extend({ draft: script, corrections, feedback: feedback.optional() })
export function write(input: z.infer<typeof brief>, signal: AbortSignal) {
  return agent(brief, chapterScript(input), prompt.writerPrompt + precision)(input, signal)
}
export function review(input: z.infer<typeof revision>, signal: AbortSignal) {
  return agent(revision, chapterScript(input), prompt.reviewPrompt + precision)(input, signal)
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
  const size = Math.ceil(count / Math.ceil(count / (count <= 9 ? 3 : 5)))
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
