import { render, storage, duration } from "../lib/render"
import { readFile } from "node:fs/promises"

const text = await readFile("lib/contracts.ts", "utf8")
const line = text.split("\n").findIndex((s) => s.includes("function repository")) + 1
const data = { sha: "0".repeat(40), total: 1, history: "", files: [{ path: "lib/contracts.ts", text }] }
const id = await render(
  data,
  [
    {
      file: 0,
      line,
      title: "Where does the link go?",
      narration: "Start with a GitHub link in a chat message.",
    },
    {
      file: 0,
      line: line + 1,
      title: "Finding the repository",
      narration: "The first match captures the owner and the repository name.",
    },
  ],
  console.log,
  new AbortController().signal,
)
console.log(id, await duration(storage + "/" + id + ".mp4"))
