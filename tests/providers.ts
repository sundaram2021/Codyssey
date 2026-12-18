import { agent } from "../lib/model"
import { collect } from "../lib/collect"
import { z } from "zod"

async function main() {
  if (!process.env[process.argv[2] === "git" ? "DAYTONA_API_KEY" : "SUBQ_API_KEY"]) throw Error("Missing secret")
  if (process.argv[2] === "git") {
    const snap = await collect("sundaram2021/Codyssey", console.log)
    if (!snap.files.some((f) => f.path === "lib/contracts.ts")) throw Error("Missing file")
  } else {
    await agent(
      z.strictObject({}),
      z.strictObject({ ready: z.literal(true) }),
      "Confirm readiness",
    )({}, new AbortController().signal)
    console.log("SubQ responded with valid JSON")
  }
}
main().catch((e) => {
  console.error(e instanceof Error && /^(Missing secret|SubQ HTTP \d+)$/.test(e.message) ? e.message : e?.name)
  process.exitCode = 1
})
