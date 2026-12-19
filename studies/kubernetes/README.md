# Where did the 13th Pod come from?

Ten replicas, a surge of two, thirteen visible Pods. Which one would you delete?

[Watch the edited example](https://raw.githubusercontent.com/sundaram2021/Codyssey/8b683f4b0e1744ab31ab51e7a7e38843f365993f/examples/Kubernetes.mp4) · [Timed source index](https://raw.githubusercontent.com/sundaram2021/Codyssey/8b683f4b0e1744ab31ab51e7a7e38843f365993f/examples/Kubernetes.json) · [Explore the results in a running studio](http://127.0.0.1:3000/study)

## How to get thirteen

Consider a healthy Deployment with one old ReplicaSet, one new ReplicaSet, maxUnavailable set to zero, an absolute maxSurge of two, and enough capacity. This is a possible ordering inferred from source. A count by itself tells you very little about a live cluster.

1. The [surge calculation](https://github.com/kubernetes/kubernetes/blob/1218fe6f204864a91b1ab0f6bf2bc542d9365518/pkg/controller/deployment/util/deployment_util.go#L824-L841) allows the new target to rise from zero to two. The old target is ten.
2. One new Pod becomes available while the other warms up. [The scale-down check](https://github.com/kubernetes/kubernetes/blob/1218fe6f204864a91b1ab0f6bf2bc542d9365518/pkg/controller/deployment/rolling.go#L112-L145) leaves room to drop the old target to nine. Suppose the old controller starts deleting one Pod and it takes time to finish.
3. On the next pass, [the sum uses requested replicas](https://github.com/kubernetes/kubernetes/blob/1218fe6f204864a91b1ab0f6bf2bc542d9365518/pkg/controller/deployment/util/deployment_util.go#L674-L683). Nine plus two leaves room for one more. The new target rises to three.
4. If the new Pod arrives before the old object disappears, a list can show **9 old + 3 new + 1 terminating = 13**. The [active predicate](https://github.com/kubernetes/kubernetes/blob/1218fe6f204864a91b1ab0f6bf2bc542d9365518/pkg/controller/controller_utils.go#L1102-L1113) excludes the terminating Pod. Check [the feature gate](https://github.com/kubernetes/kubernetes/blob/1218fe6f204864a91b1ab0f6bf2bc542d9365518/pkg/controller/deployment/sync.go#L520-L540) before relying on the separate status field. Reverse the two events and the same settings can yield twelve.

## What changed when we changed the input?

The table reports one completed answer per strategy using SubQ Savant 1.4. Open each result to see the answer, gaps, matched source expressions, file IDs, checkpoint ranges and usage by attempt.

| Strategy | Largest prompt | Total input | Cached input included | Output | Calls | Seconds | Matched expressions | Checkpoints |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [128K retrieval](retrieval128.json) | 116,151 | 230,908 | 114,688 | 7,483 | 2 | 59.6 | 15/16 | 3/10 |
| [Six partitions and synthesis](partitions.json) | 630,304 | 4,444,057 | 1,175,424 | 39,088 | 9 | 254.2 | 16/16 | 7/10 |
| [Shared source](shared.json) | 3,219,511 | 6,437,780 | 3,218,176 | 13,050 | 2 | 258.2 | 14/16 | 6/10 |

The retrieval answer recognized a terminating object but left out the creation that would bring the count back to thirteen. The partitioned answer found the most checkpoints. It described a different possible sequence in which a deletion occurs while the old target is still ten and the old controller replaces the Pod. That would require a reason for the deletion. The shared answer alone explained the rollout-driven drop from ten to nine followed by the increase from two to three. This is an editorial reading of the answers. The numerical scores measure only source coverage.

The first shared request used **3,218,269 prompt tokens**. A format repair brought the largest single input to **3,219,511**. The larger total includes both attempts. The durations include queueing and retries during research. They exclude collection, script production and rendering. Tokens are provider-reported usage. No dollar charges were available.

## Five-minute films

**[Automated rollout](https://codyssey-beige.vercel.app/examples?film=Rollout)** follows the old target from ten to nine, then the new target from two to three. This example allows one unavailable Pod. The [generation run](https://github.com/sundaram2021/Codyssey/actions/runs/50454578513) ran independently of the edited screenplay. It generated 15 passages. The updated renderer used the [unchanged production log](automated.jsonl) and the [pinned sources](source-hashes.json) to produce the published video. Its automatic check removed an unobserved command result and an unsupported claim about how often the availability gate closes. [Reproduce the film](../../docs/testing.md#rebuild-an-approved-kubernetes-run) or [read the timed source index](../../public/media/rollout.json).

**[Edited example](edited.json)** follows the rollout-driven sequence above. Its numbered Pods and timing experiment come from an authored script. The new fleet diagram shows the nine old, three new and one terminating Pod at 3:31.

**[Automated walkthrough](https://raw.githubusercontent.com/sundaram2021/Codyssey/5fb1fbc3067b595c949ca0da6575fb37f5b8ccbe/examples/Kubernetes-Automated.mp4)** is the [original production run](https://github.com/sundaram2021/Codyssey/actions/runs/50442045238) with [15 generated passages](generated.json), including the [replacement decision at 2:53](https://github.com/kubernetes/kubernetes/blob/1218fe6f204864a91b1ab0f6bf2bc542d9365518/pkg/controller/replicaset/replica_set.go#L684-L701). The old target remains ten. Assume an old Pod is independently deleted while the new target is two. The old controller replaces it. That gives ten active old, two new and one terminating. The script leaves the initiating deletion implicit. At 1:15 the narration describes circles while this earlier renderer uses square cells. The public copy is downscaled to 720p with the narration unchanged.

The film pass reused shared research leads and ran its own production workers. The director could choose a different ordering from the shared answer. The [25 measured production requests](film-calls.json) peaked at 3,230,083 input tokens and used 7,583,232 total input tokens, separate from the comparison table. This counts calls inside the director pipeline only. It excludes the earlier study and initial moderation.

## Experiment design

- The [manifest](manifest.json) pins five paths at [Kubernetes 1218fe6f](https://github.com/kubernetes/kubernetes/tree/1218fe6f204864a91b1ab0f6bf2bc542d9365518). Of 32,120 tracked paths, 670 were eligible within scope. The reader selected 636 whole files totaling 9,194,976 filtered UTF-8 bytes. The shared request held 581 files in 9,999,429 serialized source bytes. The full monorepo was larger.
- [The original run](https://github.com/sundaram2021/Codyssey/actions/runs/50442045238) launched all three strategies concurrently against one snapshot with a shared concurrency limit. The model, base question, low reasoning setting and 32,000-token output ceiling were held constant. Partitioned synthesis also received its researchers' leads. Each researcher worked on a different subset of the 636 files. Synthesis included matched lines from 18 files and took 18,786 input tokens.
- [Retrieval](../../tests/retrieval.ts) ranked overlapping code windows from the 581 files by query-term rarity and path matches. The [first trial](retrieval.json) exceeded 128K at 131,451 prompt tokens. We lowered the raw window budget from 340,000 to 300,000 bytes and [reran only retrieval](https://github.com/sundaram2021/Codyssey/actions/runs/50442747308) with the identical file manifest. The table uses that run with excerpts from 26 files. New runs default to the corrected budget and fail if measured retrieval input exceeds 128,000.
- The [ten source ranges](../../tests/benchmark.ts) were committed before the run. Each receives at most one point for a matching literal. Each supplied quote resolves to its first matching line in that input file. Repeated text can be ambiguous. The ranges have different widths, so this favors some kinds of evidence. Every recorded match was checked against the corresponding upstream source line.
- One question and one sample per strategy cannot establish a general advantage over retrieval. Prompt sizes, total compute, available file sets, caching and retries differ. No approach cited all ten checkpoints. The film combines research and editorial work. This comparison evaluates the research step only.

## Reproduce

Use the [manual workflow](https://github.com/sundaram2021/Codyssey/actions/workflows/contextmax.yml) with the two repository secrets, or configure the [local dependencies](../../docs/setup.md) and run the following commands from the repository root. Provider runs consume credits. New samples may differ.

```sh
bun tests/contextmax.ts study
bun tests/contextmax.ts film
```

The first command writes fresh reports under `study/` and private working files under `.films/`. The second uses the snapshot, shared research leads, separate production researchers and the regular director, reviewers and renderer. Output includes `Kubernetes.mp4`. Set `RETRIEVAL_ONLY=1` on the study command for the small baseline alone. Check the manifest before comparing runs.

To generate directly from a question, select `film_only` or run the command below. It collects the pinned files again and asks Savant to research, plan, write and review a new walkthrough. It does not read previous film scripts, study answers or the authored example.

```sh
bun tests/contextmax.ts walkthrough
```

The five-minute edited example is separately reproducible without API keys. With Kokoro and FFmpeg installed, use a local Kubernetes checkout at the pinned revision with LF endings. The [screenplay](../../examples/rollout.json) and [shot plan](../../examples/rollout.ts) are authored. The script verifies all six source file hashes.

```sh
KOKORO_VOICE=af_heart bun examples/rollout.ts /path/to/kubernetes
```

The master is written to `.films/Kubernetes-Edited.mp4`. The public player uses a 720p copy. Kubernetes snippets are from the Kubernetes Authors under the [Apache License 2.0](LICENSE).
