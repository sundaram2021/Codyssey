import { createHash } from "node:crypto"
import hashes from "../studies/kubernetes/source-hashes.json"
import { sourceOnly } from "../lib/claims"
// Rebuild a trusted production log using only the cited sources and local media tools.
import { copyFile, mkdir, readFile } from "node:fs/promises"
import { z } from "zod"
import manifest from "../studies/kubernetes/manifest.json"
import { shot, snapshot } from "../lib/contracts"
import { storyboard } from "../lib/documentary"
import { validateShots } from "../lib/direct"
import { cleanEvidence } from "../lib/policy"
import { render, storage } from "../lib/render"

const chapter = z.strictObject({
  revision: z.literal(manifest.sha),
  shots: z
    .array(shot.extend({ path: z.string(), production: shot.shape.production.unwrap() }))
    .min(1)
    .max(16),
})
const file = process.argv[2]
const root = process.argv[3]
if (!file) throw Error("Usage: bun scripts/replay.ts <approved.jsonl>")
const input = (await readFile(file, "utf8")).trim().split(/\r?\n/)
if (input.length > 24) throw Error("Too many chapters")
const scenes = input.flatMap((row) => chapter.parse(JSON.parse(row)).shots)
const paths = [...new Set(scenes.map((s) => s.path))]
const repository = "kubernetes/kubernetes"
const files = await Promise.all(
  paths.map(async (path) => {
    if (!manifest.files.some((f) => f.path === path)) throw Error("Unknown source in production log")
    const checksum = (hashes as Record<string, string>)[path]
    if (root) {
      const text = await readFile(root + "/" + path, "utf8")
      if (!checksum || createHash("sha256").update(text).digest("hex") !== checksum)
        throw Error("Unverified offline source " + path)
      return { path, text }
    }
    const url = "https://raw.githubusercontent.com/" + repository + "/" + manifest.sha + "/" + path
    const response = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(60000) })
    if (!response.ok) throw Error("Could not load " + path)
    const text = await response.text()
    if (checksum && createHash("sha256").update(text).digest("hex") !== checksum)
      throw Error("Unexpected source content for " + path)
    return { path, text }
  }),
)
const data = cleanEvidence(snapshot.parse({ sha: manifest.sha, files, total: manifest.tracked, history: "" }))
const shots = scenes.map(({ path, ...s }) => {
  const item = sourceOnly({ ...s, file: data.files.findIndex((f) => f.path === path) })
  if (item.narration !== s.narration) console.log("Removed unsupported observation from", path, s.line)
  const p = item.production!
  return { ...item, production: { ...p, story: { ...p.story, image: p.story.question } } }
})
validateShots(shots, data)
storyboard(shots.map((s) => ({ ...s, direction: s.production.direction }))).parse({
  tracks: shots.map((s) => s.production.cuts),
})
const id = await render(data, shots, console.log, AbortSignal.timeout(3600000), repository, 300)
const out = storage + "/" + id
const result = JSON.parse(await readFile(out + ".json", "utf8"))
if (Math.abs(result.at(-1).end - 300) > 1 / 30) throw Error("Reading is outside the five-minute tempo window")
await mkdir(storage + "/replay", { recursive: true })
for (const ext of ["mp4", "jpg", "json", "vtt", "txt"])
  await copyFile(out + "." + ext, storage + "/replay/Kubernetes." + ext)
console.log("Saved .films/replay/Kubernetes.mp4")
