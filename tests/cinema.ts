import { render, storage } from "../lib/render"
import { storyboard, type Cut, type Passage, type Story } from "../lib/documentary"
const data = { sha: "a".repeat(40), total: 1, history: "", files: [{ path: "main.go", text: "func main() {\n  go work()\n}" }] }
const story: Story = {
  film: "One call",
  guide: "letter",
  image: "A call in main",
  question: "Who runs first?",
  resolution: "The call alone does not decide.",
}
const script: [Cut["view"], string[], string][] = [
  ["terminal", ["main"], "One line launches a worker. Who runs first?"],
  ["city", ["main", "runtime"], "The runtime gets a new job."],
  ["press", ["go work()"], "The compiler has to translate this call."],
  ["shelves", ["worker state"], "The worker needs somewhere to keep its state."],
  ["queue", ["worker"], "Being ready to run is only the beginning."],
  ["route", ["ready", "running"], "A ready worker can be scheduled to run."],
  ["split", ["Next?", "caller", "worker"], "The caller might carry on, or the worker might start."],
  ["ledger", ["No promise", "order"], "The line makes no promise about their order."],
  ["tape", ["main.go", "."], "A separate example splits a filename at the first dot."],
  ["detail", ["go"], "All we added was one word."],
  ["source", ["work"], "Can you predict the order from this line alone?"],
]
const lines: Passage[] = script.map(([view, labels, narration]) => ({
  file: 0,
  line: 2,
  title: "Who runs first?",
  narration,
  direction: { visual: "Show " + view, onScreen: labels[0], sound: "keys", hold: 0.3 },
}))
const { tracks } = storyboard(lines).parse({
  tracks: script.map(([view, labels, cue]) => [{ view, labels, cue, focus: 0, camera: "still" }]),
})
const shots = lines.map(({ direction, ...line }, i) => ({
  ...line,
  production: { direction, cuts: tracks[i], act: "The launch", story },
}))
const id = await render(data, shots, console.log, AbortSignal.timeout(360000))
console.log(storage + "/" + id + ".mp4")
