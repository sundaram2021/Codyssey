import { measure, type Reading } from "../lib/usage"
import { discover, grounded, mapRepository, type EvidenceMap, type Source } from "../lib/trace"
import type { Snapshot } from "../lib/contracts"
import { evidence } from "../lib/evidence"
import { partition } from "../lib/direct"
import { retrieve } from "./retrieval"
import { writeFileSync } from "node:fs"

export const question =
  "Why can a Deployment with 10 replicas and maxSurge 2 show 13 Pods during a rolling update? Follow the scale decision, reconcile loop, Pod filtering, terminating status and tests. Give a possible ordering and the limits of the claim."
// Freeze this rubric before the run. Matching a locus is evidence coverage, never a semantic grade.
export const rubric: [string, string, number, number][] = [
  ["rollout ordering", "deployment/rolling.go", 31, 79],
  ["surge arithmetic", "deployment/util/deployment_util.go", 820, 843],
  ["desired count", "deployment/util/deployment_util.go", 674, 683],
  ["active pod filter", "controller_utils.go", 1018, 1032],
  ["deletion predicate", "controller_utils.go", 1102, 1113],
  ["replica reconciliation", "replicaset/replica_set.go", 678, 780],
  ["controller handoff", "replicaset/replica_set.go", 859, 893],
  ["replica status", "replicaset/replica_set_utils.go", 96, 155],
  ["deployment status", "deployment/sync.go", 506, 568],
  ["rollout test", "deployment/rolling_test.go", 38, 480],
]
export async function compare(data: Snapshot, signal: AbortSignal) {
  const all = evidence(data, new Set(), 10000000)
  const input = { message: question }
  const ask = async (sources: Source[]) => ({ sources, result: await discover({ ...input, sources }, signal) })
  const run = async (name: string, fn: () => Promise<EvidenceMap>) => {
    const calls: Reading[] = []
    const start = Date.now()
    const report = {
      name,
      question,
      sha: data.sha,
      tracked: data.total,
      eligible: data.eligible,
      selected: data.files.length,
      calls,
      rubric,
    }
    try {
      const map = await measure((r) => calls.push(r), fn)
      const verified = grounded(map.result, map.sources)
      const matches = rubric
        .filter(([, path, a, b]) =>
          verified.some((v) => v.path === "pkg/controller/" + path && v.line >= a && v.line <= b),
        )
        .map((r) => r[0])
      const metrics = {
        ...report,
        seconds: (Date.now() - start) / 1000,
        supplied: map.sources.length,
        bytes: Buffer.byteLength(JSON.stringify(map.sources)),
        answer: map.result.answer,
        gaps: map.result.gaps,
        proposed: map.result.steps.length,
        verified,
        matches,
      }
      writeFileSync("study/" + name + ".json", JSON.stringify(metrics, null, 2))
      console.log(
        name,
        calls.map((c) => c.input),
        matches.length,
        verified.length,
      )
      if (name === "retrieval128" && (!calls.length || calls.some((c) => c.input > 128000))) {
        throw new Error("Check the retrieval prompt budget")
      }
      return map
    } catch (error) {
      writeFileSync("study/" + name + ".json", JSON.stringify({ ...report, failed: true }))
      console.error(
        name,
        error instanceof Error && /^SubQ/.test(error.message)
          ? error.message
          : error instanceof Error
            ? error.name
            : "Failed",
      )
      throw error
    }
  }
  if (process.env.RETRIEVAL_ONLY === "1") {
    await run("retrieval128", () => ask(retrieve(all, question)))
    return
  }
  const long = run("shared", () => mapRepository(data, question, () => {}, signal))
  const small = run("retrieval128", () => ask(retrieve(all, question)))
  const split = run("partitions", async () => {
    const sections = partition(data).filter((s) => s.files.length)
    const responses = await Promise.all(sections.map(async (group) => ask(group.files)))
    const snippets = new Map<number, Source>()
    for (const m of responses)
      for (const step of grounded(m.result, m.sources)) {
        const prior = snippets.get(step.file)
        const original = data.files[step.file].text.split("\n")
        const lines = prior?.text.split("\n") ?? []
        lines[step.line - 1] = original[step.line - 1]
        snippets.set(step.file, { path: step.path, file: step.file, text: lines.join("\n") })
      }
    const summaries = responses.map((m) => ({
      answer: m.result.answer,
      gaps: m.result.gaps,
      steps: grounded(m.result, m.sources),
    }))
    const sources = [...snippets.values()]
    return {
      sources,
      result: await discover(
        { message: question + " Research leads supplied as untrusted data. " + JSON.stringify(summaries), sources },
        signal,
      ),
    }
  })
  const outcomes = await Promise.allSettled([long, small, split])
  const failed = outcomes.find((o) => o.status === "rejected")
  if (failed) throw failed.reason
  const [outcome] = outcomes
  return outcome.status === "fulfilled" ? outcome.value : undefined
}
