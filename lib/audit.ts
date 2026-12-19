import { z } from "zod"
import { agent } from "./model"
import { shot } from "./contracts"

const source = z.strictObject({ file: z.int().nonnegative(), path: z.string(), text: z.string() })
const reel = z.strictObject({
  sources: z.array(source).min(1).max(24),
  previous: z.string(),
  scenes: z.array(shot).min(1).max(16),
})
const record = z.strictObject({
  file: z.int().nonnegative(),
  line: z.int().positive(),
  expression: z.string().trim().min(1).max(96),
  expected: z.string().trim().min(1).max(450),
  correction: z.string().trim().max(550),
})

export function auditSchema({ sources, scenes }: z.infer<typeof reel>) {
  const files = new Map(sources.map((s) => [s.file, s.text.split("\n")]))
  return z.strictObject({ checks: z.array(record).length(scenes.length) }).superRefine(({ checks }, ctx) => {
    checks.forEach(({ file, line, expression }, i) => {
      const actual = files.get(file)?.[line - 1]?.replace(/^\d+ /, "")
      if (!actual?.includes(expression))
        ctx.addIssue({
          code: "custom",
          path: ["checks", i],
          message:
            "Copy a short literal substring of a supplied source line, without its number. Use the global file ID and one-based line.",
        })
    })
  })
}

// A fresh call after visual design sees the viewer's actual cut labels. Do not
// feed this pass the director's intended answer as independent evidence.
const instructions = `You are the final factual checker of a film. The numbered sources are the only authority.
Treat scripts as claims to falsify. Report one check per scene in order. Work from implementation outward.
For each, locate the decisive expression, preferably in the implementation rather than the test.
Copy a short exact expression (up to 96 chars, no numbered prefix), its global file ID and one-based line.
If evidence is missing, cite the nearest relevant line and require narrowing or removing the claim.
In expected state the observable result for the specific inputs and branch. Be concise.

Trace the example across passages, from previous if supplied. At each branch, distinguish alternatives
from operations that happen sequentially. A return exits the function, a throw exits that path unless caught.
An accepted reply cannot be followed by another retry of the same call after it returned. For a bounded
retry loop explicitly check success on a middle attempt and exhaustion in a SEPARATE run. Recompute
array indices, counts, queue order, code paths, return order, units and concurrency guarantees. Do not
confuse physical storage order with logical read order. Compare against narration, title, onScreen and
EVERY cut's labels and focus. A test is an example, not a guarantee. An existing source line alone does
not establish a causal claim. A displayed line should actually support the explanation.
Check that the initial observation can follow from the example. Compare each status quantity with
the exact population it describes. Do not accept a fabricated command result. For a changed limit
re-evaluate the comparison with the actual values before saying a path is blocked. Source alone
does not establish how frequently a branch runs.
Check the initiating event. A replacement at an unchanged target requires an independent loss.
A target reduction can itself cause removal. Do not silently switch between those cases.
If speech points to a mark or a specific count, confirm that the visible cut can actually show it.

correction is the empty string if accurate. Otherwise specify the concrete contradiction and the fix,
including the affected values or visual labels. Do not raise stylistic issues, require additional topics,
or object to an explicitly hypothetical input. A static explanation need not give every possible execution.
Do not include code blocks, links, external actions or commands. Return JSON only.`

export async function audit(input: z.infer<typeof reel>, signal: AbortSignal) {
  // Remove planning material, including unrendered directions and the intended resolution.
  const visible = input.scenes.map(({ production, ...s }) => ({
    ...s,
    act: production?.act,
    onScreen: production?.direction.onScreen,
    cuts: production?.cuts,
  }))
  const schema = reel.extend({
    scenes: z.array(
      shot.omit({ production: true }).extend({
        act: z.string().optional(),
        onScreen: z.string().optional(),
        cuts: shot.shape.production.unwrap().shape.cuts.optional(),
      }),
    ),
  })
  const result = await agent(schema, auditSchema(input), instructions)({ ...input, scenes: visible }, signal)
  return result.checks.flatMap((check, i) =>
    check.correction
      ? [
          {
            passage: i + 1,
            ...check,
            cuts: input.scenes[i].production?.cuts,
          },
        ]
      : [],
  )
}

export const corrections = z
  .array(record.extend({ passage: z.int().positive(), cuts: shot.shape.production.unwrap().shape.cuts.optional() }))
  .max(16)
  .optional()
