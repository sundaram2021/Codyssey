"use client"

import Link from "next/link"
import { useState } from "react"
import { ArrowRight, Download } from "lucide-react"
import { Brand } from "../../components/Brand"

const library = "https://raw.githubusercontent.com/sundaram2021/Codyssey/af855a7db70b87630f7ae167be32580b4a19193f/examples/"
const films = [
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

export default function Examples() {
  const [film, choose] = useState(films[0])
  const src = library + film.name
  return (
    <div className="mx-auto w-[90%] max-w-6xl pb-12">
      <header className="flex items-center justify-between border-b border-black/15 py-5">
        <Brand />
        <Link className="flex items-center gap-2 text-sm font-medium" href="/chat">
          Open studio <ArrowRight size={16} />
        </Link>
      </header>
      <main className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_280px]">
        <section>
          <video
            key={film.name}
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
          <p className="label mt-6 text-[#983618]">{film.subtitle}</p>
          <h1 className="my-3 text-5xl sm:text-6xl">{film.title}</h1>
          <p className="max-w-xl leading-relaxed text-stone-600">{film.description}</p>
          <div className="mt-5 flex flex-wrap gap-5 text-sm">
            <a href={src + ".mp4"} className="flex items-center gap-2 font-medium">
              <Download size={16} /> Download MP4
            </a>
            <a href={"https://github.com/" + film.source} className="underline underline-offset-4">Read the source</a>
          </div>
        </section>
        <nav aria-label="Choose a walkthrough" className="lg:pt-2">
          <div className="label mb-3 text-stone-600">Walkthroughs</div>
          {films.map((item) => (
            <button
              key={item.name}
              type="button"
              aria-pressed={film === item}
              onClick={() => choose(item)}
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
