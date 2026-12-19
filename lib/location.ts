import { z } from "zod"

// Only the default branch or its current SHA is supported. Nothing in a link
// becomes a Git option. The sandbox verifies the ref against its shallow clone.
export const location = z
  .strictObject({
    ref: z.string().regex(/^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,99}$/),
    kind: z.enum(["tree", "blob"]),
    path: z
      .string()
      .max(150)
      .regex(/^[a-zA-Z0-9_][a-zA-Z0-9_.-]*(\/[a-zA-Z0-9_.-]+)*$/),
    start: z.int().positive().max(1000000).optional(),
    end: z.int().positive().max(1000000).optional(),
  })
  .refine(({ path, ref, kind, start, end }) => {
    if (path.includes("..") || ref.includes("..") || path.split("/").includes(".")) return false
    if (kind === "tree" && (start || end)) return false
    return !end || (!!start && end >= start)
  })
export type Focus = z.infer<typeof location>
export function focusOf(tail: string) {
  const m = tail.match(/^\/(blob|tree)\/([\w.-]+)\/([\w.-]+(?:\/[\w.-]+)*)\/?(?:#L([1-9]\d*)(?:-L([1-9]\d*))?)?$/)
  if (!m) return
  const [, kind, ref, path, a, b] = m
  return location.safeParse({ kind, ref, path, start: a ? Number(a) : undefined, end: b ? Number(b) : undefined }).data
}
