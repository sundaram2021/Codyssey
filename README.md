# Codyssey

Turn a question about a public GitHub repository into a narrated video. Follow the example on screen, then jump from any passage to the source line behind it.

**[Watch the 72-second demo](https://codyssey-beige.vercel.app/launch)** · [Five-minute Kubernetes lesson](https://codyssey-beige.vercel.app/examples) · [Deploy your studio](docs/deploy.md)

[![Watch Codyssey explain the thirteenth Pod](public/media/launch.jpg)](https://codyssey-beige.vercel.app/launch)

## Where did the thirteenth Pod come from?

Ask for ten replicas and allow two extra. During a rollout, you count thirteen. Which Pod would you delete?

The demo uses excerpts from the edited lesson. [Compare the generated walkthroughs](docs/examples.md) or [inspect the Kubernetes study](studies/kubernetes/README.md) to see what the model found in 581 files.

## Make a walkthrough

Clone the repo and add `SUBQ_API_KEY` and `DAYTONA_API_KEY` to `.env.local`. With Docker running, start the studio.

```sh
docker compose up --build
```

Open [localhost:3000/chat](http://127.0.0.1:3000/chat) and paste a public GitHub link with a question. The first build downloads the voice model. Generation uses your provider credits.

[Local setup](docs/setup.md) · [Vercel and Docker hosting](docs/deploy.md) · [Pipeline](docs/pipeline.md) · [Tests](docs/testing.md) · [Credits](docs/credits.md)
