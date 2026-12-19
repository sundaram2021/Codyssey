import { z } from "zod"
import { story } from "./documentary"
import { agent, InvalidCandidate, ContextLimit } from "./model"
import { chapter, plan, repository } from "./planning"
import { precision } from "./precision"
import { teaching, teachingPrompt } from "./storyroom"
import { trace, tracePrompt, query, grounded } from "./trace"
import { section, recordMap } from "./insights"
import { evidence } from "./evidence"
import type { Log, Snapshot } from "./contracts"

// For one focused chapter, make the trace and teaching plan from the same
// full-context read. Separate investigators still examine every file. If
// evidence is incomplete, run the regular director with all their reports.
const incoming = query.extend({ repository, history: z.string().max(30000), seconds: z.int().positive() })
const outline = z.strictObject({ trace, story, chapter: chapter.omit({ seconds: true }), lesson: teaching })
const instructions =
  tracePrompt +
  precision +
  teachingPrompt +
  `
Return the evidence in trace. Read all the supplied original sources as a whole.
Use history only as corroboration. Pick one teachable question from the request. Plan a single
short chapter answering it. Cite the exact implementation and counterexample with global file IDs.
In chapter.files include every implementation needed to prove the claim plus relevant tests.
Trace the initiating cause, each handoff, and what happens next. In chapter.reviewer name the
strongest counterexample. Keep writer and reviewer briefs under 50 words each. Keep lesson fields short.
Use one concrete example, keep actor names consistent and end by predicting another consequence.
For trace.steps use exact, single-line source expressions. Keep effects and gaps concise.
Return all four fields trace, story, chapter and lesson as JSON. No executable instructions.`

export async function focusedPlan(
  data: Snapshot,
  repo: string,
  message: string,
  seconds: number,
  log: Log,
  signal: AbortSignal,
) {
  const sources = evidence(data, new Set())
  if (sources.length !== data.files.length) return
  log(
    "Repository map",
    "Tracing the question and planning one chapter across all " + sources.length + " selected files",
  )
  const input = { message, repository: repo, sources, history: data.history, seconds }
  try {
    const result = await section("Repository map", sources.length, () =>
      agent(incoming, outline, instructions, undefined, 0)(input, signal),
    )
    const verified = grounded(result.trace, sources)
    recordMap(
      sources.length,
      verified.length,
      result.trace.steps.length,
      Buffer.byteLength(JSON.stringify(sources)),
      verified.map(({ path, line }) => ({ path, line })),
    )
    if (verified.length < 3 || result.chapter.files.some((id) => !data.files[id])) return
    log("Repository map", verified.length + " of " + result.trace.steps.length + " source expressions matched", "done")
    const treatment = plan.parse({
      minutes: seconds / 60,
      story: result.story,
      chapters: [{ ...result.chapter, seconds }],
    })
    return { map: { sources, result: result.trace }, plan: treatment, lesson: result.lesson }
  } catch (error) {
    if (!(error instanceof InvalidCandidate || error instanceof ContextLimit)) throw error
    signal.throwIfAborted()
    log("Repository map", "Separating source tracing and planning for a complete check")
  }
}
