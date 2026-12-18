import { esc, excerpt, syntax } from "./frame"
import { copper, defs, group, line, mist, paper, type } from "./geometry"
import type { Cut, Story } from "./documentary"
import type { Shot, Snapshot } from "./contracts"
import { tableau } from "./sets"

const fallback: Story = { film: "", question: "", guide: "folio", image: "", resolution: "" }
export function cutsFor(s: Shot): Cut[] {
  if (s.production) return s.production.cuts
  const view = s.visual ?? s.diagram?.kind
  const labels = s.diagram?.steps.map((z) => z.value) ?? [s.title]
  return (s.diagram?.steps ?? [{ cue: s.narration.slice(0, 25) }]).map(({ cue }, focus) => ({
    cue,
    labels,
    focus,
    camera: "still",
    view:
      view === "opening"
        ? "terminal"
        : view === "history"
          ? "ledger"
          : view === "architecture"
            ? "city"
            : view === "fork"
              ? "split"
              : view === "trace"
                ? "route"
                : "source",
  }))
}

function source(data: Snapshot, s: Shot, typing: boolean, p: number) {
  const { path, text } = data.files[s.file]
  const rows = excerpt(text, s.line)
  const start = Math.max(0, Math.min(rows.length - 8, rows.findIndex((r) => r.active) - 3))
  const visible = rows.slice(start, start + 8)
  const limit = visible.reduce((n, r) => n + r.code.length, 0)
  let remaining = typing ? Math.floor(limit * Math.min(p * 1.8, 1)) : limit
  let cursor = false
  const body = visible
    .map(({ n, code, active, continuation }, j) => {
      const y = 536 + (j - (visible.length - 1) / 2) * 72
      const part = code.slice(0, Math.max(remaining, 0))
      remaining -= code.length
      const blink = typing && !cursor && remaining < 0
      if (blink) cursor = true
      return (
        (active && !typing ? line(`M127 ${y - 41}v58`, copper, 4) : "") +
        (typing ? "" : type(162, y, continuation ? "↳" : String(n), 24, mist, 97)) +
        `<text x="271" y="${y}" xml:space="preserve" font-family="DejaVu Sans Mono" font-size="43"
       fill="${typing ? "#c8ad89" : active ? paper : "#a2ada7"}">${typing ? esc(part) : syntax(part)}</text>` +
        (blink ? line(`M${272 + 26 * part.length} ${y - 34}v41`, copper, 7) : "")
      )
    })
    .join("")
  return type(130, 144, path.length > 86 ? "…" + path.slice(-85) : path, 32, mist, 1630) + body
}
export function art(data: Snapshot, s: Shot, stage: number, _seed = 0, p = 1, prepared = cutsFor(s)) {
  const c = prepared[stage] ?? prepared[0]
  const story = s.production?.story ?? fallback
  const read = c.view === "terminal" || c.view === "source"
  const zoom = 1 + (c.camera === "approach" ? p : c.camera === "withdraw" ? 1 - p : 0) * 0.052
  const x = 960 * (1 - zoom) + (c.camera === "follow" ? (0.5 - p) * 62 : 0)
  const content = read
    ? source(data, s, c.view === "terminal", p)
    : group(x, 540 * (1 - zoom), tableau(c, story, p * 2, p), `scale(${zoom})`)
  const note = s.production?.direction.onScreen ?? s.title
  const header = read ? "" : type(126, 136, s.title, 71, paper, 1620, "start", true)
  const foot = type(130, 941, note, 35, copper, 1640)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">${defs}
    <rect width="1920" height="1080" fill="url(#night)"/>${content}
    <rect width="1920" height="1080" fill="url(#grain)"/>${header}${foot}</svg>`
}
