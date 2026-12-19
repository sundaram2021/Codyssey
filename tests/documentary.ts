import { appendFile, rm } from "node:fs/promises"
// Exercise the same anonymous request, classifiers, orchestration, and encoder as the web app.
import { copyFile } from "node:fs/promises"
import { produce } from "../lib/jobs"
import { storage } from "../lib/render"

const request =
  process.env.FILM_REQUEST ||
  [
    "Walk me through https://github.com/sundaram2021/Codyssey as a developer.",
    "Make one chapter of about two minutes with eight passages. Follow a source citation from a draft to the screen.",
    "Start with a writer proposing line ninety nine in a one-line file. Can that ever appear in the video?",
    "Work through the actual validation and retry code. Compare two independent runs, one corrected on the second attempt and one with all three attempts invalid. Show where the function returns.",
    "Show the changing line and attempt as a state table, then cut to the decisive source lines.",
    "Explain what a valid line still cannot prove. Keep the language conversational. Use literal values on screen.",
  ].join(" ")

let id: string | undefined
try {
  await rm("Codyssey-edit.jsonl", { force: true })
  await produce(
    request,
    AbortSignal.timeout(335 * 60 * 1000),
    (event) => {
      const progress = event.detail.match(
        /^(?:Editorial estimate \d+[/]100|\d+ chapters · target [\d.]+ min|Measured \d+ seconds across \d+ passages|Encoding \d+ of \d+|Revising \d+ disputed passages|\d+ of \d+ tracked paths selected)/,
      )
      console.log(event.tool, event.state, progress?.[0] ?? "")
      if (event.state === "ready") id = event.url?.split("/").pop()
    },
    async (revision, shots) => {
      // A production log for the operator. No prompt, credentials, source archive
      // or rejected material. Only chapters that cleared both independent reviews.
      await appendFile("Codyssey-edit.jsonl", JSON.stringify({ revision, shots }) + "\n")
    },
  )
  if (!id) throw Error("No verified film")
  for (const ext of ["mp4", "txt", "json", "vtt", "jpg"])
    await copyFile(storage + "/" + id + "." + ext, "Codyssey." + ext)
} catch (error) {
  console.error(
    error instanceof Error &&
      /^(SubQ HTTP \d+|SubQ returned an invalid result|Unresolved factual conflict|Film exceeds 90 minutes|No verified film|Video encoder stopped)$/.test(
        error.message,
      )
      ? error.message
      : error instanceof Error
        ? error.name
        : "Generation failed",
  )
  process.exitCode = 1
}
