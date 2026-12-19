import type { Sandbox } from "@daytonaio/sdk"

export async function wake(box: Sandbox) {
  if (box.state === "stopped") {
    // Poster, chapters and MP4 requests can race to wake the same worker.
    await box.start(45).catch(() => box.waitUntilStarted(45))
  } else if (box.state === "starting") await box.waitUntilStarted(45)
}

// Some toolbox versions ignore Range. Keep browser seeking functional without
// buffering the entire movie in a function or exposing a signed download URL.
export function sliceStream(source: ReadableStream<Uint8Array>, start: number, length: number) {
  const reader = source.getReader()
  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      while (length > 0) {
        const { done, value } = await reader.read()
        if (done) throw Error("Incomplete movie")
        if (start >= value.length) {
          start -= value.length
          continue
        }
        const chunk = value.subarray(start, start + length)
        controller.enqueue(chunk)
        length -= chunk.length
        start = 0
        if (length) return
      }
      controller.close()
      await reader.cancel()
    },
    cancel(reason) {
      return reader.cancel(reason)
    },
  })
}

export async function remoteBody(box: Sandbox, file: string, signal: AbortSignal, start: number, end: number) {
  const url = await box.downloadUrl(file, 300)
  const response = await fetch(url, {
    headers: { Range: "bytes=" + start + "-" + end, "Accept-Encoding": "identity" },
    cache: "no-store",
    signal,
  })
  if (!response.ok || !response.body) throw Error("Playback unavailable")
  if (response.status === 206) return response.body
  return sliceStream(response.body, start, end - start + 1)
}
