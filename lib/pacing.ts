import type { Shot } from "./contracts"
import type { Passage, Cut } from "./documentary"

// A callback can reuse the subject or a short question. Repeating the same
// extended sentence or recycling an entire illustration deserves another read.
type Speech = Pick<Passage, "title" | "narration">
const words = (s: string) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []
export function repeatedPassages(current: Speech[], earlier: Speech[] = []) {
  const names = new Set<string>()
  const phrases = new Set<string>()
  const repeats: number[] = []
  for (const [i, shot] of [...earlier, ...current].entries()) {
    const title = words(shot.title).join(" ")
    const tokens = words(shot.narration)
    const keys = tokens.slice(9).map((_, j) => tokens.slice(j, j + 10).join(" "))
    if (i >= earlier.length && (names.has(title) || keys.some((phrase) => phrases.has(phrase))))
      repeats.push(i - earlier.length + 1)
    names.add(title)
    for (const key of keys) phrases.add(key)
  }
  return repeats
}

function unchanged(a: Cut, b: Cut) {
  return (
    a.view === b.view &&
    a.focus === b.focus &&
    a.camera === b.camera &&
    a.labels.length === b.labels.length &&
    a.labels.every((s, i) => s === b.labels[i])
  )
}

// Consecutive copies otherwise restart the same animation and sound effect.
// Never shift an actual change or a reveal onto an earlier word.
export function continuousShots(shots: Shot[]): Shot[] {
  return shots.map((s) => {
    if (!s.production) return s
    const cuts: Cut[] = []
    for (const c of s.production.cuts) {
      const last = cuts.at(-1)
      if (last && unchanged(c, last)) continue
      // Hold the counted objects through an exact tabular restatement.
      // Only the same three disjoint rows plus their verified total qualify.
      if (
        last?.view === "fleet" &&
        c.view === "state" &&
        c.labels.length === 4 &&
        last.labels.every((l) => c.labels.includes(l))
      ) {
        const total = last.labels.reduce((n, l) => n + Number(l.split("=")[1]), 0)
        const extra = c.labels.find((l) => !last.labels.includes(l))
        if (extra && /^(?:total|visible|objects|rows|count)=/i.test(extra) && Number(extra.split("=")[1]) === total)
          continue
      }
      cuts.push(c)
    }
    return { ...s, production: { ...s.production, cuts } }
  })
}

// Keep solutions and transitions out of the permanent footer. A spoken
// question can span cuts, so reveal the note only after the last question.
export function noteFrom(s: Shot, cuts: Cut[]) {
  const note = s.production?.direction.onScreen ?? ""
  const question = s.narration.lastIndexOf("?")
  if (question >= 0 && /[\d=→<>]|\b(?:yes|no|true|false)\b/i.test(note)) {
    return s.narration.indexOf(cuts[cuts.length - 1].cue) > question ? cuts.length - 1 : cuts.length
  }
  return /[\d=→<>]/.test(note) ? cuts.length - 1 : 0
}
