import { amber, ease, ice, label, path, snow, soft, type Pen } from "./paint"
import { excerpt } from "../frame"

export function page(text: string, line: number) {
  const rows = excerpt(text, line)
  const selected = rows.filter((r) => r.active)
  const start = Math.max(
    0,
    Math.min(rows.length - 8, rows.findIndex((r) => r.active) - Math.min(2, 8 - selected.length)),
  )
  const shown = rows.slice(start, start + 8)
  const first = shown.findIndex((r) => r.active)
  const last = shown.findLastIndex((r) => r.active)
  const longest = Math.max(1, ...shown.map((r) => Array.from(r.code).length))
  const size = Math.min(52, 1512 / (longest * 0.605))
  return (g: Pen, p: number, typing: boolean, token: string) => {
    const y = (j: number) => 529 + (j - (shown.length - 1) / 2) * 73
    const left = 245,
      w = size * 0.602
    g.fillStyle = "#123948"
    g.fillRect(110, y(first) - 49, 1700, 69 + 73 * (last - first))
    g.fillStyle = ice
    g.fillRect(110, y(first) - 49, 7, 69 + 73 * (last - first))
    let remaining = Math.floor(ease(p * 1.8) * shown.filter((r) => r.active).reduce((a, r) => a + r.code.length, 0))
    for (const [j, r] of shown.entries()) {
      const base = y(j)
      label(g, r.continuation ? "↳" : String(r.n), 213, base, 26, r.active ? ice : "#8099af", 87, "right")
      const code = typing && r.active ? r.code.slice(0, Math.max(0, remaining)) : r.code
      if (r.active) remaining -= r.code.length
      const idx = code.indexOf(token)
      if (r.active && token && idx >= 0) {
        const x = left + w * idx
        path(
          g,
          [
            [x, base + 12],
            [x + w * token.length * ease(p * 3), base + 12],
          ],
          amber,
          3,
        )
      }
      let cursor = left
      const parts = code.split(
        /(\/\/.*|#.*|"(?:[^"\\]|\\.)*"|'[^']*'|\b(?:return|if|for|const|var|let|func|function|true|false|else|nil|async|await|import|type|class|export|def|package|throw|new|case|switch|match|break|continue|try|catch|finally|[0-9]+)\b)/gu,
      )
      for (const [i, part] of parts.entries()) {
        if (!part) continue
        const color = i % 2 ? (/^[/#]/.test(part) ? soft : /^["']/.test(part) ? ice : amber) : snow
        g.globalAlpha = r.active ? 1 : 0.62
        label(g, part, cursor, base, size, color, 1530)
        g.globalAlpha = 1
        cursor += Array.from(part).length * w
      }
      if (typing && r.active && code.length < r.code.length && remaining >= -r.code.length)
        path(
          g,
          [
            [cursor, base - size * 0.82],
            [cursor, base + 7],
          ],
          amber,
          5,
        )
    }
  }
}
