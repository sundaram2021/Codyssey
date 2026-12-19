"use client"
import { ArrowUp, Square } from "lucide-react"
import { useEffect, useRef } from "react"
import { useStudio } from "./useStudio"
import { Timeline } from "./Timeline"

const prompts = [
  [
    "Why 13 Pods?",
    "Why can I see 13 Pods during a rolling update with 10 replicas and maxSurge 2? Walk me through https://github.com/kubernetes/kubernetes/tree/master/pkg/controller in five minutes. Follow a terminating Pod from the Deployment to the ReplicaSet and show the counts.",
  ],
  [
    "Tour a repository",
    "Give me a new contributor’s walkthrough of https://github.com/sundaram2021/Codyssey. Follow a question all the way to the video.",
  ],
  [
    "Trace a feature",
    "What happens when I send to a full buffered channel? Explain https://github.com/golang/go/blob/master/src/runtime/chan.go with a two-slot example.",
  ],
  ["Explore Git history", "Explain recent changes to https://github.com/sundaram2021/Codyssey using Git history"],
]
export function Studio() {
  const { turns, busy, draft, setDraft, send, stop } = useStudio()
  const end = useRef<HTMLDivElement>(null)
  const field = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    end.current?.scrollIntoView({ block: "nearest" })
  }, [turns.length, busy])
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-5 pb-8">
      {!turns.length ? (
        <section className="mb-8 text-center">
          <div className="label mb-6 text-[#ac401f]">Codyssey studio</div>
          <h1 className="text-[clamp(46px,6vw,78px)]">
            What should we <i>explore?</i>
          </h1>
          <p className="mt-5 text-stone-600">
            Paste a public GitHub link to a repository, folder or file. Tell me what you want to understand.
          </p>
        </section>
      ) : (
        <section className="flex-1 py-8">
          {turns.map((t, i) => (
            <article key={i}>
              <p className="ml-auto w-fit max-w-[90%] whitespace-pre-wrap rounded-2xl bg-[#ebe9e2] px-5 py-3 wrap-anywhere">
                {t.message}
              </p>
              <Timeline
                events={t.events}
                started={t.started}
                busy={busy && i === turns.length - 1}
                onRetry={!busy && i === turns.length - 1 && t.input ? () => void send(t) : undefined}
              />
            </article>
          ))}
          <div ref={end} />
        </section>
      )}
      <div className="sticky bottom-0 bg-[var(--background)] py-3">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void send()
          }}
          className="rounded-3xl border border-black/15 bg-white p-5 shadow-[0_8px_30px_#312b1e09] focus-within:border-black/40"
        >
          <textarea
            ref={field}
            aria-label="Walkthrough request"
            rows={3}
            maxLength={3600}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Walk me through how https://github.com/… works"
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                void send()
              }
            }}
            className="w-full resize-none focus-visible:outline-none"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-stone-600">No account required</span>
            {busy ? (
              <button type="button" onClick={stop} aria-label="Stop" className="rounded-full bg-black p-3 text-white">
                <Square size={17} />
              </button>
            ) : (
              <button
                disabled={!draft.trim()}
                aria-label="Send"
                className="rounded-full bg-[#bb4219] p-3 text-white disabled:bg-stone-300"
              >
                <ArrowUp size={19} />
              </button>
            )}
          </div>
        </form>
        {!turns.length && (
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {prompts.map(([label, value]) => (
              <button
                key={label}
                onClick={() => {
                  setDraft(value)
                  field.current?.focus()
                }}
                className="rounded-full border border-black/15 px-4 py-2 text-sm hover:bg-white"
              >
                {label}
              </button>
            ))}
          </div>
        )}
        <p className="mt-4 text-center text-xs text-stone-500">
          Public repositories only · Up to 90 minutes · Refresh this tab to resume a render
        </p>
      </div>
    </main>
  )
}
