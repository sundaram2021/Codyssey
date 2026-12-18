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
- Run [Render a live Codyssey walkthrough](https://github.com/sundaram2021/Codyssey/actions/workflows/live.yml) to investigate this public repository and generate a short chapter using the repository secrets. Download codyssey-live from the run artifacts within three days. This consumes provider credits.

## How it works

The two App Router pages are Server Components. The studio client streams activity over a POST request. The server creates an ephemeral Daytona sandbox and reads Git objects without executing project scripts. The orchestrator runs a history investigation and one to six source investigations concurrently using SubQ Savant. A director plans the chapters. Each chapter gets a writing and review pass, followed by file and line checks. Piper records narration. Sharp draws source excerpts and FFmpeg produces a downloadable MP4 with range playback.

## Current limits

- Public GitHub default branches only. Up to 40 commits, 30,000 history characters, 2,000 selected files and roughly 8 million source characters. Individual excerpts stop at 40,000 characters. Unsupported formats and large blobs are skipped. The chat shows coverage.
- Static analysis can miss runtime behavior. Line validation checks existence, not semantic accuracy. Review claims before using a video for onboarding.
- The first visual template uses moving code frames with highlighted lines. Long lines can be abbreviated. Architecture animation and runtime recordings are future work.
- The planner estimates length. The renderer stops at a scene boundary before 90 minutes and checks the final file. A long plan can lose its final scenes.
- Single trusted operator, one job per server process. Keep the tab open. No durable queue, account isolation or automatic retention policy. Anyone with a generated video URL can read it. Delete old videos in .films manually.
- Use a long-running host with persistent disk. Keep it private. Remote generation requires STUDIO_KEY in the server environment and the matching studio access field. Use an authenticated reverse proxy with streaming and long timeouts before sharing access.
