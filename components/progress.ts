import type { Activity } from "../lib/contracts"

export const phases = ["Setup", "Research", "Script", "Video"]

const titles: Record<string, string> = {
  Queue: "Waiting for a renderer",
  Daytona: "Preparing the studio",
  Scope: "Checking the request",
  Git: "Reading the repository",
  "Repository map": "Tracing connections across files",
  Orchestrator: "Planning the research",
  "Git historian": "Reading recent changes",
  Director: "Planning the walkthrough",
  "Teaching strategist": "Choosing a worked example",
  Rehearsal: "Checking the example",
  Audience: "Reviewing narration and visuals",
  "Story editor": "Refining the script",
  "Production designer": "Matching visuals to narration",
  Voice: "Recording narration",
  Renderer: "Rendering the video",
}
function phaseOf(tool: string) {
  if (/^(Queue|Daytona|Scope|Setup|Studio)$/.test(tool)) return 0
  if (/^(Git|Repository map|Orchestrator|Source agent)/.test(tool)) return 1
  if (/^(Renderer|Voice|Encoder)/.test(tool)) return 3
  return 2
}
function heading(step?: Activity) {
  if (!step) return "Starting your walkthrough"
  if (step.tool.startsWith("Source agent")) return "Reading source files"
  if (step.tool.startsWith("Writer")) return "Writing the script"
  if (step.tool.startsWith("Reviewer")) return "Reviewing the script"
  if (step.tool.startsWith("Fact check")) return "Checking claims against source"
  if (step.tool === "Renderer" && /narration/.test(step.detail)) return titles.Voice
  if (step.tool === "Renderer" && /Decoding|Assembling/.test(step.detail)) return "Finishing the video"
  return titles[step.tool] || "Creating your walkthrough"
}

export function progress(events: Activity[]) {
  const last = events.at(-1)
  const stats = events.findLast((e) => e.insights)?.insights
  // Context is updated after each model call. It is usage metadata, never a production step.
  const tasks = new Map<string, Activity>()
  for (const e of events) {
    if (e.tool === "Recovery" || (e.tool === "Studio" && e.state === "started" && tasks.size)) continue
    if (e.tool === "Context" || (e.state !== "started" && e.state !== "done")) continue
    tasks.delete(e.tool)
    tasks.set(e.tool, e)
  }
  const steps = [...tasks.values()].reverse()
  const running = steps.filter((e) => e.state === "started")
  const current = running[0] ?? steps[0]
  const phase = phaseOf(current?.tool ?? "Studio")
  const workers = steps.filter((e) => /^(Source agent|Git historian)/.test(e.tool))
  const parallel = phase === 1 && workers.length > 1 && workers.some((e) => e.state === "started")
  const title = parallel ? "Researching code and history" : heading(current)
  const detail = parallel
    ? workers.filter((e) => e.state === "done").length + " of " + workers.length + " research tasks complete"
    : (current?.detail ?? "Sending your request to the studio…")
  const notice = last?.tool === "Recovery" || (last?.tool === "Studio" && last.state === "started")
  return { title, detail: notice ? last.detail : detail, phase, steps, current, stats, last }
}
