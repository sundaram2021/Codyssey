import sharp from "sharp"
import type { Shot, Snapshot } from "./contracts"

function escape(text: string) {
  return text
    .replace(/[\x00-\x1f]/g, " ")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
}
function trim(value: string, max: number) {
  return value.length > max ? value.slice(0, max - 1) + "…" : value
}
export function frame(data: Snapshot, shot: Shot, i: number, total: number) {
  const file = data.files[shot.file]
  const start = Math.max(0, shot.line - 6)
  const lines = file.text.split("\n").slice(start, start + 11)
  const inset = Math.min(...lines.filter((s) => s.trim()).map((s) => s.search(/\S/)))
  const rows = lines
    .map((s, j) => {
      const n = start + j + 1,
        y = 350 + j * 54
      const active = n === shot.line
      return `
      ${
        active
          ? `<rect x="108" y="${y - 38}" width="1704" height="52" fill="#362922"/>
      <rect x="108" y="${y - 38}" width="5" height="52" fill="#f58255"/>`
          : ""
      }
      <text x="234" y="${y}" text-anchor="end" fill="${active ? "#ffab80" : "#898989"}">${n}</text>
      <text x="276" y="${y}" xml:space="preserve" fill="${active ? "#ffba93" : "#e2dfdb"}">${escape(trim(s.slice(inset).replaceAll("\t", "  "), 77))}</text>`
    })
    .join("")
  const svg = `<svg width="1920" height="1080" xmlns="http://www.w3.org/2000/svg">
    <rect width="1920" height="1080" fill="#151515"/>
    <g font-family="DejaVu Sans Mono" font-size="26" fill="#b9b7af">
    <text x="108" y="86" fill="#ff9467">CODYSSEY  /  ${String(i + 1).padStart(2, "0")}</text>
    <text x="1812" y="86" text-anchor="end">${escape(trim(file.path, 80))}  ·  ${data.sha.slice(0, 8)}</text>
    <text x="108" y="210" font-family="DejaVu Sans" font-size="${Math.min(75, 2400 / shot.title.length)}" fill="#faf6ef">${escape(shot.title)}</text>
    <path d="M108 264H1812" stroke="#444"/>
    <g font-size="32">${rows}</g>
    <rect x="108" y="993" width="1704" height="4" fill="#404040"/>
    <rect x="108" y="993" width="${(1704 * (i + 1)) / total}" height="4" fill="#fd8652"/>
    </g></svg>`
  return sharp(Buffer.from(svg)).png().toBuffer()
}
