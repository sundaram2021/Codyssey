// Private, one-shot process. This entry point is never served over HTTP.
import { readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs"
import { z } from "zod"
import { run } from "../lib/production"
import { event, type Activity } from "../lib/contracts"
import { storage } from "../lib/render"
import { localCollect } from "../lib/localCollect"

const { message, key, film } = z
  .strictObject({
    message: z.string().min(1).max(4000),
    key: z.string().min(1),
    film: z.uuid(),
  })
  .parse(JSON.parse(readFileSync("request.json", "utf8")))
unlinkSync("request.json")
process.env.SUBQ_API_KEY = key
const events = new Map<string, Activity>()
function publish(activity: Activity) {
  const a = event.parse(activity)
  if (a.state === "ready") {
    const source = z.uuid().parse(a.url?.split("/").pop())
    for (const ext of ["json", "vtt", "jpg", "txt", "mp4"])
      renameSync(storage + "/" + source + "." + ext, storage + "/" + film + "." + ext)
    a.url = "/api/film/" + film
  }
  events.delete(a.tool)
  events.set(a.tool, a)
  writeFileSync("status.tmp", JSON.stringify([...events.values()]))
  renameSync("status.tmp", "status.json")
}
publish({ tool: "Daytona", detail: "Private renderer ready", state: "done" })
writeFileSync("phase.tmp", "running")
renameSync("phase.tmp", "phase.txt")
process.env.CODYSSEY_WORKER = "1"
await run(message, AbortSignal.timeout(6 * 3600000), publish, localCollect)
delete process.env.SUBQ_API_KEY
