import type { Activity } from "../lib/contracts"

type Previous = { input?: string; events: Activity[] }

// Limit reuse to the current conversation. Never look up another viewer's
// prompt or search by repository alone. Retrying explicitly bypasses this.
export async function previousFilm(turns: Previous[], input: string, get = fetch) {
  const turn = turns.findLast((t) => t.input?.trim() === input.trim() && t.events.at(-1)?.state === "ready")
  const film = turn?.events.at(-1)
  if (!film?.url || !/^\/api\/film\/[a-f0-9-]{36}$/.test(film.url)) return
  try {
    const res = await get(film.url + "?format=freshness", { cache: "no-store", signal: AbortSignal.timeout(8500) })
    if (res.status === 204)
      return [{ tool: "Replay", detail: "Reused this walkthrough at the current commit", state: "done" as const }, film]
  } catch {
    // Verification is an optimization. Normal submission remains available.
  }
}
