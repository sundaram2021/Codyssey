import { repair } from "./repair"
import { numberedSources } from "./experiment"
import { planLesson, prepareExample } from "./lesson"
import { finishTracks } from "./continuity"
import { mapRepository, leads, type EvidenceMap } from "./trace"
import { editChapter } from "./editor"
import { audit } from "./audit"
import { reconcile } from "./evidence"
import { cleanEvidence, checkText } from "./policy"
import { approveChapter } from "./moderation"
import { z } from "zod"
import { shot, snapshot, type Log, type Snapshot, type Shot } from "./contracts"
import { assign, investigate, planFilm, write, design } from "./crew"
export function validateShots(shots: Shot[], data: Snapshot, allowed?: Set<number>) {
  for (const s of shots) {
    if (allowed && !allowed.has(s.file)) throw Error("Unassigned source")
    if (!data.files[s.file]?.text.split("\n")[s.line - 1]?.trim()) throw Error("Source reference did not resolve")
  }
  return shots
}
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
export type ApprovedChapter = (revision: string, shots: Array<Shot & { path: string }>) => Promise<void>
export async function direct(
  input: Snapshot,
  query: string,
  log: Log,
  parent: AbortSignal,
  repository = "this repository",
  onApproved?: ApprovedChapter,
  mapped?: EvidenceMap,
) {
  const { data, message } = z
    .strictObject({ data: snapshot, message: z.string().min(1).max(4000) })
    .parse({ data: cleanEvidence(input), message: query })
  checkText(message)
  const map =
    mapped ??
    (data.files.reduce((sum, f) => sum + f.text.length, 0) > 450000
      ? await mapRepository(data, message, log, parent)
      : undefined)
  const tasks = partition(data)
  const stop = new AbortController()
  const signal = AbortSignal.any([parent, stop.signal])
  log("Orchestrator", "Assigning investigations across " + tasks.length + " workers")
  const workers = tasks.map((t, id) => ({ id, role: t.role, paths: t.files.map((f) => f.path) }))
  const dispatch = await assign({ repository, message, workers }, signal)
  const { goal, assignments } = dispatch
  const sharedExample = map && leads(map).files.length ? map.result.answer : undefined
  const example = sharedExample ?? dispatch.example
  if (assignments.length !== tasks.length || !workers.every((w) => assignments.some((a) => a.id === w.id)))
    throw Error("Incomplete crew assignment")
  log("Orchestrator", "Assigned " + tasks.length + " scoped investigations", "done")
  const reports = await Promise.all(
    tasks.map(async (t, id) => {
      const { instruction, scope, evidence, challenge } = assignments.find((a) => a.id === id)!
      log(t.role, t.files.length ? "Reading " + t.files.length + " source files" : "Checking recent commits")
      const report = await investigate(
        { ...t, repository, instruction, scope, evidence, challenge, message, example, goal },
        signal,
      )
      const ids = new Set(t.files.map((f) => f.file))
      if (report.files.some((n) => !ids.has(n))) throw Error("Unknown research file")
      log(t.role, report.facts.length + " findings · " + report.gaps.length + " gaps", "done")
      return { ...report, id }
    }),
  ).catch((e) => {
    stop.abort()
    throw e
  })
  log("Director", "Reconciling evidence and planning chapters")
  if (map) reports.push({ ...leads(map), id: tasks.length })
  const cited = new Set(reports.flatMap((report) => report.files))
  const plan = await reconcile(data, cited, (originals) => {
    log("Director", "Cross-checking handoffs against " + originals.length + " source files")
    return planFilm({ repository, message, dispatch, sharedExample, reports, originals }, signal)
  })
  const added = new Set(plan.chapters.flatMap((c) => c.files).filter((file) => !cited.has(file)))
  if (added.size) log("Director", added.size + " extra files discovered in original source", "done")
  const total = plan.chapters.length
  const route = plan.chapters.map(({ title, arrival, departure }) => ({ title, arrival, departure }))
  const duration = Number.isInteger(plan.minutes) ? plan.minutes + " min" : Math.round(plan.minutes * 60) + " sec"
  log("Director", total + (total === 1 ? " chapter" : " chapters") + " · target " + duration, "done")
  // Very short answers skip the extra model calls.
  const teach = plan.minutes >= 0.5
  const teaching = teach
    ? await planLesson({ story: plan.story, route, goal, example, message }, log, signal)
    : undefined
  const result: Shot[] = []
  for (const [index, chapter] of plan.chapters.entries()) {
    const role = "Writer " + (index + 1)
    const ids = new Set(chapter.files)
    const sources = numberedSources(data, ids)
    const experiment =
      chapter.seconds >= 110
        ? await prepareExample(
            { question: message, hypothesis: example, story: plan.story, focus: chapter.focus, sources },
            log,
            signal,
          )
        : undefined
    const brief = {
      teaching,
      experiment,
      story: plan.story,
      route,
      covered: result.map((s) => s.title),
      repository,
      message,
      goal,
      example,
      chapter,
      position: index + 1,
      total,
      history: data.history,
      previous: result.at(-1)?.narration ?? "",
      words: Math.max(1, Math.round(chapter.seconds * (teach ? 2.4 : 2))),
      sources,
    }
    log(role, "Writing chapter " + (index + 1))
    const draft = await write(brief, signal)
    log(role, draft.shots.length + " scenes written", "done")
    const reviewer = "Reviewer " + (index + 1)
    log(reviewer, "Checking source references and safety")
    let final = await editChapter({ ...brief, draft }, signal, log, true, result)
    validateShots(final.shots, data, ids)
    log("Production designer", "Blocking the action and matching cuts to the voice")
    let { tracks } = await design(
      {
        story: plan.story,
        act: chapter.title,
        experiment,
        lines: final.shots,
        anchors: final.shots.map((s) => ({
          path: data.files[s.file].path,
          code: data.files[s.file].text.split("\n")[s.line - 1],
        })),
        opening: result[0]?.production?.cuts[0] ?? null,
        finale: index === total - 1,
        previous: result.at(-1)?.production?.direction.visual ?? "",
      },
      signal,
    )
    finishTracks(final.shots, tracks, data, experiment)
    for (let round = 0; round < 3; round++) {
      const ready = final.shots.map(({ direction, ...s }, i) =>
        shot.parse({
          ...s,
          production: { story: plan.story, act: chapter.title, direction, cuts: tracks[i] },
        }),
      )
      log("Production designer", tracks.flat().length + " camera cues matched", "done")
      const checker = "Fact check " + (index + 1)
      log(checker, "Tracing branch outcomes and on-screen values")
      const corrections = await audit({ sources, previous: brief.previous, scenes: ready }, signal)
      if (corrections.length) {
        if (round === 2) throw Error("Unresolved factual conflict")
        const count = corrections.length
        const unit = count === 1 ? "passage" : "passages"
        log(checker, `Revising ${count} disputed ${unit} against source · ${round + 1} of 2`)
        const fixed = await repair({ ...brief, draft: final, corrections }, tracks, data, signal, round === 1)
        final = fixed.final
        tracks = fixed.tracks
        validateShots(final.shots, data, ids)
        continue
      }
      log(checker, "Reviewed " + ready.length + " passages against numbered sources", "done")
      log(reviewer, "Verifying the final script and visuals")
      await approveChapter(message, ready, data, signal)
      await onApproved?.(
        data.sha,
        ready.map((s) => ({ ...s, path: data.files[s.file].path })),
      )
      result.push(...ready)
      log(reviewer, "Source ranges verified", "done")
      break
    }
  }
  return z.array(shot).min(1).max(384).parse(result)
}
