# Deploy Codyssey on Vercel

Vercel serves the studio and API. Each generation runs in a private Daytona sandbox so the job can continue after the initial HTTP request ends. The sandbox prepares Kokoro for narration and FFmpeg for rendering before the job starts.

## Connect the project

1. [Import the GitHub repository](https://vercel.com/docs/git) as a Next.js project, or open your existing Vercel project. Use the repository root, Node.js 24 and `main` as the production branch.
2. In **Settings → Environment Variables**, add the two keys below to **Production**. Keep both server-side. GitHub Actions secrets are separate.
3. Push to `main` to deploy. If you changed only the keys, [redeploy the latest production commit](https://vercel.com/docs/environment-variables). Existing deployments keep their original values.

| Variable | Purpose |
| --- | --- |
| `SUBQ_API_KEY` | [SubQ Savant](https://console.subq.ai/) research, writing and review |
| `DAYTONA_API_KEY` | [Daytona](https://www.daytona.io/) sandbox creation and access |

## Verify generation

Open `/chat` on the production domain. Try a small request first.

> Explain how https://github.com/golang/groupcache handles two simultaneous requests for the same key in one minute.

Check that progress advances through setup, source analysis, narration and encoding. Play the finished video, seek to a passage and open its source link. **Download the MP4 promptly.** Sandbox cleanup is scheduled for 24 hours after creation, so rendering time counts toward the window.

Every submission uses provider resources. Set spending limits and rate limits before opening the studio to public traffic. If setup stalls, check the Vercel function logs and Daytona sandbox status. For model errors, check the Production key and SubQ balance. Keep keys and private job links out of support reports.

For a persistent local installation, see [Docker setup](setup.md#run-with-docker).
