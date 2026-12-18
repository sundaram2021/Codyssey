// Reproducible, editor-written short for comparing the renderer across revisions.
// Both source files match the pinned public revision below.
import { readFile, copyFile } from "node:fs/promises"
import { storage, render } from "../lib/render"
import { storyboard, type Cut, type Story, type Production } from "../lib/documentary"
import type { Shot } from "../lib/contracts"

const files = await Promise.all(["lib/gate.ts","tests/reliability.test.ts"].map(async path=>({
  path,text:await readFile(path,"utf8"),
})))
const data = { files, sha:"19ecf66b5d2d94d72838a66726e7d2cf7c68643b",total:2,history:"" }
const story:Story={
  film:"The twenty-seventh request",
  question:"When all the slots are taken, who gets the next one?",
  guide:"letter",image:"A line of requests fills both lanes.",
  resolution:"The oldest remaining waiter inherits a slot, even after an exception.",
}
const shots:Shot[]=[]
type Cue=[string,Cut["view"],string[],number?,Cut["camera"]?]
function scene(act:string,file:number,match:string,title:string,narration:string,onScreen:string,
  sound:Production["direction"]["sound"],cues:Cue[]){
  const line=files[file].text.split("\n").findIndex(s=>s.includes(match))+1
  if(!line)throw Error(match)
  const direction={onScreen,sound,visual:title,hold:0.45}
  const passage={file,line,title,narration,direction}
  const {tracks}=storyboard([passage]).parse({
    tracks:[cues.map(([cue,view,labels,focus=0,camera="still"])=>({cue,view,labels,focus,camera}))],
  })
  shots.push({file,line,title,narration,production:{story,act,direction,cuts:tracks[0]}})
}
const a="Admission",b="The handoff",c="A prediction"
const full=["Running=2/2","Waiting=24/24"]
scene(a,1,"new Gate(2, 24)","The twenty-seventh request",
  "Imagine pressing play on a hundred requests at once. Two start work. Twenty four more get a place in line. What happens to request number twenty seven?",
  "One process   /   No job has finished yet","piano",[
    ["Imagine","capacity",["Requests=100/100"]],
    ["Two start","capacity",["Running=2/2","Waiting=0/24"]],
    ["Twenty four","capacity",full,1],
    ["What happens","split",["Request 27","Wait","Turn away"]],
  ])
scene(a,0,"jobs: new Gate","Three limits, three jobs",
  "Inside the code for Codyssey, the jobs gate takes two numbers. The first limits how many jobs can run. The second limits how many can wait. Look a little further along that line. The encoder has a gate of its own.",
  "Jobs, model calls and media each have their own limit.","keys",[
    ["Inside","layers",["Jobs","Model calls","Media"],0,"withdraw"],
    ["The first","source",["new Gate(2, 24)"]],
    ["The second","capacity",full,1],
    ["Look a little","source",["media"]],
  ])
scene(a,0,"throw new Overloaded","No room left",
  "Now follow that next request into the gate. Both workers are busy. The waiting count is already equal to the backlog. Equal is enough. The gate throws an error before it adds another entry.",
  "The comparison includes equality.","bell",[
    ["Now follow","route",["Request 27","Jobs gate"],1,"follow"],
    ["Both workers","capacity",full,1],
    ["The waiting","source",["this.queued >= this.backlog"]],
    ["The gate throws","split",["24 >= 24","Overloaded","Join queue"],1],
  ])
scene(b,0,"this.waiting.add","What exactly is waiting?",
  "Go back one request. Number twenty six did get in. The gate stores a small entry with two functions. One wakes the caller up. The other removes it if the caller cancels.",
  "The waiting job pauses at an unresolved promise.","pulse",[
    ["Go back","buffer",["23","24","25","26"],3],
    ["The gate stores","source",["this.waiting.add"]],
    ["One wakes","split",["Entry","start()","cancel()"],1],
    ["The other","split",["Entry","start()","cancel()"],2],
  ])
scene(b,0,"this.waiting.delete(entry)","Remove the first waiter",
  "Suppose the first four requests are named A, B, C, and D. The first two are running. Now C cancels. Its entry disappears from the waiting set. Who gets the next slot?",
  "Two running jobs and two waiters, in arrival order.","keys",[
    ["Suppose","buffer",["A","B","C","D"],0],
    ["The first two","state",["running=A, B","waiting=C, D"],1],
    ["Now C cancels","source",["delete(entry)"]],
    ["Who gets","state",["running=A, B","waiting=D"],1],
  ])
scene(b,0,"this.waiting.values()","An error frees a slot",
  "Here is the twist. A fails. The cleanup still runs, because it lives in a finally block. The gate asks for the first remaining entry. That's D. It removes that entry and wakes the caller.",
  "Finally runs on both success and failure.","pulse",[
    ["Here is","state",["A=failed","B=running","D=waiting"]],
    ["The cleanup","source",["this.waiting.values()"]],
    ["That's D","state",["B=running","D=running"],1],
  ])
scene(b,0,"else this.active--","Why the counter stays at two",
  "Watch the active count. It never drops to one during that handoff. The slot passes directly to the next caller. Only an empty waiting set lets the counter fall.",
  "Handing off a slot keeps it occupied.","bell",[
    ["Watch","capacity",["Running=2/2","Waiting=1/24"]],
    ["It never","capacity",["Running=2/2","Waiting=0/24"],1],
    ["The slot","source",["this.active--"]],
    ["Only an empty","capacity",["Running=1/2","Waiting=0/24"]],
  ])
scene(c,1,"toHaveLength(74)","Back to the hundred",
  "So, back to our hundred requests. In this test, all of them arrive before a single job finishes. Count the two running jobs and the twenty four waiting. That leaves seventy four rejections. Change the arrival times, and that answer can change too.",
  "The test controls when work can finish.","piano",[
    ["So, back","capacity",["Requests=100/100"]],
    ["In this test","source",["toHaveLength(74)"]],
    ["Count the two","capacity",full,1],
    ["That leaves","capacity",["Admitted=26/100","Rejected=74/100"],1],
    ["Change the arrival","split",["Next arrival","Slot available","Backlog full"]],
  ])
const id=await render(data,shots,console.log,new AbortController().signal,"sundaram2021/Codyssey")
for(const ext of ["mp4","txt","json","vtt","jpg"])await copyFile(storage+"/"+id+"."+ext,storage+"/Codyssey-sample."+ext)
console.log(id)
