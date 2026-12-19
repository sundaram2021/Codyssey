# Codyssey

Ask a question about a public GitHub repo. Codyssey turns the answer into a narrated video with animated diagrams, highlighted code, and links to the exact lines behind each explanation.

> Why can Kubernetes show 13 Pods during a rollout when I asked for 10 replicas and allowed only 2 extra?

[**Watch the five-minute walkthrough**](https://raw.githubusercontent.com/sundaram2021/Codyssey/5fb1fbc3067b595c949ca0da6575fb37f5b8ccbe/examples/Kubernetes-Automated.mp4) · [More examples](docs/examples.md)

## Try it locally

Clone the repo and create `.env.local` in the project root. Add your [SubQ](https://console.subq.ai/) and [Daytona](https://www.daytona.io/) keys.

```dotenv
SUBQ_API_KEY=
DAYTONA_API_KEY=
```

```sh
docker compose up --build
```

Open [the studio](http://127.0.0.1:3000/chat). Paste a repository, folder, or file link and describe what you want to learn. Ask for a full tour or follow one request through the code. Videos can run up to 90 minutes.

No login or database is required. Generation uses the operator’s provider credits. You can [watch existing films](docs/examples.md) without keys.

## How it works

Daytona reads a pinned copy of the source. For large projects, SubQ Savant 1.4 traces a worked example across files before researchers check individual parts. In our [Kubernetes study](studies/kubernetes/README.md), Savant read **581 files in one 3.2 million-token request**.

Codyssey checks the script and diagrams against numbered source lines. Kokoro records the narration, and FFmpeg combines the voice, captions, and animation into a 1080p MP4.

[Setup and hosting](docs/setup.md) · [Generation pipeline](docs/pipeline.md) · [Tests](docs/testing.md) · [Credits](docs/credits.md)
