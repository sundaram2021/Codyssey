import { readings } from "./readings"
import { repair } from "./repair"
import { numberedSources } from "./experiment"
import { planLesson, prepareExample } from "./lesson"
import { finishTracks } from "./continuity"
import { type EvidenceMap } from "./trace"
import { editChapter } from "./editor"
import { audit } from "./audit"
import { researchFilm } from "./research"
import { cleanEvidence, checkText } from "./policy"
import { approveChapter } from "./moderation"
import { z } from "zod"
import { shot, snapshot, type Log, type Snapshot, type Shot } from "./contracts"
import { write, design } from "./crew"
export function validateShots(shots: Shot[], data: Snapshot, allowed?: Set<number>) {
  for (const s of shots) {
    if (allowed && !allowed.has(s.file)) throw Error("Unassigned source")
    if (!data.files[s.file]?.text.split("\n")[s.line - 1]?.trim()) throw Error("Source reference did not resolve")
  }
  return shots
}
export { partition } from "./research"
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
  const signal = parent
  const { plan, goal, example, research, lesson } = await researchFilm(data, message, repository, log, parent, mapped)
  const total = plan.chapters.length
  const route = plan.chapters.map(({ title, arrival, departure }) => ({ title, arrival, departure }))
  const duration = Number.isInteger(plan.minutes) ? plan.minutes + " min" : Math.round(plan.minutes * 60) + " sec"
  log("Director", total + (total === 1 ? " chapter" : " chapters") + " · target " + duration, "done")
  // Very short answers skip the extra model calls.
  const teach = plan.minutes >= 0.5
  const teaching =
    lesson ?? (teach ? await planLesson({ story: plan.story, route, goal, example, message }, log, signal) : undefined)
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
      research,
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
    let final =
      research && teaching
        ? await readings({ ...brief, draft }, signal, log)
        : await editChapter({ ...brief, draft }, signal, log, true, result)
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
      const check = () => audit({ sources, previous: brief.previous, scenes: ready }, signal)
      // Both checks see exactly the same candidate. No publication or
      // rendering until both pass. A repaired candidate repeats both checks.
      const corrections = research
        ? (await Promise.all([check(), approveChapter(message, ready, data, signal)]))[0]
        : await check()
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
      if (!research) await approveChapter(message, ready, data, signal)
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
