import Link from "next/link"

export function FilmMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path d="M38 7H18L6 19v18l12 7h20V33H23l-5-5v-7l5-5h15Z" fill="currentColor" />
      <path d="M6 19h12V7ZM27 33h11v11Z" fill="var(--background)" opacity=".5" />
      <path d="M7 20h9M7 25h9M7 30h9M29 35v7M34 35v7" stroke="var(--background)" strokeWidth="1.5" />
    </svg>
  )
}

export function Brand() {
  return (
    <Link href="/" className="flex items-center gap-2 text-[25px] tracking-[-.065em] font-bold">
      <FilmMark className="size-9 text-[#d64a1b]" />
      Codyssey
    </Link>
  )
}
