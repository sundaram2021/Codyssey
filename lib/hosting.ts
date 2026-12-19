import { workerRead, unavailable } from "./workerRead"
import { wake } from "./playback"
import { createHmac, randomUUID } from "node:crypto"
import { Daytona, DaytonaNotFoundError, type Sandbox } from "@daytonaio/sdk"
import { event, type Activity } from "./contracts"
import { scope } from "./policy"
import { bundle, launchCommand } from "./workerBundle"

export function hosted() {
  return process.env.VERCEL === "1" || process.env.CODYSSEY_REMOTE === "1"
}

const root = "/tmp/codyssey"
const app = "codyssey-v1"
const labels = { app }
const name = (film: string) => "codyssey-" + film
export function filmId(job: string) {
  // Public playback IDs cannot be used as polling or cancellation credentials.
  const id = createHmac("sha256", process.env.DAYTONA_API_KEY!)
    .update("film:" + job)
    .digest("hex")
  return (
    id.slice(0, 8) + "-" + id.slice(8, 12) + "-4" + id.slice(13, 16) + "-8" + id.slice(17, 20) + "-" + id.slice(20, 32)
  )
}

const client = () => new Daytona({ apiKey: process.env.DAYTONA_API_KEY })
function occupiesSlot(item: Sandbox) {
  return item.autoStopInterval !== 10 && ["creating", "starting", "started", "pending_build"].includes(item.state ?? "")
}
const headers = { "Cache-Control": "private, no-store" }
function immediate(state: "ask" | "error", detail: string) {
  return Response.json({ events: [{ tool: "Studio", state, detail }] }, { headers })
}
export async function submit(message: string, make = client) {
  try {
    if (!scope(message).repo)
      return immediate(
        "ask",
        "Which public GitHub repository should I use? Send a github.com/owner/repo link and your question.",
      )
  } catch {
    return immediate("error", "Please request a walkthrough of one public GitHub repository.")
  }
  if (!process.env.SUBQ_API_KEY || !process.env.DAYTONA_API_KEY)
    return new Response("The server needs both provider keys.", { status: 503 })
  const id = randomUUID()
  const film = filmId(id)
  let step = "loading the renderer"
  let box: Sandbox | undefined
  try {
    const archive = await bundle()
    const api = make()
    step = "checking current jobs"
    const busy = () =>
      new Response("Two videos are rendering. Try again shortly.", {
        status: 429,
        headers: { "Retry-After": "60" },
      })
    let active = 0
    for await (const item of api.list({ labels })) {
      if (occupiesSlot(item) && ++active >= 2) return busy()
    }
    step = "starting Daytona"
    box = await api.create(
      {
        name: name(film),
        labels,
        snapshot: "daytona-medium",
        public: false,
        autoStopInterval: 65,
        ttlMinutes: 1440,
        autoDeleteInterval: 1440,
      },
      { timeout: 90 },
    )
    // Two function instances can pass the first check at once. Resolve the
    // race before uploading any credentials or starting model work.
    const contenders: Sandbox[] = []
    for await (const item of api.list({ labels })) if (occupiesSlot(item)) contenders.push(item)
    contenders.sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || "") || a.id.localeCompare(b.id))
    if (contenders.findIndex((item) => item.id === box!.id) >= 2) {
      await box.delete()
      return busy()
    }
    step = "preparing the worker"
    await box.fs.uploadFile(archive, "/tmp/studio.gz")
    const init = await box.process.executeCommand(launchCommand, undefined, undefined, 30)
    if (init.exitCode !== 0) throw Error("Worker setup")
    // Never interpolate a key, repository or prompt into a command.
    await box.fs.uploadFile(
      Buffer.from(JSON.stringify({ message, film, key: process.env.SUBQ_API_KEY })),
      root + "/request.json",
    )
    await box.process.createSession("production")
    await box.process.executeSessionCommand("production", {
      command: "cd /tmp/codyssey && bash scripts/remote.sh > /tmp/codyssey/build.log 2>&1",
      runAsync: true,
    })
    return Response.json({ id }, { status: 202, headers })
  } catch (error) {
    if (box) await box.delete().catch(() => {})
    console.error("Worker start failed", step, error instanceof Error ? error.name : "unknown")
    return new Response("Failed while " + step + ". Check studio capacity and provider access.", {
      status: 503,
      headers,
    })
  }
}

export async function lookup(film: string) {
  try {
    const api = client()
    const box = await workerRead(() => api.get(name(film)))
    if (box.name === name(film) && box.labels.app === app) return box
  } catch (error) {
    if (!(error instanceof DaytonaNotFoundError)) throw error
  }
}

export async function progress(id: string, cancel = false) {
  return readProgress(id, cancel).catch(unavailable)
}

async function readProgress(id: string, cancel: boolean) {
  const box = await lookup(filmId(id))
  if (!box) return new Response(null, { status: 404 })
  if (cancel) {
    await box.delete()
    return new Response(null, { status: 204 })
  }
  const stopped = box.state === "stopped"
  await wake(box)
  const phase = (await workerRead(() => box.fs.downloadFile(root + "/phase.txt"))).toString().trim()
  let events: Activity[]
  if (phase === "running") {
    events = event
      .array()
      .parse(JSON.parse((await workerRead(() => box.fs.downloadFile(root + "/status.json"))).toString()))
  } else {
    const failed = phase.startsWith("error")
    const stage = phase.split(":").at(-1) || ""
    const safe = /^[A-Za-z ]{4,60}$/.test(stage) ? stage : "Renderer setup"
    if (failed) console.error("Worker setup failed", safe)
    events = [
      {
        tool: "Daytona",
        state: failed ? "error" : "started",
        detail: failed ? safe + " failed. Please retry or contact the studio operator." : safe,
      },
    ]
  }
  const ended = ["ready", "error", "ask"].includes(events.at(-1)?.state || "")
  if (stopped && !ended)
    events.push({
      tool: "Studio",
      state: "error",
      detail: "The renderer stopped before finishing. Please start a new walkthrough.",
    })
  if ((ended || stopped) && box.autoStopInterval !== 10) {
    const last = events.at(-1)
    // Never log provider payloads, prompts, paths, URLs or job capabilities.
    if (last?.state === "error") {
      const phase = events.findLast((e) => e.tool !== "Context" && e.state === "started")?.tool
      const stage = phase && /^[a-zA-Z 0-9]{1,32}$/.test(phase) ? phase : "Studio"
      console.warn("Render stopped", stage, last.tool === "Studio" ? last.detail.slice(0, 180) : "Setup interrupted")
    }
    await box.setAutostopInterval(10).catch(() => {})
  }
  return Response.json(events, { headers })
}
