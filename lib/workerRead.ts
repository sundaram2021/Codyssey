import { setTimeout as delay } from "node:timers/promises"

export class WorkerUnavailable extends Error {}

// Only retry idempotent metadata and file reads. Never replay submission,
// worker creation, rendering or cancellation after an ambiguous response.
export async function workerRead<T>(read: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await read()
    } catch (error) {
      const status = (error as { statusCode?: number } | null)?.statusCode
      if (!status || ![408, 500, 502, 503, 504].includes(status)) throw error
      if (attempt >= 2) throw new WorkerUnavailable("Renderer temporarily unavailable")
      await delay(200 * 3 ** attempt + Math.random() * 80)
    }
  }
}

export function unavailable(error: unknown): Response {
  if (!(error instanceof WorkerUnavailable)) throw error
  return new Response(null, { status: 503, headers: { "Retry-After": "4", "Cache-Control": "private, no-store" } })
}
