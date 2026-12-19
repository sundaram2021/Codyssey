import { closeup } from "./edit"
import { storyboard, type Cut, type Passage } from "./documentary"
import type { Experiment } from "./experiment"
import type { Snapshot } from "./contracts"

const key = (name: string) => name.trim().toLowerCase()

// Never infer a count from a sentence. Reorder only when all three populations
// are present, distinct and identical to the source-checked experiment names.
export function consistentCount(c: Cut, groups: string[]): Cut {
  if (groups.length !== 3 || c.labels.length !== 3 || !["state", "fleet"].includes(c.view)) return c
  const rows = c.labels.map((label) => label.split("="))
  if (rows.some(([name, n, ...rest]) => !name || !/^\d{1,2}$/.test(n) || rest.length)) return c
  const order = groups.map((name) => rows.findIndex(([id]) => key(id) === key(name)))
  if (order.includes(-1) || new Set(order).size !== 3 || rows.reduce((n, r) => n + Number(r[1]), 0) > 24) return c
  return {
    ...c,
    view: "fleet",
    camera: "still",
    labels: groups.map((name, i) => name + "=" + rows[order[i]][1]),
    focus: order.indexOf(c.focus),
  }
}

const isCode = (c: Cut) => c.view === "source" || c.view === "terminal"

// Keep a small number of readable implementation close-ups. Prefer the line
// which actually caused the change. Leave predictions and population views intact.
export function finishTracks(lines: Passage[], tracks: Cut[][], data: Snapshot, trial?: Experiment) {
  const anchors = lines.map((s) => ({
    path: data.files[s.file].path,
    code: data.files[s.file].text.split("\n")[s.line - 1],
  }))
  for (const [i, track] of tracks.entries()) {
    for (const [j, cut] of track.entries()) {
      if (isCode(cut) && !anchors[i].code.includes(cut.labels[cut.focus])) {
        track[j] = { ...closeup(lines[i], anchors[i]), cue: cut.cue }
      } else if (trial) track[j] = consistentCount(cut, trial.groups)
    }
  }
  const shown = new Set<number>()
  tracks.forEach((track, i) => {
    if (track.some(isCode)) shown.add(i)
  })
  const target = trial ? Math.max(1, Math.floor(lines.length / 4)) : 1
  const preferred = lines
    .map((s, i) => {
      const exact = trial?.events.some((e) => e.file === s.file && e.line === s.line)
      return { i, weight: (exact ? 3 : 0) + Number(!anchors[i].path.endsWith(".md")) }
    })
    .sort((a, b) => b.weight - a.weight)
  for (const { i } of preferred) {
    if (shown.size >= target) break
    if (!i || i === lines.length - 1 || shown.has(i) || shown.has(i - 1) || shown.has(i + 1)) continue
    const line = lines[i]
    const track = tracks[i]
    if (line.narration.includes("?") || !trial) continue
    const j = track.findIndex((c, k) => {
      if (!["state", "detail", "ledger", "layers"].includes(c.view)) return false
      const next = track[k + 1]
      const end = next ? line.narration.indexOf(next.cue) : line.narration.length
      return line.narration.slice(line.narration.indexOf(c.cue), end).trim().split(/\s+/).length >= 10
    })
    if (j < 0) continue
    track[j] = { ...closeup(line, anchors[i]), cue: track[j].cue }
    shown.add(i)
  }
  if (!shown.size) {
    const i = preferred.find(({ i }) => !tracks[i].some((c) => c.view === "fleet"))?.i ?? preferred[0].i
    tracks[i][0] = closeup(lines[i], anchors[i])
  }
  storyboard(lines).parse({ tracks })
}
