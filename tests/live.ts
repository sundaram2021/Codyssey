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
    "Make one 90 second chapter, 6 scenes and about 180 words. Include both a component map and concrete value traces. Use short labels and say the values in conversational English. Teach Go strings.Cut using a concrete example host:port:extra split on colon. Show the public wrapper, internal helper, first-match index, slicing, absent delimiter and the empty separator case. End on a prediction: distinguish an empty suffix from a missing delimiter using the boolean. Cite precise Go lines and say punctuation naturally."
  await approveRequest(topic, signal)
  const data = await collect(
    "golang/go",
    log,
    ["src/strings/strings.go", "src/internal/stringslite/strings.go"],
    signal,
  )
  console.log("Pinned Go revision", data.sha)
  const shots = await direct(data, topic, log, signal, "golang/go")
  if (shots.length > 10) throw Error("Sample too large")
  const id = await render(data, shots, log, signal)
  const path = storage + "/" + id + ".mp4"
  console.log("Duration in seconds", await duration(path))
  await copyFile(path, "Go-strings-Cut.mp4")
}
run().catch((e) => {
  if (e instanceof z.ZodError) console.error(e.issues.map((i) => [i.path, i.code]))
  console.error(
    e instanceof Error &&
      /^(SubQ HTTP \d+|Source reference did not resolve|Sample too large|SubQ returned an invalid result)$/.test(
        e.message,
      )
      ? e.message
      : e?.name,
  )
  process.exitCode = 1
})
