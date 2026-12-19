# Walkthroughs

## Make a film

Open the studio, paste a public GitHub URL and add a question. A bare repository link requests a tour. To focus on a mechanism, ask for a concrete example and a prediction. The player lets you search the transcript, seek to a sentence's passage and open its source line at the analyzed commit. The MP4 contains chapter markers and English subtitles. Your browser also gets a WebVTT track. Open the standalone player to copy a link at the current timestamp. Anyone with that link can watch the film for about a day.

> Explain how sending to a buffered channel works in https://github.com/golang/go. Follow the third send when the buffer holds two entries. Zoom in on src/runtime/chan.go.

The app has no account, database or payment step. Operators cover the model, sandbox, CPU and storage costs. Submit public code only.

You can paste a GitHub file or folder link, including a line range. Use the default branch, HEAD or the current full commit SHA. Use a repository link and name a topic for questions that cross directories.

> In https://github.com/golang/go/blob/master/src/runtime/chan.go what happens to a sender when the buffer is full?

## Watch an example

Open the [public player](https://codyssey-beige.vercel.app/examples) or download the films directly. The newest film is served with the app. Earlier examples use pinned public media from GitHub. Playback needs no keys.

| Film | Length | Production |
| --- | --- | --- |
| [Why 13 Pods appear with a budget of 12](https://codyssey-beige.vercel.app/examples?film=Rollout) | 5:00 | Fully automated, with [timed citations](../public/media/rollout.json) and [replay instructions](testing.md#rebuild-an-approved-kubernetes-run) |
| [The thirteenth Pod](https://raw.githubusercontent.com/sundaram2021/Codyssey/8b683f4b0e1744ab31ab51e7a7e38843f365993f/examples/Kubernetes.mp4) | 5:00 | Edited Kubernetes teaching example with [timed citations](https://raw.githubusercontent.com/sundaram2021/Codyssey/8b683f4b0e1744ab31ab51e7a7e38843f365993f/examples/Kubernetes.json) and a [reproducible script](../examples/rollout.ts) |
| [When a departing Pod gets replaced](https://raw.githubusercontent.com/sundaram2021/Codyssey/5fb1fbc3067b595c949ca0da6575fb37f5b8ccbe/examples/Kubernetes-Automated.mp4) | 5:00 | [Automated SubQ and Daytona run](https://github.com/sundaram2021/Codyssey/actions/runs/50442045238) exploring independent deletion at an unchanged target. [Timed citations](../studies/kubernetes/generated.json) |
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

Open `.films/Groupcache-Pilot.mp4`. For the corresponding material in the original, jump to 05:08 and 07:36. The new story follows an imagined product launch. The thousand shoppers illustrate a particular call ordering. The film illustrates a possible ordering without running a load test.

To try the agents independently, paste this into the studio.

> Give me a five-minute walkthrough of https://github.com/golang/groupcache. A thousand people want the same product photo. How many fetches happen? Follow one process with no remote peer. Explain the second lookup and show what changes if a fetch fails.
