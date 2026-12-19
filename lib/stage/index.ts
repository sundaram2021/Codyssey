import { noteFrom } from "../pacing"
import { fleet, fleetLayouts } from "./fleet"
import { illuminate } from "./palette"
import { crowd, lanes } from "./work"
import { ring } from "./ring"
import { capacityStudy } from "./capacity"
import { state, buffer } from "./state"
import { createCanvas } from "@napi-rs/canvas"
import type { Shot, Snapshot } from "../contracts"
import type { Cut } from "../documentary"
import { amber, background, ease, ice, label, path, snow, soft } from "./paint"
import { layers, pipeline } from "./machine"
import { fork, tapeStudy, valueStudy } from "./diagram"
import { page } from "./source"

export function studio(tracks: Cut[][] = []) {
  const layouts = fleetLayouts(tracks)
  const canvas = createCanvas(1920, 1080)
  const g = canvas.getContext("2d")
  const bed = background(),
    paper = background(true)
  return function passage(data: Snapshot, s: Shot, cuts: Cut[], previous?: Cut, lighting: boolean | boolean[] = false) {
    const { path: filename, text } = data.files[s.file]
    const code = page(text, s.line)
    const reveal = noteFrom(s, cuts)
    const note = s.production?.direction.onScreen
    return function frame(k: number, fraction: number) {
      const c = cuts[k]
      const light = Array.isArray(lighting) ? lighting[k] : lighting
      const before = k ? cuts[k - 1] : previous
      const same = before?.view === c.view && before.labels.join("\n") === c.labels.join("\n")
      const p = ease(fraction)
      const zoom = 1 + 0.09 * (c.camera === "approach" ? p : c.camera === "withdraw" ? 1 - p : 0)
      const source = c.view === "source" || c.view === "terminal"
      illuminate(g, light && !source)
      g.drawImage(light && !source ? paper : bed, 0, 0)
      g.save()
      g.lineJoin = "round"
      if (!source && c.camera === "follow") g.translate((0.5 - p) * 32, 0)
      if (source) code(g, p, c.view === "terminal", c.labels[c.focus])
      else if (c.view === "fleet") fleet(g, c, p, before, layouts.get(c))
      else if (c.view === "crowd") crowd(g, c, p, before)
      else if (c.view === "lanes") lanes(g, c, p, before)
      else if (c.view === "capacity") capacityStudy(g, c, p, before)
      else if (c.view === "ring") ring(g, c, p, before)
      else if (c.view === "state") state(g, c, p, before)
      else if (c.view === "buffer") buffer(g, c, p, before)
      else if (c.view === "layers" || c.view === "shelves" || c.view === "city")
        layers(g, c, same ? 0.75 + 0.25 * p : p, zoom)
      else if (c.view === "parallel" || c.view === "split") fork(g, c, p)
      else if (c.view === "tape") tapeStudy(g, c, p)
      else if (c.view === "detail" || c.view === "ledger") valueStudy(g, c, p)
      else pipeline(g, c, p, zoom, same ? before.focus : c.focus - 1)
      g.restore()
      const heading = source ? filename + "  ·  L" + s.line : s.title
      label(
        g,
        heading.length > 84 ? "…" + heading.slice(-83) : heading,
        116,
        137,
        source ? 43 : 64,
        snow,
        1655,
        "left",
        source ? "mono" : "bold",
      )
      if (k >= reveal && note && note !== heading && !c.labels.includes(note)) {
        path(
          g,
          [
            [120, 922],
            [159, 922],
          ],
          amber,
          5,
        )
        label(g, note, 192, 934, 38, soft, 1595, "left", "body")
      }
      const act = s.production?.act
      if (act) label(g, act, 120, 69, 25, ice, 1180)
      label(g, "CODYSSEY   /   " + data.sha.slice(0, 8), 1803, 69, 22, "#86a0b5", 465, "right")
      return canvas
    }
  }
}
