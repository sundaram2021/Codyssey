import { redirect } from "next/navigation"
import { headers } from "next/headers"
import { showcase, studioOrigin } from "../../lib/hosting"
import { Brand } from "../../components/Brand"
import { Studio } from "../../components/Studio"

export const dynamic = "force-dynamic"

export default async function Chat({ searchParams }: { searchParams: Promise<{ new?: string }> }) {
  if (showcase()) {
    const origin = studioOrigin()
    if (!origin || URL.parse(origin)?.host === (await headers()).get("host")) redirect("/launch")
    redirect(origin + "/chat" + ((await searchParams).new === "1" ? "?new=1" : ""))
  }
  return (
    <div className="flex min-h-svh flex-col">
      <header className="mx-auto flex w-[90%] items-center justify-between border-b border-black/10 py-5">
        <Brand />
        <a href="/chat?new=1" rel="noopener" target="_blank" className="text-sm hover:underline">
          + New chat
        </a>
      </header>
      <Studio />
    </div>
  )
}
