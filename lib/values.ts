import type { Cut } from "./documentary"
import { cool, copper, halo, line, mist, paper, type } from "./geometry"

export function firstMatch(value: string, separator: string) {
  const index = value.indexOf(separator)
  const found = index >= 0
  return {
    index,
    found,
    before: found ? value.slice(0, index) : value,
    after: found ? value.slice(index + separator.length) : "",
  }
}

// Move a reading head across printable ASCII. Positions are also byte offsets.
export function tape({ labels, focus }: Cut, p: number) {
  const [input, token] = labels
  const sep = token === '""' ? "" : token
  const { index, found, before, after } = firstMatch(input, sep)
  const cell = Math.min(78, 1440 / Math.max(1, input.length))
  const left = 960 - (cell * input.length) / 2
  const end = found ? index : input.length
  const pos = focus === 1 ? 1 : Math.min(1, p * 1.7)
  const head = left + cell * (pos * end + (found && sep.length ? 0.5 : 0))
  const done = pos === 1
  const show = focus === 1
  const quote = (s: string) => JSON.stringify(s)
  let out = type(960, 240, "separator   " + quote(sep), 36, mist, 1400, "middle")
  out += halo(head, 410, 185) + line("M125 495H1795", cool, 2)
  for (let j = 0; j < input.length; j++) {
    const x = left + (j + 0.5) * cell
    const match = done && found && j >= index && j < index + sep.length
    out += type(x, 429, input[j], cell * 1.48, match ? copper : paper, cell, "middle")
    out += line("M" + x + " 486v18", cool, 2)
  }
  out += line("M" + head + " 318v28m-13 -11l13 13 13 -13", copper, 5)
  if (done) out += type(960, 558, "index = " + index, 38, copper, 600, "middle")
  if (!show) return out
  const v = Math.min(1, p * 3)
  for (const [j, s] of [before, after].entries()) {
    const x = j ? 1380 : 540
    const target = 960 + (x - 960) * v
    out += line("M" + (j ? 1100 : 820) + " 572 Q" + target + " 595 " + target + " 642", cool, 2)
    out += type(x, 693, j ? "after" : "before", 32, mist, 760, "middle")
    out += type(x, 773, quote(s), 66, paper, 758, "middle")
  }
  return out + type(960, 863, "found = " + found, 39, copper, 1000, "middle")
}

export function values({ labels, focus }: Cut, p: number) {
  const n = labels.length
  const gap = Math.min(162, 590 / Math.max(n - 1, 1))
  return labels
    .map((value, j) => {
      const y = 528 + (j - (n - 1) / 2) * gap
      const active = j === focus
      const w = Math.min(720, (value.length + 1) * (n === 1 ? 36 : 23))
      return (
        (active ? halo(960, y, 300) + line("M" + (960 - w * p) + " " + (y + gap * 0.39) + "h" + 2 * w * p, copper, 3) : "") +
        type(960, y + (n === 1 ? 29 : 19), value, n === 1 ? 118 : n <= 3 ? 76 : 56, active ? paper : mist, 1500, "middle")
      )
    })
    .join("")
}
