import { test, expect } from "bun:test"
import { Cooldown } from "../lib/cooldown"

test("rate limits extend the shared pause and stagger the queue without slowing normal starts", () => {
  const gate = new Cooldown()
  expect(gate.take(100)).toBe(0)
  expect(gate.take(100)).toBe(0)
  expect(gate.limit(17000, 0, 100)).toBe(17000)
  gate.limit(0, 0, 200)
  expect(gate.take(1100)).toBe(16000)
  expect(gate.take(17100)).toBe(0)
  expect(gate.take(17100)).toBe(1500)
  expect(gate.limit(0, 3, 17500)).toBe(48000)
  expect(gate.take(18000)).toBe(47500)
  expect(gate.take(200000)).toBe(0)
  expect(gate.take(200000)).toBe(0)
})
test("an aborted worker doesn't wait for provider cooldown", async () => {
  const gate = new Cooldown()
  gate.limit(90000, 1)
  const controller = new AbortController()
  const wait = gate.enter(controller.signal)
  controller.abort()
  await expect(wait).rejects.toHaveProperty("name", "AbortError")
})
