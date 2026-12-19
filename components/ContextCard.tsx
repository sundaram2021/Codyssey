import type { Insights } from "../lib/contracts"
import { Layers, ChevronDown } from "lucide-react"
const fmt = (n?: number) => (n === undefined ? "—" : n.toLocaleString("en-US"))
export function ContextCard({ value: v, inline = false }: { value: Insights; inline?: boolean }) {
  const selected = fmt(v.selected) + (v.selected === 1 ? " file" : " files")
  const percent = v.largest / 40000
  const pct = percent > 0 && percent < 0.1 ? "<0.1" : percent.toFixed(1)
  const rows = [
    ["Tracked paths", fmt(v.tracked)],
    ["Eligible in scope", fmt(v.eligible)],
    ["Selected source", selected],
    [
      "Paths outside selection",
      v.tracked !== undefined && v.selected !== undefined ? fmt(v.tracked - v.selected) : "—",
    ],
    ["Selected source size", v.bytes === undefined ? "—" : (v.bytes / 1e6).toFixed(2) + " MB"],
    ["Source lines", fmt(v.lines)],
    ["Files in largest request", fmt(v.peakFiles)],
    ["Files in shared map", fmt(v.supplied)],
    ["Map input tokens", fmt(v.mapTokens)],
    ["Source expressions matched", v.matched === undefined ? "—" : fmt(v.matched) + " / " + fmt(v.proposed)],
    ["Requests reporting usage", fmt(v.calls)],
    ["Total input across requests", v.calls ? fmt(v.totalInput) : "—"],
  ]
  return (
    <details
      className={"group border-black/10 text-sm " + (inline ? "border-t" : "my-4 rounded-2xl border bg-white/70 px-4")}
    >
      <summary className="flex items-center justify-between gap-2 py-3">
        <span className="flex items-center gap-2 font-medium">
          <Layers size={15} aria-hidden className="shrink-0 text-[#ac401f]" />
          Source context
        </span>
        <span className="flex items-center gap-2 text-right text-xs text-stone-600">
          {selected} <span className="hidden sm:inline">· {fmt(v.lines)} lines</span>
          <ChevronDown size={15} className="shrink-0 group-open:rotate-180" />
        </span>
      </summary>
      <div className="mb-4 rounded-xl bg-[#f5f4ee] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-medium">SubQ Savant 1.4</span>
          <span className="font-mono text-xs text-stone-600">{v.sha?.slice(0, 8)}</span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-stone-600">
          {v.largest
            ? "The largest reported request used " + fmt(v.largest) + " tokens (" + pct + "% of the 4M context window)."
            : "Waiting for model usage."}
          {v.peakRole && " · " + v.peakRole}
        </p>
        <dl className="my-4 space-y-2 text-xs">
          {rows.map(([key, val]) => (
            <div key={key} className="flex justify-between gap-2">
              <dt className="text-stone-600">{key}</dt>
              <dd className="text-right font-medium tabular-nums">{val}</dd>
            </div>
          ))}
        </dl>
        {v.repository && v.refs?.length ? (
          <div className="my-4">
            <p className="mb-2 text-sm font-medium">Source matches</p>
            <div className="flex max-h-48 flex-col gap-2 overflow-auto">
              {v.refs.map(({ path, line }, i) => (
                <a
                  key={i}
                  className="break-all text-xs text-[#933611] underline underline-offset-2"
                  target="_blank"
                  rel="noreferrer"
                  href={
                    "https://github.com/" +
                    v.repository +
                    "/blob/" +
                    v.sha +
                    "/" +
                    path.split("/").map(encodeURIComponent).join("/") +
                    "#L" +
                    line
                  }
                >
                  {path}#L{line}
                </a>
              ))}
            </div>
          </div>
        ) : null}
        <p className="text-xs leading-relaxed text-stone-600">
          SubQ reports prompt tokens including instructions and summaries. Selection depends on scope, file type and
          size. A matching expression verifies the quoted text only. A dash means no reading is available.
        </p>
      </div>
    </details>
  )
}
