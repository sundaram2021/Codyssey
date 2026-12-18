import { test, expect } from "bun:test"
import { art } from "../lib/cinema"
import { script } from "../lib/crew"
import { dispatchPrompt, directorPrompt, writerPrompt, reviewPrompt } from "../lib/prompts"
import type { Shot } from "../lib/contracts"

const data = {
  sha: "a".repeat(40), total: 1, history: "",
  files: [{ path: "src/<unsafe>.go", text: 'func main() {\n  go work()\n}' }],
}
const source: Shot = {
  visual: "source", title: "Who runs first?", narration: "First main starts work. Then either can run.",
  file: 0, line: 2,
}
const steps = ["First", "starts", "either"].map(cue => ({ label: cue, value: "<text>", cue }))
const trace: Shot = { ...source, visual:"trace", diagram: { kind: "trace", steps } }
test("every renderer escapes content and omits production counters", () => {
  for (const visual of ["opening","source","trace","fork","architecture","history"] as const) {
    const scene = visual === "source" || visual === "opening" ? source : trace
    const svg = art(data, { ...scene, visual }, 2)
    expect(svg).not.toMatch(/SCENE|CHAPTER|01\s*\/|<unsafe>|<text>/)
    if (visual === "source") expect(svg).toContain("src/&lt;unsafe&gt;.go")
    if (scene === trace) expect(svg).toContain("&lt;text&gt;")
    for (const word of source.title.split(" ")) expect(svg).toContain(word)
  }
})
test("diagrams are conditional and cues must resolve against the final narration in order", () => {
  const accept = (s: Shot) => script.safeParse({shots:[s]}).success
  expect(accept(source)).toBeTrue()
  expect(accept(trace)).toBeTrue()
  expect(accept({...source, visual:"fork"})).toBeFalse()
  expect(accept({...trace, visual:"source"})).toBeFalse()
  expect(accept({...trace, visual:"architecture"})).toBeFalse()
  expect(accept({...trace, narration:"First the call ends without further work."})).toBeFalse()
  expect(accept({...trace, diagram:{kind:"trace", steps:[...steps].reverse()}})).toBeFalse()
  expect(accept({...source, title:"01/13"})).toBeFalse()
  expect(accept({...source, title:"Scene 01/05"})).toBeFalse()
  expect(script.safeParse({ shots:[source, {...source, visual:"opening"}] }).success).toBeFalse()
})
test("direction contracts cover separate investigations, visual choices and technical review", () => {
  for (const field of ["instruction:", "scope:", "evidence:", "challenge:"]) expect(dispatchPrompt).toContain(field)
  expect(directorPrompt).toContain("matching value or condition")
  for (const p of [writerPrompt, reviewPrompt]) {
    for (const kind of ["opening","architecture","trace","fork","history","source"]) expect(p).toContain(kind + ":")
  }
})
