"use client"
import { ContextCard } from "./ContextCard"
import { useEffect, useRef, useState } from "react"
import { Download, ExternalLink, Search, Expand, Link as LinkIcon } from "lucide-react"
import type { Entry } from "../lib/chapters"

const stamp = (seconds: number) => Math.floor(seconds / 60) + ":" + String(Math.floor(seconds % 60)).padStart(2, "0")

function SourceLink({ item }: { item: Entry }) {
  const path = item.path.split("/").map(encodeURIComponent).join("/")
  const text = item.path + "#L" + item.line
  if (!item.repository) return <span>{text}</span>
  return (
    <a
      href={"https://github.com/" + item.repository + "/blob/" + item.sha + "/" + path + "#L" + item.line}
      target="_blank"
      rel="noreferrer"
      title={"Open revision " + item.sha}
      className="inline-flex items-center gap-1 break-all text-[#983618] underline underline-offset-4"
    >
      {text} <ExternalLink size={14} className="shrink-0" />
    </a>
  )
}

export function Watch({ url, repo, start }: { url: string; repo?: string; start?: number }) {
  const watch = "/watch/" + url.split("/").pop()
  const [copied, setCopied] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const [index, setIndex] = useState<Entry[]>([])
  const [position, setPosition] = useState(0)
  const [search, setSearch] = useState("")
  useEffect(() => {
    const ctrl = new AbortController()
    fetch(url + "?format=index", { signal: ctrl.signal })
      .then((res) => (res.ok ? res.json() : []))
      .then((items) => {
        if (!ctrl.signal.aborted && Array.isArray(items)) setIndex(items)
      })
      .catch(() => {})
    return () => ctrl.abort()
  }, [url])
  // On a full page load, native media can finish loading before React hydrates.
  useEffect(() => {
    const element = video.current
    if (!element || !start) return
    const seekOnLoad = () => {
      if (start < element.duration) {
        element.currentTime = start
        setPosition(start)
      }
    }
    if (element.readyState >= 1) seekOnLoad()
    else element.addEventListener("loadedmetadata", seekOnLoad, { once: true })
    return () => element.removeEventListener("loadedmetadata", seekOnLoad)
  }, [url, start])
  const current = index.findLast((e) => e.start <= position + 0.002)
  const acts = index.filter((e, i) => e.act !== index[i - 1]?.act)
  const passages = acts.length === 1 && index.length >= 4
  const chapters = passages ? index : acts
  const query = search.trim().toLowerCase()
  const visible = index.filter((e) =>
    [e.title, e.act, e.path, e.narration].some((s) => s.toLowerCase().includes(query)),
  )
  function seek(time: number) {
    if (!video.current) return
    setPosition(time)
    video.current.currentTime = time
    void video.current.play().catch(() => {})
  }
  return (
    <section className="space-y-4" aria-label="Your walkthrough">
      <video
        ref={video}
        controls
        playsInline
        preload="metadata"
        poster={position > 0 || start ? undefined : url + "?format=poster"}
        className="aspect-video w-full rounded-xl bg-black"
        src={url}
        onTimeUpdate={(e) => setPosition(e.currentTarget.currentTime)}
      >
        <track kind="captions" src={url + "?format=vtt"} srcLang="en" label="English" />
      </video>
      {current && (
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
          <b>{current.title}</b> <SourceLink item={current} />
        </div>
      )}
      <div className="flex flex-wrap gap-x-5 gap-y-3 text-sm">
        <a className="flex items-center gap-2" download="Codyssey.mp4" href={url}>
          <Download size={16} /> Download MP4
        </a>
        <a className="flex items-center gap-2" download="Codyssey-script.txt" href={url + "?format=script"}>
          <Download size={16} /> Timed script
        </a>
        <a className="flex items-center gap-2" download="Codyssey.vtt" href={url + "?format=vtt"}>
          <Download size={16} /> Captions
        </a>
        {repo ? (
          <a
            href={watch + "?t=" + Math.floor(position)}
            className="flex items-center gap-2"
            target="_blank"
            rel="noreferrer"
          >
            <Expand size={16} /> Open player
          </a>
        ) : (
          <button
            type="button"
            className="flex items-center gap-2"
            onClick={async () => {
              const link = window.location.origin + watch + "?t=" + Math.floor(position)
              try {
                await navigator.clipboard.writeText(link)
                setCopied(true)
                setTimeout(() => setCopied(false), 2500)
              } catch {
                window.prompt("Copy this video link", link)
              }
            }}
          >
            <LinkIcon size={16} />
            {copied ? "Link copied" : "Copy link at " + stamp(position)}
          </button>
        )}
      </div>
      <p className="text-xs text-stone-600 break-words">
        {repo || current?.repository} · Anyone with the link can watch. Download within 24 hours.
      </p>
      {chapters.length > 1 && (
        <label className="flex items-center gap-3 text-sm text-stone-700">
          Chapter
          <select
            className="min-w-0 flex-1 rounded-xl border border-black/15 bg-white px-3 py-2"
            value={chapters.findLast((e) => e.start <= position + 0.002)?.start ?? 0}
            onChange={(e) => seek(Number(e.target.value))}
          >
            {chapters.map((e) => (
              <option key={e.start} value={e.start}>
                {stamp(e.start)} · {passages ? e.title : e.act}
              </option>
            ))}
          </select>
        </label>
      )}
      {index[0]?.insights && <ContextCard value={index[0].insights} />}
      {!!index.length && (
        <details className="rounded-2xl border border-black/10 bg-white/70 p-4">
          <summary className="cursor-pointer text-sm font-medium">Chapters and transcript</summary>
          <label className="my-3 flex items-center gap-2 border-b border-black/10 py-2">
            <Search size={16} />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find a line, file or topic"
              aria-label="Search transcript"
              className="min-w-0 flex-1 text-sm"
            />
          </label>
          <ol className="max-h-96 space-y-3 overflow-y-auto text-sm">
            {!visible.length && <li>No matching passages.</li>}
            {visible.map((e, i) => (
              <li key={e.start}>
                {visible[i - 1]?.act !== e.act && <h3 className="mt-4 mb-2 font-semibold">{e.act}</h3>}
                <div className={"rounded-lg p-2 " + (e === current ? "bg-orange-50" : "hover:bg-stone-50")}>
                  <button
                    className="flex w-full gap-4 text-left"
                    onClick={() => seek(e.start)}
                    aria-current={e === current ? "time" : undefined}
                  >
                    <span className="font-mono text-[#983618]">{stamp(e.start)}</span>
                    <span>{e.narration}</span>
                  </button>
                  <div className="mt-2 text-xs">
                    <SourceLink item={e} />
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  )
}
