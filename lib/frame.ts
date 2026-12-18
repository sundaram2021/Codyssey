import sharp from "sharp"
import { z } from "zod"
export function esc(s: string) {
  return s
    .replace(/[\x00-\x1f]/g, " ")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
}
export function syntax(s: string) {
  return s
    .split(
      /(\b(?:return|if|for|const|var|let|func|function|true|false|else|nil|async|await|import|type|class|export|def|package)\b|"[^"]*")/g,
    )
    .map((part, i) =>
      i % 2 ? `<tspan fill="${part.startsWith('"') ? "#9eb6a4" : "#cda57f"}">${esc(part)}</tspan>` : esc(part),
    )
    .join("")
}
// Keep identifiers intact where possible. Retain every space and every character
// of the cited statement, including unbroken literals and Unicode code points.
function wrap(code: string) {
  const chars = Array.from(code)
  const parts: string[] = []
  while (chars.length > 56) {
    let width = 56
    for (let i = 55; i >= 40; i--) {
      if (/\s|[,;(){}]/u.test(chars[i])) {
        width = i + 1
        break
      }
    }
    parts.push(chars.splice(0, width).join(""))
  }
  return [...parts, chars.join("")]
}

export function excerpt(text: string, line: number) {
  const all = text.split("\n")
  if (!all[line - 1]?.trim()) throw Error("Empty focus")
  const rows: Array<{ n: number; code: string; active: boolean; continuation: boolean }> = []
  for (let n = Math.max(1, line - 5); n <= Math.min(all.length, line + 5); n++) {
    const code = all[n - 1].replaceAll("\t", "  ").trimEnd()
    if (n === line && code.length > 264) throw Error("Focus too long")
    const chunks = n === line ? wrap(code) : [code.length > 56 ? code.slice(0, 55) + "…" : code]
    chunks.forEach((part, k) => rows.push({ code: part, n, active: n === line, continuation: k > 0 }))
  }
  const focus = rows.findIndex((r) => r.active)
  const start = Math.max(
    0,
    Math.min(rows.length - 10, Math.max(focus - 4, focus + rows.filter((r) => r.active).length - 10)),
  )
  return rows.slice(start, start + 10)
}
export function raster(svg: string) {
  return sharp(Buffer.from(svg))
    .png()
    .toBuffer()
    .then((bytes) => z.instanceof(Buffer).parse(bytes))
}
