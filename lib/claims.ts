import type { Shot } from "./contracts"
import type { Cut } from "./documentary"

// A source-only production has no operator output or frequency measurements.
// Explicit examples and conditional predictions are different from observations.
export function empiricalClaim(sentence: string) {
  if (/^(?:if|imagine|suppose|assume|say|for example|what if)\b/i.test(sentence.trim())) return false
  return (
    /\b(?:usually|typically|most of the time|more often than not|almost always|in most cases)\b/i.test(sentence) ||
    (/\b(?:kubectl|docker|git|npm|the (?:logs?|dashboard|terminal|console|metrics|benchmark|monitor))\s+(?:reports?|shows?|reads?|prints?|measured|recorded|displayed)\b/i.test(
      sentence,
    ) &&
      /\b(?:\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|hundred|thousand|million)\b/i.test(
        sentence,
      ))
  )
}

export function sentences(text: string) {
  return [...text.matchAll(/\S.*?(?:[.!?](?=\s|$)|$)/g)]
}

// Older approved logs cannot ask their writer for revisions. Remove unsupported
// sentences as units, including their cue and any state rows first introduced
// by it. Never generate replacement facts or move an answer to an earlier cue.
export function sourceOnly(s: Shot): Shot {
  const p = s.production
  const parts = sentences(s.narration)
  const removed = parts.filter((m) => empiricalClaim(m[0]))
  if (!p || !removed.length) return s
  const narration = parts
    .filter((m) => !removed.includes(m))
    .map((m) => m[0])
    .join(" ")
  const cuts: Cut[] = []
  const seen = new Set<string>()
  const excluded = new Set<string>()
  for (const c of p.cuts) {
    const start = s.narration.indexOf(c.cue)
    if (removed.some((m) => start < m.index! + m[0].length && start + c.cue.length > m.index!)) {
      for (const l of c.labels) if (!seen.has(l)) excluded.add(l)
      continue
    }
    if (c.view !== "state" && c.labels.some((l) => excluded.has(l))) continue
    const labels = c.labels.filter((l) => !excluded.has(l))
    if (!labels.length || !narration.includes(c.cue)) continue
    labels.forEach((l) => seen.add(l))
    cuts.push({ ...c, labels, focus: Math.max(0, labels.indexOf(c.labels[c.focus])) })
  }
  if (narration.length < 15 || !cuts.length || !narration.startsWith(cuts[0].cue))
    throw Error("Cannot safely replay the approved source claims. Generate a fresh script.")
  const question = parts.find((m) => !removed.includes(m) && m[0].endsWith("?"))?.[0]
  const title = question && question.length <= 54 ? question : s.title
  return {
    ...s,
    title,
    narration,
    production: {
      ...p,
      cuts,
      direction: { ...p.direction, onScreen: title, visual: cuts.map((c) => c.view).join(" → ") },
    },
  }
}
