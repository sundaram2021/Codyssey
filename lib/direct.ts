import { z } from "zod"
import { ask } from "./model"
import { shot, type Log, type Snapshot, type Shot } from "./contracts"

const outline = z.object({
  example: z.string(),
  minutes: z.number().positive().max(90),
  chapters: z
    .array(z.object({ title: z.string(), focus: z.string() }))
    .min(1)
    .max(24),
})
const report = z.object({ facts: z.array(z.string()).max(30) })
const script = z.object({ shots: z.array(shot).min(1).max(16) })

export function validateShots(shots: Shot[], snapshot: Snapshot) {
  for (const s of shots) {
    const lines = snapshot.files[s.file]?.text.split("\n")
    if (!lines?.[s.line - 1]?.trim()) throw Error("Source reference did not resolve")
  }
  return shots
}

export async function direct(data: Snapshot, message: string, log: Log, signal: AbortSignal) {
  const files = data.files.map(({ path, text }, file) => ({ file, path, text }))
  const count = Math.min(
    6,
    Math.max(
      1,
      Math.ceil(files.length / 100),
      Math.ceil(files.reduce((n, f) => n + f.text.length, 0) / 1400000),
    ),
  )
  const groups = Array.from({ length: count }, () => [] as typeof files)
  let index = 0,
    used = 0
  for (const f of files) {
    groups[index].push(f)
    used += f.text.length
    if (index < count - 1 && (used >= 1400000 || groups[index].length >= Math.ceil(files.length / count))) {
      index++
      used = 0
    }
  }
  const tasks = [
    {
      role: "Git historian",
      input: data.history,
      goal: "Describe relevant changes with commit IDs. Never infer motive.",
    },
    ...groups
      .filter((g) => g.length)
      .map((g, i) => ({
        role: "Source agent " + (i + 1),
        input: g,
        goal: "Trace calls, inputs, state changes, outputs and edge cases. Cite file numbers and symbols in each fact.",
      })),
  ]
  log("Orchestrator", "Assigned " + tasks.length + " parallel SubQ investigations", "done")
  const research = await Promise.all(
    tasks.map(async (t) => {
      log(t.role, t.goal.split(".")[0])
      const result = await ask(
        report,
        t.goal + ' Return {"facts":["..."]}, at most 30 concise findings.',
        { request: message, evidence: t.input },
        signal,
      )
      log(t.role, result.facts.length + " findings", "done")
      return result.facts
    }),
  )
  log("Director", "Ordering chapters around one working example")
  const plan = await ask(
    outline,
    `Design a focused technical documentary, respecting audience and request.
  Return {"example":"concrete input to follow","minutes":5,"chapters":[{"title":"question","focus":"what to trace"}]}.
  Choose duration by depth, 90 minutes maximum. Allow one chapter per 1–5 minutes, up to 24.
  Open on an observable outcome. Trace causes. Include failure modes, relevant history and a first contribution.
  Never pad the film. Avoid claims of observed execution.`,
    { message, research },
    signal,
  )
  log("Director", plan.chapters.length + " chapters · target " + plan.minutes + " min", "done")
  const result: Shot[] = []
  for (const [i, chapter] of plan.chapters.entries()) {
    const role = "Writer " + (i + 1)
    log(role, chapter.title)
    const relevant = files
      .map((f) => ({
        f,
        score:
          research.flat().filter((fact) => fact.includes(f.path) || fact.includes("file " + f.file + " "))
            .length + chapter.focus.split(/\W+/).filter((w) => w.length > 3 && f.text.includes(w)).length,
      }))
      .sort((a, b) => b.score - a.score)
    let left = 700000
    const sources = relevant
      .filter(({ f }) => (left -= f.text.length) > 0)
      .map(({ f }) => ({
        ...f,
        text: f.text
          .split("\n")
          .map((s, n) => n + 1 + " " + s)
          .join("\n"),
      }))
    const context = { message, plan, chapter, research, sources, previous: result.at(-1)?.narration }
    const draft = await ask(
      script,
      `Write only the specified chapter. Return {"shots":[{"file":0,"line":1,
    "title":"Short scene heading","narration":"Natural spoken English"}]}. Use exact numeric file IDs
    and numbered nonempty lines from sources. Aim for ${Math.round((plan.minutes * 125) / plan.chapters.length)}
    words across 1–16 shots. Each shot has a title of up to 54 characters and 15–850 characters of speech.
    Pair with an engineer. Predict what changes, trace a concrete value, then explain why.
    Avoid greetings, hype, reading syntax aloud, repeating the introduction or inventing results.`,
      context,
      signal,
    )
    log(role, draft.shots.length + " scenes written", "done")
    log("Reviewer", "Checking evidence for " + chapter.title)
    const checked = await ask(
      script,
      `Review and correct this chapter against numbered source lines.
    Return {"shots":[{"file":0,"line":1,"title":"...","narration":"..."}]} with corrected shots.
    Keep original detail and pacing. Remove unsupported claims. Correct wrong file IDs, blank lines and
    mismatched narration. Use 1-16 shots, titles up to 54 characters, narration 15-850 characters each.`,
      { draft, sources, history: data.history },
      signal,
    )
    result.push(...validateShots(checked.shots, data))
    log("Reviewer", "Source ranges verified", "done")
  }
  return result
}
