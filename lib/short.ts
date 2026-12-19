import { requestedLength } from "./voice"
import type { plan } from "./crew"
import type { z } from "zod"

type Plan = z.infer<typeof plan>

// A short, single question should have one continuous writer and one replay.
// Preserve requests for multiple chapters and wider tours.
export function shortTarget(message: string) {
  const seconds = requestedLength(message)
  if (!seconds || seconds > 300 || seconds < 30) return
  if (/\b(?:chapters|parts|sections|whole repo|full tour|overview|entire codebase)\b/i.test(message)) return
  return seconds
}

export function oneStory(p: Plan, seconds?: number): Plan {
  if (!seconds) return p
  const first = p.chapters[0]
  const last = p.chapters.at(-1)!
  const files = [...new Set(p.chapters.flatMap((c) => c.files))]
  // Never silently remove files to make a chapter fit the writer's context.
  if (files.length > 24) return p
  const chapter =
    p.chapters.length === 1
      ? { ...first, seconds }
      : {
          ...first,
          seconds,
          files,
          title: p.story.film,
          departure: last.departure,
          focus: p.story.question,
          writer:
            "Follow one continuous cause and effect sequence. Ask one opening question and resolve it once. " +
            p.story.resolution,
          reviewer:
            "Verify the triggering event, all transitions, and the one changed condition in the replay. " +
            last.reviewer.slice(0, 1200),
        }
  return { ...p, minutes: seconds / 60, chapters: [chapter] }
}
