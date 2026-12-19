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
