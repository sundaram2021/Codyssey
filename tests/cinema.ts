import { render, storage } from "../lib/render"
import { script } from "../lib/crew"

const data = {
  sha: "a".repeat(40), total: 1, history: "",
  files: [{path:"main.go",text:'func main() {\n  go work()\n}'}],
}
const narration = "First we start in main. Then we launch work. Finally, both calls can make progress."
const steps = ["First", "Then", "Finally"].map((cue, i) => ({
  cue, label: ["caller","launch","possible work"][i], value: ["main","go work()","main and work"][i],
}))
const base = { file: 0, line: 2, title: "Who runs first?", narration }
const {shots} = script.parse({ shots: [
  {...base, visual:"opening", title:"Inside Go",narration:"Today we're going inside Go. Who decides which function runs first?"},
  {...base, visual:"source"},
  ...["trace","fork","architecture","history"].map(visual=>({
    ...base, visual, diagram: { kind:visual==="architecture"?"architecture":"trace", steps },
  })),
]})
const id = await render(data,shots,console.log,AbortSignal.timeout(360000))
console.log(storage + "/" + id + ".mp4")
