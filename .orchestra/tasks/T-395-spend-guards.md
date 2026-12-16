# T-395 — Spend guards: inventory of metered resources + hard caps in code

Rule: spend 0 until paying users. Every server-side feature fails closed (KV counters, per-IP limits, kill switches). Nothing deployed by this task. Prices/limits as known 2026-12 (see T-394) — re-check pricing pages before relying on them.

## 1. Inventory
| Resource | Where used | Free limit | Over the limit | Card matters? | Guard in code |
|---|---|---|---|---|---|
| CF Workers requests/CPU (`ifc-viewer-email-capture`, `ifc-viewer-models`, `ifc-api`) | cf-worker, cf-models, ifc-cloud-api | 100k req/day, 10 ms CPU/req | Free plan: requests error (1027), not billed | Only if upgraded to Workers Paid ($5 + overage) | Rate Limiting bindings (SUBSCRIBE 5/min, REPORT 60/min, CERTIFY/LOOKUP in ifc-api); /r edge-cached. NEW: global daily write cap |
| CF Pages Functions (`cf-pages/functions` proxies: /api/lead, /api/booking, /api/requests, /r, /badge, /bench) | cf-pages | Count against Workers 100k/day | Same as Workers | Same | Proxy only; caps enforced in the Worker |
| CF KV `LEADS`, `BENCH` | worker.js, lead-mail.ts | 100k reads, **1k writes/day**, 1 GB | Free: ops fail (errors), not billed | Paid plan bills overage | NEW: `spend:writes:<day>` cap 300 guarded writes/day (clamped), fails closed → 503 "try later" |
| CF R2 (`besco-*` buckets, kept on purpose) | not called by app code | 10 GB, 1M A / 10M B ops, egress 0 | **Billed** if R2 enabled with card | Yes | None needed now (no app writes); keep ops manual |
| Model downloads / egress | cf-models assets (Pages/Workers static) | Static assets free/unlimited | — | No | n/a |
| Resend emails (lead confirmation, booking mails) | lead-mail.ts, worker.js sendBookingMail | 3,000/month, 100/day; 1 domain; audience contacts limited | Free: sending refused; paid plan bills | Yes if on paid plan | Was: lead daily cap only (env, unclamped). NEW: shared `spend:mail:<day>` ≤50 and `spend:mail:<month>` ≤2,500 for ALL mails (clamped, fail closed), `KILL_MAIL`; LEAD_MAIL_LIVE still default off |
| Resend Audiences (/subscribe contact upsert) | worker.js | free contact limit | refused | — | per-IP 5/min + global write cap + `KILL_SUBSCRIBE` |
| PostHog events | src/lib/analytics.ts | 1M events/month | Billed past quota **unless billing limit set** | Yes | Was: identified_only, no autocapture, bot/local filter. NEW: per-session cap 20/event, 200 total, `perf_struggle_detected` sampled 25%, `VITE_ANALYTICS_OFF=true` kill switch |
| Clerk MAU | auth | 10k MAU | Billed on Pro only | Yes if Pro | None in code; stays on free plan |
| Cloud API DB (Supabase now, Neon planned) | ifc-cloud-api (DARK, not deployed for paid) | Neon 0.5 GB, ~100 CU-h | Neon free: suspends, no bill | Yes if Launch | CERTIFY/LOOKUP limiters; no keep-alive pings (would eat CU-h) |
| Map/DEM/tiles (OpenFreeMap, OpenTopoMap, AWS terrarium tiles, ArcGIS imagery, GSW tiles) | browser, src/lib/geo… | Free public endpoints, no key | Throttled/blocked by provider, never billed to us | No keys of ours | None needed (client-side, no API key) |
| Google Drive picker | browser OAuth | user's own quota | — | No | n/a |
| Cron triggers | none in cf-worker / cf-models / ifc-api wrangler | 5 free | — | — | Confirmed no `crons` — keep it that way (no keep-alive) |

## 2. Guards added (code)
- `src/lib/spend/spend-guard.ts`: `clampCap`, `takeDaily` (KV daily counter, fail closed on missing/broken KV), `mailBudgetOk`/`recordMail` (daily ≤50, monthly ≤2,500, shared), `killed` (`KILL_<FEATURE>` / `KILL_ALL`), `gateWrite`.
- `cf-worker/worker.js`: every POST/PUT/PATCH/DELETE to /subscribe, /lead, /requests, /booking, /bench passes `gateWrite` → 503 `{error:'paused'|'busy', message}` + `Retry-After: 3600` (friendly, no retry loop). /unsubscribe never blocked. Booking mail uses the shared mail budget.
- `src/lib/leads/lead-mail.ts`: lead mail uses shared budget; `LEAD_MAIL_DAILY_CAP` clamped to ≤50.
- `src/lib/spend/event-budget.ts` + `analytics.ts`: PostHog per-session budget, sampling, `VITE_ANALYTICS_OFF`.
- `trackSectionViewed(section, props?)` → `section_viewed`, once per section per path, under the same budget (used by the home story, PR #770).
- Env knobs (all optional, safe defaults): `KILL_SUBSCRIBE|LEAD|REQUESTS|BOOKING|BENCH|MAIL|ALL`, `WORKER_WRITE_DAILY_CAP` (≤300), `LEAD_MAIL_DAILY_CAP` (≤50), `MAIL_MONTHLY_CAP` (≤2,500).
- Tests: `src/lib/spend/spend-guard.test.ts` (counters, clamps, fail-closed, worker 503, event budget).

## 3. Checklist for Joel (15 min, dashboards)
- [ ] **Cloudflare**: stay on Workers **Free** (not Paid). Billing → no card, or remove it. R2: if a card is on file R2 bills — check Billing → Usage; set Notifications → "Usage based billing" alert. Don't enable Workers Paid "just for limits".
- [ ] **Neon** (when created): Free plan, no card. Never add a ping/cron to keep it warm.
- [ ] **Resend**: Free plan, no card. Usage page alert if offered.
- [ ] **PostHog** (EU): Billing → set **billing limit $0** for Product analytics (and session replay/feature flags off/0). Without a limit it bills past 1M.
- [ ] **Clerk**: Free plan, no card; Dashboard → Billing shows MAU.
- [ ] **Vercel** (if still linked): Hobby, no card.
- [ ] Alerts: Cloudflare Notifications (Workers usage, billing), PostHog usage email, Resend usage mail at 80%.
- [ ] On deploy of this Worker: no new secrets required; to pause a feature: `wrangler secret put KILL_SUBSCRIBE` = `true` (or add to `[vars]`).

## Informe
STATUS: done · guards in code, not deployed. Known limit: KV counters are read-then-write (not atomic) → under bursts can exceed by a few; caps sit far below free limits for that reason. ifc-cloud-api not modified (read-only): it has per-IP limiters but no global daily cap — follow-up when it is deployed on Neon.
