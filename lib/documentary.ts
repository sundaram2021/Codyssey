import { z } from "zod"

const words = (n: number) => z.string().trim().min(1).max(n)
export const story = z.strictObject({
  film: words(54),
  question: words(300),
  guide: z.enum(["courier", "letter", "folio"]),
  image: words(360),
  resolution: words(400),
})
export const direction = z.strictObject({
  visual: words(420),
  onScreen: words(72),
  sound: z.enum(["keys", "piano", "pulse", "bell", "silence"]),
  hold: z.number().min(0).max(3),
})
export const cut = z.strictObject({
  cue: words(72),
  view: z.enum([
    "terminal",
    "source",
    "layers",
    "crowd",
    "lanes",
    "fleet",
    "parallel",
    "capacity",
    "buffer",
    "ring",
    "state",
    "city",
    "press",
    "queue",
    "shelves",
    "ledger",
    "split",
    "route",
    "detail",
    "tape",
  ]),
  labels: z.array(words(32)).min(1).max(6),
  focus: z.int().min(0).max(5),
  camera: z.enum(["still", "approach", "withdraw", "follow"]),
})
export const track = z.array(cut).min(1).max(5)
export const production = z.strictObject({
  story,
  act: words(100),
  direction,
  cuts: track,
})
export type Cut = z.infer<typeof cut>
export type Production = z.infer<typeof production>
export type Story = z.infer<typeof story>

export function positions(narration: string, cuts: Cut[]) {
  let cursor = -1
  return cuts.map((c, i) => {
    const at = narration.indexOf(c.cue)
    if (at < 0 || at <= cursor || (!i && at !== 0)) throw Error("Invalid speech cue")
    cursor = at
    return at / narration.length
  })
}

export const passage = z.strictObject({
  title: words(54),
  file: z.int().nonnegative(),
  line: z.int().positive(),
  narration: words(850).min(15),
  direction,
})
export const screenplay = z.strictObject({ shots: z.array(passage).min(1).max(16) })
export type Passage = z.infer<typeof passage>

export function storyboard(lines: Passage[]) {
  return z.strictObject({ tracks: z.array(track).length(lines.length) }).superRefine(({ tracks }, ctx) => {
    tracks.forEach((cuts, i) => {
      const issue = (message: string) => ctx.addIssue({ code: "custom", path: ["tracks", i], message })
      try {
        const times = positions(lines[i].narration, cuts)
        if (times.some((t, j) => (j && t - times[j - 1] < 0.06) || t > 0.94))
          issue("Space cue phrases across the narration with at least six percent per cut")
      } catch {
        issue("First cue must start narration, later cues must be distinct exact phrases in order")
      }
      for (const c of cuts) {
        if (
          c.view === "capacity" &&
          (c.labels.length > 3 ||
            c.labels.some((l) => {
              const match = l.match(/^[^=]{1,16}=(\d{1,3})\/(\d{1,3})$/)
              return !match || +match[1] > +match[2] || +match[2] < 1 || +match[2] > 100
            }))
        )
          issue("capacity needs up to three name=used/limit rows, 0 <= used <= limit <= 100")
        if (c.view === "crowd" && (c.labels.length !== 3 || !/^(?:[1-9]\d{0,2}|1000)$/.test(c.labels[0])))
          issue("crowd needs an integer 1 to 1000, input name and result")
        if (
          c.view === "lanes" &&
          (c.labels.length < 2 ||
            c.labels.some(
              (l) => !/^.{1,10}=[.#+-]{2,12}$/.test(l) || l.split("=")[1].length !== c.labels[0].split("=")[1]?.length,
            ))
        )
          issue("lanes needs equal length activity strips name=..##++")
        if (c.view === "state" && c.labels.some((l) => !/^[^=]+=.+$/.test(l)))
          issue("state labels need name=value pairs")
        if (c.view === "ring" && (c.labels.length < 2 || c.labels.some((l) => l.length > 10)))
          issue("ring needs 2 to 6 entries with at most ten characters each")
        if (c.view === "buffer" && c.labels.some((l) => l.length > 12))
          issue("buffer cells hold at most twelve characters")
        if (
          c.view === "fleet" &&
          (c.labels.length !== 3 ||
            c.labels.some((s) => !/^[^=]{1,15}=\d{1,2}$/.test(s)) ||
            c.labels.reduce((n, s) => n + Number(s.split("=")[1]), 0) > 24)
        )
          issue("fleet requires three name=count labels with total at most 24")
        if (c.focus >= c.labels.length) issue("focus must index labels from zero")
        if (c.view === "split" && c.labels.length !== 3) issue("split needs a question and two alternatives")
        if (c.view === "tape" && (c.labels.length !== 2 || c.labels.some((v) => !/^[ -~]+$/.test(v))))
          issue("tape needs exactly two printable ASCII labels, input and separator")
        if (c.view === "parallel" && c.labels.length < 3)
          issue("parallel needs a common input and at least two destinations")
        if (c.view === "route" && c.labels.length < 2) issue("route needs at least two stops")
        if (c.labels.some((label) => /^(?:chapter|scene|slide|step)\s*\d|^\d+\s*\/\s*\d+/i.test(label)))
          issue("Remove presentation numbers")
      }
    })
  })
}
