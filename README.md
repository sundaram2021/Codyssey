# Codyssey

Turn a public GitHub repository into a narrated 1080p walkthrough. Open the studio, paste a link and describe what you want to understand.

> Walk me through https://github.com/sundaram2021/Codyssey as a new contributor. Trace one request from chat to the MP4 and show where an invalid source citation stops generation.

## Run locally

Use Bun 1.4.5, Node 24, Python 3.12, FFmpeg with libx264, ffprobe and DejaVu fonts. On Windows use WSL2. In an Ubuntu shell with Bun, Node and Python available, run the following from the repository root.

```sh
sudo apt-get install ffmpeg fonts-dejavu-core python3-venv
python3 -m venv ~/.codyssey-voice
source ~/.codyssey-voice/bin/activate
python3 -m pip install piper-tts==1.9.2
python3 -m piper.download_voices en_US-lessac-medium
bun install --frozen-lockfile
```

Put SUBQ_API_KEY and DAYTONA_API_KEY in .env.local on the server. GitHub Actions secrets apply to workflows only. Keep both keys out of browser code and chat. For a different Piper voice set PIPER_MODEL to its .onnx path and place the matching .onnx.json next to it. Set PYTHON if the interpreter is outside your shell path.

```sh
bun run dev -H 127.0.0.1
```

Open [the studio](http://127.0.0.1:3000/chat). For a production build use bun run build followed by bun run start -H 127.0.0.1 in the same environment.

## Verify

- Run bun run check for strict type checking, input handling, citation checks and the 200-line limit.
- Run bun tests/sample.ts for a five-scene local rendering test with a fixed script. The output is .films/Codyssey-sample.mp4. Use the sample revision 98b7ea7 for the matching source files.
- Run [Check provider connections](https://github.com/sundaram2021/Codyssey/actions/workflows/providers.yml) to test both secrets individually.
- Run [Render a live Codyssey walkthrough](https://github.com/sundaram2021/Codyssey/actions/workflows/live.yml) to generate a short walkthrough of strings.Cut from golang/go using the repository secrets. Download Go-strings-Cut-studio from the run artifacts within seven days. This consumes provider credits.

## How it works

The two App Router pages are Server Components. The studio client streams activity over a POST request. The server creates an ephemeral Daytona sandbox and reads Git objects without executing project scripts. The orchestrator runs a history investigation and one to six source investigations concurrently using SubQ Savant. The director sets a central question, opening image, recurring guide and resolution. Each act gets a time budget, an incoming state and a handoff. Writers see the film plan, previous narration and assigned source lines. Reviewers check the script before a production designer matches camera changes to spoken phrases. The designer can only return typed shot instructions.

Piper records narration. Sharp draws source and illustrated scenes. FFmpeg mixes the voice with synthesized cues and encodes the film. Download the timed script beside the MP4 for narration, visual direction, on-screen text, sound, source locations and cuts.

## Current limits

- Public GitHub default branches only. Up to 40 commits, 30,000 history characters, 2,000 selected files and roughly 8 million source characters. Individual excerpts stop at 40,000 characters. Unsupported formats and large blobs are skipped. The chat shows coverage.
- Static analysis can miss runtime behavior. Line validation checks existence, not semantic accuracy. Review claims before using a video for onboarding.
- Each passage has one to five cuts. The renderer interprets those cuts with eleven built-in views including a terminal, source excerpt, city, press, queue, shelves, ledger, branch, route, first-delimiter scanner and value close-up. Written direction guides selection. It cannot generate arbitrary scenes. Timing within a passage is estimated from narration text and recorded duration. The illustrations explain static source and do not record execution.
- Read [orchestration](lib/orchestrator.ts), [research, writing and review](lib/prompts.ts), and [typed agent contracts](lib/crew.ts). Run `bun tests/cinema.ts` to render a short synthetic fixture exercising all visual modes without provider credentials. It requires a configured local voice.
- The planner estimates length. A film exceeding the 90 minute limit fails before publication. Final verification checks video dimensions, caption presence, audio and video duration agreement, and full decode.
- For a targeted walkthrough include explicit paths in the request, for example `src/strings/strings.go` and `src/internal/stringslite/strings.go`. This restricts source selection to those prefixes.

## Anonymous operation

There is no login, shared access key or database. Use a single long-running Node process with local disk and a streaming reverse proxy. Keep the tab open. Restarting loses in-memory work. Multiple replicas have independent limits and separate files. Anyone with a film URL can read it. New generation requests clean up movies and scripts older than 24 hours. Monitor disk space and remove abandoned temporary directories after a crash.

Per process, two jobs can run with 24 more waiting in FIFO order. Four provider requests and one media render can run at once. Overflow gets HTTP 429 and Retry-After. Each stream has a six-hour deadline including queue time. Cancellation stops queued work and active media commands. A running Daytona request may finish before cleanup.

For public hosting set per-client rate limits, request timeouts and provider spending caps at the edge. These process limits bound parallelism. They cannot prevent a single caller from submitting jobs continually.

Run `bash tests/burst.sh` after a build. The HTTP test uses a delayed local provider stub for 100 concurrent requests and checks recovery. It does not measure real GPU, provider or encoder throughput.

## Walkthrough-only controls

- Include a single public github.com/owner/repo link. Without one, the app returns a fixed clarification and does not call a model. Additional external URLs, mixed repository requests and common override or credential patterns are rejected.
- A separate classifier must explicitly allow the topic before Daytona starts. Each chapter requires another allow decision on the proposed speech, diagrams and visible code. Rejections, uncertainty and unusable responses stop the job. Only the server chooses tools. Agent JSON cannot specify commands, downloads, network destinations or additional tools.
- Daytona uses a fixed Git read operation with redirects disabled. It reads committed blobs without checkout or project execution. The app masks common sensitive patterns and suspicious instructions before sending evidence to SubQ. This filtering is heuristic. Submit only public code suitable for disclosure and review results before sharing.
- Set TRUST_CLIENT_IP=1 only behind a proxy that overwrites X-Real-IP with a single canonical address and prevents direct access. This enables six submissions per IP per rolling hour per process, with bounded in-memory hashed counters. Missing or malformed client addresses are rejected when enabled. Without this setting, apply client quotas at your gateway.
- Review provider budgets, CDN and proxy settings independently. Automated classification can make mistakes and cannot establish whether a particular use is lawful. The service does not inspect repository ownership or grant reuse rights.
