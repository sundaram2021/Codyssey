import type { Shot, Snapshot } from "./contracts"
import { esc, excerpt, syntax } from "./frame"
import { beacon, dust, gradients, helix, plate } from "./geometry"

const gold = "#ffce95", white = "#f5f6f3", blue = "#94d9fa"
const mono = "DejaVu Sans Mono", serif = "DejaVu Serif"
function text(x: number, y: number, value: string, size: number, width: number, color = white, face = mono) {
  const factor = face === mono ? .61 : .69
  const px = Math.min(size, width / Math.max(1, value.length * factor))
  return `<text x="${x}" y="${y}" fill="${color}" font-family="${face}" font-size="${px}">${esc(value)}</text>`
}
function headline(title: string, y: number, width: number, size: number) {
  const rows = title.split(" ").reduce<string[]>((out, word) => {
    const last = out.at(-1)
    if (last && last.length + word.length < Math.max(13, Math.ceil(title.length / 2)+1)) out[out.length-1] += " " + word
    else out.push(word)
    return out
  }, [])
  return rows.map((row, i) => text(120, y + (i - (rows.length-1)/2) * Math.min(126, size), row, size, width, white, serif)).join("")
}
function code(file: Snapshot["files"][number], s: Shot) {
  const rows = excerpt(file.text, s.line)
  const focus = rows.findIndex(r => r.active)
  const start = Math.max(0, Math.min(focus - 2, rows.length - 7))
  const selected = rows.slice(start, start + 7)
  const body = selected.map(({ n, active, continuation, code }, i) => {
    const y = 570 + (i - (selected.length - 1) / 2) * 77
    return `<g opacity="${active ? 1 : .58}">${active ? `<rect x="115" y="${y-53}" width="1720" height="76" fill="url(#light)"/><path d="M115 ${y-53}v76" stroke="${blue}" stroke-width="5"/>` : ""}
     ${text(149,y, continuation ? "↳" : String(n),23,92,active ? blue : "#90a7c6")}
     <text x="252" y="${y}" font-size="44" fill="${white}" font-family="${mono}" xml:space="preserve">${syntax(code)}</text></g>`
  }).join("")
  return text(120, 150, s.title, 74, 1660, white, serif) + body +
    text(120, 938, file.path.length > 85 ? "…" + file.path.slice(-84) : file.path, 26, 1640, blue)
}
export function art(data: Snapshot, s: Shot, stage: number, seed = 0, phase = 0) {
  const file = data.files[s.file], steps = s.diagram?.steps
  const kind = s.visual ?? s.diagram?.kind ?? "source"
  const head = text(120, 166, s.title, 73, 1660, white, serif)
  let image = ""
  if (kind === "opening") {
    image = `<g transform="translate(1390 520) rotate(${-12+phase*22})" fill="none" stroke-width="1.45">${helix(.47 + seed * .38 + phase)}</g>` +
      headline(s.title, 536, 770, 150) +
      (steps ? text(126, 805, steps[stage].value, 36, 760, gold) : "")
  } else if (!steps || kind === "source") {
    image = code(file, s)
  } else if (kind === "architecture") {
    image = head + [2,1,0].map(i => {
      const y = i * 209 + 340
      return plate(y, i === stage, i) + `<path d="M690 ${y}H948" stroke="${stage === i ? gold : "#39536a"}" stroke-dasharray="5 7"/>` +
        text(124, y - 35, steps[i].label, 26, 524, i === stage ? gold : blue) +
        text(120, y + 30, steps[i].value, 52, 550, i === stage ? white : "#98abc1")
    }).join("")
  } else if (kind === "fork") {
    image = head + [1,2].map(i => {
      const y = i === 1 ? 396 : 745
      return `<path d="M545 571C820 571 818 ${y} 1140 ${y}" stroke="${stage===i ? gold : "#5088aa"}" stroke-width="3" fill="none"/>` +
        text(1195,y-28,steps[i].label,27,570,blue) + (stage >= i ? text(1195,y+42,steps[i].value,54,588) : "")
    }).join("") + text(120,535,steps[0].label,28,365,blue) + text(120,602,steps[0].value,53,391) +
      beacon(stage ? 1140 : 545, [571,396,745][stage])
  } else {
    const history = kind === "history"
    const stream = Array.from({length: 62},(_,i) => {
      const d = (i-31) * (history ? 1.2 : 7.5)
      return `<path d="M-190 ${560+d} Q60 ${560-d} 325 560 C525 ${560+d} 735 ${560+d} 960 560 S1370 ${560-d} 1595 560 T2260 ${560+d}" stroke="url(#fiber)" fill="none" opacity=".39"/>`
    }).join("")
    image = head + stream + steps.map(({ label, value },i) => {
      const x = 325 + 635 * i
      return `<g text-anchor="middle">${text(x,431,label,31,510,i===stage ? gold : blue)}
      ${i <= stage ? text(x,724,value,59,562,i===stage ? white : "#9eb6cf") : ""}</g>`
    }).join("") + beacon(325 + 635 * stage,560)
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">${gradients}
    <rect width="1920" height="1080" fill="url(#deep)"/>
    <g fill="#cceeff" opacity="${kind === "source" ? .16 : .7}">${dust(seed)}</g>${image}</svg>`
}
