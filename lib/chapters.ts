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
  // A focused lesson has one writer but still needs useful player navigation.
  const passages = entries.length >= 4 && entries.every(e => e.act === entries[0].act)
  for (const e of entries) {
    const title = passages ? e.title : e.act
    const last = groups.at(-1)
    if (last?.title === title) last.end = e.end
    else groups.push({ start: e.start, end: e.end, title })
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
