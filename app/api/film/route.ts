import { request, repository, type Activity, type Log } from "../../../lib/contracts"
import { collect } from "../../../lib/collect"
import { direct } from "../../../lib/direct"
import { render } from "../../../lib/render"
import { access } from "node:fs/promises"
import { ask } from "../../../lib/model"
import { z } from "zod"

let busy = false
export async function POST(req: Request) {
  const origin = req.headers.get("origin")
  if (origin && new URL(origin).host !== req.headers.get("host")) return new Response(null, { status: 403 })
  if (process.env.STUDIO_KEY && req.headers.get("authorization") !== "Bearer " + process.env.STUDIO_KEY)
    return new Response("Enter the studio access key.", { status: 401 })
  if (
    !process.env.STUDIO_KEY &&
    !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.get("host") || "")
  )
    return new Response("Set STUDIO_KEY on the server to enable remote generation.", { status: 403 })
  const parsed = request.safeParse(await req.json().catch(() => null))
  if (!parsed.success) return new Response("Enter a shorter request.", { status: 400 })
  const { message } = parsed.data
  const repo = message.split("\n").reverse().map(repository).find(Boolean)
  if (busy) return new Response("A film is already rendering. Try again shortly.", { status: 409 })
  busy = true
  const abort = new AbortController()
  const signal = AbortSignal.any([abort.signal, req.signal])
  const stream = new ReadableStream({
    cancel() {
      abort.abort()
    },
    async start(controller) {
      const emit = (e: Activity) => {
        if (!signal.aborted) controller.enqueue(new TextEncoder().encode(JSON.stringify(e) + "\n"))
      }
      const log: Log = (tool, detail, state = "started") => emit({ tool, detail, state })
      let stage = "Studio"
      try {
        if (!repo) {
          const reply = process.env.SUBQ_API_KEY
            ? await ask(
                z.object({ reply: z.string() }),
                'Answer briefly as Codyssey, a public repo video maker. Ask for a github.com/owner/repo link. Return {"reply":"..."}',
                message,
                signal,
              )
            : {
                reply:
                  "Which public GitHub repository should I use? Send its link and I’ll keep your instructions.",
              }
          return log("Codyssey", reply.reply, "ask")
        }
        if (!process.env.SUBQ_API_KEY || !process.env.DAYTONA_API_KEY)
          return log(
            "Setup",
            "Add SUBQ_API_KEY and DAYTONA_API_KEY to the Next.js server environment.",
            "error",
          )
        await access(process.env.PIPER_MODEL || "en_US-lessac-medium.onnx").catch(() => {
          throw Error("Install the Piper voice or set PIPER_MODEL.")
        })
        stage = "Daytona"
        const data = await collect(repo, log)
        stage = "SubQ"
        const shots = await direct(data, message, log, signal)
        stage = "Render"
        const id = await render(data, shots, log, signal)
        emit({ tool: "Codyssey", detail: repo, state: "ready", url: "/api/film/" + id })
      } catch (e) {
        const reason =
          e instanceof Error &&
          /^(SubQ HTTP \d+|Install the Piper voice or set PIPER_MODEL\.|Source reference did not resolve|Could not read this public repository)$/.test(
            e.message,
          )
            ? e.message
            : "Could not finish this operation. Check the server configuration and retry."
        log(stage, reason, "error")
      } finally {
        busy = false
        if (!abort.signal.aborted) controller.close()
      }
    },
  })
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  })
}
