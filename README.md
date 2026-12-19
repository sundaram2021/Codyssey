# Codyssey

Ask a question about a public GitHub repo. Codyssey turns the answer into a narrated video with animated diagrams and links to the exact source lines behind each passage.

**[Create a walkthrough](https://codyssey-beige.vercel.app/chat)** · [Watch the five-minute Kubernetes walkthrough](https://codyssey-beige.vercel.app/examples?film=Rollout) · [Deploy your own studio](docs/deploy.md)

https://github.com/user-attachments/assets/e798afe1-1823-4544-a1a1-307b0a11ebb6

## Try this question

> Why can I see 13 Pods during a rolling update with 10 replicas and maxSurge 2? Walk me through https://github.com/kubernetes/kubernetes/tree/master/pkg/controller in five minutes. What changes if the old Pod shuts down sooner?

## How Codyssey uses SubQ Savant

For large repositories, Codyssey sends selected files to Savant together so it can trace a single example across functions, controllers and tests. Codyssey checks the quoted lines against the pinned source before the writing and review stages.

In our [Kubernetes study](studies/kubernetes/README.md), Savant read **581 files in one 3.2 million-token request**. It traced how the old ReplicaSet's target fell to nine before the new target rose to three. A Pod still shutting down could make thirteen visible.

## Run locally

Clone the repo. Put `SUBQ_API_KEY` and `DAYTONA_API_KEY` in `.env.local`, then start Docker.

```sh
docker compose up --build
```

Open [the local studio](http://127.0.0.1:3000/chat). Generation uses provider credits.

[Setup](docs/setup.md) · [Pipeline](docs/pipeline.md) · [Tests](docs/testing.md) · [Credits](docs/credits.md)
