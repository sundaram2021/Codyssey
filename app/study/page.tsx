"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowRight, ArrowUpRight } from "lucide-react"
import { Brand } from "../../components/Brand"
import shared from "../../studies/kubernetes/shared.json"
import retrieval from "../../studies/kubernetes/retrieval128.json"
import partitions from "../../studies/kubernetes/partitions.json"

const cases = [
  {
    name: "Shared context",
    data: shared,
    note: "One source bundle. Savant linked the old replica target, a scale-up and the deletion check. Its first response needed a format repair.",
  },
  {
    name: "Partitioned",
    data: partitions,
    note: "Six independent reads followed by a synthesis. This run covered the most checkpoints. It proposed replacing a deleted Pod while the old target was still ten.",
  },
  {
    name: "Retrieval",
    data: retrieval,
    note: "Query-ranked excerpts from the same snapshot. The measured input stayed within the 128K budget.",
  },
]
const fmt = (v: number) => v.toLocaleString("en-US")
const href = "https://github.com/kubernetes/kubernetes/blob/" + shared.sha + "/"
const report = "https://github.com/sundaram2021/Codyssey/tree/main/studies/kubernetes"
export default function Study() {
  const [index, select] = useState(0)
  const { data, note } = cases[index]
  const peak = Math.max(...data.calls.map((r) => r.input))
  return (
    <main className="mx-auto w-[90%] max-w-[1140px] pb-20">
      <header className="flex items-center justify-between border-b border-black/15 py-5">
        <Brand />
        <Link className="flex items-center gap-2 text-sm font-medium" href="/launch">
          Watch demo <ArrowRight size={17} />
        </Link>
      </header>
      <div className="mt-10 flex flex-wrap items-center gap-3">
        <span className="label text-[#ae3915]">Context study</span>
        <span className="text-xs text-stone-500">kubernetes/kubernetes · {shared.sha.slice(0, 8)}</span>
      </div>
      <h1 className="mb-4 mt-3 text-[clamp(50px,6.4vw,96px)]">
        Where did the <i className="text-[#b8431a]">13th Pod</i> come from?
      </h1>
      <p className="max-w-3xl text-lg leading-relaxed text-stone-600">
        Ten replicas. Two extra allowed during a rollout. We asked Savant to explain how thirteen Pods could be visible
        at once, using three ways to read the same revision.{" "}
        <Link href="/examples" className="text-[#953a1b] underline underline-offset-4">
          Watch the five-minute walkthrough
        </Link>
      </p>
      <div className="my-7 grid gap-2 sm:grid-cols-3">
        {cases.map(({ name, data: d }, i) => (
          <button
            type="button"
            key={name}
            aria-pressed={index === i}
            onClick={() => select(i)}
            className="rounded-xl border border-black/15 px-4 py-3 text-left text-sm font-medium hover:border-orange-700 aria-pressed:bg-[#262723] aria-pressed:text-white"
          >
            <span>{name}</span>
            <span className="float-right font-mono text-xs leading-5">{d.matches.length}/10</span>
          </button>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <div className="rounded-2xl bg-white p-6 ring-1 ring-black/10">
          <p className="label text-stone-600">Largest single input</p>
          <p className="mt-4 text-[clamp(44px,5vw,72px)] font-medium leading-none tracking-[-.055em] tabular-nums">
            {fmt(peak)}
          </p>
          <p className="mt-2 text-sm text-stone-600">prompt tokens · {(peak / 40000).toFixed(1)}% of 4M</p>
          <div className="my-5 h-3 rounded-full bg-[#ebe9e1]">
            <div style={{ width: peak / 40000 + "%" }} className="h-full rounded-full bg-[#c7491e] transition-all" />
          </div>
          <dl className="my-5 text-sm">
            {[
              [
                index === 1
                  ? "Files quoted in synthesis"
                  : index === 0
                    ? "Files in shared pass"
                    : "Files with excerpts",
                data.supplied,
              ],
              ["Inputs across calls", fmt(data.calls.reduce((s, r) => s + r.input, 0))],
              ["Reported calls, including retries", data.calls.length],
              ["Matched expressions", data.verified.length + " / " + data.proposed],
              ["Elapsed time", Math.round(data.seconds) + " s"],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-2 border-b border-black/10 py-2">
                <dt>{k}</dt>
                <dd className="font-mono">{v}</dd>
              </div>
            ))}
          </dl>
          <p className="text-sm leading-relaxed text-stone-600">{note}</p>
        </div>
        <section className="min-w-0 rounded-2xl bg-[#142432] p-6 text-white">
          <div className="flex items-center justify-between text-[#7fe5d7]">
            <span className="label">Source checkpoints</span>
            <span className="font-mono">{data.matches.length} / 10</span>
          </div>
          <div className="mt-4">
            {shared.rubric.map(([key, path, start, end]) => {
              const hit = data.verified.find(
                (s) => s.path === "pkg/controller/" + path && s.line >= Number(start) && s.line <= Number(end),
              )
              return (
                <a
                  key={key}
                  target="_blank"
                  rel="noreferrer"
                  href={href + "pkg/controller/" + path + "#L" + (hit?.line ?? start)}
                  className="flex items-center justify-between gap-2 border-b border-white/10 py-2 text-sm hover:text-[#7fe5d7]"
                >
                  <span className="flex items-center gap-3">
                    <span className={"size-2 rounded-full " + (hit ? "bg-[#7fe5d7]" : "border border-white/50")} />
                    {key}
                  </span>
                  <span className="flex items-center gap-1 font-mono text-xs text-stone-300">
                    {hit ? "L" + hit.line : "—"}
                    <ArrowUpRight size={13} />
                  </span>
                </a>
              )
            })}
          </div>
          <p className="mt-4 text-xs leading-relaxed text-stone-300">
            A filled circle marks a quote found inside a preselected range. This measures source coverage, independent
            of whether the explanation is correct.
          </p>
        </section>
      </div>
      <div className="my-9 max-w-3xl space-y-4 leading-relaxed">
        <h2 className="text-4xl">What Savant returned</h2>
        <p className="break-words">{data.answer}</p>
        <details>
          <summary className="font-medium">Reported gaps and matched lines</summary>
          <ul className="my-3 list-inside list-disc text-sm">
            {data.gaps.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
          {data.verified.map((s, i) => (
            <a
              key={i}
              href={href + s.path + "#L" + s.line}
              className="my-2 block break-all text-sm text-[#953a1b] underline"
            >
              {s.path}#L{s.line}
              <code className="block text-xs text-stone-700">{s.expression}</code>
            </a>
          ))}
        </details>
        <p className="text-sm text-stone-600">
          One question, one revision and one completed answer per approach. The reader selected {shared.selected} of{" "}
          {shared.eligible} eligible files within five paths from {fmt(shared.tracked)} tracked paths. Timings include
          queuing and retries. The initial retrieval trial exceeded the budget and is recorded separately.
        </p>
        <a href={report} className="inline-flex items-center gap-1 font-medium underline underline-offset-4">
          Inspect raw data and methodology <ArrowUpRight size={15} />
        </a>
      </div>
    </main>
  )
}
