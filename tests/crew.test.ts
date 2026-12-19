import { test, expect, spyOn } from "bun:test"
import { direct } from "../lib/direct"
import { z } from "zod"

const data = {
  files: [{ path: "a.go", text: "return 2" }],
  sha: "a".repeat(40),
  total: 1,
  history: "123 add function",
}
const signal = new AbortController().signal
const shots = [
  {
    direction: { visual: "Type the return statement", onScreen: "return 2", sound: "keys", hold: 0.2 },
    file: 0,
    line: 1,
    title: "The return value",
    narration: "The function returns two.",
  },
]
const story = {
  film: "Inside a call",
  guide: "folio",
  image: "Return to the call",
  question: "What comes back?",
  resolution: "Two",
}
const tracks = [[{ cue: "The function", view: "terminal", camera: "still", labels: ["return 2"], focus: 0 }]]
const checked = { checks: [{ file: 0, line: 1, expression: "return 2", expected: "Returns two", correction: "" }] }
const chapter = {
  seconds: 5,
  arrival: "A call",
  departure: "A return value",
  title: "Follow a call",
  focus: "Return value",
  files: [0],
  writer: "Explain two",
  reviewer: "Check two",
}
const brief = { scope: "assigned materials", evidence: "line or commit", challenge: "verify result" }
const assignments = [
  { id: 0, instruction: "Identify history", ...brief },
  { id: 1, instruction: "Trace the return value", ...brief },
]
const manifest = { example: "Call a function", goal: "Predict its result", assignments }
const input = z.object({ messages: z.array(z.object({ content: z.string() })) })
function fake(outputs: object[]) {
  const requests: Record<string, unknown>[] = []
  const mock = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (_url: unknown, init?: RequestInit) => {
        const body = input.parse(JSON.parse(String(init?.body)))
        requests.push(z.record(z.string(), z.unknown()).parse(JSON.parse(body.messages[1].content)))
        return Response.json({ choices: [{ message: { content: JSON.stringify(outputs.shift()) } }] })
      },
      { preconnect: fetch.preconnect },
    ),
  )
  return { requests, restore: () => mock.mockRestore() }
}
test("orchestrator scopes evidence and sends writer and reviewer their briefs", async () => {
  const history = { facts: ["123 adds a function"], files: [], gaps: [] }
  const code = { facts: ["returns 2"], files: [0], gaps: [] }
  const { requests, restore } = fake([
    manifest,
    history,
    code,
    { minutes: 5 / 60, story, chapters: [chapter] },
    { shots },
    { shots },
    { tracks },
    checked,
    { decision: "allow" },
  ])
  try {
    const saved:string[]=[]
    expect(await direct(data, "Explain this", () => {}, signal, "this repository", async(sha,part)=>{
      saved.push(sha+"/"+part[0].path)
    })).toMatchObject([
      { production: { story, cuts: tracks[0], direction: shots[0].direction } },
    ])
    expect(saved).toEqual([data.sha+"/a.go"])
    expect(requests[1]).toMatchObject({ files: [], history: data.history, instruction: "Identify history" })
    expect(requests[2]).toMatchObject({ history: "", instruction: "Trace the return value" })
    expect(requests[3]).toMatchObject({ reports: [{ id: 0 }, { id: 1 }] })
    expect(requests[4]).toMatchObject({ chapter, position: 1, story, words: 10, covered: [] })
    expect(requests[6]).toMatchObject({ story, lines: shots })
    expect(requests[8]).toMatchObject({ scenes: [{ scene: { production: { cuts: tracks[0] } } }] })
    expect(requests[5]).toMatchObject({ chapter, draft: { shots } })
  } finally {
    restore()
  }
})
test("duplicate worker IDs cannot leave a researcher unassigned", async () => {
  const { restore } = fake(Array(3).fill({ ...manifest, assignments: [assignments[0], assignments[0]] }))
  try {
    await expect(direct(data, "Explain this", () => {}, signal)).rejects.toThrow("invalid result")
  } finally {
    restore()
  }
})
test("invalid model output gets a bounded retry", async () => {
  const { requests, restore } = fake([{}, ...Array(2).fill({ ...manifest, assignments: [assignments[0]] })])
  try {
    await expect(direct(data, "Explain this", () => {}, signal)).rejects.toThrow("invalid result")
    expect(requests).toHaveLength(3)
  } finally {
    restore()
  }
})

test("missing visual direction and an invalid line are repaired before publication", async () => {
  const { requests, restore } = fake([
    manifest,
    { facts: [], files: [], gaps: ["missing"] },
    { facts: ["returns 2"], files: [0], gaps: [] },
    { minutes: 5 / 60, story, chapters: [chapter] },
    { shots: [{ ...shots[0], direction: undefined }] },
    { shots },
    { shots: [{ ...shots[0], line: 99 }] },
    { shots },
    { tracks },
    checked,
    { decision: "allow" },
  ])
  try {
    expect(await direct(data, "Explain this", () => {}, signal, "example/project")).toMatchObject([
      { production: { story, cuts: tracks[0], direction: shots[0].direction } },
    ])
    expect(requests[1]).toMatchObject(brief)
    expect(requests[4].repository).toBe("example/project")
    expect(requests).toHaveLength(11)
  } finally {
    restore()
  }
})

const disputed = {
  checks: [{ ...checked.checks[0], correction: "Execution stops at return. Remove the next operation." }],
}
const committee = [
  manifest,
  { facts: [], files: [], gaps: [] },
  { facts: ["returns two"], files: [0], gaps: [] },
  { minutes: 5 / 60, story, chapters: [chapter] },
  { shots },
]
test("the independent check sees the pictures, rejects invented evidence and rechecks corrected passages", async () => {
  const { requests, restore } = fake([
    ...committee,
    { shots },
    { tracks },
    { checks: [{ ...checked.checks[0], expression: "return 3" }] },
    disputed,
    { shots },
    checked,
    { decision: "allow" },
  ])
  try {
    await direct(data, "Explain this", () => {}, signal)
    expect(requests[7]).toMatchObject({ scenes: [{ cuts: tracks[0] }] })
    expect(JSON.stringify(requests[7])).not.toContain("resolution")
    expect(requests[9]).toMatchObject({ corrections: [{ passage: 1, correction: disputed.checks[0].correction }] })
    expect(requests[10]).toMatchObject({scenes:[{cuts:[{view:"source",labels:["return 2"]}]}]})
    expect(requests).toHaveLength(12)
  } finally {
    restore()
  }
})
test("unresolved factual disputes stop before rendering", async () => {
  const { restore } = fake([...committee, { shots }, { tracks }, disputed, { shots }, disputed, { shots }, disputed])
  try {
    await expect(direct(data, "Explain this", () => {}, signal)).rejects.toThrow("Unresolved factual conflict")
  } finally {
    restore()
  }
})

import { design } from "../lib/crew"
test("a long storyboard partitions the exact anchors, keeps cue order and returns to the opening once",async()=>{
  const lines=Array(11).fill(shots[0])
  const {requests,restore}=fake([4,4,3].map((n,i)=>({tracks:Array(n).fill([{...tracks[0][0],labels:["block "+i]}])})))
  try{
    const out=await design({lines,act:"A",story:{...story,guide:"folio"},previous:"",opening:null,finale:true,
      anchors:lines.map((_,i)=>({path:"main.go",code:"return "+i}))},signal)
    expect(out.tracks.map(c=>c[0].labels[0])).toEqual([0,0,0,0,1,1,1,1,2,2,2].map(i=>"block "+i))
    expect(requests.map(r=>[r.offset,r.finale])).toEqual([[0,false],[4,false],[8,true]])
    expect(requests[2].anchors).toEqual([8,9,10].map(i=>({path:"main.go",code:"return "+i})))
  }finally{restore()}
})
