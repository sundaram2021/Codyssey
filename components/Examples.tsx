"use client"

import Link from "next/link"
import { useRef, useState } from "react"
import { ArrowRight, Download } from "lucide-react"
import { Brand } from "./Brand"

import rollout from "../public/media/rollout.json"
import edited from "../studies/kubernetes/edited.json"
import generated from "../studies/kubernetes/generated.json"

import { library, groupcache, films } from "../lib/films"

export default function Examples({ initial }: { initial?: string }) {
  const [film, choose] = useState(films.find((f) => f.name === initial) ?? films[0])
  const player = useRef<HTMLVideoElement>(null)
  const [position, setPosition] = useState(0)
  const automatic = film.name === "Rollout"
  const src = automatic ? "/media/rollout" : library + film.name
  const timeline = automatic
    ? rollout
    : film.name === "Kubernetes"
      ? edited
      : film.name === "Kubernetes-Automated"
        ? generated
        : []
  const kube = timeline.length > 0
  const now = timeline.findLast((s) => s.start <= position + 0.002)
  const chapters = kube
    ? timeline.map((s) => ({ time: s.start, title: s.title }))
    : film.name === "Groupcache"
      ? groupcache
      : []
  const long = chapters.length > 0
  function seek(time: number) {
    const video = player.current
    if (!video) return
    setPosition(time)
    video.currentTime = time
    void video.play().catch(() => {})
  }
  return (
    <div className="mx-auto w-[90%] max-w-6xl pb-12">
      <header className="flex items-center justify-between border-b border-black/15 py-5">
        <Brand />
        <Link className="flex items-center gap-2 text-sm font-medium" href="/chat">
          Open studio <ArrowRight size={16} />
        </Link>
      </header>
      <main className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
        <section className="min-w-0">
          <video
            ref={player}
            key={film.name}
            onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
            controls
            playsInline
            preload="metadata"
            crossOrigin="anonymous"
            poster={src + ".jpg"}
            aria-label={film.title}
            className="aspect-video w-full rounded-xl bg-stone-900"
          >
            <source src={src + ".mp4"} type="video/mp4" />
            <track kind="captions" src={src + ".vtt"} srcLang="en" label="English" />
          </video>
          {long && (
            <label className="mt-4 flex items-center gap-3 text-sm">
              {kube ? "Passage" : "Chapter"}
              <select
                className="min-w-0 flex-1 rounded-xl border border-black/15 bg-white px-3 py-2"
                value={chapters.findLast((c) => c.time <= position + 0.002)?.time ?? 0}
                onChange={(e) => seek(Number(e.target.value))}
              >
                {chapters.map(({ time, title }) => (
                  <option key={time} value={time}>
                    {Math.floor(time / 60)}:{String(Math.floor(time % 60)).padStart(2, "0")} · {title}
                  </option>
                ))}
              </select>
            </label>
          )}
          {now && (
            <a
              href={"https://github.com/" + now.repository + "/blob/" + now.sha + "/" + now.path + "#L" + now.line}
              className="mt-3 block break-all font-mono text-xs text-[#953a1b] underline underline-offset-4"
              target="_blank"
              rel="noreferrer"
            >
              {now.path} · L{now.line} ↗
            </a>
          )}
          <p className="label mt-6 text-[#983618]">{film.subtitle}</p>
          <h1 className="my-3 text-5xl sm:text-6xl">{film.title}</h1>
          <p className="max-w-xl leading-relaxed text-stone-600">{film.description}</p>
          <div className="mt-5 flex flex-wrap gap-5 text-sm">
            <a
              href={src + ".mp4"}
              download={automatic ? "Kubernetes-Walkthrough.mp4" : undefined}
              className="flex items-center gap-2 font-medium"
            >
              <Download size={16} /> Download {long ? "720p" : "1080p"} MP4
            </a>
            {kube && (
              <>
                <Link href="/study" className="underline underline-offset-4">
                  Compare the three answers
                </Link>
                <a className="underline underline-offset-4" href={src + ".json"}>
                  Timed source index
                </a>
              </>
            )}
            {!kube && (
              <a href={"https://github.com/" + film.source} className="underline underline-offset-4">
                Read the source
              </a>
            )}
          </div>
          {kube && (
            <details key={film.name} className="mt-6 border-t border-black/15 pt-4">
              <summary className="font-medium">Read the transcript</summary>
              <ol className="mt-3 space-y-4">
                {timeline.map((p) => (
                  <li key={p.start} className="flex items-baseline gap-4 text-sm leading-relaxed">
                    <button
                      className="font-mono text-[#953a1b] underline underline-offset-4"
                      onClick={() => seek(p.start)}
                      aria-label={"Play from " + p.title}
                    >
                      {Math.floor(p.start / 60)}:{String(Math.floor(p.start % 60)).padStart(2, "0")}
                    </button>
                    <p className={p === now ? "font-medium" : "text-stone-600"}>{p.narration}</p>
                  </li>
                ))}
              </ol>
            </details>
          )}
        </section>
        <nav aria-label="Choose a walkthrough" className="min-w-0 lg:pt-2">
          <div className="label mb-3 text-stone-600">Walkthroughs</div>
          {films.map((item) => (
            <button
              key={item.name}
              type="button"
              aria-pressed={film === item}
              onClick={() => {
                if (film === item) return
                window.history.replaceState(null, "", "/examples?film=" + encodeURIComponent(item.name))
                setPosition(0)
                choose(item)
              }}
              className="flex w-full items-baseline justify-between gap-4 border-t border-black/15 py-4 text-left hover:text-orange-700 aria-pressed:font-semibold aria-pressed:text-[#a63a17]"
            >
              <span>
                {item.title}
                {["Rollout", "Kubernetes"].includes(item.name) && (
                  <span className="label mt-1 block text-stone-600">
                    {item.name === "Rollout" ? "Automated" : "Edited example"}
                  </span>
                )}
              </span>
              <span className="font-mono text-xs">{item.duration}</span>
            </button>
          ))}
        </nav>
      </main>
    </div>
  )
}
