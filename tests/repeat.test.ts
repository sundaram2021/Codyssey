import { expect, test } from "bun:test"
import { sameRevision } from "../lib/freshness"
import { previousFilm } from "../components/repeat"

const sha = "a".repeat(40)
const url = "/api/film/" + crypto.randomUUID()
const entry = { repository: "golang/go", sha }
const film = { tool: "Codyssey", detail: "golang/go", state: "ready" as const, url }
const turn = { input: "Explain this repo", events: [film] }
const signal = new AbortController().signal
function respond(status: number, body: string | null = null) {
  return Object.assign(async () => new Response(body, { status }), { preconnect: fetch.preconnect })
}
test("repeat checks the current GitHub SHA and fails closed for changed, missing and unreachable commits", async () => {
  expect(await sameRevision([entry], signal, respond(200, sha))).toBe(true)
  expect(await sameRevision([entry], signal, respond(200, "b".repeat(40)))).toBe(false)
  expect(await sameRevision([entry], signal, respond(403))).toBe(false)
  expect(await sameRevision([{ ...entry, repository: "user/.." }], signal, respond(200, sha))).toBe(false)
  expect(await sameRevision([], signal, respond(200, sha))).toBe(false)
})
test("repeat reopens only an exact, complete, available turn in this conversation", async () => {
  expect((await previousFilm([turn], turn.input, respond(204)))?.at(-1)).toEqual(film)
  expect(await previousFilm([turn], "Different input", respond(204))).toBeUndefined()
  expect(await previousFilm([turn], turn.input, respond(409))).toBeUndefined()
  expect(await previousFilm([], turn.input, respond(204))).toBeUndefined()
  expect(await previousFilm([{ ...turn, events: [] }], turn.input, respond(204))).toBeUndefined()
})
