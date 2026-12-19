import { Brand } from "../../components/Brand"
import { Studio } from "../../components/Studio"

export default function Chat() {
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
