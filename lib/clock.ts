import { copper, cool, group, halo, ink, line, mist, paper, repeat, ring, type } from "./geometry"

export function clockFace(focus: number, p: number) {
  const state = Math.min(focus, 2)
  const elapsed = [0, 0, 2][state] + [0, 2, 4][state] * Math.min(1, p * 1.6)
  const angle = elapsed * 36
  const face = group(
    509,
    534,
    halo(0, 0, 360) +
      ring(0, 0, 294, cool, ink, 3) +
      ring(0, 0, 280, cool) +
      repeat(100, (i) =>
        group(
          0,
          0,
          line(i % 10 ? "M0 -272v10" : "M0 -272v26", i === 50 ? copper : cool, i % 10 ? 2 : 6),
          "rotate(" + i * 3.6 + ")",
        ),
      ) +
      repeat(10, (i) =>
        type(
          Math.sin((i * Math.PI) / 5) * 213,
          Math.cos((i * Math.PI) / 5) * -213 + 13,
          String(i),
          39,
          i === 5 ? copper : paper,
          80,
          "middle",
        ),
      ) +
      group(0, 0, line("M-5 43L0 -181L5 43Z", copper, 3, copper), "rotate(" + angle + ")") +
      ring(0, 0, 15, paper, ink, 4) +
      type(0, 107, "SECONDS", 24, mist, 182, "middle") +
      line("M-12 302L0 282L12 302Z", copper, 2, copper),
  )
  const x = 1312
  const gone = elapsed > 5
  const ticket = group(
    x,
    483 + Math.sin(p * Math.PI) * -14,
    line(
      "M-347 -122H347V-30A30 30 0 0 0 347 30V122H-347V30A30 30 0 0 0 -347 -30Z",
      gone ? cool : copper,
      3,
      gone ? ink : "#233e48",
    ) +
      repeat(13, (i) => line("M170 " + (-116 + i * 18) + "v8", mist, 2)) +
      type(-82, -30, "C O A T   C H E C K", 25, mist, 420, "middle") +
      type(-82, 56, "ticket", 72, paper, 420, "middle", true) +
      type(246, 14, "5 s", 42, copper, 126, "middle") +
      (gone ? line("M-290 80L110 -76", copper, 5) : ""),
  )
  const cmd = state ? "GET ticket" : "SET ticket blue EX 5"
  const reply = state === 0 ? "OK" : state === 1 ? '"blue"' : "nil"
  return (
    face +
    ticket +
    type(x, 275, cmd, 46, paper, 816, "middle") +
    type(x, 722, state === 0 || p >= 0.625 ? reply : "", 72, copper, 780, "middle") +
    type(x, 806, "deadline   +5 s", 32, mist, 730, "middle")
  )
}
