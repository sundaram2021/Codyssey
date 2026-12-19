import { expect, spyOn, test } from "bun:test"
import { Daytona, type Sandbox } from "@daytonaio/sdk"
import { filmId, progress } from "../lib/hosting"
import { randomUUID } from "node:crypto"

test("a previously stopped renderer cannot report a stale running phase forever", async () => {
  const previous = process.env.DAYTONA_API_KEY
  process.env.DAYTONA_API_KEY = "fixture"
  const id = randomUUID()
  const box = {
    state: "stopped",
    name: "codyssey-" + filmId(id),
    labels: { app: "codyssey-v1" },
    autoStopInterval: 10,
    start: async () => {},
    fs: { downloadFile: async () => Buffer.from("Preparing the narrator") },
  }
  const get = spyOn(Daytona.prototype, "get").mockResolvedValue(box as unknown as Sandbox)
  try {
    const result = await (await progress(id)).json()
    expect(result.at(-1).state).toBe("error")
  } finally {
    get.mockRestore()
    if (previous === undefined) delete process.env.DAYTONA_API_KEY
    else process.env.DAYTONA_API_KEY = previous
  }
})

import { workerRead, unavailable } from "../lib/workerRead"

test("a temporary Daytona gateway error does not terminate a production poll", async () => {
  const previous = process.env.DAYTONA_API_KEY
  process.env.DAYTONA_API_KEY = "fixture"
  const id = randomUUID()
  const box = {
    state: "started",
    name: "codyssey-" + filmId(id),
    labels: { app: "codyssey-v1" },
    fs: { downloadFile: async () => Buffer.from("Preparing the narrator") },
  }
  const get = spyOn(Daytona.prototype, "get")
    .mockRejectedValueOnce(Object.assign(new Error("gateway"), { statusCode: 502 }))
    .mockResolvedValue(box as unknown as Sandbox)
  try {
    const response = await progress(id)
    expect(response.status).toBe(200)
    expect((await response.json()).at(-1).state).toBe("started")
    expect(get).toHaveBeenCalledTimes(2)
  } finally {
    get.mockRestore()
    if (previous === undefined) delete process.env.DAYTONA_API_KEY
    else process.env.DAYTONA_API_KEY = previous
  }
})

test("outages return a bounded, retryable response while permanent errors propagate immediately", async () => {
  let calls = 0
  const read = async (statusCode: number) => {
    calls++
    throw Object.assign(new Error("internal provider details"), { statusCode })
  }
  const result = await workerRead(() => read(502)).catch(unavailable)
  expect(calls).toBe(3)
  expect(result.status).toBe(503)
  expect(result.headers.get("Retry-After")).toBe("4")
  expect(await result.text()).toBe("")
  await expect(workerRead(() => read(404)).catch(unavailable)).rejects.toMatchObject({ statusCode: 404 })
  expect(calls).toBe(4)
})
