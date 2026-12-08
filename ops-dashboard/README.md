# ops-dashboard

Private conversion and zero-spend dashboard. Listens on `127.0.0.1:3201` only.

```sh
npm i
npm run dev -- --fixtures   # fake deterministic data, no keys
npm run dev                 # real data from .env (snapshot every 30 min to data/ops.db)
npm test
```

Access from your laptop: `ssh -N -L 3201:localhost:3201 hp-server`, then open http://localhost:3201.

Docker (hp-server): `docker compose up -d` (container `joel-ops-dashboard`, 256 MB, 0.5 CPU, published on 127.0.0.1 only).

## Keys (`.env`, copy from `.env.example`) — all read-only

| Variable | Where | Minimum permission |
|---|---|---|
| `POSTHOG_PERSONAL_API_KEY`, `POSTHOG_PROJECT_ID` | PostHog EU, personal API keys | scope `query:read` for that project only |
| `CF_API_TOKEN`, `CF_ACCOUNT_ID`, `CF_KV_LEADS_NAMESPACE_ID` | Cloudflare API tokens | `Workers KV Storage: Read` + `Account Analytics: Read` |
| `CLERK_SECRET_KEY` | Clerk dashboard, API keys | Backend key; only `GET /v1/users/count` is called |
| `NEON_API_KEY`, `NEON_PROJECT_ID` (optional) | Neon console | project-scoped key; only `GET` project |

Any missing key shows that card as "not configured"; failures show "error" without breaking the rest.
`LEADS_PREFIXES` / `SPEND_PREFIX` set the KV key prefixes counted (defaults `lead:,sub:` and `spend:writes:`); check them against the worker.
Host RAM comes from `/proc/meminfo`; set `WORKER_PAUSE_FILE` to a file that exists while the worker is paused, otherwise "n/d".
The checklist lives in `readiness.json`; edit it by hand.
