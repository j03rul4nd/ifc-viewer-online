# ifc-viewer-jobs

Cloudflare Worker (free plan) that runs the deliverable jobs of the viewer: it signs R2
upload URLs, keeps the queue in D1 and hands `large_frag` conversions to the home runner
(`hp-server/joel-ifc-worker`). Files never pass through the Worker.

Tests: `node --test cf-jobs/*.test.mjs`

## Limits of `large_frag` (IFC to .frag)

| | Free and trial | Paid plan |
|---|---|---|
| Largest IFC | 150 MB | 600 MB |
| How many, a calendar month (UTC) | lifetime credit, then a short trial | Pro: `PRO_MONTHLY_JOBS` (20) per person. Project: `PROJECT_MONTHLY_JOBS` (150) for the whole company |
| Jobs a day (UTC) of all accounts together | `FREE_DAILY_JOB_CAP` (20) | `PAID_DAILY_JOB_CAP` (60), apart from the free ones |
| Share of `STORAGE_CAP_BYTES` (8 GiB) | all but `PAID_STORAGE_RESERVE_BYTES`: 4 GiB | all but `FREE_STORAGE_RESERVE_BYTES`: 6 GiB |
| Jobs a day (UTC), every kind | `PAYER_DAILY_JOB_CAP` (10) per person | the same per person, or for the whole company |
| Uploads under way at a time | `PAYER_OPEN_UPLOADS` (2) | the same per person, or for the whole company |
| Live results kept | only the share above | `PAYER_STORAGE_BYTES` (1 GiB) per person, `COMPANY_STORAGE_BYTES` (2 GiB) per company |

Failed conversions, and those cancelled before they start, do not count for the month.
A free conversion stopped for time or memory does count, and no such file is tried twice.
Jobs cancelled before the upload count for the day. Accounts in `ADMIN_USER_IDS` have no
limit of their own, only the common ones.

The company is the one active in the person's session. While it is a Project company, its
allowance is the one used, also by people with Pro of their own; their own 20 stay
untouched. Such jobs keep the company in `jobs.org_id` and count for it whoever sent them.
An Enterprise company gets the same 150: no other figure is published. A plan above Pro
with no company behind it counts per person, as Pro.

Answers of `POST /v1/jobs` when a job is refused:

| Status | Body | Meaning |
|---|---|---|
| 400 | `{error:'bad_size'}` | over the hard cap of the role (600 MB for `ifc_in`) |
| 402 | `{reason:'upgrade', maxBytes}` | the file is over the caller's limit; `maxBytes` is that limit. Nothing was charged |
| 402 | `{reason:'upgrade'}` | no credits left |
| 429 | `{reason:'monthly_cap', limit, resetsAt}` | the month is used up; `resetsAt` in ms. With `company: true`, the company's month |
| 429 | `{reason:'daily_cap', limit, resetsAt}` | the payer's day is used up; `company: true` as above |
| 429 | `{reason:'uploads_open', limit, resetsAt}` | too many uploads under way; the first of them ends at `resetsAt` at the latest |
| 409 | `{reason:'storage_full', usedBytes, limitBytes}` | the payer's live results take all its storage; deleting one makes room |
| 429 | `{reason:'rate'}` | too many requests in a minute |
| 503 | `{reason:'capacity', message}` | daily or storage cap |

`GET /v1/quota` adds `maxBytes.frag` and `monthly.frag` (`{used, limit, remaining, resetsAt}`,
plus `company: true` when the count is the company's, or null when the caller is not
counted by month).

A converted model carries in `files[].revision` the `CONVERTER_REVISION` it was made with
(`src/lib/ifc-importer-classes.ts`), or null when the runner did not say, before revision 3.
Below the site's current one, converting the IFC again gives a more complete model.

A 554 MB IFC gives a result of 15.5 MB and a 181 MB one 14.6 MB, so 1 GiB holds about 65 large
results. Nothing is deleted before its date: people delete their own in "My deliverables".
`OWNER_EMAIL` gets one email when all stored files pass 70 % of `STORAGE_CAP_BYTES`, and
another only after they have gone under 65 %.

### Where 60 paid jobs a day come from

- **Home server.** One conversion at a time. A 554 MB IFC took 83 s there, so 1.5 min. Its
  transfer is not measured: 1 min is assumed (600 MB at 80 Mbit/s). 60 x 2.5 min = 150 min,
  2.5 hours of the day if every job were that big. The 20 free ones, up to 150 MB, add about
  20 min. The runner waits while the family's machine is short of memory, and a job may wait
  24 hours, so the work fits in the hours that are left.
- **R2 operations.** A conversion writes twice and reads about four times. 80 jobs x 30 days
  x 2 = 4,800 writes a month of 1,000,000 free, and about 10,000 reads of 10,000,000.
- **Payers.** At 10 a day each, six at their most fit; 60 x 30 = 1,800 a month is the full
  month of 90 Pro accounts.
- **Storage is what runs out first, not the day.** 6 GiB hold about 396 results of 15.5 MB, and
  they stay 90 days: 4.4 large conversions a day, kept up, fill it. Six payers at their 1 GiB fill it
  too. The email at 70 % is the warning; the ways out are fewer days (`PRO_SHARE_DAYS`), less
  per payer, or paying for R2.

## Who has paid

`entitlement.js` asks ifc-cloud-api `GET /entitlement` with the caller's own session token:
through the service binding `IFC_API` with `ENTITLEMENT_BINDING = "on"`, else at `ENTITLEMENT_URL`
(local tests, or an API with a domain of its own). Paid: Pro or above, active or inside its grace period, or a company
with a plan that includes Pro, `active` or `past_due` (the API's own rule). A paid answer is reused for 5 minutes, a free one
for 1. If the API cannot be reached or answers 429 or 5xx, the last paid answer counts for 72 hours; any other refusal means not paid.
If two paying customers (the people of one company are one) are refused within a day, it is taken as our own
mistake, such as a wrong address or an API that rejects every session: they keep the last paid answer for those 72 hours and `OWNER_EMAIL`
gets one email. Until the second one asks, the first is free. Without a last answer
the caller is free. With the binding off and `ENTITLEMENT_URL` empty nobody is asked, and only the accounts
marked `pro` or `founder` by hand in D1 are paid.

Answers are kept per person and active company (`o.id` or `org_id` of the session token),
so changing company never reuses the answer of another. Accounts marked by hand are asked
about only when a company is active, to know whether its allowance applies. The API must
return `org: {id, plan, status}`; without it a Project company's people are not seen as paid.

The call through the binding has no `Origin` and may carry no customer address. The API accepts
that: its limit on this route is per session token (600 a minute), so customers never share one.
Keep it that way if the API's limits change.

To try it locally, run `wrangler dev` in both repos; this one must list `IFC_API` as `[connected]`.

## What happens to the uploaded IFC

The upload URL lasts 2 hours (15 minutes for other kinds). 15 minutes after its end the
upload stops holding space and can no longer be completed; the hourly cron closes the job. The IFC is deleted when the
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

The API Worker (`ifc-api`, repo ifc-cloud-api) must already be deployed in the same account:
step 3 binds to it, and Cloudflare refuses the deploy if it does not exist, even with the
binding turned off. It must be the version whose `/entitlement` returns `org: {id, plan, status}`.

Do steps 2 and 3 back to back; every other step can wait for the next one.

1. **D1**, once: `npx wrangler d1 execute ifc-jobs --remote --file migrations/0001_pro_heavy_files.sql`.
   The Worker in production keeps working on the new schema; the new Worker does not work on the old one.
2. **Runner** on the home server (see its README). It must accept 600 MB before any is sent.
   Go straight on to step 3: the new runner reports `host_pressure` more often, and the old
   Worker puts those jobs back in the queue with no pause and no limit.
3. **This Worker**, with `ENTITLEMENT_BINDING = "off"` and `ENTITLEMENT_URL` empty. Nobody new is paid yet. Accounts marked
   by hand get the 600 MB and the monthly limit from here.
4. **Web app** that knows the new limits.
5. **`ENTITLEMENT_BINDING = "on"`** in `wrangler.toml` and deploy again. The API needs no
   domain for this. Do not put its `workers.dev` address in `ENTITLEMENT_URL` instead: a Worker
   cannot fetch another one of the same account that way (error 1042). Check with a paid account that `/v1/quota` says `plan: "pro"`.

To go back: `ENTITLEMENT_BINDING = "off"` and deploy. The migration can stay.
