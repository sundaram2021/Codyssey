import { noteFrom } from "./pacing"
import type { Shot, Snapshot } from "./contracts"
import { timings } from "./motion"

const clock = (n: number) => new Date(Math.round(n * 1000)).toISOString().slice(11, 23)
export function breakdown(
  data: Snapshot,
  s: Shot,
  start: number,
  speech: number,
  end: number,
  first: boolean,
  starts?: number[],
) {
  const production = s.production
  if (!production) return ""
  const { story, act, cuts, direction } = production
  const time = timings(s, speech, starts)
  const reveal = time[noteFrom(s, cuts)]
  return [
    first
      ? [
          story.film,
          "",
          story.question,
          "Opening image — " + story.image,
          "Guide — " + story.guide,
          "Source revision — " + data.sha,
          "",
        ].join("\n")
      : "",
    `[${clock(start)} – ${clock(end)}]  ${act}  /  ${s.title}`,
    "VISUAL — " + direction.visual,
    "NARRATOR (V.O.) — " + s.narration,
    reveal === undefined
      ? ""
      : "ON SCREEN " + clock(start + (reveal === time[0] ? 0 : reveal)) + " — " + direction.onScreen,
    "SFX / MUSIC — " + direction.sound + " · hold " + direction.hold + "s",
    "SOURCE — " + data.files[s.file].path + "#L" + s.line,
    ...cuts.map(
      (c, i) =>
        `${clock(start + time[i])}  ${c.view} · ${c.camera} · ${c.labels.join(" / ")} · focus ${c.labels[c.focus]}`,
    ),
    "",
  ].join("\n")
}
