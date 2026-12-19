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
type Brief = z.infer<typeof brief>
export function spokenRange(input: Pick<Brief, "words" | "teaching">) {
  const tolerance = Math.floor(Math.max(15, input.words * (input.teaching ? 0.14 : 0.28)))
  return { min: Math.max(1, input.words - tolerance), max: input.words + tolerance }
}

// Only validated integer values go into instructions. Source text, paths
// and the viewer's request stay in the untrusted data message.
export function chapterLimits(input: Pick<Brief, "words" | "teaching" | "sources">) {
  const { min, max } = spokenRange(input)
  const ids = input.sources.map((s) => s.file)
  return `
Aim for ${input.words} spoken words across the full chapter. Required range ${min} to ${max}.
Count only whitespace-separated narration words. Do not count titles or directions.
For a minute, prefer 6–8 distinct scenes and steady shots. A second receive or next operation in
the SAME run can be the replay. Avoid unrelated paths and invented execution traces.
Use only these global file IDs: ${ids.join(", ")}. Copy the one-based line number printed beside the decisive source line.`
}

// Keep chapter-specific constraints inside the agent's bounded validation/retry loop.
export function chapterScript(input: z.infer<typeof brief>) {
  return script.superRefine(({ shots }, ctx) => {
    if (shots.some((s) => /^(scene|slide|chapter|step)\s*\d|^\d+\s*\/\s*\d+/i.test(s.title)))
      ctx.addIssue({ code: "custom", path: ["shots"], message: "Remove presentation counters" })
    const checkDelivery = !!input.experiment || input.chapter.seconds >= 110
    if (checkDelivery && shots.length) listeningChecks(shots, input.words, input.position === 1, ctx)
    const count = shots.reduce((n, s) => n + s.narration.split(/\s+/).length, 0)
    const { min, max } = spokenRange(input)
    if (count < min || count > max)
      ctx.addIssue({
        code: "custom",
        path: ["shots"],
        message: `Counted ${count} spoken words. Aim for ${input.words} words. Required range ${min} to ${max}.`,
      })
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
          message: source
            ? `Line ${shot.line} of file ${shot.file} is unavailable, blank or too long. Cite a supplied nonempty line up to 264 characters.`
            : `Unknown file ID ${shot.file}. Use one of ${input.sources.map((s) => s.file).join(", ")}.`,
        })
    }
  })
}
export const revision = brief.extend({ draft: script, corrections, feedback: feedback.optional() })
export function write(input: z.infer<typeof brief>, signal: AbortSignal) {
  const parsed = brief.parse(input)
  return agent(brief, chapterScript(parsed), prompt.writerPrompt + precision + chapterLimits(parsed))(parsed, signal)
}
export function review(input: z.infer<typeof revision>, signal: AbortSignal) {
  const parsed = revision.parse(input)
  return agent(revision, chapterScript(parsed), prompt.reviewPrompt + precision + chapterLimits(parsed))(parsed, signal)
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
