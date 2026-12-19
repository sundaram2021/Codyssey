import { test, expect } from "bun:test"
import { question, rubric } from "./benchmark"
import shared from "../studies/kubernetes/shared.json"
import partitions from "../studies/kubernetes/partitions.json"
import retrieval from "../studies/kubernetes/retrieval128.json"
import original from "../studies/kubernetes/retrieval.json"
import manifest from "../studies/kubernetes/manifest.json"

test("the published study compares the same question, snapshot and source checkpoints", () => {
  for (const r of [shared, partitions, retrieval, original]) {
    expect(r.question).toBe(question)
    expect(r.sha).toBe(manifest.sha)
    expect(r.selected).toBe(manifest.files.length)
    expect(r.rubric).toEqual(rubric)
    for (const hit of r.verified) {
      expect(manifest.files[hit.file].path).toBe(hit.path)
      expect(hit.line).toBeGreaterThan(0)
    }
    const matched = rubric.filter(([, path, a, b]) =>
      r.verified.some((v) => v.path === "pkg/controller/" + path && v.line >= a && v.line <= b),
    )
    expect(matched.map(([key]) => key)).toEqual(r.matches)
  }
})

test("measured per-request sizes support the study labels and exclude the overrun", () => {
  expect(original.calls.some((c) => c.input > 128000)).toBe(true)
  expect(retrieval.calls.length).toBeGreaterThan(0)
  expect(retrieval.calls.every((c) => c.input > 0 && c.input <= 128000)).toBe(true)
  expect(shared.calls[0].input).toBe(3218269)
  expect(Math.max(...shared.calls.map((c) => c.input))).toBe(3219511)
  expect(shared.supplied).toBe(581)
  expect([retrieval, shared, partitions].map((r) => r.matches.length)).toEqual([3, 6, 7])
})

test("the Docker build context includes all three reports used in the studio", async () => {
  const patterns = (await Bun.file(".dockerignore").text()).trim().split(/\r?\n/)
  for (const data of [shared, partitions, retrieval]) {
    expect(patterns).toContain("!studies/kubernetes/" + data.name + ".json")
  }
})

test("Kubernetes examples each cover five minutes at one pinned revision", async () => {
  const patterns = (await Bun.file(".dockerignore").text()).trim().split(/\r?\n/)
  for (const name of ["edited", "generated"]) {
    const path = "studies/kubernetes/" + name + ".json"
    expect(patterns).toContain("!" + path)
    const scenes = await Bun.file(path).json()
    let elapsed = 0
    for (const scene of scenes) {
      expect(scene.start).toBeCloseTo(elapsed, 2)
      expect(scene.sha).toBe(manifest.sha)
      expect(scene.repository).toBe("kubernetes/kubernetes")
      expect(scene.line).toBeGreaterThan(0)
      expect(manifest.files.some((file) => file.path === scene.path)).toBe(true)
      elapsed = scene.end
    }
    expect(elapsed).toBeCloseTo(300, 2)
  }
})
