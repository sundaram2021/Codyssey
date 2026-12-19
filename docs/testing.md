# Testing and generation

Start with [local setup](setup.md). Run commands from the repository root.

## Verify the studio

```sh
bun run check
bun run build
bash tests/burst.sh
```

The first command type-checks the project and runs the tests, including a local Git fixture. The burst test submits 100 requests through a delayed stub, then verifies that the server accepts work again.

## Test video production without API keys

Install the voice files and FFmpeg first.

| Command | What it exercises |
| --- | --- |
| `bun tests/sample.ts` | Eight scripted passages about the job queue at revision `19ecf66` |
| `bun tests/channel.ts` | A checksum-verified Go source file at `eed1ae9`, with an optional local file argument |
| `bun tests/cinema.ts` | Camera layouts with synthetic inputs |
| `bun tests/long-media.ts a.mkv b.mkv` | Muxing and decoding 160 passages, or up to 384 with a third argument |

Use two 1080p30 H.264 clips with PCM audio and a combined duration of 23–67 seconds for the long-media test. See [examples](examples.md) for the Groupcache pilot and the [study guide](../studies/kubernetes/README.md) for the authored Kubernetes example.

## Generate from a question

The following workflows use repository secrets and can consume credits.

- [Check provider connections](https://github.com/sundaram2021/Codyssey/actions/workflows/providers.yml) checks both services.
- [Codyssey documentary](https://github.com/sundaram2021/Codyssey/actions/workflows/documentary.yml) accepts a public GitHub URL and question. With no input it explains source validation in Codyssey. It runs the studio pipeline and retains artifacts for seven days.
- [Go walkthrough](https://github.com/sundaram2021/Codyssey/actions/workflows/live.yml) follows `strings.Cut` using Piper.
- [Kubernetes context study](https://github.com/sundaram2021/Codyssey/actions/workflows/contextmax.yml) can generate a fresh walkthrough or compare reading strategies. Select `film_only` to skip the comparison. Selecting `retrieval_only` runs just the smaller baseline and takes precedence.

The documentary workflow saves the MP4, captions, script, poster and timed source index. A separate review log contains approved scenes and their revision. It can preserve earlier approved chapters when a later chapter fails. It cannot resume a render. Generation has a 335-minute timeout.

## Rebuild an approved Kubernetes run

Use the archived production log from the [automated run](https://github.com/sundaram2021/Codyssey/actions/runs/50454578513). With [Bun, FFmpeg and Kokoro](setup.md#run-without-docker) installed, run this from the repo root.

```sh
bun scripts/replay.ts studies/kubernetes/automated.jsonl
```

This command is for a trusted production log from this project. It checks the pinned revision, retrieves the cited files from Kubernetes, validates source lines and cue order, and renders the approved narration through the current pipeline. It needs no provider keys. For an offline replay, append the path to a Kubernetes checkout at the [pinned commit](https://github.com/kubernetes/kubernetes/tree/1218fe6f204864a91b1ab0f6bf2bc542d9365518) with LF endings. Each offline file must match a known SHA-256 digest.

Replay skips fresh research and model reviews. A source-only check drops sentences claiming observed tool output or unmeasured frequencies, together with their dependent camera cues. If the remaining opening or cue order is invalid, the replay stops. The original log stays unchanged. A verified five-minute master, subtitles, poster, source index and camera timings are saved under `.films/replay/`.

To refresh the tracked 720p web copy and its sidecars after checking the master, run `sh scripts/gallery.sh`.

For a fresh model-generated script, choose **Run workflow** and enable only **film_only**. This uses provider credits. Keep the output log to reproduce that run after the artifact expires.
