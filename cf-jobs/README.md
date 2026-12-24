# ifc-viewer-jobs

Cloudflare Worker (free plan) that runs the deliverable jobs of the viewer: it signs R2
upload URLs, keeps the queue in D1 and hands `large_frag` conversions to the home runner
(`hp-server/joel-ifc-worker`). Files never pass through the Worker.

Tests: `node --test cf-jobs/*.test.mjs`

## Limits of `large_frag` (IFC to .frag)

| | Free and trial | Paid plan |
|---|---|---|
| Largest IFC | 150 MB | 600 MB |
| How many | lifetime credit, then a short trial | `PRO_MONTHLY_JOBS` a calendar month (UTC) |
| Share of `DAILY_JOB_CAP` | all but `PAID_DAILY_RESERVE` | all |
| Share of `STORAGE_CAP_BYTES` | all but `PAID_STORAGE_RESERVE_BYTES` | all |

Failed conversions, and those cancelled before they start, do not count for the month.
Accounts in `ADMIN_USER_IDS` have no monthly limit.

Answers of `POST /v1/jobs` when a job is refused:

| Status | Body | Meaning |
|---|---|---|
| 400 | `{error:'bad_size'}` | over the hard cap of the role (600 MB for `ifc_in`) |
| 402 | `{reason:'upgrade', maxBytes}` | the file is over the caller's limit; `maxBytes` is that limit. Nothing was charged |
| 402 | `{reason:'upgrade'}` | no credits left |
| 429 | `{reason:'monthly_cap', limit, resetsAt}` | the month is used up; `resetsAt` in ms |
| 429 | `{reason:'rate'}` | too many requests in a minute |
| 503 | `{reason:'capacity', message}` | daily or storage cap |

`GET /v1/quota` adds `maxBytes.frag` and `monthly.frag` (`{used, limit, remaining, resetsAt}`,
or null when the caller is not counted by month).

## Who has paid

`entitlement.js` asks `ENTITLEMENT_URL` (ifc-cloud-api `GET /entitlement`) with the caller's
own session token. Paid: Pro or above, active or inside its grace period, or a company
with a plan that includes Pro, `active` or `past_due` (the API's own rule). A paid answer is reused for 5 minutes, a free one
for 1. If the API does not answer, the last paid answer counts for 72 hours; without one
the caller is free. With `ENTITLEMENT_URL` empty nobody is asked, and only the accounts
marked `pro` or `founder` by hand in D1 are paid.

## What happens to the uploaded IFC

The upload URL lasts 2 hours and the job is abandoned after 3. The IFC is deleted when the
job is done, failed for good or cancelled; the hourly cron removes a file that arrives
late, and the bucket rule (`in/`, 1 day) catches the rest.

`host_pressure` from the runner (home server short of memory or disk) puts the job back
with a longer pause each time, 10 to 60 minutes. The eighth one fails the job and gives
the allowance back.

## Deploy order for the 600 MB change

First, see how much storage free jobs hold now (read only), because their share drops
from 8 to 4 GiB in step 3:

```sh
npx wrangler d1 execute ifc-jobs --remote --command "SELECT COUNT(*) AS jobs, ROUND(COALESCE(SUM(in_bytes+out_bytes),0)/1048576.0) AS mib FROM jobs WHERE status IN ('uploading','queued','running','done') AND tier NOT IN ('pro','founder')"
```

Near or over 4096 MiB, new free jobs would get 503 `capacity` until old results expire
(7 days): lower `PAID_STORAGE_RESERVE_BYTES` for this deploy, or wait.

Do steps 2 and 3 back to back; every other step can wait for the next one.

1. **D1**, once: `npx wrangler d1 execute ifc-jobs --remote --file migrations/0001_pro_heavy_files.sql`.
   The Worker in production keeps working on the new schema; the new Worker does not work on the old one.
2. **Runner** on the home server (see its README). It must accept 600 MB before any is sent.
   Go straight on to step 3: the new runner reports `host_pressure` more often, and the old
   Worker puts those jobs back in the queue with no pause and no limit.
3. **This Worker**, with `ENTITLEMENT_URL` empty. Nobody new is paid yet. Accounts marked
   by hand get the 600 MB and the monthly limit from here.
4. **Web app** that knows the new limits.
5. **`ENTITLEMENT_URL`** in `wrangler.toml` and deploy again. Use the API's own domain: a
   Worker cannot fetch another `workers.dev` address of the same account (error 1042).
   Check with a paid account that `/v1/quota` says `plan: "pro"`.

To go back: empty `ENTITLEMENT_URL` and deploy. The migration can stay.
