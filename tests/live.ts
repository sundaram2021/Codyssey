import { collect } from "../lib/collect"
import { direct } from "../lib/direct"
import { render, storage, duration } from "../lib/render"
import { copyFile } from "node:fs/promises"
import type { Log } from "../lib/contracts"

const signal = AbortSignal.timeout(15 * 60 * 1000)
const log: Log = (tool, _, state) => console.log(tool, state || "started")
async function run() {
  const data = await collect("sundaram2021/Codyssey", log)
  const shots = await direct(
    data,
    "Make exactly one short chapter, 2 scenes and under 75 words total. Explain how validateShots rejects missing lines.",
    log,
    signal,
  )
  if (shots.length > 5) throw Error("Sample too large")
  const id = await render(data, shots, log, signal)
  const path = storage + "/" + id + ".mp4"
  console.log("Duration in seconds", await duration(path))
  await copyFile(path, "codyssey-live.mp4")
}
run().catch((e) => {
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
