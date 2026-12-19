# How a walkthrough is made

A question sets the scope. A concrete example carries the explanation through to the last scene. The [studio](../lib/jobs.ts) and [documentary workflow](../tests/documentary.ts) use the same production code.

## Read the repository

[Daytona](../lib/collect.ts) creates a temporary sandbox and reads a shallow Git clone without checking out or running the project. The [catalog](../lib/catalog.ts) ranks paths and file contents against the request. Explicit paths narrow the search. Filtering can blank sensitive or suspicious lines while preserving their original numbers.

| Limit | Budget |
| --- | --- |
| History | 40 commits, up to 30,000 characters |
| Files scanned | Up to 50,000 eligible blobs or 192 MB |
| Single file | 1 MB |
| Selected source | Up to 12,000 whole files and 9.2 MB of UTF-8 text |
| Chapters | Up to 24 with at most 16 passages each |

The studio accepts public default-branch repositories. Use a simple ASCII path up to 150 characters for file links. Encoded spaces in directory and branch names are unsupported. Symlinks, generated directories, unsupported file types and oversized files are skipped. A large repository can exceed the selection budget. The player shows what was selected and which revision was used.

## Follow one example across files

For snapshots over 450,000 characters, [SubQ Savant 1.4](../lib/trace.ts) reads a shared set of source files and proposes a worked answer. Codyssey locates its quotes in those files. If any source lead matches, the candidate answer goes to the researchers, director and writer as a hypothesis they can challenge. A literal quote cannot establish the whole claim.

A historian and up to six researchers check separate parts of the repository. The [director](../lib/direct.ts) receives their reports and original source, with cited files first. The director can use a file the researchers missed.

The [evidence budget](../lib/evidence.ts) starts at ten million serialized bytes. The studio uses measured map usage to estimate how much original text will fit while allowing 350,000 tokens for instructions, reports, repairs and output. An explicit size rejection triggers a smaller pass with all reports retained. The studio displays provider-reported peak input and cumulative usage separately. See the [Kubernetes comparison](../studies/kubernetes/README.md) for one measured example.

## Build and test the explanation

Films of at least 30 seconds get a teaching plan. A [focused request with a duration of 0.5 to 5 minutes](../lib/short.ts) uses one continuous script when its sources fit a single chapter. Explicit multi-part requests and wider tours can keep separate chapters. For chapters of at least 110 seconds a [rehearsal](../lib/experiment.ts) follows one participant through a sequence of changes. Each event names its cause, the new state and a line of code. The model then changes one condition to predict another outcome. The script, review and camera stages share the same experiment.

The writer gets numbered sources and the previous passage. A simulated listener hears the narration without seeing the screen. A separate reviewer evaluates the proposed pictures. Their [editorial estimate](../lib/storyroom.ts) weights clarity at 25%, curiosity at 20%, continuity, visual teaching and delivery at 15% each, and originality at 10%. These scores come from models.

A score below 85, clarity or continuity below 8, or visual teaching or originality below 7 can trigger a rewrite. The [editor](../lib/editor.ts) also flags a reused title or ten consecutive repeated words, including material from earlier chapters. A rewrite must preserve or improve the overall score, clarity, continuity and visual score without increasing the number of flagged passages. A short callback is fine.

## Match each scene to the code

The designer plans camera cues in batches of up to five passages. [Continuity checks](../lib/continuity.ts) preserve the order of disjoint groups, keep the same item in focus and replace invalid code highlights with the actual cited line. Camera cues use exact words from the narration. The renderer supports source close-ups, queues, rings, timelines and groups of up to 24 objects.

A [source-only check](../lib/claims.ts) flags common claims about numerical command output and how often a branch runs. New experiments send those claims back to the writer. The check is heuristic and can miss unsupported statements.

An [independent checker](../lib/audit.ts) compares the finished narration and cut labels against the numbered source. Each passage requires a literal match. The crew has two correction rounds before an unresolved dispute stops production. A separate safety decision follows. A walkthrough can illustrate a possible execution order. It cannot tell you what happened in a running cluster without runtime evidence.

## Render and verify

[Kokoro or Piper](../scripts/narrate.py) records the narration. The renderer uses measured speech and phoneme timing where available. When word counts differ, it interpolates within that sentence. Technical pronunciation changes do not alter subtitles.

An explicit duration is a target. The [scheduler](../lib/voice.ts) fits measured speech at 0.89–1.14 times normal speed when possible. For a shortfall within 4.5% of the target, [sentence timing](../lib/breath.ts) can add up to 180 ms between statements and 280 ms after a question before the tempo adjustment. Each added sample shifts subsequent word and camera timings together. Larger gaps keep a natural pace within the 90-minute cap. A film that cannot fit safely stops before encoding. Long jobs also depend on disk capacity and timeouts.

Before encoding, [the renderer](../lib/pacing.ts) merges adjacent identical pictures without changing speech. Numerical notes wait for the last cue. If a question has no later cue for the answer, the result note stays hidden. Captions split at questions and use measured word timings to balance line length and avoid flashing isolated words.

Small state values get separate count marks. In three-group diagrams, departing objects leave gaps so the remaining newcomers retain their numbers through the replay when the layout fits 24 slots. A single continuous lesson with at least four passages gets one MP4 chapter per passage.

The canvas draws 30 frames per second. Code stays dark, with warm backgrounds on roughly 30% of the timeline when the diagrams allow. The same clock drives the camera, captions, sound, chapters and source index. [FFmpeg](../lib/master.ts) produces H.264 video with AAC audio and subtitles. A full decode checks stream timing, 1080p resolution and duration before publication.
