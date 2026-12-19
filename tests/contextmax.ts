import { mkdirSync, readFileSync, writeFileSync, appendFileSync, copyFileSync } from "node:fs"
import { compare, question } from "./benchmark"
import { collect } from "../lib/collect"
import { direct } from "../lib/direct"
import { render, storage } from "../lib/render"
import { measure, type Reading } from "../lib/usage"
import { snapshot, type Log } from "../lib/contracts"
import { approveRequest } from "../lib/moderation"
import { evidence } from "../lib/evidence"
import { trace } from "../lib/trace"
const repo = "kubernetes/kubernetes"
const topic =
  question + " Kubernetes deployment replicaset rolling controller pod terminating deletionTimestamp available replicas"
const signal = AbortSignal.timeout(100 * 60 * 1000)
const log: Log = (role, detail, state) => console.log(role, state ?? "started", detail.split(" · ")[0].slice(0, 90))
mkdirSync("study", { recursive: true })
mkdirSync(".films", { recursive: true })
try {
  if (process.argv[2] === "study" || process.argv[2] === "walkthrough") {
    const roots = [
      "pkg/controller",
      "pkg/apis/apps",
      "test/integration/deployment",
      "test/integration/replicaset",
      "staging/src/k8s.io/api/apps",
    ]
    const data = await collect(repo, log, roots, signal, topic, undefined, "1218fe6f204864a91b1ab0f6bf2bc542d9365518")
    writeFileSync(".films/snapshot.json", JSON.stringify(data))
    writeFileSync(
      "study/manifest.json",
      JSON.stringify(
        {
          roots,
          sha: data.sha,
          tracked: data.total,
          eligible: data.eligible,
          files: data.files.map(({ path, text }, file) => ({ file, path, bytes: Buffer.byteLength(text) })),
        },
        null,
        2,
      ),
    )
    const map = process.argv[2] === "study" ? await compare(data, signal) : undefined
    if (map)
      writeFileSync(".films/map.json", JSON.stringify({ result: map.result, ids: map.sources.map((s) => s.file) }))
  }
  if (process.argv[2] !== "study") {
    const data = snapshot.parse(JSON.parse(readFileSync(".films/snapshot.json", "utf8")))
    const request =
      "Why can a Deployment with 10 replicas and maxSurge 2 show 13 Pods during a normal rolling update? Walk me through the Kubernetes code in five minutes. What if the timing changes?"
    await approveRequest(request, signal)
    const raw =
      process.argv[2] === "walkthrough"
        ? undefined
        : await Bun.file(".films/map.json")
            .json()
            .catch(() => null)
    const map = raw
      ? { result: trace.parse(raw.result), sources: evidence(data, new Set()).filter((s) => raw.ids.includes(s.file)) }
      : undefined
    const calls: Reading[] = []
    const shots = await measure(
      (r) => {
        calls.push(r)
        writeFileSync("study/film-calls.json", JSON.stringify(calls))
      },
      () =>
        direct(
          data,
          request,
          log,
          signal,
          repo,
          async (revision, part) => {
            appendFileSync("study/approved.jsonl", JSON.stringify({ revision, shots: part }) + "\n")
          },
          map,
        ),
    )
    const id = await render(data, shots, log, signal, repo, 300)
    for (const ext of ["mp4", "txt", "json", "vtt", "jpg"])
      copyFileSync(storage + "/" + id + "." + ext, "Kubernetes." + ext)
  }
} catch (e) {
  console.error(
    e instanceof Error &&
      /^(SubQ|Unresolved factual|Video encoder|Film exceeds|Could not read|No readable|Invalid film)/.test(e.message)
      ? e.message
      : e instanceof Error
        ? e.name
        : "Failed",
  )
  process.exitCode = 1
}
