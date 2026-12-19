import { test, expect, spyOn } from "bun:test"
import { score } from "../lib/storyroom"
import { editChapter } from "../lib/editor"
import { schedule, requestedLength } from "../lib/voice"
import { storyboard, type Cut } from "../lib/documentary"
import { lighting, cutLighting } from "../lib/stage/palette"

const story = {
  film: "Two calls",
  question: "How many?",
  guide: "folio" as const,
  image: "two calls",
  resolution: "one",
}
const teaching = {
  stakes: "a delay",
  prediction: "one",
  experiment: "call twice",
  misconception: "always",
  callback: "one",
  vocabulary: "plain",
}
const direction = { visual: "Compare the values", onScreen: "x = 2", sound: "silence" as const, hold: 0.3 }
const line = { file: 0, line: 1, title: "Two calls", narration: "How many calls do we see?", direction }
const brief = {
  teaching,
  story,
  route: [],
  goal: "teach",
  example: "pair",
  position: 1,
  total: 1,
  history: "",
  previous: "",
  covered: [],
  sources: [{ file: 0, path: "a.go", text: "1 return 2" }],
  words: 6,
  repository: "demo/test",
  message: "Explain this code",
  chapter: {
    seconds: 5,
    files: [0],
    title: "Start",
    focus: "pair",
    arrival: "a",
    departure: "b",
    writer: "show",
    reviewer: "test",
  },
  draft: { shots: [line] },
}
const ear = {
  curiosity: 8,
  clarity: 8,
  continuity: 8,
  delivery: 8,
  originality: 8,
  retelling: "two",
  lostAt: "clear",
  repair: "simplify",
}
const eye = { visual: 8, repair: "slow down" }
const signal = new AbortController().signal

test("editorial scoring keeps visual teaching separate from listening", () => {
  expect(score({ ear, eye })).toBe(80)
  expect(score({ ear: { ...ear, clarity: 10 }, eye })).toBe(85)
  expect(score({ ear, eye: { ...eye, visual: 10 } })).toBe(83)
})

test("one rewrite per pass, a blind listener and no regression in clarity", async () => {
  const messages: Record<string, unknown>[] = []
  let writes = 0
  const stub = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (_url: unknown, init?: RequestInit) => {
        const body = JSON.parse(JSON.parse(String(init?.body)).messages[1].content)
        messages.push(body)
        const answer = body.speech
          ? { ...ear, clarity: writes === 1 ? 8 : 6 }
          : body.blocking
            ? eye
            : { shots: [{ ...line, title: ++writes === 1 ? "Original" : "Revised" }] }
        return Response.json({ choices: [{ message: { content: JSON.stringify(answer) } }] })
      },
      { preconnect: fetch.preconnect },
    ),
  )
  try {
    const result = await editChapter(brief, signal, () => {}, true)
    expect(result.shots[0].title).toBe("Original")
    expect(writes).toBe(2)
    expect(messages.find((m) => m.speech)).toEqual({
      speech: [line.narration],
      previous: "",
      opening: true,
      finale: true,
    })
    expect(messages.find((m) => m.feedback)).toMatchObject({ feedback: { ear, eye } })
    expect(messages).toHaveLength(6)
    const corrections = [
      { passage: 1, file: 0, line: 1, expression: "return 2", expected: "two", correction: "keep the return" },
    ]
    await editChapter({ ...brief, corrections }, signal, () => {}, true)
    expect(
      messages
        .slice(6)
        .filter((m) => m.draft)
        .map((m) => m.corrections),
    ).toEqual([corrections, corrections])
    await editChapter({ ...brief, corrections }, signal, () => {}, false)
    expect(messages.slice(12).filter((m) => m.draft)).toHaveLength(1)
  } finally {
    stub.mockRestore()
  }
})

test("explicit timing fits the pitch-safe range on a whole frame without speeding up wildly", () => {
  expect(requestedLength("make this a five-minute walkthrough")).toBe(300)
  expect(requestedLength("Explain in 5 mins")).toBe(300)
  expect(requestedLength("under 5 minutes")).toBeUndefined()
  expect(requestedLength("github.com/example/10-minutes")).toBeUndefined()
  const shots = Array.from({ length: 15 }, () => ({ ...line, narration: "A B" }))
  const takes = shots.map(() => ({ speech: 18.41, starts: [0, 1] }))
  const fitted = schedule(shots, takes, 300)
  expect(fitted.reduce((n, s) => n + s.frames, 0)).toBe(9000)
  expect(fitted[0].speed).toBeLessThan(1)
  expect(fitted[0].starts[1]).toBeGreaterThan(1)
  expect(schedule(shots, takes, 60)[0].speed).toBe(1)
  const near = schedule(
    shots,
    shots.map(() => ({ speech: 17, starts: [0, 1] })),
    300,
  )
  expect(near.reduce((sum, t) => sum + t.frames, 0)).toBe(9000)
  expect(near[0].speed).toBe(0.89)
  expect(schedule(shots, takes, 500)[0].speed).toBe(1)
})

const cut: Cut = { cue: "How", view: "lanes", labels: ["A=##+", "B=.-+"], focus: 0, camera: "still" }
test("timelines and crowds reject misleading or unbounded input", () => {
  const valid = (c: Cut) => storyboard([line]).safeParse({ tracks: [[c]] }).success
  expect(valid(cut)).toBe(true)
  expect(valid({ ...cut, labels: ["A=##+", "B=-"] })).toBe(false)
  expect(valid({ ...cut, view: "crowd", labels: ["1000", "people", "?"] })).toBe(true)
  expect(valid({ ...cut, view: "crowd", labels: ["1000000", "people", "?"] })).toBe(false)
})
test("lighting uses playback time and keeps source code dark", () => {
  const shots = Array.from({ length: 10 }, (_, i) => ({
    ...line,
    production: { story, direction, act: "Example", cuts: [i === 1 ? { ...cut, view: "source" as const } : cut] },
  }))
  const light = lighting(
    shots,
    shots.map(() => ({ frames: 300 })),
  )
  expect(light[0]).toBe(false)
  expect(light[1]).toBe(false)
  expect(light.filter(Boolean)).toHaveLength(3)
})

test("mixed shots can illuminate only the diagram between code cuts", () => {
  const production = {
    story,
    direction,
    act: "Demo",
    cuts: [{ ...cut, view: "source" as const }, cut, { ...cut, view: "source" as const }],
  }
  expect(cutLighting([{ ...line, production }], [{ frames: 600 }], [[0, 7, 13]])).toEqual([[false, true, false]])
})

import {readings, preferRevision} from "../lib/readings"
test("parallel edits compare two source reviews, protecting clarity even when other marks improve",async()=>{
  expect(preferRevision({ear,eye},{ear:{...ear,clarity:7,delivery:10,originality:10},eye:{...eye,visual:10}})).toBe(false)
  let unblock!:()=>void
  const pending = new Promise<void>(resolve=>{unblock=resolve})
  const log: string[]=[]
  const stub=spyOn(globalThis,"fetch").mockImplementation(Object.assign(async (_:unknown,init?:RequestInit)=>{
    const body=JSON.parse(JSON.parse(String(init?.body)).messages[1].content)
    const output=(c:object)=>Response.json({choices:[{message:{content:JSON.stringify(c)}}]})
    if(body.speech){
      unblock()
      return output({...ear,clarity:body.speech[0].startsWith("The clearer")?9:7})
    }
    if(body.blocking) return output(eye)
    await pending
    const title=body.feedback?"Revised":"Original"
    log.push(title)
    return output({shots:[{...line,title,narration:body.feedback?"The clearer opening question here.":line.narration}]})
  },{preconnect:fetch.preconnect}))
  try{
    const result=await readings(brief,signal,()=>{})
    expect(log.sort()).toEqual(["Original","Revised"])
    expect(result.shots[0].title).toBe("Revised")
  } finally{unblock();stub.mockRestore()}
})
