import { clockFace } from "./clock"
import { tape, values } from "./values"
import { copper, cool, group, guide, halo, ink, line, mist, paper, repeat, ring, skyline, type } from "./geometry"
import type { Cut, Story } from "./documentary"

function gear(x: number, y: number, r: number, t: number) {
  const spoke = repeat(24, (i) =>
    group(
      0,
      0,
      line(`M-8 ${-r + 8}v-25h16v25`, cool, 2, "#263637") + (i % 3 ? "" : line(`M0 -23V${-r + 18}`, "#485e5b", 12)),
      `rotate(${i * 15})`,
    ),
  )
  return group(
    x,
    y,
    spoke + ring(0, 0, r, cool, "none", 4) + ring(0, 0, r - 17, cool) + ring(0, 0, 26, copper, ink, 4),
    `rotate(${t * 34})`,
  )
}
function press(t: number) {
  const piston = 32 * Math.cos(t * 4)
  return (
    repeat(2, (i) => group(579 + i * 762, 0, line("M-42 270H42V700H-42Z", cool, 2, "url(#etch)"))) +
    line("M464 249H1456V315H464Z", cool, 3, "#182427") +
    group(960, piston, line("M-70 310H70V491H247V562H-247V491H-70Z", cool, 3, ink) + line("M-217 540H217", copper, 4)) +
    gear(407, 467, 135, t) +
    gear(280, 643, 61, -t * 2.2) +
    gear(1513, 467, 135, -t) +
    gear(1640, 643, 61, t * 2.2) +
    line("M82 713H1838M82 785H1838", cool, 4) +
    repeat(24, (i) => group(112 + i * 74, 749, ring(0, 0, 30, cool) + line("M-26 0H26", cool, 2), `rotate(${t * 90})`))
  )
}
function archive(i: number, n: number) {
  return repeat(3, (r) =>
    group(
      0,
      310 + 156 * r,
      repeat(22, (j) => {
        const h = 75 + ((j * 53 + r * 31) % 58),
          live = r === 1 && j === Math.round(((i + 0.5) * 22) / n - 0.5)
        const c = live ? copper : "#586965"
        return group(
          179 + j * 74,
          105,
          (live ? halo(30, -70, 170) : "") +
            line(`M0 0v-${h}h59V0ZM0 -20H59M6 ${14 - h}h48`, c, 2, live ? "#795137" : "#1b292a") +
            line(`M11 -28V${25 - h}`, c, 3),
        )
      }) + line("M125 109H1796", cool, 7),
    ),
  )
}
function book(t: number) {
  return (
    repeat(2, (j) =>
      group(
        960,
        0,
        repeat(5, (i) =>
          group(0, 7 * (5 - i), line("M0 316Q200 231 695 283L727 730Q318 680 0 765Z", "#77664f", 2, "#1d2120")),
        ) + repeat(13, (i) => line(`M65 ${348 + i * 26}Q274 ${293 + i * 26} 628 ${334 + i * 26}`, "#393b34", 2)),
        j ? "scale(-1 1)" : "",
      ),
    ) +
    line("M960 333V765", copper, 3) +
    halo(966 + 60 * Math.cos(t), 576, 289)
  )
}
export function tableau(c: Cut, story: Story, t: number, p: number) {
  const { view, labels, focus: i } = c
  const n = labels.length,
    x = (j: number) => 960 + Math.min(507, 1550 / n) * (j - (n - 1) / 2)
  const marker = (a: number, b: number) => guide(story.guide, a, b, t)
  const active = labels[i]
  if (view === "clock") return clockFace(i,p)
  if (view === "city") {
    const spot = (j: number) => (n === 1 ? 960 : 200 + (1520 * j) / (n - 1))
    return (
      skyline(t, i, n) +
      marker(spot(i) + 48, 635) +
      labels
        .map((name, j) =>
          type(spot(j), 758, name, 33, i === j ? paper : mist, Math.min(356, 1430 / Math.max(n - 1, 1)), "middle"),
        )
        .join("")
    )
  }
  if (view === "ledger")
    return (
      book(t) +
      type(594, 511, active, 61, paper, 566, "middle", true) +
      marker(1313, 505) +
      type(1313, 652, labels[(i + 1) % n] === active ? "" : labels[(i + 1) % n], 39, copper, 540, "middle")
    )
  if (view === "press") return press(t) + marker(702 + 516 * p, 643) + type(960, 412, active, 46, paper, 700, "middle")
  if (view === "shelves") return archive(i, n) + type(960, 825, active, 43, paper, 1460, "middle")
  if (view === "split")
    return (
      repeat(2, (j) => {
        const y = 385 + j * 303,
          c = i === j + 1 ? copper : cool
        return (
          line(`M505 540C811 540 818 ${y} 1142 ${y}`, c, 4) +
          type(1222, y + 11, labels[j + 1], 42, i === j + 1 ? paper : mist, 565)
        )
      }) +
      type(125, 552, labels[0], 43, paper, 363) +
      marker(i ? 1104 : 518, i ? 385 + (i - 1) * 303 : 540)
    )
  if (view === "tape") return tape(c, p)
  if (view === "detail") return values(c, p)
  const lane = view === "queue"
  const tracks = lane
    ? repeat(26, (j) => line(`M${173 + j * 63} 553v65`, "#394742", 10)) + line("M154 566H1766M154 606H1766", cool, 5)
    : line(`M${x(0)} 582H${x(n - 1)}`, "#536965", 3)
  return (
    tracks +
    labels
      .map(
        (s, j) =>
          type(x(j), 731, s, 39, j === i ? paper : mist, 1460 / n, "middle") +
          (lane
            ? group(
                x(j),
                507,
                line("M-86 0H86L69 49H-69Z", j === i ? copper : cool, 3, ink) +
                  ring(-45, 54, 14, cool, ink) +
                  ring(45, 54, 14, cool, ink),
              )
            : ring(x(j), 582, 12, j === i ? copper : cool, ink, 4)),
      )
      .join("") +
    marker(x(i) - (lane ? 0 : Math.min(200, 680 / n) * (1 - p)), lane ? 448 : 502)
  )
}
