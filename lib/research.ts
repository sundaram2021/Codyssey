import { mapRepository, leads, type EvidenceMap } from "./trace"
import { assign, investigate, planFilm } from "./planning"
import { planLesson } from "./lesson"
import { shortTarget } from "./short"
import { reconcile } from "./evidence"
import type { Snapshot, Log } from "./contracts"
import { InvalidCandidate, ContextLimit } from "./model"

export function partition(data: Snapshot) {
  const files = data.files.map((f, file) => ({ ...f, file }))
  const count = Math.min(
    6,
    Math.max(1, Math.ceil(files.length / 100), Math.ceil(files.reduce((n, f) => n + f.text.length, 0) / 1400000)),
  )
  const groups = Array.from({ length: count }, () => ({ size: 0, files: [] as typeof files }))
  const target = files.reduce((n, f) => n + f.text.length, 0) / count
  let i = 0
  for (const f of files) {
    if (i < count - 1 && groups[i].size >= target) i++
    groups[i].files.push(f)
    groups[i].size += f.text.length
  }
  return [
    { role: "Git historian", files: [] as typeof files, history: data.history },
    ...groups
      .filter((g) => g.files.length)
      .map((g, n) => ({ role: "Source agent " + (n + 1), files: g.files, history: "" })),
  ]
}

type Report = Awaited<ReturnType<typeof investigate>> & { id: number }
type Plan = Awaited<ReturnType<typeof planFilm>>

// Keep the independent treatment only if every grounded handoff fits in the
// single chapter. Otherwise fall back to the full report-driven director.
export function combine(plan: Plan, map: EvidenceMap, count: number) {
  if (plan.chapters.length !== 1 || map.sources.length !== count) return
  const traced = leads(map)
  if (!traced.files.length) return
  const [chapter] = plan.chapters
  const files = [...new Set([...chapter.files, ...traced.files])]
  if (files.length > 24) return
  return { ...plan, chapters: [{ ...chapter, files }] }
}

export async function researchFilm(
  data: Snapshot,
  message: string,
  repository: string,
  log: Log,
  parent: AbortSignal,
  mapped?: EvidenceMap,
) {
  const stop = new AbortController()
  const signal = AbortSignal.any([parent, stop.signal])
  const tasks = partition(data)
  const large = data.files.reduce((sum, f) => sum + f.text.length, 0) > 450000
  const target = shortTarget(message)
  const parallel = !mapped && large && target && target <= 90
  const workers = tasks.map((t, id) => ({ id, role: t.role, paths: t.files.map((f) => f.path) }))
  const dispatching = async () => {
    log("Orchestrator", "Assigning investigations across " + tasks.length + " workers")
    const dispatch = await assign({ repository, message, workers }, signal)
    log("Orchestrator", "Assigned " + tasks.length + " scoped investigations", "done")
    return dispatch
  }
  const investigating = async (dispatch: Awaited<ReturnType<typeof assign>>) => {
    const { goal, assignments } = dispatch
    const example = mapped && leads(mapped).files.length ? mapped.result.answer : dispatch.example
    return Promise.all(
      tasks.map(async (t, id) => {
        const { instruction, scope, evidence, challenge } = assignments.find((a) => a.id === id)!
        log(t.role, t.files.length ? "Reading " + t.files.length + " source files" : "Checking recent commits")
        const report = await investigate(
          { ...t, repository, instruction, scope, evidence, challenge, message, example, goal },
          signal,
        )
        log(t.role, report.facts.length + " findings · " + report.gaps.length + " gaps", "done")
        return { ...report, id }
      }),
    )
  }
  const treatment = async (dispatch: Awaited<ReturnType<typeof assign>>, reports: Report[], sharedExample?: string) => {
    const cited = new Set(reports.flatMap((r) => r.files))
    return reconcile(data, cited, async (originals) => {
      log("Director", "Cross-checking handoffs against " + originals.length + " source files")
      const plan = await planFilm(
        { repository, message, dispatch, sharedExample, reports, originals, history: data.history },
        signal,
      )
      return { plan, complete: originals.length === data.files.length }
    })
  }
  const early = async (dispatch: Awaited<ReturnType<typeof assign>>) => {
    if (!parallel) return
    try {
      // The director and specialists independently examine the originals.
      // The writer and reviewer see both readings together, including gaps.
      const { plan, complete } = await treatment(dispatch, [])
      if (!complete || plan.chapters.length !== 1) return
      const route = plan.chapters.map(({ title, arrival, departure }) => ({ title, arrival, departure }))
      const lesson = await planLesson(
        { story: plan.story, route, goal: dispatch.goal, example: plan.story.resolution, message },
        log,
        signal,
      )
      return { plan, lesson }
    } catch (e) {
      if (!(e instanceof InvalidCandidate || e instanceof ContextLimit)) throw e
    }
  }
  try {
    const mapping = mapped ?? (large ? mapRepository(data, message, log, signal) : undefined)
    const dispatchingNow = dispatching()
    const [map, dispatch, proposal, reports] = await Promise.all([
      mapping,
      dispatchingNow,
      dispatchingNow.then(early),
      dispatchingNow.then(investigating),
    ])
    const sharedExample = map && leads(map).files.length ? map.result.answer : undefined
    const example = sharedExample ?? dispatch.example
    const goal = dispatch.goal
    if (map) reports.push({ ...leads(map), id: tasks.length })
    const merged = proposal && map && combine(proposal.plan, map, data.files.length)
    if (merged) return { plan: merged, goal, example, research: reports, lesson: proposal?.lesson }
    const { plan } = await treatment(dispatch, reports, sharedExample)
    return { plan, goal, example, research: undefined, lesson: undefined }
  } catch (e) {
    stop.abort()
    throw e
  }
}
