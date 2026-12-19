import { expect, test } from "bun:test"
import { execFileSync } from "node:child_process"
import { mkdtemp, mkdir, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { selection, scan } from "../lib/catalog"
import { snapshot, type Shot } from "../lib/contracts"
import { chapters, entry } from "../lib/chapters"
import { schedule } from "../lib/voice"
import { timings } from "../lib/motion"
import { captions } from "../lib/media"
import { storyboard } from "../lib/documentary"
import { studio } from "../lib/stage"
import { expire } from "../lib/jobs"

test("Git reader finds late symbols past the old cutoff and keeps line numbers and exact scope", async ()=>{
  const cwd=await mkdtemp(join(tmpdir(),"codyssey-tree-"))
  const git=(...args:string[])=>execFileSync("git",args,{cwd})
  try{
    git("init","-q")
    await mkdir(cwd+"/src")
    await writeFile(cwd+"/README.md","A project")
    await writeFile(cwd+"/src/worker.ts","// ordinary implementation\n".repeat(4800)+"function rescheduleTimer() {}\n")
    await writeFile(cwd+"/src/worker.ts.bak.ts","unrelated")
    await symlink("worker.ts",cwd+"/src/link.ts")
    git("add",".")
    git("-c","user.name=Tester","-c","user.email=test@localhost","commit","-qm","fixture")
    function read(paths:string[]){
      const argument=selection(paths,"How does rescheduleTimer work?")
      expect(argument).toMatch(/^[a-zA-Z0-9+/=]+$/)
      execFileSync("python3",["-",argument],{cwd,input:scan.replace("/tmp/catalog.json","catalog.json")})
      return Bun.file(cwd+"/catalog.json").json().then(data=>snapshot.parse(data))
    }
    const all=await read([])
    expect(all.files[0].path).toBe("src/worker.ts")
    expect(all.files[0].text.split("\n")[4800]).toContain("rescheduleTimer")
    expect(all.files[0].text).toStartWith("// ordinary implementation")
    expect(all.files[0].text).toHaveLength(4800 * "// ordinary implementation\n".length+"function rescheduleTimer() {}\n".length)
    expect(all.files.map(f=>f.path)).not.toContain("src/link.ts")
    expect((await read(["src/worker.ts"])).files).toHaveLength(1)
  }finally{
    await rm(cwd,{recursive:true,force:true})
  }
})

const story={film:"Timing",question:"Which item?",image:"A queue",guide:"letter" as const,resolution:"B"}
const direction={onScreen:"A, B",visual:"Read the second element",hold:0.5,sound:"keys" as const}
const passage={
  title:"A peek inside",file:0,line:1,direction,narration:"The first item is short. Then the second item arrives and stays in the queue.",
}
const data={history:"",files:[{path:"main.go",text:"return items[1]"}],sha:"1".repeat(40),total:1}
const cuts=[{cue:"The first",view:"buffer" as const,focus:0,camera:"still" as const,labels:["A","B"]},
  {cue:"Then",view:"buffer" as const,focus:1,camera:"still" as const,labels:["A","B"]}]
const {direction:_,...base}=passage
const scene:Shot={...base,production:{story,direction,act:"An = example",cuts}}

test("a spoken pause sets the clock for captions, the frame change and the source index",()=>{
  const starts=Array.from({length:15},(_,i)=>i<5?i/5:5+i/5)
  expect(timings(scene,9,starts)).toEqual([0.25,6.25])
  const subtitles=captions(passage.narration,0.25,9.25,0,starts)
  expect(subtitles[0]).toContain("--> 00:00:06,250\nThe first item is short.")
  expect(subtitles[1]).toContain("00:00:06,250 -->")
  const rows=[entry(data,scene,0,8),entry(data,scene,8,18)]
  expect(chapters(rows)).toContain("END=18000")
  expect(chapters(rows).match(/\[CHAPTER\]/g)).toHaveLength(1)
  expect(chapters(rows)).toContain("An \\= example")
})

test("long films count all holds and frame rounding, trim small overruns, reject severe ones before encoding",()=>{
  const starts=passage.narration.split(" ").map((_,i)=>i)
  const simulate=(n:number,speech:number)=>schedule(Array(n).fill(scene),Array(n).fill({starts,speech}))
  for(const n of [96,260,280]){
    const takes=simulate(n,19)
    expect(takes.reduce((sum,t)=>sum+t.frames,0)).toBeGreaterThan(30*60*30)
    expect(takes.reduce((sum,t)=>sum+t.frames,0)).toBeLessThanOrEqual(5400*30)
    expect(takes.at(-1)!.speed).toBeLessThanOrEqual(1.14)
  }
  expect(()=>simulate(384,25)).toThrow("90 minutes")
  expect(()=>schedule([scene],[{speech:8,starts:[0,1]}])).toThrow("Invalid speech clock")
})

test("the production canvas draws every new view, and invalid visual data cannot reach it",()=>{
  const paint=studio()
  const schema=storyboard([passage])
  for(const view of ["layers","ring","parallel","source","split","state","terminal","route","buffer","tape","detail"] as const){
    const labels=view==="state"?["a=1","b=2"]:view==="tape"?["a:b",":"]:["A","B","C"]
    const cut={...cuts[0],view,labels}
    const {tracks}=schema.parse({tracks:[[cut]]})
    const frame=paint(data,scene,tracks[0])
    expect(frame(0,0.6).width).toBe(1920)
    expect(frame(0,0.9).height).toBe(1080)
  }
  for(const view of ["state","parallel"])
    expect(schema.safeParse({tracks:[[{...cuts[0],view}]]}).success).toBeFalse()
})

test("a movie's index and browser captions expire with its video",async()=>{
  const root=await mkdtemp(join(tmpdir(),"codyssey-expiry-"))
  try{
    const name=root+"/"+crypto.randomUUID()
    for(const ext of ["json","vtt","txt","mp4","jpg"])await writeFile(name+"."+ext,"film")
    await expire(root,Date.now()+90000000)
    for(const ext of ["json","vtt","txt","mp4","jpg"])expect(await Bun.file(name+"."+ext).exists()).toBeFalse()
  }finally{await rm(root,{recursive:true,force:true})}
})

import { evidence } from "../lib/evidence"
import { start, status } from "../lib/production"
import { capacity as gates } from "../lib/gate"
import { POST } from "../app/api/film/route"
import { GET,DELETE } from "../app/api/production/[id]/route"

test("cross-partition evidence favors cited originals and counts encoded UTF-8",()=>{
  const files=[{path:"a",text:"x".repeat(20)},{path:"b",text:"中".repeat(15)}]
  const block=evidence({...data,files},new Set([1]),95)
  expect(block.map(f=>f.file)).toEqual([1])
  expect(Buffer.byteLength(JSON.stringify(block))).toBeLessThanOrEqual(96)
})

test("capacity views reject impossible counts and accept empty and full queues",()=>{
  const schema=storyboard([passage])
  const check=(label:string)=>schema.safeParse({tracks:[[{...cuts[0],view:"capacity",labels:[label]}]]}).success
  for(const label of ["Pending=0/24","Working=2/2"])expect(check(label)).toBeTrue()
  for(const label of ["A=1/0","B=3/2","Limit=1/101","No total"])expect(check(label)).toBeFalse()
})

test("background requests survive client disconnects without publishing the original prompt",async()=>{
  const req=new Request("http://localhost/api/film",{method:"POST",headers:{Prefer:"respond-async"},
    body:JSON.stringify({message:"explain the queue UNIQUE_TEST_MARKER"})})
  const res=await POST(req)
  expect(res.status).toBe(202)
  const {id}=await res.json()
  const context={params:Promise.resolve({id})}
  const get=()=>GET(new Request("http://localhost/"),context)
  await Bun.sleep(5)
  expect((await (await get()).json()).at(-1).state).toBe("ask")
  expect(await (await get()).text()).not.toContain("UNIQUE_TEST_MARKER")
  expect((await GET(req,{params:Promise.resolve({id:crypto.randomUUID()})})).status).toBe(404)
  const cross=new Request("http://localhost/",{headers:{origin:"https://elsewhere.invalid",host:"localhost"}})
  expect((await DELETE(cross,context)).status).toBe(403)
})

test("cancelling a detached render releases its queue position",async()=>{
  const hold=Promise.withResolvers<void>()
  const tasks=Array.from({length:2},()=>gates.jobs.run(new AbortController().signal,()=>hold.promise))
  try{
    const id=start("a question")
    expect(status(id)?.at(-1)?.tool).toBe("Queue")
    status(id,true)
    expect(gates.jobs.queued).toBe(0)
    await Bun.sleep(5)
    expect(status(id)?.at(-1)?.state).toBe("error")
  }finally{
    hold.resolve()
    await Promise.all(tasks)
  }
})

test("video, transcript and cues share the same rounded frame boundaries",()=>{
  const n=passage.narration.split(" ").length
  const [take]=schedule([scene],[{speech:5.219,starts:Array.from({length:n},(_,i)=>0.2*i)}])
  expect(take.frames).toBe(Math.ceil((5.219+0.7+direction.hold)*30))
  expect(take.length*30).toBeCloseTo(take.frames)
})

import { excerpt } from "../lib/frame"
test("wrapped statements preserve source characters and keep identifiers intact",()=>{
  const code="  return { jobs: new Gate(2, 24), ai: new Gate(4, 16), media: new Gate(1, 3) }"
  const wrap=(s:string)=>excerpt("before\n".repeat(5)+s+"\nafter".repeat(7),6).filter(r=>r.active)
  expect(wrap(code).some(r=>r.code.includes("media"))).toBeTrue()
  for(const text of [code,"a".repeat(264),(" ".repeat(40)+"x").repeat(6),"🔬".repeat(130)]){
    expect(wrap(text).map(r=>r.code).join("")).toBe(text)
  }
})
