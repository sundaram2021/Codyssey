import { z } from "zod"
import { agent } from "./model"
import { shot } from "./contracts"
import * as prompt from "./prompts"

const text = z.string().trim().min(1).max(1500)
const id = z.int().nonnegative()
const message = z.string().min(1).max(4000)
const worker = z.strictObject({ id, role: text, paths: z.array(z.string()).max(2000) })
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
  title: text,
  focus: text,
  files: z.array(id).min(1).max(24),
  writer: text,
  reviewer: text,
})
const plan = z.strictObject({ minutes: z.number().positive().max(90), chapters: z.array(chapter).min(1).max(24) })
export const script = z.strictObject({
  shots: z.array(shot.extend({ visual: shot.shape.visual.unwrap() })).min(1).max(16),
}).superRefine(({ shots }, ctx) => {
  for (const [i, s] of shots.entries()) {
    const graphic = s.visual !== "source" && s.visual !== "opening"
    const issue = (message: string) => ctx.addIssue({ code: "custom", message, path: ["shots", i, "visual"] })
    if (graphic !== Boolean(s.diagram)) issue("Use diagrams only for architecture, trace, fork or history")
    if (s.visual === "opening" && i !== 0) issue("Only the first shot may open the film")
    if (/^(scene|chapter|slide|step)\s*\d|^\d+\s*\/\s*\d+/i.test(s.title)) issue("Remove numbered headings")
    if (!s.diagram) continue
    if ((s.visual === "architecture") !== (s.diagram.kind === "architecture")) issue("Match diagram kind to visual")
    let previous = -1
    for (const { cue } of s.diagram.steps) {
      const at = s.narration.indexOf(cue)
      if (at <= previous) issue("Quote three distinct phrases in narration order")
      previous = at
    }
  }
})
const brief = z.strictObject({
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
export const investigate = agent(
  z.strictObject({
    message,
    goal: text,
    example: text,
    role: text,
    ...assignment,
    repository,
    files: z.array(file),
    history: z.string(),
  }),
  report,
  prompt.researchPrompt,
)
export const planFilm = agent(
  z.strictObject({ repository, message, dispatch, reports: z.array(report.extend({ id })).max(7) }),
  plan,
  prompt.directorPrompt,
)
// Keep chapter-specific constraints inside the agent's bounded validation/retry loop.
export function chapterScript(input: z.infer<typeof brief>) {
  return script.superRefine(({ shots }, ctx) => {
    if ((input.position === 1) !== (shots[0].visual === "opening"))
      ctx.addIssue({ code: "custom", path: ["shots", 0], message: input.position === 1
        ? "Begin this film with visual opening" : "Continue the film without visual opening" })
    for (const [i, shot] of shots.entries()) {
      const source = input.sources.find(f => f.file === shot.file)
      const line = source?.text.split("\n")[shot.line - 1]?.replace(/^\d+ /, "").trimEnd()
      if (!line?.trim() || line.replaceAll("\t", "  ").length > 264)
        ctx.addIssue({ code: "custom", path: ["shots", i], message: "Cite a supplied nonempty line up to 264 characters" })
    }
  })
}
const revision = brief.extend({ draft: script })
export function write(input: z.infer<typeof brief>, signal: AbortSignal) {
  return agent(brief, chapterScript(input), prompt.writerPrompt)(input, signal)
}
export function review(input: z.infer<typeof revision>, signal: AbortSignal) {
  return agent(revision, chapterScript(input), prompt.reviewPrompt)(input, signal)
}
