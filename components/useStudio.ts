import { useRef, useState } from "react"
import { event, repository, type Activity } from "../lib/contracts"

type Turn = { message: string; events: Activity[] }
export function useStudio() {
  const [turns, setTurns] = useState<Turn[]>([])
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState("")
  const abort = useRef<AbortController | null>(null)
  async function send() {
    const message = draft.trim()
    if (!message || busy) return
    const accepted = turns.filter((t) => t.events.at(-1)?.state !== "error")
    const previous = accepted.map((t) => t.message).join("\n")
    const repo =
      repository(message) ||
      accepted
        .map((t) => repository(t.message))
        .reverse()
        .find(Boolean)
    const context = (
      repository(message) && accepted.some((t) => t.events.at(-1)?.state === "ready")
        ? message
        : previous + "\n" + message
    ).slice(-3750)
    const input = repo && !repository(context) ? "https://github.com/" + repo + "\n" + context : context
    const controller = new AbortController()
    abort.current = controller
    setBusy(true)
    setDraft("")
    setTurns([...turns, { message, events: [] }])
    function append(e: Activity) {
      setTurns((curr) => {
        const events = curr.at(-1)?.events || []
        return [...curr.slice(0, -1), { message, events: [...events, e] }]
      })
    }
    try {
      const res = await fetch("/api/film", {
        method: "POST",
        signal: controller.signal,
        body: JSON.stringify({ message: input }),
        headers: { "Content-Type": "application/json" },
      })
      if (!res.ok || !res.body)
        throw Error(res.status < 500 ? (await res.text()).slice(0, 160) : "Server unavailable")
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
      let buffer = ""
      let finished = false
      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        const rows = (buffer + value).split("\n")
        buffer = rows.pop() || ""
        for (const row of rows) {
          if (!row.trim()) continue
          const item = event.parse(JSON.parse(row))
          finished = ["ready", "ask", "error"].includes(item.state)
          append(item)
        }
      }
      if (!finished) throw Error("Connection interrupted. Please retry.")
    } catch (e) {
      append({
        state: "error",
        tool: "Studio",
        detail: controller.signal.aborted ? "Stopped." : e instanceof Error ? e.message : "Request failed",
      })
    } finally {
      setBusy(false)
    }
  }
  return { turns, busy, draft, setDraft, send, stop: () => abort.current?.abort() }
}
