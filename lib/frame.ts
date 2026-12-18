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
