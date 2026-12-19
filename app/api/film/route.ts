import { hosted, submit } from "../../../lib/hosting"
import { quota } from "../../../lib/quota"
import { start, run } from "../../../lib/production"
import { request, event, type Activity } from "../../../lib/contracts"
import { capacity } from "../../../lib/gate"

export const maxDuration = 180
const limit = 16384
async function read(req: Request) {
  if (!req.body || Number(req.headers.get("content-length")) > limit) return
  const reader = req.body.getReader()
  const chunks: Uint8Array[] = []
  let bytes = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > limit) {
        await reader.cancel()
        return
      }
      chunks.push(value)
    }
    return request.parse(JSON.parse(Buffer.concat(chunks).toString("utf8")))
  } catch {
    return
  } finally {
    reader.releaseLock()
  }
}

export async function POST(req: Request) {
  const origin = req.headers.get("origin")
  if (origin && URL.parse(origin)?.host !== req.headers.get("host")) return new Response(null, { status: 403 })
  const parsed = await read(req)
  if (!parsed) return new Response("Enter a request of up to 4,000 characters.", { status: 400 })
  const jobs = capacity.jobs
  if (jobs.running >= jobs.limit && jobs.queued >= jobs.backlog)
    return new Response("Studio capacity reached. Please try again in a minute.", {
      status: 429,
      headers: { "Retry-After": "60" },
    })
  if (process.env.TRUST_CLIENT_IP === "1" && !quota.take(req.headers.get("x-real-ip") ?? ""))
    return new Response("Request limit reached. Please try again later.", {
      status: 429,
      headers: { "Retry-After": "3600" },
    })
  if (hosted()) {
    const ip = req.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() || req.headers.get("x-real-ip")
    if (ip && process.env.TRUST_CLIENT_IP !== "1" && !quota.take(ip))
      return new Response("Submission limit reached. Please try again later.", { status: 429 })
    return submit(parsed.message)
  }
  if (req.headers.get("Prefer") === "respond-async")
    return Response.json({ id: start(parsed.message) }, { status: 202, headers: { "Cache-Control": "no-store" } })
  const abort = new AbortController()
  const signal = AbortSignal.any([req.signal, abort.signal, AbortSignal.timeout(6 * 3600000)])
  const stream = new ReadableStream<Uint8Array>({
    cancel() {
      abort.abort()
    },
    start(controller) {
      const encoder = new TextEncoder()
      function send(text: string) {
        if (abort.signal.aborted || req.signal.aborted) return
        if ((controller.desiredSize ?? 0) < -64) {
          abort.abort()
          controller.error(new Error("Slow reader"))
          return
        }
        controller.enqueue(encoder.encode(text + "\n"))
      }
      function emit(a: Activity) {
        send(JSON.stringify(event.parse(a)))
      }
      const heartbeat = setInterval(() => send(""), 15000)
      void run(parsed.message, signal, emit).finally(() => {
        clearInterval(heartbeat)
        if (!abort.signal.aborted) controller.close()
      })
    },
  })
  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  })
}
