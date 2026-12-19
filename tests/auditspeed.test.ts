import { expect, spyOn, test } from "bun:test"
import { audit, auditSchema } from "../lib/audit"

const sources = [{ file: 73, path: "channel.go", text: "1 x = 42\n2 return x" }]
const previous = "The caller is waiting."
const scenes = Array.from({ length: 7 }, (_, i) => ({
  file: 73,
  line: 2,
  title: "Result " + (i + 1),
  narration: "The caller receives this result.",
}))
const reel = { sources, previous, scenes }
const record = { file: 73, line: 2, expression: "return x", expected: "42", correction: "" }

test("audit batches validate global sequence, literal source and exact count", () => {
  const schema = auditSchema(reel, [3, 4])
  const checks = [3, 4].map((passage) => ({ ...record, passage }))
  expect(schema.safeParse({ checks }).success).toBeTrue()
  expect(schema.safeParse({ checks: checks.slice(1) }).success).toBeFalse()
  expect(schema.safeParse({ checks: checks.toReversed() }).success).toBeFalse()
  expect(schema.safeParse({ checks: checks.map((c) => ({ ...c, expression: "return y" })) }).success).toBeFalse()
})

test("parallel checks retain surrounding scenes and sources and assemble out-of-order replies in global order", async () => {
  const requests: Array<typeof reel & { assigned: number[] }> = []
  let active = 0,
    peak = 0
  const mock = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (_url: unknown, init?: RequestInit) => {
        const input = JSON.parse(JSON.parse(String(init?.body)).messages[1].content)
        requests.push(input)
        peak = Math.max(peak, ++active)
        await Bun.sleep(input.assigned[0] === 1 ? 30 : 1)
        active--
        const checks = input.assigned.map((passage: number) => ({
          ...record,
          passage,
          correction: [2, 3, 7].includes(passage) ? "Narrow claim " + passage : "",
        }))
        return Response.json({ choices: [{ message: { content: JSON.stringify({ checks }) } }] })
      },
      { preconnect: fetch.preconnect },
    ),
  )
  try {
    const issues = await audit(reel, new AbortController().signal)
    expect(peak).toBe(3)
    expect(requests).toHaveLength(3)
    for (const request of requests) expect(request).toMatchObject(reel)
    expect(requests.flatMap((r) => r.assigned)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(issues.map((r) => [r.passage, r.correction])).toEqual([2, 3, 7].map((n) => [n, "Narrow claim " + n]))
  } finally {
    mock.mockRestore()
  }
})
