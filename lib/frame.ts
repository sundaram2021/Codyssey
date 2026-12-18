import sharp from "sharp"
import { z } from "zod"
import { shot, type Shot, type Snapshot } from "./contracts"
export function esc(s: string) {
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
      n === line ? (code.match(/.{1,56}/gu) ?? [""]) : [code.length > 56 ? code.slice(0, 55) + "…" : code]
    chunks.forEach((part, k) => rows.push({ code: part, n, active: n === line, continuation: k > 0 }))
  }
  const focus = rows.findIndex((r) => r.active)
  const start = Math.max(0, Math.min(rows.length - 10, focus - 4))
  return rows.slice(start, start + 10)
}
export function raster(svg: string) {
  return sharp(Buffer.from(svg))
    .png()
    .toBuffer()
    .then((bytes) => z.instanceof(Buffer).parse(bytes))
}
export async function frame(data: Snapshot, s: Shot, index: number, total: number) {
  shot.parse(s)
  const file = data.files[s.file]
  const rows = excerpt(file.text, s.line)
    .map(({ n, code, active, continuation }, i) => {
      const y = 393 + i * 49
      return `${
        active
          ? `<rect x="76" y="${y - 34}" width="1162" height="49" fill="#423127"/>
    <rect x="76" y="${y - 34}" width="5" height="49" fill="#ffac74"/>`
          : ""
      }
   <text x="168" y="${y}" text-anchor="end" font-size="22" fill="${active ? "#ffc790" : "#838b91"}">${continuation ? "↳" : n}</text>
   <text x="203" y="${y}" xml:space="preserve" fill="${active ? "#fff6e9" : "#c3cbcf"}">${syntax(code)}</text>`
    })
    .join("")
  const title = Math.min(78, Math.floor(2070 / s.title.length))
  const path = file.path.length > 66 ? "…" + file.path.slice(-65) : file.path
  const kind = s.diagram?.kind === "architecture" ? "SYSTEM MAP" : s.diagram ? "VALUE TRACE" : "SOURCE GUIDE"
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080">
 <defs>
 <radialGradient id="light" cx="87%" cy="25%" r="80%"><stop stop-color="#1e3034"/><stop offset="1" stop-color="#101416"/></radialGradient>
 <pattern id="dots" width="28" height="28" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.5" fill="#a8ceca" opacity=".17"/></pattern>
 </defs>
 <rect width="1920" height="1080" fill="url(#light)"/>
 <rect x="1250" width="670" height="1080" fill="url(#dots)"/>
 <g font-family="DejaVu Sans Mono" fill="#b7c4c6" font-size="22">
 <path d="M76 58h29v7H83v16h22v7H76z" fill="#ffae78"/>
 <text x="126" y="81" letter-spacing="5" fill="#f2eae0">CODYSSEY</text>
 <text x="1844" y="81" text-anchor="end" letter-spacing="2">REVISION  /  ${data.sha.slice(0, 8)}</text>
 <text x="72" y="196" fill="#fcf5e9" font-size="${title}" font-family="DejaVu Serif">${esc(s.title)}</text>
 <rect x="76" y="256" width="1162" height="646" rx="22" fill="#14191c" stroke="#3c4749"/>
 <circle cx="113" cy="296" r="6" fill="#ffaa72"/>
 <text x="142" y="303">${esc(path)}</text>
 <text x="1204" y="303" text-anchor="end" fill="#ffb483">L${s.line}</text>
 <path d="M76 333H1238" stroke="#3d4549"/>
 <g font-size="29">${rows}</g>
 <text x="1323" y="302" fill="#b7d5cf" letter-spacing="5">${kind}</text>
 <path d="M1344 413V810" stroke="#65807b" stroke-width="2" stroke-dasharray="4 8"/>
 <text x="76" y="992" font-size="21" fill="#ffb487">SCENE  ${String(index + 1).padStart(2, "0")} / ${total}</text>
 <path d="M316 983H1844" stroke="#394449" stroke-width="4"/>
 </g></svg>`
  return raster(svg)
}
