# T-391 — Connect inline email captures to the mail system

## Audit (all captures already POST to the Worker `/subscribe`)
| Capture | Source tag | Interest (derived in Worker) |
|---|---|---|
| Pain card (PainUpgradeCard) | `pain:<kind>` (score_low / ids_fail), surface pain_validation | report_19 |
| Perf struggle notice | `perf_struggle:<trigger>`, surface perf_struggle | streaming |
| LargeFileDoor | `large_file:<MB>` | streaming |
| Batch folder door | `batch_folder` | streaming |
| Clash gate | `clash:early_access:<surface>` | clash |
| Delivery control early access | `delivery_control:early_access:<role>` | delivery_control |
| Delivery demo offer | `delivery_demo:project_plan` | project_plan |
| /pricing single form (generated page, not touched) | `pricing:<plan>` | pro / project_plan |
| Offer landings (generated, not touched) | `offer:<page>:early_access` | by page keyword |

Gaps found and fixed: the Worker only kept `{source, locale}` in Resend and had no copy of its own, so
there was no list by interest, no consent record and no way to follow up 1:1. NotifyMeForm sent no
surface/interest/consent and showed no purpose/unsubscribe line.

## What changed
- `src/lib/leads/lead-mail.ts` (pure, imported by `cf-worker/worker.js`; wrangler bundles it):
  `normalizeSubscribe` (email, source, surface, interest, plan, locale, consent), `interestOf(source)`,
  `recordLead` (KV `sub:<interest>:<sha256(email)>`, one record + at most one mail per email per interest,
  repeat signups bump `count`), daily send cap (`LEAD_MAIL_DAILY_CAP`, default 50) on top of the per-IP
  SUBSCRIBE_LIMITER, HMAC unsubscribe tokens, confirmation mail via the editorial `renderIssue`
  (es/en, others fall back to en; no tracking pixel; List-Unsubscribe + one-click header).
- Worker: `/subscribe` stores in LEADS KV first (lead kept even if Resend fails), Resend contact gets
  surface/interest/plan; new `GET|POST /unsubscribe?e=&t=` (KV flag + Resend contact unsubscribed);
  new `GET /subscribers[?interest=][&source=][&format=json]` (Bearer LEADS_ADMIN_TOKEN, CSV by default).
- Front: `NotifyMeForm` shows a consent line (`common:notify.consent`, ×10) and sends surface/interest/consent.
- `scripts/leads/list-leads.mjs`: leads grouped by interest for 1:1 follow-up.
- Resend legacy Audiences have no tags: segmentation lives in KV (`interest`) and in the contact `data`;
  sent mails carry a Resend tag `interest=<x>`.

## Not done
- Nothing deployed, nothing sent. /admin UI tab not added (script + endpoint instead).
- Mail copy is es/en only; generated /pricing and offer pages don't send consent text (owned by another agent).

## How Joel turns sending on
1. Resend → Domains: check `ifcvieweronline.eu` is **Verified** (already used by BOOKING_FROM; EU region).
2. `cd cf-worker`
3. `wrangler secret put LEAD_UNSUB_SECRET` (any long random string, e.g. `openssl rand -hex 32`)
4. `wrangler secret put LEADS_ADMIN_TOKEN` (if not set yet; needed for /subscribers and the script)
5. In `wrangler.toml` `[vars]` add:
   `LEAD_MAIL_LIVE = "true"`, `LEAD_MAIL_FROM = "Joel · IFC Viewer Online <hola@ifcvieweronline.eu>"`
   (optional `LEAD_MAIL_DAILY_CAP = "50"`, `LEAD_MAIL_REPLY_TO`). Without `LEAD_MAIL_LIVE="true"` nothing is sent.
6. `wrangler deploy`
7. Check: `LEADS_ADMIN_TOKEN=... node scripts/leads/list-leads.mjs` and sign up once with your own email.
Turn off: remove `LEAD_MAIL_LIVE` (or set "false") and `wrangler deploy`.

## Verification
- `src/lib/leads/lead-mail.test.ts`: interest mapping, payload, dedupe, cap, unsubscribe token, copy
  fallback, and the Worker's `/subscribe` + `/subscribers` in process with Resend mocked.
