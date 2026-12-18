import { render, storage } from "../lib/render"
import { readFile, copyFile } from "node:fs/promises"
const paths = ["app/api/film/route.ts", "lib/direct.ts", "lib/render.ts"]
const files = await Promise.all(paths.map(async (path) => ({ path, text: await readFile(path, "utf8") })))
function scene(file: number, match: string, title: string, narration: string) {
  const line = files[file].text.split("\n").findIndex((s) => s.includes(match)) + 1
  if (!line) throw Error(match)
  return { file, line, title, narration }
}
const shots = [
  scene(
    0,
    "const data = await collect",
    "What happens after you press Send?",
    "You paste a GitHub link and ask for a walkthrough. Follow the variable called data. It holds a snapshot of the repository, including the source files and recent Git history.",
  ),
  scene(
    1,
    "const research = await Promise.all",
    "Two questions at once",
    "What does the code do today? And what changed recently? Here, Promise all lets the source and history agents investigate those questions at the same time.",
  ),
  scene(
    1,
    "const lines = snapshot.files",
    "Can we show that line?",
    "Imagine a writer cites line eighty in a fifty line file. Before rendering, we look up the actual line. A missing or empty line stops the film. A valid line still needs a factual review.",
  ),
  scene(
    2,
    "const length =",
    "The voice sets the pace",
    "How long should the camera stay here? We measure the recorded voice, add a brief pause, and check the remaining time before rendering the scene.",
  ),
  scene(
    2,
    "await rename(",
    "When the video becomes available",
    "Finally, we check the length of the assembled movie. Only then do we move it into place, so the player never opens a half written file.",
  ),
]
const id = await render(
  { files, sha: "98b7ea71f2a1762703cb258813c5c39a0e635aa1", total: 3, history: "" },
  shots,
  console.log,
  new AbortController().signal,
)
await copyFile(storage + "/" + id + ".mp4", storage + "/Codyssey-sample.mp4")
