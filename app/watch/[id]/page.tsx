import { hosted, lookup } from "../../../lib/hosting"
import Link from "next/link"
import { stat } from "node:fs/promises"
import { resolve } from "node:path"
import { z } from "zod"
import { Brand } from "../../../components/Brand"
import { Watch } from "../../../components/Watch"

export const metadata = { title: "Watch · Codyssey", robots: { index: false, follow: false }, referrer: "no-referrer" }
export const dynamic = "force-dynamic"

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }
export default async function Player({ params, searchParams }: Props) {
  const { id } = await params
  const { t } = await searchParams
  const time = z.coerce.number().min(0).max(5400).catch(0).parse(t)
  const exists =
    z.uuid().safeParse(id).success &&
    (hosted()
      ? !!(await lookup(id))
      : await stat(resolve(".films", id + ".mp4"))
          .then((s) => s.isFile())
          .catch(() => false))
  return (
    <div className="mx-auto w-[92%] max-w-5xl">
      <header className="flex items-center justify-between border-b border-black/10 py-4">
        <Brand />
        <Link href="/chat" className="text-sm hover:underline">
          Open studio
        </Link>
      </header>
      <main className="my-8">
        {exists ? (
          <Watch url={"/api/film/" + id} start={time} />
        ) : (
          <section className="space-y-5 py-16">
            <h1 className="text-5xl">This video is unavailable.</h1>
            <p>The link may have expired. Films are stored for about 24 hours.</p>
            <Link className="underline" href="/chat">
              Make a new walkthrough
            </Link>
          </section>
        )}
      </main>
    </div>
  )
}
