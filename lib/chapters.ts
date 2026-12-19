import { insights } from "./insights"
import type { Shot, Snapshot } from "./contracts"

export function entry(data: Snapshot, s: Shot, start: number, end: number, repository?: string) {
  return {
    ...(start === 0 && insights() ? { insights: insights() } : {}),
    start,
    end,
    title: s.title,
    act: s.production?.act ?? s.title,
    narration: s.narration,
    path: data.files[s.file].path,
    line: s.line,
    sha: data.sha,
    repository,
  }
}
export type Entry = ReturnType<typeof entry>
export function chapters(entries: Entry[]) {
  const groups: { start: number; end: number; title: string }[] = []
  for (const e of entries) {
    const last = groups.at(-1)
    if (last?.title === e.act) last.end = e.end
    else groups.push({ start: e.start, end: e.end, title: e.act })
  }
  return (
    [
      ";FFMETADATA1",
      ...groups.flatMap(({ start, end, title }) => [
        "[CHAPTER]",
        "TIMEBASE=1/1000",
        "START=" + Math.round(start * 1000),
        "END=" + Math.round(end * 1000),
        "title=" + title.replace(/[\r\n]/g, " ").replace(/[\\;=#]/g, "\\$&"),
      ]),
    ].join("\n") + "\n"
  )
}
