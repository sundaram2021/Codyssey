import { approveRequest } from "../lib/moderation"
import { z } from "zod"
import { collect } from "../lib/collect"
import { direct } from "../lib/direct"
import { render, storage, duration } from "../lib/render"
import { copyFile } from "node:fs/promises"
import type { Log } from "../lib/contracts"

const signal = AbortSignal.timeout(22 * 60 * 1000)
const log: Log = (tool, _, state) => console.log(tool, state || "started")
async function run() {
  const topic =
    "Make one 90 second chapter, 6 scenes and about 180 words. Open on a configuration value whose port looks empty. Return to it at the end. Follow the value through real source. Use short labels and say the values in conversational English. Show the first-match scan, then reveal both substrings and the boolean in the picture. Teach Go strings.Cut using a concrete example host:port:extra split on colon. Show the public wrapper, internal helper, first-match index, slicing, absent delimiter and the empty separator case. End on a prediction: distinguish an empty suffix from a missing delimiter using the boolean. Cite precise Go lines and say punctuation naturally."
  await approveRequest(topic, signal)
  const data = await collect("golang/go", log, ["src/strings/strings.go", "src/internal/stringslite/strings.go"], signal)
  console.log("Pinned Go revision", data.sha)
  const shots = await direct(data, topic, log, signal, "golang/go")
  if (shots.length > 10) throw Error("Sample too large")
  if (!shots.length || shots.some((s) => !s.production)) throw Error("Incomplete storyboard")
  console.log("Passages", shots.length, "Cuts", shots.flatMap((s) => s.production?.cuts ?? []).length)
  const id = await render(data, shots, log, signal)
  const path = storage + "/" + id + ".mp4"
  console.log("Duration in seconds", await duration(path))
  await copyFile(path, "Go-strings-Cut.mp4")
  await copyFile(storage + "/" + id + ".txt", "Go-strings-Cut.txt")
}
run().catch((e) => {
  if (e instanceof z.ZodError) console.error(e.issues.map((i) => [i.path, i.code]))
  console.error(
    e instanceof Error &&
      /^(SubQ HTTP \d+|Source reference did not resolve|Sample too large|SubQ returned an invalid result)$/.test(e.message)
      ? e.message
      : e?.name,
  )
  process.exitCode = 1
})
