# Running Codyssey

For a public demo and a protected rendering server, follow the [deployment guide](deploy.md).

## Run with Docker

On Windows with Docker Desktop or a Linux host with Docker Compose, create a local `.env.local` in the project root. Fill it with your own operator credentials. The file is excluded from Git and from the Docker build.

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

The setup script verifies both downloads and exposes the model's phoneme durations in a local ONNX file. The default voice is `af_heart`. Set `KOKORO_VOICE=am_michael` in the server environment for a different narrator. For a lighter install, skip the last two lines and use Piper.

```sh
python3 -m pip install 'piper-tts[alignment]==1.9.2'
python3 -m piper_tts.download_voices en_US-lessac-medium
```

Set `PIPER_MODEL` to an explicit ONNX path to select Piper when both are installed. The matching `.onnx.json` file belongs beside it. Set `PYTHON` if your interpreter is outside the shell path.

Put `SUBQ_API_KEY` and `DAYTONA_API_KEY` in `.env.local` on the server. GitHub repository secrets are available only to authorized workflows. Keep both keys out of browser code and chat.

```sh
bun run dev -H 127.0.0.1
```

Open [the studio](http://127.0.0.1:3000/chat). For production run `bun run build` followed by `bun run start -H 127.0.0.1`. Keep `scripts/narrate.py`, the voice files and the Python environment accessible at runtime.

## Anonymous operation

Use one long-running Node process with local disk. The studio sends a POST with `Prefer` set to `respond-async`. It stores only the current or last completed random job ID in session storage, so the same tab can refresh or reconnect while a render runs. DELETE on the production URL cancels the job. Anyone with that job URL can check or stop it. Status records expire after a day or earlier under load. Restarting loses in-memory jobs. New jobs clean up published files older than 24 hours. Remove abandoned temporary directories after a crash.

The original streaming API is still available by omitting the `Prefer` header. Keep its connection open. Each process allows two active jobs, 24 waiting jobs, four concurrent model calls and one media encode. Overflow returns HTTP 429 and `Retry-After`. Jobs have six hours including queue time. Cancellation stops queued work and active media commands. A running Daytona request can finish before cleanup. Multiple replicas have independent limits and files.

For public hosting set per-client quotas, timeouts and provider spending caps at the gateway. A process limit alone cannot prevent repeated submissions.

## Walkthrough-only controls

- Include one public GitHub repository or a supported blob or tree link. Without one, the app returns a fixed clarification and does not call a model. Additional external URLs, mixed repository requests and common override or credential patterns are rejected.
- A separate classifier must explicitly allow the topic before Daytona starts. Each chapter requires another allow decision on the proposed speech, diagrams and visible code. Rejections, uncertainty and unusable responses stop the job. Only the server chooses tools. Agent JSON cannot specify commands, downloads, network destinations or additional tools.
- Daytona uses a fixed Git read operation with redirects disabled. It reads committed blobs without checkout or project execution. The app masks common sensitive patterns and suspicious instructions before sending evidence to SubQ. This filtering is heuristic. Submit only public code suitable for disclosure and review results before sharing.
- Set `TRUST_CLIENT_IP=1` only behind a proxy that overwrites `X-Real-IP` with a single canonical address and prevents direct access. This enables six submissions per IP per rolling hour per process, with bounded in-memory hashed counters. Missing or malformed client addresses are rejected when enabled. Without this setting, apply client quotas at your gateway.
- Review provider budgets, CDN and proxy settings independently. Automated classification can make mistakes and cannot establish whether a particular use is lawful. The service does not inspect repository ownership or grant reuse rights.
