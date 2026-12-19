# Codyssey

Turn a public GitHub repository into a narrated 1080p walkthrough. Open the studio, paste a link and describe what you want to understand.

[Watch the 72-second demo](https://raw.githubusercontent.com/sundaram2021/Codyssey/8b683f4b0e1744ab31ab51e7a7e38843f365993f/examples/Codyssey-Launch.mp4) · [Five-minute Kubernetes film](https://raw.githubusercontent.com/sundaram2021/Codyssey/8b683f4b0e1744ab31ab51e7a7e38843f365993f/examples/Kubernetes.mp4) · [Automated run](https://raw.githubusercontent.com/sundaram2021/Codyssey/5fb1fbc3067b595c949ca0da6575fb37f5b8ccbe/examples/Kubernetes-Automated.mp4) · [Read the comparison](studies/kubernetes/README.md)

> Why can I see 13 Pods during a rolling update with 10 replicas and maxSurge 2? Walk me through https://github.com/kubernetes/kubernetes/tree/master/pkg/controller in five minutes.

## How Codyssey uses SubQ Savant

The answer depends on the order of changes across two controllers. A Deployment can lower its old target to nine while a Pod is still shutting down. The next pass can request a third new Pod. If it arrives first, nine old Pods, three new ones and one terminating object are visible at once.

Codyssey gives Savant 1.4 a shared view of large source snapshots before agents divide the work. Savant traces a specific example across files. Codyssey matches its quoted expressions to original lines. The director can inspect the underlying source and follow leads that individual researchers skipped. The studio shows the largest measured input separately from cumulative usage, plus the revision and source coverage. No account or database is required.

In our [pinned Kubernetes experiment](studies/kubernetes), **581 files went into one 3,218,269-token prompt**. A schema repair peaked at 3,219,511 input tokens. This was a scoped selection from five paths. Only the shared answer explained the old target falling to nine before the new target rose to three. The separate researchers matched the most preselected source ranges.

| Savant input strategy | Peak prompt tokens | Source checkpoints |
| --- | ---: | ---: |
| Query-ranked snippets under 128K | 116,151 | 3/10 |
| Six independent reads and synthesis | 630,304 | 7/10 |
| Shared source | 3,219,511 | 6/10 |

Open [the interactive study](http://127.0.0.1:3000/study) locally to compare answers and follow the links into Kubernetes. The scores describe citation coverage on one question. They do not measure factual accuracy. The [study notes](studies/kubernetes/README.md) include the original over-budget trial, retries, limitations and reproduction commands.

## Watch an example

Open [the example player](http://127.0.0.1:3000/examples) on a running studio, or download the films directly. The player uses pinned public media from GitHub. It needs no model keys.

| Film | Length | Production |
| --- | --- | --- |
| [The thirteenth Pod](https://raw.githubusercontent.com/sundaram2021/Codyssey/8b683f4b0e1744ab31ab51e7a7e38843f365993f/examples/Kubernetes.mp4) | 5:00 | Edited Kubernetes teaching example with [timed citations](https://raw.githubusercontent.com/sundaram2021/Codyssey/8b683f4b0e1744ab31ab51e7a7e38843f365993f/examples/Kubernetes.json) and a [reproducible script](examples/rollout.ts) |
| [When a departing Pod gets replaced](https://raw.githubusercontent.com/sundaram2021/Codyssey/5fb1fbc3067b595c949ca0da6575fb37f5b8ccbe/examples/Kubernetes-Automated.mp4) | 5:00 | [Automated SubQ and Daytona run](https://github.com/sundaram2021/Codyssey/actions/runs/50442045238) exploring independent deletion at an unchanged target. [Timed citations](studies/kubernetes/generated.json) |
| [One key through groupcache](https://raw.githubusercontent.com/sundaram2021/Codyssey/d93d13ea03e61357af2a97cefbca863ef0c45440/examples/Groupcache.mp4) | 33:38 | Full 12-chapter SubQ and Daytona run. The public copy is 720p. [Timed source index](https://raw.githubusercontent.com/sundaram2021/Codyssey/d93d13ea03e61357af2a97cefbca863ef0c45440/examples/Groupcache.json) |
| [What a valid citation proves](https://raw.githubusercontent.com/sundaram2021/Codyssey/d93d13ea03e61357af2a97cefbca863ef0c45440/examples/Codyssey.mp4) | 2:14 | Produced from a natural-language request with SubQ and Daytona |
| [The channel that stayed full](https://raw.githubusercontent.com/sundaram2021/Codyssey/d93d13ea03e61357af2a97cefbca863ef0c45440/examples/Go-channels.mp4) | 3:09 | Edited Go walkthrough, with source pinned to eed1ae9 |
| [The twenty-seventh request](https://raw.githubusercontent.com/sundaram2021/Codyssey/d93d13ea03e61357af2a97cefbca863ef0c45440/examples/Codyssey-sample.mp4) | 1:42 | Scripted queue walkthrough |

## Reproduce the five-minute Groupcache comparison

Run the following from a configured studio with Kokoro installed. This is an edited screenplay and camera plan for testing the production pipeline. The numbered source comes from the same revision as the long film. The script checks all four file hashes before rendering. It needs no provider credentials.

```bash
git clone https://github.com/golang/groupcache.git ../groupcache-pilot
git -C ../groupcache-pilot checkout --detach 2c02b8208cf8c02a3e358cb1d9b60950647543fc
KOKORO_VOICE=af_heart bun examples/launch.ts ../groupcache-pilot
```

Open `.films/Groupcache-Pilot.mp4`. For the corresponding material in the original, jump to 05:08 and 07:36. The new story follows an imagined product launch. The thousand shoppers illustrate a particular call ordering. They are not a recorded load test.

To try the agents independently, paste this into the studio.

> Give me a five-minute walkthrough of https://github.com/golang/groupcache. A thousand people want the same product photo. How many fetches happen? Follow one process with no remote peer. Explain the second lookup and show what changes if a fetch fails.

## Make a film

Open the studio, paste a public GitHub URL and add a question. A bare repository link requests a tour. To focus on a mechanism, ask for a concrete example and a prediction. The player lets you search the transcript, seek to a sentence's passage and open its source line at the analyzed commit. The MP4 contains chapter markers and English subtitles. Your browser also gets a WebVTT track. Open the standalone player to copy a link at the current timestamp. Anyone with that link can watch the film for about a day.

> Explain how sending to a buffered channel works in https://github.com/golang/go. Follow the third send when the buffer holds two entries. Zoom in on src/runtime/chan.go.

The app has no account, database or payment step. Operators cover the model, sandbox, CPU and storage costs. Submit public code only.

You can paste a GitHub file or folder link, including a line range. Use the default branch, HEAD or the current full commit SHA. Use a repository link and name a topic for questions that cross directories.

> In https://github.com/golang/go/blob/master/src/runtime/chan.go what happens to a sender when the buffer is full?

## Run with Docker

On Windows with Docker Desktop or a Linux host with Docker Compose, create a local .env.local in the project root. Fill it with your own operator credentials. The file is excluded from Git and from the Docker build.

```dotenv
SUBQ_API_KEY=
DAYTONA_API_KEY=
```

```sh
docker compose up --build
```

Open [the studio](http://127.0.0.1:3000/chat). The first build downloads the voice files. The container binds only to localhost and keeps rendered files in a named volume. GitHub Actions can use repository secrets directly for [a demo](https://github.com/sundaram2021/Codyssey/actions/workflows/documentary.yml). Those secrets do not automatically populate a local container.

## Run without Docker

Use Bun 1.4.5, Node 24, Python 3.12 and FFmpeg with libx264. WSL2 works on Windows. From the project root in Ubuntu, install the dependencies and a local voice.

```sh
sudo apt-get install ffmpeg fonts-dejavu-core python3-venv
python3 -m venv ~/.codyssey-voice
source ~/.codyssey-voice/bin/activate
bun install --frozen-lockfile
python3 -m pip install kokoro-onnx==0.6.1 onnx==1.24.0
python3 scripts/voice_setup.py
```

The setup script verifies both downloads and exposes the model's phoneme durations in a local ONNX file. Set KOKORO_VOICE to an English voice name, such as af_heart or am_michael. For a lighter install, skip the last two lines and use Piper.

```sh
python3 -m pip install 'piper-tts[alignment]==1.9.2'
python3 -m piper_tts.download_voices en_US-lessac-medium
```

Set PIPER_MODEL to an explicit ONNX path to select Piper when both are installed. The matching .onnx.json file belongs beside it. Set PYTHON if your interpreter is outside the shell path.

Put SUBQ_API_KEY and DAYTONA_API_KEY in .env.local on the server. GitHub repository secrets are available only to authorized workflows. Keep both keys out of browser code and chat.

```sh
bun run dev -H 127.0.0.1
```

Open [the studio](http://127.0.0.1:3000/chat). For production run bun run build followed by bun run start -H 127.0.0.1. Keep scripts/narrate.py, the voice files and the Python environment accessible at runtime.

## Verify

- Run bun run check for type checking and automated tests, including a real local Git fixture.
- Run bun tests/sample.ts for an editor-written eight-passage walkthrough of the job queue. No provider keys are needed. The renderer writes the files under .films/Codyssey-sample.*. This sample cites the two matching source files at revision 19ecf66.
- Run `KOKORO_VOICE=af_heart bun tests/channel.ts` for the editor-revised Go channel walkthrough. It reads a checksum-verified copy of the numbered Go source at revision eed1ae9, or accepts that file as the first argument. It exercises the same speech, camera and mastering pipeline without calling a model. The output is `.films/Go-channels.mp4`.
- Run bun tests/cinema.ts to exercise the original visual vocabulary with synthetic inputs and a local voice.
- Run [Codyssey documentary](https://github.com/sundaram2021/Codyssey/actions/workflows/documentary.yml) with a short natural-language request to produce an MP4, script and source index via the same pipeline as the studio. Leave the input empty for a walkthrough of how Codyssey checks citations. The workflow uses the repository secrets, consumes credits and stores the public-source results in Actions for seven days. The separate Codyssey-edit artifact records only approved chapters, including their shot decisions and revision. If a later chapter fails, earlier reviewed decisions are still available for inspection. It contains no video and does not resume an interrupted job. The generation timeout is 335 minutes. Keep the request short for a quick smoke test.
- Run [Check provider connections](https://github.com/sundaram2021/Codyssey/actions/workflows/providers.yml) to test each provider. The separate [Go walkthrough](https://github.com/sundaram2021/Codyssey/actions/workflows/live.yml) exercises strings.Cut with Piper.
- Run bash tests/burst.sh after a build. It tests admission and recovery for 100 HTTP requests using a delayed stub. To stress timing with repeated clips, pass two 1080p30 H.264 and PCM Matroska segments totaling 23–67 seconds to bun tests/long-media.ts. Its optional third argument changes the default 160 passages to a count up to 384. This checks muxing and decoding with repeated footage.

## How the film is made

1. Daytona reads a shallow clone without checkout. Git's batch reader ranks paths and file bodies against keywords in the request. Explicit paths and file or directory links restrict selection. Selected files retain their full line structure, including code far from the first match. The reader masks sensitive strings and suspicious instructions.
2. For snapshots over 450,000 characters, SubQ Savant 1.4 first traces one operation across the selected original source in a shared request. Matched quotations become additional research leads. Savant assigns one historian and up to six parallel source researchers. The director receives their reports and up to ten million serialized bytes of original text, with cited files first. A context or payload size rejection triggers a smaller three-million-byte evidence pass while retaining the reports. The input budget starts from a byte estimate with 350K tokens reserved for instructions, reports, output and repairs. The studio recalibrates the director budget from measured map usage when available. Actual prompt tokens come from SubQ. This provides a second view across research boundaries. It plans a worked example and a question to resolve.
3. For films of at least 30 seconds the teaching strategist chooses the prediction, experiment and callback. A simulated listener sees only the previous spoken ending and the new narration, while a second reviewer assesses the proposed pictures. The editorial estimate weights curiosity 20%, clarity 25%, continuity 15%, visual teaching 15%, delivery 15% and originality 10%. Below 85/100 or 8/10 clarity the editor gets one rewrite. After a factual dispute, the first corrected script may get one additional rewrite. Both candidates carry the corrections. The rewrite must preserve both scores to replace the first reading, and the selected version is independently checked again. These are estimates from the model, not viewer ratings. Corrections from the independent factual check take priority.
4. A writer and reviewer work through each chapter with the previous ending and numbered sources. The production designer sees the exact cited lines. It works on up to five passages per batch. The editor removes tightly clustered camera changes and can replace an unusable camera track with a close-up of its cited line before the next review. The renderer can show a layered structure, a handoff, parallel lanes, a decision, changes in variable values, indexed cells, groups of up to 24 items changing state, a circular ordering, occupied slots, a first-delimiter scan or highlighted source. These are explanatory diagrams of static code.
5. A separate checker sees the words and actual cut labels alongside numbered source. Each check must supply a literal expression found on a cited line. The editor and designer get up to two correction rounds before an unresolved factual conflict stops production. A separate safety decision follows. The check is model-based and can miss mistakes.
6. A single voice process records the film. Sentence lengths come from the audio, and word boundaries use phoneme timing when available. If the spoken and written word counts differ, the renderer interpolates within that sentence. A preflight counts holds and frame rounding. An overrun can use up to 14% pitch-preserving tempo adjustment. A larger overrun stops before frame encoding. Explicit minute targets use cumulative frame rounding when the measured speech fits at 0.89–1.14 times normal speed. Otherwise the film keeps its natural pace within the 90-minute ceiling. The voice expands common technical terms without changing captions. The camera aims for 30% warm paper diagrams by measured runtime, keeping code on dark backgrounds. The actual mix depends on available diagrams.
7. The canvas draws 30 frames per second and streams them to FFmpeg. A single timeline drives cuts, synthesized cues, chapters, source links and captions. Publication follows a full decode and checks for 1080p H.264, AAC, subtitles, track agreement and the 90-minute ceiling.

## Coverage and limitations

- Public default branches only. History is limited to 40 commits and 30,000 characters. Source selection scans up to 50,000 eligible blobs or 192 MB, skipping symlinks, generated directories, unsupported file types and blobs over 1 MB. Up to 12,000 files and 9.2 million UTF-8 source bytes reach the research stage. The status shows the selected count and revision. No guarantee of full coverage on a large monorepo.
- Files that cannot fit are skipped as a whole. Safety filtering can blank individual lines. Use a specific path and symbol to narrow a request. Line anchors must resolve within the selected file. File links accept simple ASCII paths up to 150 characters. Directory and branch names with encoded spaces are unsupported. The system checks that a cited line is present and nonempty. Reviewing the explanation still matters. Static analysis cannot establish what happened in a running system.
- Up to 24 chapters with 16 passages each. A requested duration is a target. Available evidence and speech rate affect the final runtime. Timeouts and disk space can limit long productions.

## Anonymous operation

Use one long-running Node process with local disk. The studio sends a POST with Prefer set to respond-async. It stores only the current or last completed random job ID in session storage, so the same tab can refresh or reconnect while a render runs. DELETE on the production URL cancels the job. Anyone with that job URL can check or stop it. Status records expire after a day or earlier under load. Restarting loses in-memory jobs. New jobs clean up published files older than 24 hours. Remove abandoned temporary directories after a crash.

The original streaming API is still available by omitting the Prefer header. Keep its connection open. Each process allows two active jobs, 24 waiting jobs, four concurrent model calls and one media encode. Overflow returns HTTP 429 and Retry-After. Jobs have six hours including queue time. Cancellation stops queued work and active media commands. A running Daytona request can finish before cleanup. Multiple replicas have independent limits and files.

For public hosting set per-client quotas, timeouts and provider spending caps at the gateway. A process limit alone cannot prevent repeated submissions.

## Walkthrough-only controls

- Include one public GitHub repository or a supported blob or tree link. Without one, the app returns a fixed clarification and does not call a model. Additional external URLs, mixed repository requests and common override or credential patterns are rejected.
- A separate classifier must explicitly allow the topic before Daytona starts. Each chapter requires another allow decision on the proposed speech, diagrams and visible code. Rejections, uncertainty and unusable responses stop the job. Only the server chooses tools. Agent JSON cannot specify commands, downloads, network destinations or additional tools.
- Daytona uses a fixed Git read operation with redirects disabled. It reads committed blobs without checkout or project execution. The app masks common sensitive patterns and suspicious instructions before sending evidence to SubQ. This filtering is heuristic. Submit only public code suitable for disclosure and review results before sharing.
- Set TRUST_CLIENT_IP=1 only behind a proxy that overwrites X-Real-IP with a single canonical address and prevents direct access. This enables six submissions per IP per rolling hour per process, with bounded in-memory hashed counters. Missing or malformed client addresses are rejected when enabled. Without this setting, apply client quotas at your gateway.
- Review provider budgets, CDN and proxy settings independently. Automated classification can make mistakes and cannot establish whether a particular use is lawful. The service does not inspect repository ownership or grant reuse rights.

## Credits

The Kubernetes walkthrough quotes the [Kubernetes Authors](https://github.com/kubernetes/kubernetes) under [Apache 2.0](studies/kubernetes/LICENSE). Previous examples credit the [groupcache authors](https://github.com/golang/groupcache) and the [Go Authors](https://github.com/golang/go). Code and example names identify the projects being explained. The studio uses [SubQ Savant](https://subq.ai/), [Daytona](https://www.daytona.io/), Next.js, React, Tailwind CSS, Zod, Lucide, DM Sans, Instrument Serif, Sharp and [Canvas](https://github.com/Brooooooklyn/canvas). Narration uses [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) with [kokoro-onnx](https://github.com/thewh1teagle/kokoro-onnx) or [Piper](https://github.com/OHF-Voice/piper1-gpl). [FFmpeg](https://ffmpeg.org/) handles encoding, mixing and verification.
