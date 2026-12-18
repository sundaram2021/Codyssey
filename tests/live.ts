import { approveRequest } from "../lib/moderation"
import { z } from "zod"
import { collect } from "../lib/collect"
import { direct } from "../lib/direct"
import { render, storage, duration } from "../lib/render"
import { copyFile } from "node:fs/promises"
import type { Log } from "../lib/contracts"

const signal = AbortSignal.timeout(48 * 60 * 1000)
const log: Log = (tool, _, state) => console.log(tool, state || "started")
async function run() {
  const topic =
    `Create one documentary chapter of 150 seconds, about 300 words across eight passages. Redis on a standalone primary under normal conditions. We set one key with SET ticket blue EX 5. Read it two seconds later. Come back at six seconds. What happens if nobody ever asks for that ticket again? Tell this as a mystery, letting the viewer guess before revealing the second path. Use a single running example of a coat-check ticket in a quiet theatre. Show exactly where the metaphor stops. No invented runtime logs. Explain relative seconds becoming a millisecond deadline, what an ordinary GET sees before and after, how a lookup can discover expiry, and how the active expiration cycle finds untouched keys within a time budget. Explain the difference between a value being unavailable and its physical cleanup. Do not promise exact cleanup time, discuss exact equality, or conflate expiry with memory pressure. Finish back at the empty counter with the answer and a source pointer. Keep narration warm and speak symbols naturally, no technical stage directions in the voice. Use the real C lines, shots of the ticket and quiet pauses. Show the clock at creation, two seconds, and six seconds. Cite only supplied lines. Omitted lines in db.c are outside this excerpt.`
  await approveRequest(topic, signal)
  const data = await collect("redis/redis", log, ["src/t_string.c", "src/db.c", "src/expire.c"], signal)
  console.log("Pinned Redis revision", data.sha)
  const shots = await direct(data, topic, log, signal, "redis/redis")
  if (shots.length > 16) throw Error("Sample too large")
  if (!shots.length || shots.some((s) => !s.production)) throw Error("Incomplete storyboard")
  console.log("Passages", shots.length, "Cuts", shots.flatMap((s) => s.production?.cuts ?? []).length)
  const id = await render(data, shots, log, signal)
  const path = storage + "/" + id + ".mp4"
  console.log("Duration in seconds", await duration(path))
  await copyFile(path, "Redis-After-Five-Seconds.mp4")
  await copyFile(storage + "/" + id + ".txt", "Redis-After-Five-Seconds.txt")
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
