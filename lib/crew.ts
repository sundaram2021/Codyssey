import { z } from "zod"
import { agent } from "./model"
import { shot, diagram } from "./contracts"
import * as prompt from "./prompts"

const text = z.string().trim().min(1).max(1500)
const id = z.int().nonnegative()
const message = z.string().min(1).max(4000)
const worker = z.strictObject({ id, role: text, paths: z.array(z.string()).max(2000) })
const mission = z.strictObject({ id, instruction: text })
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
const script = z.strictObject({ shots: z.array(shot.extend({ diagram })).min(1).max(16) })
const brief = z.strictObject({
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
  z.strictObject({ message, workers: z.array(worker).min(1).max(7) }),
  dispatch,
  prompt.dispatchPrompt,
)
export const investigate = agent(
  z.strictObject({
    message,
    goal: text,
    example: text,
    role: text,
    instruction: text,
    files: z.array(file),
    history: z.string(),
  }),
  report,
  prompt.researchPrompt,
)
export const planFilm = agent(
  z.strictObject({ message, dispatch, reports: z.array(report).max(7) }),
  plan,
  prompt.directorPrompt,
)
export const write = agent(brief, script, prompt.writerPrompt)
export const review = agent(brief.extend({ draft: script }), script, prompt.reviewPrompt)
