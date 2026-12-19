import rollout from "../public/media/rollout.json"

export const library =
  "https://raw.githubusercontent.com/sundaram2021/Codyssey/5fb1fbc3067b595c949ca0da6575fb37f5b8ccbe/examples/"
export const groupcache = [
  { time: 0, title: "One Key Enters groupcache" },
  { time: 151.233, title: "The Hit That Reorders" },
  { time: 308.333, title: "Two Callers, One Flight" },
  { time: 456.067, title: "The Second Look Inside" },
  { time: 629.333, title: "Which Peer Owns Alpha" },
  { time: 796.8, title: "The Wire to a Peer" },
  { time: 970.567, title: "When the Peer Fails" },
  { time: 1130.333, title: "Who Owns the Bytes" },
  { time: 1303.167, title: "Eviction Is Not MaxEntries" },
  { time: 1460.6, title: "Counting Without Illusion" },
  { time: 1680.8, title: "Tests That Can and Cannot Prove" },
  { time: 1848.067, title: "Return to Alpha" },
]
export const films = [
  {
    name: "Rollout",
    title: "Why 13 Pods appear with a budget of 12",
    subtitle: "Kubernetes · Fully automated",
    duration: "5:00",
    description:
      "Follow a rolling update from ten old Pods to nine old, three new and one still shutting down. Replay it with a faster shutdown and count again.",
    source: "kubernetes/kubernetes/blob/" + rollout[0].sha + "/" + rollout[0].path + "#L" + rollout[0].line,
  },
  {
    name: "Kubernetes",
    title: "Where did the 13th Pod come from?",
    subtitle: "Kubernetes · Edited teaching example",
    duration: "5:00",
    description:
      "You asked for ten replicas and allowed two extra. Follow one slow shutdown through two controllers. Then change the order of two events and count again.",
    source:
      "kubernetes/kubernetes/blob/1218fe6f204864a91b1ab0f6bf2bc542d9365518/pkg/controller/deployment/util/deployment_util.go#L678",
  },
  {
    name: "Kubernetes-Automated",
    title: "When a departing Pod gets replaced",
    subtitle: "Kubernetes · Generated with SubQ and Daytona",
    duration: "5:00",
    description:
      "The automated run explores a different case. Suppose an old Pod is deleted independently while its ReplicaSet still wants ten. Watch what happens when it asks for a replacement.",
    source:
      "kubernetes/kubernetes/blob/1218fe6f204864a91b1ab0f6bf2bc542d9365518/pkg/controller/replicaset/replica_set.go#L684",
  },
  {
    name: "Groupcache",
    title: "One key through groupcache",
    subtitle: "Go · Generated with SubQ and Daytona",
    duration: "33:38",
    description:
      "Follow a request for alpha through overlapping misses, peer selection, local fallback, byte ownership and eviction. Twelve chapters trace one example against the source.",
    source: "golang/groupcache/blob/2c02b8208cf8c02a3e358cb1d9b60950647543fc/groupcache.go#L212",
  },
  {
    name: "Codyssey",
    title: "Can a one-line file have a line 99?",
    subtitle: "Codyssey · Generated with SubQ and Daytona",
    duration: "2:14",
    description:
      "Follow a bad citation through two runs. One draft gets corrected, while the other exhausts its retries.",
    source: "sundaram2021/Codyssey/blob/19ecf66b5d2d94d72838a66726e7d2cf7c68643b/lib/model.ts#L88",
  },
  {
    name: "Go-channels",
    title: "The channel that stayed full",
    subtitle: "Go runtime · Edited walkthrough",
    duration: "3:09",
    description:
      "A third sender parks on a full channel. Predict which letter a receiver takes and what stays in the ring.",
    source: "golang/go/blob/eed1ae918f96aac27f603dd4ba3f47b2d3499285/src/runtime/chan.go#L713",
  },
  {
    name: "Codyssey-sample",
    title: "The twenty-seventh request",
    subtitle: "Codyssey · Scripted walkthrough",
    duration: "1:42",
    description: "Two jobs can run and twenty-four can wait. See what happens when a caller cancels or a job fails.",
    source: "sundaram2021/Codyssey/blob/19ecf66b5d2d94d72838a66726e7d2cf7c68643b/lib/gate.ts#L20",
  },
]
