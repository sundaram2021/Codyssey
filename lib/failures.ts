import { z } from "zod"
import type { Activity } from "./contracts"
import { Overloaded } from "./gate"
import { ContextLimit, InvalidCandidate } from "./model"
import { PolicyError } from "./policy"

// Failure details reach the browser and operator logs. Use fixed labels even
// when a worker reports arbitrary text, an upstream body, or a file path.
const stages = new Map([
  ["Setup", "Studio setup"],
  ["Queue", "Render queue"],
  ["Scope", "Request review"],
  ["Daytona", "Worker setup"],
  ["Git", "Reading the repository"],
  ["Repository map", "Mapping the repository"],
  ["Orchestrator", "Assigning research"],
  ["Git historian", "Reviewing Git history"],
  ["Source agent", "Checking source files"],
  ["Director", "Planning chapters"],
  ["Teaching strategist", "Planning the explanation"],
  ["Rehearsal", "Checking the example"],
  ["Writer", "Writing the script"],
  ["Reviewer", "Reviewing the script"],
  ["Audience", "Reviewing narration and visuals"],
  ["Story editor", "Editing the script"],
  ["Production designer", "Designing visuals"],
  ["Fact check", "Checking citations"],
  ["Voice", "Recording narration"],
  ["Renderer", "Rendering video"],
])

function stageOf({ tool, detail }: Activity) {
  if (tool === "Renderer") {
    if (detail.startsWith("Recording narration")) return "Recording narration"
    if (detail.startsWith("Decoding master")) return "Verifying playback"
    if (detail.startsWith("Assembling captions")) return "Assembling the movie"
  }
  return stages.get(tool.replace(/ \d+$/, ""))
}

const fixes = new Map([
  ["Use the default branch or its current commit", "Use the default branch or its current commit."],
  ["Could not read this public repository", "Could not read this public repository. Check the link and public access."],
  ["No readable source matched this request", "No readable source matched this request. Try a source file or folder."],
  ["Unresolved factual conflict", "Unresolved factual conflict. Narrow the question to one function or behavior."],
  ["Missing voice", "Missing voice. Ask the studio operator to check the narrator installation."],
  ["Film exceeds 90 minutes", "Film exceeds 90 minutes. Request a shorter walkthrough."],
  ["Focus too long", "Focus too long. Try a smaller source example."],
  ["Insufficient disk", "Insufficient disk space. Try a shorter walkthrough."],
  ["Source reference did not resolve", "Source reference did not resolve. Link the exact file you want explained."],
])

function advice(error: unknown, stage: string) {
  const message = error instanceof Error ? error.message : ""
  const known = fixes.get(message)
  if (known) return known
  if (error instanceof Overloaded) return "Studio at capacity. Try again in a minute."
  if (error instanceof ContextLimit || message === "SubQ HTTP 413")
    return "The source exceeds the model's input limit. Link a specific folder or file."
  if (error instanceof InvalidCandidate)
    return "The model could not produce a valid result after retries. Ask about one specific behavior."
  const status = /^SubQ HTTP ([45]\d\d)$/.exec(message)?.[1]
  if (status) {
    const prefix = "SubQ HTTP " + status + ". "
    if (status === "429") return prefix + "The model is rate limited. Wait a minute before retrying."
    if (status.startsWith("5") || status === "408") return prefix + "The model service is unavailable. Retry shortly."
    if (["401", "403", "402"].includes(status)) return prefix + "Ask the operator to check model access and credits."
    return prefix + "The model service rejected the request. Try a smaller source scope."
  }
  if (stage === "Recording narration")
    return "The narrator could not produce usable audio. Retry with a shorter script."
  if (["Rendering video", "Verifying playback", "Assembling the movie"].includes(stage))
    return "The renderer could not finish a verified movie. Retry with a shorter walkthrough."
  if (error instanceof z.ZodError || error instanceof SyntaxError)
    return "This step received an invalid format. Retry with a more specific question."
  if (
    error instanceof Error &&
    (error.name === "TimeoutError" ||
      /fetch failed|network|timed out|ECONN|ETIMEDOUT|ENOTFOUND|Unable to connect/i.test(message))
  )
    return "The connection to an upstream service was interrupted. Retry shortly."
  return "This step could not finish. Retry or narrow the request to one file."
}

export class FailureTracker {
  private active = new Map<string, string>()
  private last = "Studio setup"

  record(activity: Activity) {
    const stage = stageOf(activity)
    if (!stage) return
    this.last = stage
    this.active.delete(activity.tool)
    if (activity.state === "started") this.active.set(activity.tool, stage)
  }

  detail(error: unknown, signal: AbortSignal) {
    const stage =
      error instanceof Error && error.message === "Missing voice"
        ? "Studio setup"
        : (Array.from(this.active.values()).at(-1) ?? this.last)
    const text = signal.aborted
      ? "Job stopped or timed out."
      : error instanceof PolicyError
        ? new PolicyError().message
        : advice(error, stage)
    return stage + " · " + text
  }
}
