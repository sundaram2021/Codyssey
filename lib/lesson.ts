import { rehearse } from "./experiment"
import { strategize } from "./storyroom"
import { suggestion } from "./optional"
import type { Log } from "./contracts"

export async function planLesson(input: Parameters<typeof strategize>[0], log: Log, signal: AbortSignal) {
  const role = "Teaching strategist"
  log(role, "Choosing a question and a worked example")
  const plan = await suggestion(log, role, "Using the director’s question and source evidence", signal, () =>
    strategize(input, signal),
  )
  if (plan) log(role, "Planned the example and ending", "done")
  return plan
}

export async function prepareExample(input: Parameters<typeof rehearse>[0], log: Log, signal: AbortSignal) {
  const role = "Rehearsal"
  log(role, "Checking each change in the example against the selected source lines")
  const trial = await suggestion(log, role, "Using the numbered source directly for this chapter", signal, () =>
    rehearse(input, signal),
  )
  if (trial) log(role, trial.events.length + " transitions traced to source", "done")
  return trial
}
