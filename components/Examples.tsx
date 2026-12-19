"use client"

import Link from "next/link"
import { useRef, useState } from "react"
import { ArrowRight, Download } from "lucide-react"
import { Brand } from "./Brand"

import edited from "../studies/kubernetes/edited.json"
import generated from "../studies/kubernetes/generated.json"

const library = "https://raw.githubusercontent.com/sundaram2021/Codyssey/5fb1fbc3067b595c949ca0da6575fb37f5b8ccbe/examples/"
const groupcache = [
  { time: 0, title: "One Key Enters groupcache" },
  { time: 151.233, title: "The Hit That Reorders" },
  { time: 308.333, title: "Two Callers, One Flight" },
  { time: 456.067, title: "The Second Look Inside" },
  { time: 629.333, title: "Which Peer Owns Alpha" },
  { time: 796.8, title: "The Wire to a Peer" },
  { time: 970.567, title: "When the Peer Fails" },
  { time: 1130.333, title: "Who Owns the Bytes" },
  { time: 1303.167, title: "Eviction Is Not MaxEntries" },
  { time: 1460.6, title: "Counting Without Illusion" },
  { time: 1680.8, title: "Tests That Can and Cannot Prove" },
  { time: 1848.067, title: "Return to Alpha" },
]
const films = [
  {
    name: "Kubernetes",
    title: "Where did the 13th Pod come from?",
    subtitle: "Kubernetes · Edited teaching example",
    duration: "5:00",
    description: "You asked for ten replicas and allowed two extra. Follow one slow shutdown through two controllers. Then change the order of two events and count again.",
    source: "kubernetes/kubernetes/blob/1218fe6f204864a91b1ab0f6bf2bc542d9365518/pkg/controller/deployment/util/deployment_util.go#L678",
  },
  {
    name: "Kubernetes-Automated",
    title: "When a departing Pod gets replaced",
    subtitle: "Kubernetes · Generated with SubQ and Daytona",
    duration: "5:00",
    description: "The automated run explores a different case. Suppose an old Pod is deleted independently while its ReplicaSet still wants ten. Watch what happens when it asks for a replacement.",
    source: "kubernetes/kubernetes/blob/1218fe6f204864a91b1ab0f6bf2bc542d9365518/pkg/controller/replicaset/replica_set.go#L684",
  },
  {
    name: "Groupcache",
    title: "One key through groupcache",
    subtitle: "Go · Generated with SubQ and Daytona",
    duration: "33:38",
    description: "Follow a request for alpha through overlapping misses, peer selection, local fallback, byte ownership and eviction. Twelve chapters trace one example against the source.",
    source: "golang/groupcache/blob/2c02b8208cf8c02a3e358cb1d9b60950647543fc/groupcache.go#L212",
  },
  {
    name: "Codyssey",
    title: "Can a one-line file have a line 99?",
    subtitle: "Codyssey · Generated with SubQ and Daytona",
    duration: "2:14",
    description: "Follow a bad citation through two runs. One draft gets corrected, while the other exhausts its retries.",
    source: "sundaram2021/Codyssey/blob/19ecf66b5d2d94d72838a66726e7d2cf7c68643b/lib/model.ts#L88",
  },
  {
    name: "Go-channels",
    title: "The channel that stayed full",
    subtitle: "Go runtime · Edited walkthrough",
    duration: "3:09",
    description: "A third sender parks on a full channel. Predict which letter a receiver takes and what stays in the ring.",
    source: "golang/go/blob/eed1ae918f96aac27f603dd4ba3f47b2d3499285/src/runtime/chan.go#L713",
  },
  {
    name: "Codyssey-sample",
    title: "The twenty-seventh request",
    subtitle: "Codyssey · Scripted walkthrough",
    duration: "1:42",
    description: "Two jobs can run and twenty-four can wait. See what happens when a caller cancels or a job fails.",
    source: "sundaram2021/Codyssey/blob/19ecf66b5d2d94d72838a66726e7d2cf7c68643b/lib/gate.ts#L20",
  },
]

export default function Examples({ demo = false }: { demo?: boolean }) {
  const [film, choose] = useState(films[0])
  const player = useRef<HTMLVideoElement>(null)
  const [position, setPosition] = useState(0)
  const src = library + film.name
  const timeline = film.name === "Kubernetes" ? edited : film.name === "Kubernetes-Automated" ? generated : []
  const kube = timeline.length > 0
  const now = timeline.findLast(s => s.start <= position + .002)
  const chapters = kube ? timeline.map(s => ({ time: s.start, title: s.title })) : film.name === "Groupcache" ? groupcache : []
  const long = chapters.length > 0
  return (
    <div className="mx-auto w-[90%] max-w-6xl pb-12">
      <header className="flex items-center justify-between border-b border-black/15 py-5">
        <Brand />
        <Link className="flex items-center gap-2 text-sm font-medium" href={demo ? "/launch" : "/chat"}>
          {demo ? "Watch demo" : "Open studio"} <ArrowRight size={16} />
        </Link>
      </header>
      <main className="mt-8 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
        <section className="min-w-0">
          <video
            ref={player}
            key={film.name}
            onTimeUpdate={e => setPosition(e.currentTarget.currentTime)}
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
                value={chapters.findLast(c => c.time <= position + 0.002)?.time ?? 0}
                onChange={e => {
                  const film = player.current
                  if (!film) return
                  const time = Number(e.target.value)
                  setPosition(time)
                  film.currentTime = time
                  void film.play().catch(() => {})
                }}
              >
                {chapters.map(({time,title}) => (
                  <option key={time} value={time}>
                    {Math.floor(time/60)}:{String(Math.floor(time%60)).padStart(2,"0")} · {title}
                  </option>
                ))}
              </select>
            </label>
          )}
          {now && <a
            href={"https://github.com/" + now.repository + "/blob/" + now.sha + "/" + now.path + "#L" + now.line}
            className="mt-3 block break-all font-mono text-xs text-[#953a1b] underline underline-offset-4"
            target="_blank" rel="noreferrer"
          >{now.path} · L{now.line} ↗</a>}
          <p className="label mt-6 text-[#983618]">{film.subtitle}</p>
          <h1 className="my-3 text-5xl sm:text-6xl">{film.title}</h1>
          <p className="max-w-xl leading-relaxed text-stone-600">{film.description}</p>
          <div className="mt-5 flex flex-wrap gap-5 text-sm">
            <a href={src + ".mp4"} className="flex items-center gap-2 font-medium">
              <Download size={16} /> Download {long ? "720p" : "1080p"} MP4
            </a>
            {kube && <>
              <Link href="/study" className="underline underline-offset-4">Compare the three answers</Link>
              <a className="underline underline-offset-4" href={src + ".json"}>Timed source index</a>
            </>}
            {!kube && <a href={"https://github.com/" + film.source} className="underline underline-offset-4">Read the source</a>}
          </div>
        </section>
        <nav aria-label="Choose a walkthrough" className="min-w-0 lg:pt-2">
          <div className="label mb-3 text-stone-600">Walkthroughs</div>
          {films.map((item) => (
            <button
              key={item.name}
              type="button"
              aria-pressed={film === item}
              onClick={() => { setPosition(0); choose(item) }}
              className="flex w-full items-baseline justify-between gap-4 border-t border-black/15 py-4 text-left hover:text-orange-700 aria-pressed:font-semibold aria-pressed:text-[#a63a17]"
            >
              {item.title}
              <span className="font-mono text-xs">{item.duration}</span>
            </button>
          ))}
        </nav>
      </main>
    </div>
  )
}
