import { ContextCard } from "./ContextCard"
import { Watch } from "./Watch"
import { Check, LoaderCircle, ChevronDown } from "lucide-react"
import type { Activity } from "../lib/contracts"

export function Timeline({ events, busy }: { events: Activity[]; busy: boolean }) {
  const steps = new Map<string, Activity>()
  for (const e of events) if (e.state === "started" || e.state === "done") steps.set(e.tool, e)
  const last = events.at(-1)
  const stats = steps.get("Context")?.insights
  steps.delete("Context")
  return (
    <div aria-live="polite" className="my-5">
      {busy && (
        <div className="flex items-center gap-3 text-sm">
          <LoaderCircle className="animate-spin text-orange-700" size={16} />
          {last?.detail || "Reading your request…"}
        </div>
      )}
      {stats && last?.state !== "ready" && <ContextCard value={stats} />}
      {!!steps.size && (
        <details open={busy} className="group my-4 rounded-2xl border border-black/10 bg-white/50 p-4">
          <summary className="flex items-center justify-between text-sm font-medium">
            Studio activity · {steps.size} operations <ChevronDown className="group-open:rotate-180" size={16} />
          </summary>
          <ol className="mt-4 max-h-64 overflow-auto border-t border-black/10 pt-2">
            {[...steps.values()].reverse().map((s) => (
              <li key={s.tool} className="flex items-start gap-3 py-2 text-sm">
                {s.state === "done" ? (
                  <Check size={16} className="shrink-0 text-emerald-800" />
                ) : (
                  <LoaderCircle size={16} className={busy ? "animate-spin shrink-0 text-orange-700" : "shrink-0"} />
                )}
                <div>
                  <b className="font-medium">{s.tool}</b>
                  <span className="ml-2 break-all text-stone-600">{s.detail}</span>
                </div>
              </li>
            ))}
          </ol>
        </details>
      )}
      {last?.state === "error" && (
        <p role="alert" className="text-[#a83919]">
          {last.tool} · {last.detail}
        </p>
      )}
      {last?.state === "ask" && <p>{last.detail}</p>}
      {last?.state === "ready" && last.url && <Watch url={last.url} repo={last.detail} />}
    </div>
  )
}
