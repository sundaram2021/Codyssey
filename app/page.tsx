import { showcase, studioOrigin } from "../lib/hosting"
import Link from "next/link"
import { ArrowRight, ArrowUpRight, GitBranch, AudioLines, Film } from "lucide-react"
import { Brand } from "../components/Brand"
import { SourceLayers } from "../components/SourceLayers"

export default function Home() {
  const demo = showcase() && !studioOrigin()
  return (
    <div className="mx-auto flex min-h-svh w-[88%] max-w-[1440px] flex-col">
      <header className="flex items-center justify-between border-b border-black/15 py-[clamp(16px,3vh,36px)]">
        <Brand />
        <div className="flex items-center gap-4 sm:gap-7">
          {!demo && <Link href="/launch" className="hidden text-sm hover:underline sm:block">Launch demo</Link>}
          <Link href="/study" className="text-sm font-medium text-[#a73d17] hover:underline">
            Context study
          </Link>
          <a
            href="https://github.com/sundaram2021/Codyssey"
            className="flex items-center gap-2 text-sm font-medium hover:text-orange-700"
          >
            GitHub <ArrowUpRight size={16} />
          </a>
        </div>
      </header>
      <main className="grid flex-1 items-center py-6 md:grid-cols-[1fr_1fr]">
        <section>
          <div className="label flex items-center gap-3 text-stone-600">
            <span className="h-px w-8 bg-orange-700" />
            AI video studio · SubQ Savant
          </div>
          <h1 className="my-[3vh] text-[clamp(52px,min(8.1vw,13vh),144px)] max-md:text-[min(14.5vw,8vh)]">
            Turn code into
            <br />a <i className="text-[#c9481c]">walkthrough.</i>
          </h1>
          <p className="max-w-[450px] text-[clamp(16px,1.35vw,21px)] leading-relaxed text-stone-600">
            Share a public GitHub repo and tell Codyssey what to explain. Get a narrated video that walks you through the
            source code and its Git history.
          </p>
          <Link
            className="mt-[4vh] inline-flex items-center gap-7 rounded-full bg-stone-900 px-7 py-4 font-medium text-white hover:bg-[#ba4118]"
            href={demo ? "/launch" : "/chat"}
          >
            {demo ? "Watch the 72s demo" : "Open studio"} <ArrowRight size={19} />
          </Link>
          <Link
            className="ml-5 inline-block py-3 text-sm underline underline-offset-4 hover:text-orange-700"
            href="/examples"
          >
            Watch examples
          </Link>
        </section>
        <div className="h-[min(64vh,42vw)] max-md:h-[32svh]">
          <SourceLayers />
        </div>
      </main>
      <footer className="flex justify-between gap-3 border-t border-black/15 py-[3vh] text-sm text-stone-600 max-sm:text-xs">
        <span className="flex items-center gap-2">
          <GitBranch size={16} />
          Source analysis
        </span>
        <span className="flex items-center gap-2">
          <AudioLines size={16} />
          Narration
        </span>
        <span className="flex items-center gap-2">
          <Film size={16} />
          1080p MP4
        </span>
      </footer>
    </div>
  )
}
