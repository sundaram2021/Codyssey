import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { Brand } from "../../components/Brand"
import { showcase, studioOrigin } from "../../lib/hosting"

export const metadata = { title: "Watch the Codyssey demo" }

export default function Launch() {
  const demo = showcase() && !studioOrigin()
  return (
    <div className="mx-auto w-[90%] max-w-6xl pb-12">
      <header className="flex items-center justify-between border-b border-black/15 py-5">
        <Brand />
        <Link className="text-sm hover:underline" href="/study">Context study</Link>
      </header>
      <main className="grid items-center gap-8 py-10 lg:grid-cols-[1.8fr_1fr] lg:gap-12 lg:py-[12vh]">
        <video className="aspect-video w-full rounded-xl bg-stone-900 shadow-xl" controls playsInline
          preload="metadata" poster="/media/launch.jpg" aria-label="Codyssey launch demo">
          <source src="/media/launch.mp4" type="video/mp4" />
          <track kind="captions" src="/media/launch.vtt" srcLang="en" label="English" />
        </video>
        <section>
          <p className="label text-[#983618]">Product demo · 1:12</p>
          <h1 className="mt-4 text-6xl">Ten replicas. <br /><i>Thirteen Pods?</i></h1>
          <p className="mt-5 leading-relaxed text-stone-600">
            See how Codyssey follows a rollout through the Kubernetes source. This demo includes excerpts from the edited lesson.
          </p>
          <Link className="mt-6 inline-flex items-center gap-4 rounded-full bg-stone-900 px-6 py-3 text-white hover:bg-[#a73d17]" href="/examples">
            Watch the full walkthrough <ArrowRight size={17} />
          </Link>
          <p className="mt-5 text-sm leading-relaxed text-stone-600">
            {demo ? <>This public demo plays finished videos. <a className="underline underline-offset-4"
              href="https://github.com/sundaram2021/Codyssey/blob/main/docs/setup.md">Run your own studio</a> to generate one.</>
              : <Link className="underline underline-offset-4" href="/chat">Create your own walkthrough</Link>}
          </p>
        </section>
      </main>
    </div>
  )
}
