import { z } from "zod"

const source = z.object({
  repository: z
    .string()
    .regex(/^[\w-]{1,39}\/[\w.-]{1,100}$/)
    .refine((repo) => !repo.split("/")[1]?.startsWith(".")),
  sha: z.string().regex(/^[a-f0-9]{40}$/),
})

// Only a completed film's stored index supplies the repository. A failed
// lookup, an expired link or a new default-branch commit requires a new job.
export async function sameRevision(index: unknown, signal: AbortSignal, get = fetch) {
  const first = source.safeParse(Array.isArray(index) ? index[0] : null)
  if (!first.success) return false
  const { repository, sha } = first.data
  try {
    const result = await get("https://api.github.com/repos/" + repository + "/commits/HEAD", {
      method: "GET",
      headers: { Accept: "application/vnd.github.sha", "User-Agent": "Codyssey" },
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(3500)]),
    })
    if (!result.ok) {
      await result.body?.cancel()
      return false
    }
    return (await result.text()).trim() === sha
  } catch {
    return false
  }
}
