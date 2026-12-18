import { z } from "zod"
import { cut, storyboard, type Cut, type Passage } from "./documentary"

type Anchor = { path: string; code: string }
const proposal = z.strictObject({
  tracks: z.array(
    z
      .array(cut.extend({ cue: z.string().trim().min(1).max(850) }))
      .min(1)
      .max(5),
  ),
})

export function closeup(line: Passage, anchor: Anchor): Cut {
  return {
    cue: line.narration.slice(0, 60).trimEnd(),
    view: "source",
    focus: 0,
    camera: "still",
    labels: [anchor.code.trim().slice(0, 30) || "source"],
  }
}

// Timing is an editing decision. Keep the first reading of each exact quote.
// Never move a reveal to an earlier word, change speech or invent a missing cue.
// A track with no usable opening can hold on the cited implementation instead.
export function editTracks(raw: unknown, lines: Passage[], anchors: Anchor[]) {
  const parsed = proposal.safeParse(raw)
  if (!parsed.success || parsed.data.tracks.length !== lines.length) return raw
  const tracks = parsed.data.tracks.map((cuts, i) => {
    const { narration } = lines[i]
    const kept: Cut[] = []
    let previous = -1
    const gap = Math.max(0.06, Math.min(0.25, 16 / narration.length))
    for (const c of cuts) {
      const cue = c.cue.slice(0, 72).trimEnd()
      const offset = narration.indexOf(cue)
      if (offset < 0 || !narration.startsWith(c.cue, offset)) continue
      const t = offset / narration.length
      if (t - previous < gap || t > 1 - gap || (!kept.length && offset !== 0)) continue
      kept.push({ ...c, cue })
      previous = t
    }
    return kept.length ? kept : [closeup(lines[i], anchors[i])]
  })
  // Structural and semantic checks are still mandatory after editing. Send
  // malformed layouts back for repair instead of accepting arbitrary labels.
  const clean = storyboard(lines).safeParse({ tracks })
  return clean.success ? clean.data : raw
}
