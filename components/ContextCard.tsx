import type { Insights } from "../lib/contracts"
import { Layers, ChevronDown } from "lucide-react"
const fmt = (n?: number) => (n === undefined ? "—" : n.toLocaleString("en-US"))
export function ContextCard({ value: v }: { value: Insights }) {
  const percent = v.largest / 40000
  const pct = percent > 0 && percent < 0.1 ? "<0.1" : percent.toFixed(1)
  const rows = [
    ["Tracked paths", fmt(v.tracked)],
    ["Eligible in scope", fmt(v.eligible)],
    ["Selected source", fmt(v.selected) + " files"],
    ["Paths outside selection", v.tracked !== undefined && v.selected !== undefined ? fmt(v.tracked - v.selected) : "—"],
    ["Selected source size", v.bytes === undefined ? "—" : (v.bytes / 1e6).toFixed(2) + " MB"],
    ["Files in shared map", fmt(v.supplied)],
    ["Map input tokens", fmt(v.mapTokens)],
    ["Source expressions matched", v.matched === undefined ? "—" : fmt(v.matched) + " / " + fmt(v.proposed)],
    ["Requests reporting usage", fmt(v.calls)],
    ["Total input across requests", v.calls ? fmt(v.totalInput) : "—"],
  ]
  return (
    <section
      aria-label="Savant context"
      className="my-5 rounded-2xl border border-[#dedad0] bg-white/80 px-5 py-4 text-sm text-[#282a27]"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-2 font-medium">
          <Layers size={16} className="text-[#ac401f]" />
          SubQ Savant 1.4
        </span>
        <span className="font-mono text-xs text-stone-500">{v.sha?.slice(0, 8)}</span>
      </div>
      <div className="mt-5 flex flex-wrap items-end justify-between gap-2">
        <div>
          <div className="text-xs text-stone-600">Largest single input</div>
          <div className="mt-1 text-3xl font-medium tracking-tight tabular-nums">
            {v.largest ? fmt(v.largest) : "—"} <span className="text-xs tracking-normal text-stone-600">tokens</span>
          </div>
        </div>
        <div className="text-xs text-stone-600">{v.largest ? pct + "% of 4M" : "Waiting for usage"}</div>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#e7e4db]">
        <div style={{ width: Math.min(100, percent) + "%" }} className="h-full rounded-full bg-[#c34720] transition-all" />
      </div>
      {v.peakRole && (
        <p className="mt-2 text-xs text-stone-600">
          {v.peakRole} · {fmt(v.peakFiles)} original files in this request
        </p>
      )}
      <details className="group mt-4 border-t border-black/10 pt-3">
        <summary className="flex items-center justify-between gap-2 font-medium">
          {fmt(v.selected)} files selected · {fmt(v.lines)} lines
          <ChevronDown size={15} className="group-open:rotate-180" />
        </summary>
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
          SubQ reports prompt tokens including instructions and summaries. Selection depends on scope, file type and size. A
          matching expression verifies the quoted text only. A dash means no reading is available.
        </p>
      </details>
    </section>
  )
}
