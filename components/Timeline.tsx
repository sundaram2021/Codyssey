import { useEffect, useState } from "react"
import { ContextCard } from "./ContextCard"
import { Watch } from "./Watch"
import { phases, progress } from "./progress"
import { Check, LoaderCircle, ChevronDown, AlertCircle, RotateCcw, Circle } from "lucide-react"
import type { Activity } from "../lib/contracts"

function StageBar({ phase, failed }: { phase: number; failed: boolean }) {
  return (
    <ol className="grid grid-cols-4 gap-2" aria-label="Video production stages">
      {phases.map((label, i) => (
        <li
          key={label}
          aria-current={i === phase ? "step" : undefined}
          className={
            "flex min-w-0 flex-col gap-2 text-xs font-medium " +
            (i < phase ? "text-emerald-800" : i === phase ? "text-[#a83c17]" : "text-stone-500")
          }
        >
          <span
            className={
              "h-1 rounded-full " + (i < phase ? "bg-emerald-700" : i === phase ? "bg-[#c34720]" : "bg-[#e7e4db]")
            }
          />
          <span className="flex items-center gap-1 max-[380px]:text-[11px]">
            {i < phase && (
              <>
                <Check size={13} className="max-[380px]:hidden" aria-hidden />
                <span className="sr-only">Completed </span>
              </>
            )}
            {i === phase && !failed && (
              <LoaderCircle size={13} className="animate-spin max-[380px]:hidden" aria-hidden />
            )}
            {label}
          </span>
        </li>
      ))}
    </ol>
  )
}

function ActivityLog({ steps, busy }: { steps: Activity[]; busy: boolean }) {
  if (!steps.length) return null
  return (
    <details className="group border-t border-black/10 text-sm">
      <summary className="flex items-center justify-between gap-2 py-3">
        <span className="font-medium">Studio activity</span>
        <span className="flex items-center gap-2 text-xs text-stone-600">
          {steps.filter((s) => s.state === "done").length} completed
          <ChevronDown size={15} className="group-open:rotate-180" />
        </span>
      </summary>
      <ol className="max-h-60 space-y-3 overflow-auto pb-4">
        {steps.map((s) => (
          <li key={s.tool} className="flex items-start gap-2 wrap-anywhere">
            <span className="mt-1 shrink-0">
              {s.state === "done" ? (
                <Check size={14} className="text-emerald-800" />
              ) : busy ? (
                <LoaderCircle size={14} className="animate-spin text-orange-700" />
              ) : (
                <Circle size={12} className="text-stone-500" />
              )}
            </span>
            <div>
              <span className="sr-only">{s.state === "done" ? "Completed " : busy ? "Active " : "Unfinished "}</span>
              <b className="mr-2 font-medium">{s.tool}</b>
              <span className="text-stone-600">{s.detail}</span>
            </div>
          </li>
        ))}
      </ol>
    </details>
  )
}

function Elapsed({ started }: { started: number }) {
  const [now, tick] = useState(Date.now)
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const seconds = Math.max(0, Math.floor((now - started) / 1000))
  return (
    <span role="timer" aria-label="Time elapsed" className="float-right ml-3 mt-5 text-xs tabular-nums text-stone-500">
      {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")} elapsed
    </span>
  )
}
export function Timeline({
  events,
  busy,
  onRetry,
  started,
}: {
  events: Activity[]
  busy: boolean
  onRetry?: () => void
  started?: number
}) {
  const { title, detail, phase, steps, current, stats, last } = progress(events)
  if (last?.state === "ask")
    return (
      <p className="my-5" role="status">
        {last.detail}
      </p>
    )
  if (last?.state === "ready" && last.url)
    return (
      <div className="my-5">
        {events[0]?.tool === "Replay" && (
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-stone-600">
            <span>Same request and commit. Reusing your finished video.</span>
            {onRetry && (
              <button
                type="button"
                className="font-medium text-[#983618] underline underline-offset-4"
                onClick={onRetry}
              >
                Generate fresh
              </button>
            )}
          </div>
        )}
        <Watch url={last.url} repo={last.detail} />
        <ActivityLog steps={steps} busy={false} />
      </div>
    )
  const failed = last?.state === "error"
  const interrupted = failed && /Refresh this tab/i.test(last.detail)
  const stopped = failed && last.detail === "Stopped."
  const cause =
    last?.detail === "Generation failed. Check the last activity and retry."
      ? phase === 1 || phase === 2
        ? "Try a narrower question or paste a link to a specific folder or file."
        : "The studio could not finish this request. Please try again."
      : last?.detail
  const split = failed && cause?.match(/^(.{1,50}) · (.+)$/)
  const reason = split ? split[2] : cause
  const headline = stopped
    ? "Walkthrough stopped"
    : interrupted
      ? "Connection interrupted"
      : failed
        ? split
          ? split[1]
          : current
            ? "Walkthrough interrupted"
            : "Couldn’t start the walkthrough"
        : title
  return (
    <section
      aria-label="Walkthrough progress"
      className="my-5 rounded-2xl border border-[#dedad0] bg-white/80 px-4 shadow-[0_4px_20px_#312b1e05] sm:px-5"
    >
      <div className="py-5">
        {(current || busy) && <StageBar phase={phase} failed={failed} />}
        {busy && started && !failed && <Elapsed started={started} />}
        <div role={failed ? "alert" : "status"} className="mt-4 space-y-1.5 wrap-anywhere first:mt-0">
          <h3 className="flex items-center gap-2 text-xl font-medium tracking-tight">
            {failed && !stopped && <AlertCircle size={18} className="shrink-0 text-[#a83c17]" />}
            {headline}
          </h3>
          {failed && !stopped && <p className="text-sm text-[#923914]">{reason}</p>}
          {(!failed || current) && (
            <p className="text-sm leading-relaxed text-stone-600">
              {failed && <span className="font-medium">Last update · {current?.tool} · </span>}
              {detail}
            </p>
          )}
        </div>
        {failed && !busy && (interrupted || onRetry) && (
          <button
            type="button"
            onClick={interrupted ? () => window.location.reload() : onRetry}
            className="mt-4 inline-flex items-center gap-2 rounded-full bg-stone-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-[#a83c17]"
          >
            <RotateCcw size={14} />
            {interrupted ? "Reconnect" : "Try again"}
          </button>
        )}
      </div>
      {stats && <ContextCard value={stats} inline />}
      <ActivityLog steps={steps} busy={busy && !failed} />
    </section>
  )
}
