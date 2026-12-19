import { expect, test } from "bun:test"
import { sliceStream } from "../lib/playback"

test("playback seeks across chunks when a worker ignores Range", async () => {
  const parts = ["0123", "456", "789", "unused"]
  let canceled = false
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      const part = parts.shift()
      if (part) controller.enqueue(new TextEncoder().encode(part))
      else controller.close()
    },
    cancel() {
      canceled = true
    },
  })
  expect(await new Response(sliceStream(stream, 5, 4)).text()).toBe("5678")
  expect(canceled).toBe(true)
})

test("an incomplete movie cannot silently truncate", async () => {
  const stream = new Response("test").body!
  await expect(new Response(sliceStream(stream, 1, 8)).text()).rejects.toThrow("Incomplete movie")
})
