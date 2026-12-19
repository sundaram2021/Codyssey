import { previousFilm } from "./repeat"
import { useEffect, useRef, useState } from "react"
import { event, repository, type Activity } from "../lib/contracts"

type Turn = { started?: number; message: string; input?: string; events: Activity[] }
const key = "codyssey.active"
function remember(id?: string) {
  try {
    if (id) sessionStorage.setItem(key, id)
    else {
      sessionStorage.removeItem(key)
      sessionStorage.removeItem(key + ".request")
    }
  } catch {
    /* Private browsing can disable storage. */
  }
}
export function useStudio() {
  const [turns, setTurns] = useState<Turn[]>([])
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState("")
  const active = useRef("")
  const stopping = useRef(false)
  const sequence = useRef(0)
  function update(events: Activity[]) {
    setTurns((curr) => [
      ...curr.slice(0, -1),
      { ...curr.at(-1), message: curr.at(-1)?.message || "Resumed walkthrough", events },
    ])
  }
  async function follow(id: string) {
    const token = ++sequence.current
    active.current = id
    remember(id)
    let attempts = 0
    let latest = ""
    let previous: Activity[] = []
    let keep = false
    while (token === sequence.current) {
      try {
        const url = "/api/production/" + id
        if (stopping.current) {
          const res = await fetch(url, { method: "DELETE", signal: AbortSignal.timeout(60000) })
          if (!res.ok && res.status !== 404) throw Error()
          if (token !== sequence.current) return
          update([{ state: "error", tool: "Studio", detail: "Stopped." }])
          break
        }
        const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(60000) })
        if (token !== sequence.current) return
        if (response.status === 404) {
          update([{ state: "error", tool: "Studio", detail: "This render has expired or the server restarted." }])
          break
        }
        if (!response.ok) throw Error()
        const events = event.array().parse(await response.json())
        if (token !== sequence.current) return
        const marker = JSON.stringify(events)
        if (attempts || latest !== marker) update(events)
        previous = events
        latest = marker
        keep = events.at(-1)?.state === "ready"
        attempts = 0
        if (["ask", "error", "ready"].includes(events.at(-1)?.state || "")) break
      } catch {
        if (token !== sequence.current) return
        if (++attempts >= 5) {
          keep = true
          update([
            ...previous,
            {
              state: "error",
              tool: "Studio",
              detail: stopping.current
                ? "Could not confirm cancellation. Refresh this tab to check your render."
                : "Status is temporarily unavailable. Refresh this tab to reconnect to the same render.",
            },
          ])
          break
        }
        update([...previous, { state: "started", tool: "Studio", detail: "Connection interrupted. Reconnecting…" }])
      }
      await new Promise((resolve) => setTimeout(resolve, Math.min(12000, 4000 * (1 + attempts))))
    }
    if (token !== sequence.current) return
    if (!keep) remember()
    else if (!attempts) {
      try {
        sessionStorage.removeItem(key + ".request")
      } catch {}
    }
    active.current = ""
    setBusy(false)
  }
  useEffect(() => {
    let id: string | null = null
    try {
      if (new URLSearchParams(window.location.search).has("new")) {
        remember()
        window.history.replaceState(window.history.state, "", "/chat")
      }
      id = sessionStorage.getItem(key)
    } catch {}
    if (id && /^[0-9a-f-]{36}$/.test(id)) {
      let input: string | undefined
      let started: number | undefined
      try {
        const saved = JSON.parse(sessionStorage.getItem(key + ".request") || "null")
        if (saved?.id === id && typeof saved.input === "string") {
          input = saved.input
          if (Number.isFinite(saved.started)) started = saved.started
        }
      } catch {}
      setTurns([{ message: input || "Resumed walkthrough", input, started, events: [] }])
      setBusy(true)
      void follow(id)
    }
    return () => {
      sequence.current++
    }
  }, [])
  async function send(retry?: Turn) {
    const message = retry?.message || draft.trim()
    if (!message || busy) return
    const accepted = turns.filter((t) => t.events.at(-1)?.state !== "error")
    const start = accepted.findLastIndex((t) => repository(t.message) !== undefined)
    const previous = accepted
      .slice(Math.max(0, start))
      .map((t) => t.message)
      .join("\n")
    const repo =
      repository(message) ||
      accepted
        .map((t) => repository(t.message) || (t.events.at(-1)?.state === "ready" ? t.events.at(-1)?.detail : undefined))
        .reverse()
        .find(Boolean)
    const context = (
      repository(message) && accepted.some((t) => t.events.at(-1)?.state === "ready")
        ? message
        : previous + "\n" + message
    ).slice(-3750)
    const input =
      retry?.input ?? (repo && !repository(context) ? "https://github.com/" + repo + "\n" + context : context)
    stopping.current = false
    setBusy(true)
    const started = Date.now()
    if (!retry) setDraft("")
    setTurns([...(retry ? turns.slice(0, -1) : turns), { message, input, started, events: [] }])
    try {
      const replay = !retry && (await previousFilm(accepted, input))
      if (replay || stopping.current) {
        update(stopping.current ? [{ state: "error", tool: "Studio", detail: "Stopped." }] : replay || [])
        setBusy(false)
        return
      }
      const res = await fetch("/api/film", {
        method: "POST",
        signal: AbortSignal.timeout(190000),
        body: JSON.stringify({ message: input }),
        headers: { "Content-Type": "application/json", Prefer: "respond-async" },
      })
      if (!res.ok)
        throw Error(res.status === 503 || res.status < 500 ? (await res.text()).slice(0, 160) : "Server unavailable")
      const { id, events } = await res.json()
      if (events) {
        update(event.array().parse(events))
        setBusy(false)
        return
      }
      if (typeof id !== "string" || !/^[0-9a-f-]{36}$/.test(id)) throw Error("Invalid render identifier")
      try {
        sessionStorage.setItem(key + ".request", JSON.stringify({ id, input, started }))
      } catch {}
      await follow(id)
    } catch (e) {
      update([{ state: "error", tool: "Studio", detail: e instanceof Error ? e.message : "Request failed" }])
      setBusy(false)
    }
  }
  return {
    turns,
    busy,
    draft,
    setDraft,
    send,
    stop: () => {
      stopping.current = true
      if (active.current) void follow(active.current)
    },
  }
}
