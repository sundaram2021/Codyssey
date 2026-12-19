# Codyssey

Ask a question about a public GitHub repository. Codyssey turns the answer into a narrated video with animated diagrams, highlighted code and links to the exact source lines behind each passage.

**[Open the studio](https://codyssey-beige.vercel.app/chat)** · [Kubernetes walkthrough](https://codyssey-beige.vercel.app/examples?film=Rollout) · [Context study](https://codyssey-beige.vercel.app/study)

https://github.com/user-attachments/assets/e798afe1-1823-4544-a1a1-307b0a11ebb6

## Contextmaxxing with SubQ Savant

> A Kubernetes Deployment asks for 10 replicas and allows 2 extra. Why can 13 Pods be visible?

For large repositories, Codyssey [packs whole files](lib/evidence.ts) into one request so Savant can trace a question across controllers, helpers and tests. Codyssey [matches each quote](lib/trace.ts) against the pinned commit and passes verified references to the writing team.

In our [Kubernetes study](studies/kubernetes/README.md), Savant read **581 files in one request using 3,218,269 input tokens**.

Only the shared-context answer traced both changes in the rollout. The old ReplicaSet's target dropped from 10 to 9, freeing a slot for the new target to rise from 2 to 3. If the old Pod was still shutting down, the list could show **9 old + 3 new + 1 terminating = 13**.

| Savant 1.4 research strategy | Largest input in one request | Source checkpoints |
| --- | ---: | ---: |
| [128K retrieval](studies/kubernetes/retrieval128.json) | 116,151 tokens | 3/10 |
| [Six partitions and synthesis](studies/kubernetes/partitions.json) | 630,304 tokens | 7/10 |
| [Shared context](studies/kubernetes/shared.json) | 3,219,511 tokens | 6/10 |

Each strategy answered the same question once at the [same revision](studies/kubernetes/manifest.json). The [checkpoints](tests/benchmark.ts) measure source coverage. A formatting retry accounts for the larger shared-context peak.

**Evidence** · [Generation run](https://github.com/sundaram2021/Codyssey/actions/runs/50454578513) · [Generated script](studies/kubernetes/automated.jsonl) · [Timed citations](public/media/rollout.json)

## Architecture

### Deployment

```mermaid
flowchart TD
    UI["Browser studio"] <-->|"Request, progress and playback"| API["Next.js on Vercel"]
    API <-->|"Start job and stream results"| W["Private Daytona worker"]
    W -->|"Read pinned source"| G["GitHub"]
    W <-->|"Research and review"| S["SubQ Savant"]
    W --> R["Narration and rendering"]
    R -->|"MP4, captions and citations"| W
```

### From source to video

```mermaid
flowchart TD
    A["Pinned files"] -->|"Large repositories"| B["Savant cross-file trace"]
    B --> C["Match quotes to source"]
    A --> D["Parallel researchers"]
    C --> D
    D --> E["Script and storyboard"]
    E --> F["Check claims and visuals"]
    A -->|"Numbered lines"| F
    F -->|"Revise disputed passages"| E
    F -->|"Approved"| G["Render and verify video"]
```

## Tech stack

| Layer | Tools |
| --- | --- |
| Studio | Next.js, React, TypeScript, Tailwind CSS |
| Execution | Vercel, Daytona, Bun, Git |
| Research and review | SubQ Savant 1.4, Zod |
| Narration and video | Python, Kokoro ONNX, NAPI Canvas, FFmpeg |

## Example walkthroughs

| Question | Watch |
| --- | --- |
| Why can a rollout show a thirteenth Pod? | [Fully automated · 5:00](https://codyssey-beige.vercel.app/examples?film=Rollout) · [Edited reference · 5:00](https://codyssey-beige.vercel.app/examples?film=Kubernetes) |
| How does groupcache handle two misses for the same key? | [Trace one key · 33:38](https://codyssey-beige.vercel.app/examples?film=Groupcache) |
| How does Codyssey catch a citation to a line that does not exist? | [Follow a citation · 2:14](https://codyssey-beige.vercel.app/examples?film=Codyssey) |
