// A scenario is only useful if all of its preconditions can hold together.
// Apply these rules to the writer, the independent review and the final cuts.
export const precision = `
Read invariants near type definitions and in comments. Verify them against branch guards.
Check the initial state, every alternative and the replay for reachability. A hypothetical input
still has to be possible. If a branch requires a different initial state, name ALL changes.
Never combine a nonempty buffer with a waiting reader unless the implementation permits it.
Prefer continuing the SAME example and predicting its next two observable results rather than
postulating an unreachable state. Identify every starting value aloud before referring to its position.
Distinguish storing a pointer from copying the value. Separate a state transition from a later queue
operation. Locate the exact write that changes status. Do not credit a later enqueue with that change.
In narration use the participant's role and the action. Reserve implementation identifiers for visuals.
Do not speak function names, internal abbreviations or variable names just to demonstrate precision.
A short explanation should answer one puzzle. Repeat neither the setup nor a list of implementation details.
Keep physical positions distinct from logical order. Treat blocked, runnable and executing as separate states.`

export const forensic = `
Enforce reachability even for explicitly hypothetical inputs. Re-read invariants at the top of
each source. Reject a replay that leaves an incompatible earlier assumption in force. Reject a
waiting reader with buffered items when the invariant requires an empty reader queue. Trace
which exact line changes status versus which later line puts something on a queue. A pointer
to a value and a copy of the value are different. Check the full sentence for misattribution.
Check each displayed parameter, queue length and index against the state at that instant.
Give corrections only for factual problems, not style.`
