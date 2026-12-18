import sharp from "sharp"
import { z } from "zod"
import { shot, type Shot, type Snapshot } from "./contracts"
function esc(s: string) {
  return s
    .replace(/[\x00-\x1f]/g, " ")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
}
function syntax(s: string) {
  return s
    .split(
      /(\b(?:return|if|for|const|var|let|func|function|true|false|else|nil|async|await|import|type|class|export|def|package)\b|"[^"]*")/g,
    )
    .map((part, i) =>
      i % 2 ? `<tspan fill="${part.startsWith('"') ? "#bbd3a6" : "#ffae7a"}">${esc(part)}</tspan>` : esc(part),
    )
    .join("")
}
export function excerpt(text: string, line: number) {
  const all = text.split("\n")
  if (!all[line - 1]?.trim()) throw Error("Empty focus")
  const rows: Array<{ n: number; code: string; active: boolean; continuation: boolean }> = []
  for (let n = Math.max(1, line - 5); n <= Math.min(all.length, line + 5); n++) {
    const code = all[n - 1].replaceAll("\t", "  ").trimEnd()
    if (n === line && code.length > 264) throw Error("Focus too long")
    const chunks =
      n === line ? (code.match(/.{1,66}/gu) ?? [""]) : [code.length > 66 ? code.slice(0, 65) + "…" : code]
    chunks.forEach((part, k) => rows.push({ code: part, n, active: n === line, continuation: k > 0 }))
  }
  const focus = rows.findIndex((r) => r.active)
  const start = Math.max(0, Math.min(rows.length - 10, focus - 4))
  return rows.slice(start, start + 10)
}
export async function frame(data: Snapshot, s: Shot, index: number, total: number) {
  const input = z
    .strictObject({ s: shot, index: z.int().nonnegative(), total: z.int().positive() })
    .parse({ s, index, total })
  const file = data.files[input.s.file]
  const rows = excerpt(file.text, s.line)
    .map(({ n, code, active, continuation }, i) => {
      const y = 339 + i * 52
      return `${
        active
          ? `<rect x="112" y="${y - 37}" width="1696" height="52" fill="#38302a"/>
    <rect x="112" y="${y - 37}" width="5" height="52" fill="#f59459"/>`
          : ""
      }
   <text x="248" y="${y}" text-anchor="end" font-size="25" fill="${active ? "#ffc790" : "#909392"}">${continuation ? "↳" : n}</text>
   <text x="305" y="${y}" xml:space="preserve" fill="${active ? "#fff6e9" : "#d5dad8"}">${syntax(code)}</text>`
    })
    .join("")
  const title = s.title.length > 34 ? Math.floor(2360 / s.title.length) : 72
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
 <rect width="1920" height="1080" fill="#121617"/>
 <g font-family="DejaVu Sans Mono" fill="#bcc3c2" font-size="24">
 <rect x="112" y="69" width="15" height="15" fill="#ff975e"/>
 <text x="145" y="85" letter-spacing="4">CODYSSEY</text>
 <text text-anchor="end" x="1805" y="85">${esc(file.path.slice(-82))}   /   ${data.sha.slice(0, 8)}</text>
 <text x="110" y="205" fill="#f4efe4" font-size="${title}" font-family="DejaVu Sans">${esc(s.title)}</text>
 <path d="M112 255H1808" stroke="#424747"/>
 <g font-size="35">${rows}</g>
 <text x="112" y="986" font-size="22" fill="#ffb588">SCENE  ${String(index + 1).padStart(2, "0")} / ${total}</text>
 <path d="M380 977H1808" stroke="#383f41" stroke-width="4"/>
 <path d="M380 977h${(1428 * (index + 1)) / total}" stroke="#ffa46d" stroke-width="4"/>
 </g></svg>`
  return z.instanceof(Buffer).parse(await sharp(Buffer.from(svg)).png().toBuffer())
}
