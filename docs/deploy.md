# Deploy Codyssey

The [public site](https://codyssey-beige.vercel.app) serves the launch film, examples and study. To generate new videos, run one Docker studio on a machine you control. If you only need a private local studio, follow [local setup](setup.md).

## 1. Publish the demo on Vercel

Import the repository as a Next.js project. Use the repository root, Node 24 and the default build settings. Set `CODYSSEY_DEMO=1` if you disabled automatic system environment variables. The app also detects `VERCEL=1`. Deploy and visit `/launch`. Keep provider keys off this project.

A successful Next.js build only verifies the web app. Codyssey holds job status in one process, writes to `.films`, needs at least 1 GiB free before encoding each passage and runs Python and FFmpeg. [Vercel's filesystem](https://vercel.com/docs/functions/runtimes) and [function duration limits](https://vercel.com/docs/functions/limitations) do not support this design. Moving output to temporary storage still leaves the queue and job lifetime unresolved.

## 2. Start the renderer on a Linux VM

Use Docker Engine with Compose v2. Point a DNS A record such as `studio.example.com` directly at the VM. Open inbound TCP ports 80 and 443 for Caddy. Keep port 3000 private. Use a host with spare CPU, memory for the voice model and enough disk for temporary files and finished films.

```sh
git clone https://github.com/sundaram2021/Codyssey.git
cd Codyssey
umask 077
touch .env.local .env.host
chmod 600 .env.local .env.host
docker run --rm -it caddy:2-alpine caddy hash-password
```

Enter a strong password at the prompt and save it in your password manager. Put the resulting hash in `.env.host` using **single quotes** to preserve the dollar signs. Replace both placeholders.

```dotenv
STUDIO_HOST=studio.example.com
STUDIO_PASSWORD_HASH='paste-the-complete-hash-here'
```

Put the two provider keys in `.env.local` on the VM. Use your [SubQ](https://console.subq.ai/) and [Daytona](https://www.daytona.io/) accounts. Keep both files out of Git. Leave `VERCEL`, `CODYSSEY_DEMO` and `STUDIO_ORIGIN` unset on this VM.

```dotenv
SUBQ_API_KEY=replace-me
DAYTONA_API_KEY=replace-me
```

```sh
docker compose -f compose.yaml -f compose.host.yaml up --build -d
docker compose -f compose.yaml -f compose.host.yaml ps
docker compose -f compose.yaml -f compose.host.yaml logs --tail=30 gateway studio
```

The first build downloads and verifies the narrator. Caddy obtains a TLS certificate and requires the username `studio` and your original password. This protects the whole VM site, including generated watch links. The gateway overwrites the address used by the submission quota. Keep DNS in direct mode for this configuration. Set spending limits with both providers.

## 3. Connect the two sites

First check that the VM asks for a password. The first request should return 401. The second prompts for the password and should return 200.

```sh
curl -I https://studio.example.com/chat
curl -u studio -I https://studio.example.com/chat
```

In Vercel → Project → Settings → Environment Variables, set `STUDIO_ORIGIN=https://studio.example.com` for Production and **redeploy**. Use only the HTTPS origin. Do not point it back to Vercel. Now `/chat` opens the private studio and all requests, status checks and downloads stay on the VM. Without an origin, visitors see the launch demo. The public host always rejects render POSTs before starting work.

To test a render, open the studio and ask for a one-minute walkthrough of a small public repository. This uses provider credits. Check progress, refresh the tab and seek in the finished film. If interrupted, inspect the studio logs. Files persist in the Docker volume but a process restart loses queued and running jobs. Drain the queue before upgrading. See [hosting limits](setup.md#anonymous-operation).
