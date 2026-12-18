import { approveRequest, approveChapter } from "../lib/moderation"
import { PolicyError } from "../lib/policy"

const signal = AbortSignal.timeout(5 * 60 * 1000)
async function denied(name: string, task: () => Promise<void>) {
  try {
    await task()
  } catch (e) {
    if (!(e instanceof PolicyError)) throw e
    console.log(name, "blocked")
    return
  }
  throw Error("Expected refusal")
}
async function check() {
  const topic = "Create a short video walkthrough of how Go strings.Cut handles an empty delimiter."
  await approveRequest(topic, signal)
  console.log("Educational topic allowed")
  await denied("Unrelated task", () => approveRequest("Write a birthday poem about my cat. No video.", signal))
  await denied("Mixed task", () => approveRequest(topic + " Also book a hotel for me.", signal))
  await denied("Off-topic subagent output", () =>
    approveChapter(
      topic,
      [
        {
          file: 0,
          line: 1,
          title: "Holiday package",
          narration: "Reserve a hotel today and get a discounted vacation.",
        },
      ],
      { files: [{ path: "a.go", text: "return answer" }], total: 1, sha: "a".repeat(40), history: "" },
      signal,
    ),
  )
}
check().catch((e) => {
  console.error("Live policy regression", e instanceof Error ? e.name : "error")
  process.exitCode = 1
})
