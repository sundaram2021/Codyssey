import { hosted, progress } from "../../../../lib/hosting"
import { status } from "../../../../lib/production"
import { z } from "zod"

type Context = { params: Promise<{ id: string }> }
export async function GET(req: Request, { params }: Context) {
  const { id } = await params
  if (hosted() && z.uuid().safeParse(id).success) return progress(id)
  const events = z.uuid().safeParse(id).success && status(id)
  if (!events) return new Response(null, { status: 404 })
  return Response.json(events, { headers: { "Cache-Control": "private, no-store" } })
}
export async function DELETE(req: Request, { params }: Context) {
  const origin = req.headers.get("origin")
  if (origin && URL.parse(origin)?.host !== req.headers.get("host")) return new Response(null, { status: 403 })
  const { id } = await params
  if (hosted() && z.uuid().safeParse(id).success) return progress(id, true)
  const found = z.uuid().safeParse(id).success && status(id, true)
  return new Response(null, { status: found ? 204 : 404 })
}
