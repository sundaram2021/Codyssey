import { sameRevision } from "../../../../lib/freshness"
import { workerRead, unavailable } from "../../../../lib/workerRead"
import { z } from "zod"
import { stat } from "node:fs/promises"
import { createReadStream } from "node:fs"
import { Readable } from "node:stream"
import { storage } from "../../../../lib/render"

import { hosted, lookup } from "../../../../lib/hosting"
import { remoteBody, wake } from "../../../../lib/playback"
export const maxDuration = 300
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return serve(req, id).catch(unavailable)
}

async function serve(req: Request, id: string) {
  if (!z.uuid().safeParse(id).success) return new Response(null, { status: 404 })
  const format = new URL(req.url).searchParams.get("format")
  const script = format === "script",
    index = format === "index",
    vtt = format === "vtt",
    poster = format === "poster"
  const box = hosted() ? await lookup(id) : undefined
  if (hosted() && !box) return new Response(null, { status: 404 })
  if (box) await wake(box)
  const file =
    (box ? "/tmp/codyssey/.films" : storage) +
    "/" +
    id +
    (script ? ".txt" : index ? ".json" : vtt ? ".vtt" : poster ? ".jpg" : ".mp4")
  const info = box
    ? await workerRead(() => box.fs.getFileDetails(file)).catch((error) => {
        if (error?.statusCode === 404) return null
        throw error
      })
    : await stat(file).catch(() => null)
  if (!info) return new Response(null, { status: 404 })
  if (format === "freshness") {
    const current =
      box &&
      info.size > 0 &&
      (await (async () => {
        const content = await workerRead(() => box.fs.downloadFile(file.slice(0, -4) + ".json"))
        return sameRevision(JSON.parse(content.toString()), req.signal)
      })().catch(() => false))
    return new Response(null, { status: current ? 204 : 409, headers: { "Cache-Control": "private, no-store" } })
  }
  const range = req.headers.get("range")?.match(/^bytes=(\d+)-(\d*)$/)
  const start = Number(range?.[1] || 0)
  const end = Math.min(info.size - 1, Number(range?.[2] || info.size - 1))
  if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + info.size } })
  const headers = new Headers({
    "Content-Type": script
      ? "text/plain; charset=utf-8"
      : index
        ? "application/json"
        : vtt
          ? "text/vtt"
          : poster
            ? "image/jpeg"
            : "video/mp4",
    "X-Content-Type-Options": "nosniff",
    ...(script ? { "Content-Disposition": 'attachment; filename="Codyssey-script.txt"' } : {}),
    "Content-Length": String(end - start + 1),
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
  })
  if (range) headers.set("Content-Range", "bytes " + start + "-" + end + "/" + info.size)
  const body = box
    ? await remoteBody(box, file, req.signal, start, end)
    : (Readable.toWeb(createReadStream(file, { start, end })) as unknown as ReadableStream)
  return new Response(body, { headers, status: range ? 206 : 200 })
}
