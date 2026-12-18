import { useRef, useState } from "react"
import { event, repository, type Activity } from "../lib/contracts"

type Turn = { message: string; events: Activity[] }
export function useStudio() {
  const [turns, setTurns] = useState<Turn[]>([])
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState("")
  const abort = useRef<AbortController | null>(null)
  const [key, setKey] = useState("")
  async function send() {
    const message = draft.trim()
    if (!message || busy) return
    const previous = turns.map((t) => t.message).join("\n")
    const repo =
      repository(message) ||
      turns
        .map((t) => repository(t.message))
        .reverse()
        .find(Boolean)
    const context = (previous + "\n" + message).slice(-3750)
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
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + key },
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
  return { turns, busy, draft, setDraft, send, key, setKey, stop: () => abort.current?.abort() }
}
