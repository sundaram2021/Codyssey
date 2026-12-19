import { randomUUID } from "node:crypto"
import { capacity, Overloaded } from "./gate"
import { event, type Activity } from "./contracts"
import { produce } from "./jobs"
import { PolicyError } from "./policy"

type Listener = (a: Activity) => void
export async function run(
  message: string,
  signal: AbortSignal,
  emit: Listener,
  reader?: Parameters<typeof produce>[4],
) {
  let waiting = false
  try {
    await capacity.jobs.run(
      signal,
      async () => {
        if (waiting) emit({ tool: "Queue", detail: "Job admitted", state: "done" })
        await produce(message, signal, emit, undefined, reader)
      },
      (n) => {
        waiting = true
        emit({ tool: "Queue", detail: "Queued at position " + n + ".", state: "started" })
      },
    )
  } catch (e) {
    const safe =
      /^(Use the default branch or its current commit|No readable source matched this request|Unresolved factual conflict|Missing voice|Film exceeds 90 minutes|Focus too long|Insufficient disk|SubQ HTTP \d+|Source reference did not resolve|Could not read this public repository)$/
    const detail =
      e instanceof PolicyError
        ? e.message
        : signal.aborted
          ? "Job stopped or timed out."
          : e instanceof Overloaded
            ? "Studio at capacity."
            : e instanceof Error && safe.test(e.message)
              ? e.message
              : "Generation failed. Check the last activity and retry."
    emit({ tool: "Studio", state: "error", detail })
  }
}

// A capability for one render, separate from the published movie URL. No client
// identity, prompt history or provider credentials are retained in the status.
type Job = { abort: AbortController; steps: Map<string, Activity>; finished: number }
const host = globalThis as typeof globalThis & { codysseyProductions?: Map<string, Job> }
const jobs = (host.codysseyProductions ??= new Map<string, Job>())
function prune() {
  for (const [id, job] of jobs) {
    if (job.finished && (job.finished < Date.now() - 86400000 || jobs.size >= 128)) jobs.delete(id)
  }
}
export function start(message: string) {
  prune()
  const id = randomUUID()
  const job: Job = { abort: new AbortController(), steps: new Map(), finished: 0 }
  jobs.set(id, job)
  const signal = AbortSignal.any([job.abort.signal, AbortSignal.timeout(6 * 3600000)])
  void run(message, signal, (a) => {
    job.steps.delete(a.tool)
    job.steps.set(a.tool, event.parse(a))
  }).finally(() => {
    job.finished = Date.now()
  })
  return id
}
export function status(id: string, cancel = false) {
  const job = jobs.get(id)
  if (!job) return
  if (job.finished && job.finished < Date.now() - 86400000) {
    jobs.delete(id)
    return
  }
  if (cancel && !job.finished) job.abort.abort()
  return [...job.steps.values()]
}
