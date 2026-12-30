# Go-live checklist — starting to charge

> The backend steps now live next to the code: `docs/GO_LIVE.md` in `ifc-cloud-api`, with `npm run go-live` to list what is missing. Where the two differ, follow that one.

What to do, in order, to turn the paid side on. Every step is based on code that exists today: the SPA (this repo), the backend `C:/repo/ifc-cloud-api` (private) and `docs-planning/`. Nothing here has been done yet. Billing opens in **January 2027**.

> **One SPA switch:** `VITE_BILLING_ENABLED=true` (plus `VITE_API_URL` and the Clerk key, which production already has). With the flag unset, nothing changes for anyone: the account modal and dashboard keep the email capture (PR #686/#687), and the workspace checkout keeps the design-preview stub. Tests: `src/lib/cloud/pro-reserve.test.ts`, `src/lib/pricing/checkout-provider.test.ts`.

---

## 0. Before you start — gaps the code still has

Read these first. Each one blocks or limits what you can sell.

| Gap | Where | Effect |
|---|---|---|
| **The backend is in three stacked PRs**, not in `main`: `ifc-cloud-api` #10 (paid backend, flags off), #11 (sell Project, to a company), #12 (client mail, go-live check). | `ifc-cloud-api` | Merge them in that order. **Run the migrations first**: Cloudflare deploys `main` on each merge, without migrations. |
| **Pro and Project are two subscriptions.** Someone on Pro who buys Project pays both until they cancel Pro. | `ifc-cloud-api` `src/routes/billing.ts` | Tell them, or cancel Pro by hand. |
| **Slack/Teams (W4)** go through webhooks; Google Chat gets plain signed JSON, not a formatted card. | `lib/webhook-format.ts` | W4 is marked *preview* in `features.ts`. |
| **Workspace visibility** is a separate decision: `VITE_FEATURE_PRICING`. | `src/lib/pricing/pricing-preview.ts` | Turning it on also shows the design-preview controls (persona, plan, checkout-outcome pickers) in the workspace. Hide those before making the workspace public. |

---

## 1. Backend repo `ifc-cloud-api`

1. **Branches.** `feat/real-data-local` is the tip of the paid work: it already contains `feat/paid-backend-foundation`, `feat/managed-requirements` and `feat/clash-records` (checked with `git merge-base --is-ancestor`). `chore/neon` and `feat/project-history` are already on `origin/main`. So: merge **`feat/real-data-local` → `main`** (one PR), resolving the two conflicts above. Run both suites (`npm test`, the RLS tests in PAID_BACKEND.md “Run it locally”).
2. **Migrations.** 27 folders under `prisma/migrations/`, all additive (expand only). The manual **`deploy.yml`** workflow runs `prisma migrate deploy` first, then `wrangler deploy` — use it, not a local deploy. Back up the Neon branch first (Neon branch = free snapshot).
3. **Secrets** (`wrangler secret put …`, never in the toml):
   - already there: `CERT_SIGNING_KEY_PKCS8`, `DATABASE_URL`, `STATS_TOKEN`;
   - payments: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`;
   - accounts: `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SECRET` (svix);
   - storage + runner (only if you sell Reception / quality gate / cloud jobs): `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `RUNNER_TOKEN` (≥ 32 chars).
4. **Vars** (`wrangler.toml [vars]` or the dashboard):
   - `STRIPE_PRICE_ID_PRO`, `STRIPE_PRICE_ID_PRO_YEAR`, `STRIPE_PRICE_ID_PROJECT`, `STRIPE_PRICE_ID_PROJECT_YEAR` (Price ids are not secrets);
   - `R2_ENDPOINT`, `R2_BUCKET`;
   - `ALLOWED_ORIGINS` must include `https://www.ifcvieweronline.eu`;
   - `SUPER_ADMIN_USER_IDS`: the toml has the **dev-instance** user id — replace it with your production Clerk user id.
5. **Feature flags** (all default OFF except the ones marked). Turn on only what you sell:

   | Flag | Default | Turns on |
   |---|---|---|
   | `FEATURE_ACCOUNT` | on | `/entitlement`, API keys (needs `CLERK_SECRET_KEY`) |
   | `FEATURE_BILLING` | **off** | `/billing/checkout`, `/billing/portal` (also needs `STRIPE_SECRET_KEY` + a Price id, else 503 `service_disabled`) |
   | `FEATURE_QUALITY_GATE` | off | T1/T2/T5/T8 — Quality screen |
   | `FEATURE_ISSUES` | off | T6 — Issues |
   | `FEATURE_RECEPTION` | off | R1–R4 — Reception |
   | `FEATURE_WEBHOOKS` | off | I4 + W4 — webhooks and Slack/Teams |
   | `FEATURE_MAIL_QUEUE` | off | client updates outbox |
   | `FEATURE_CLIENT_LINKS` | off | P3 client links |
   | `FEATURE_AUTOMATIONS` | off | automations, value report |
   | `FEATURE_MIDDLEWARE`, `FEATURE_DRAWINGS`, `FEATURE_DRAWING_CONVERT` | off | leave off (need Fly / runner spend) |

   Never set `DEV_AUTH` or `WEBHOOKS_ALLOW_LOCAL` in production.
6. **Cron triggers** (webhook dispatcher and monthly credits): add to `wrangler.toml` `*/5 * * * *` and `0 2 1 * *` (PAID_BACKEND.md step 4).
7. **R2** (only with Reception / quality gate): bucket, S3 token, CORS rule allowing `PUT` from the app origin (step 5). Runner somewhere that scales to zero, with `API_URL` and `RUNNER_TOKEN` (step 5b). Check the free tiers first — zero-spend rule.
8. **Workers plan:** if you move off Free, uncomment `[limits] cpu_ms = 100` in `wrangler.toml`.

## 2. Payment provider — Stripe

The code is written for **Stripe** (Checkout Session, Customer Portal, webhook). `docs-planning/08` weighs a merchant of record (Lemon Squeezy / Paddle) to avoid handling EU VAT OSS yourself; switching means a new `CheckoutProvider` in `src/lib/pricing/` and a new backend route + webhook — not done. Decide before January.

1. Stripe dashboard → Products: **Pro** and **Project** (Project is one flat price for the whole company with all its projects: quantity always 1, and the quantity cannot be changed by the customer), monthly and yearly, prices from `src/lib/pricing/catalog.ts` (VAT included, for everybody). Copy the two Price ids into step 1.4.
2. Coupon for the founder offer: −30 %, duration *once* (on a yearly price, the first year), only the Pro and Project products, `max_redemptions` = `PRICES.founder.customers` (50) and `redeem_by` the end of `PRICES.founder.closesOn` in Madrid. No promotion code: the API applies it by itself (`STRIPE_FOUNDER_COUPON`). It is the only founder offer.
3. Tax: do **not** turn on Stripe Tax. As built, every price includes VAT (create the Stripe prices as tax inclusive), Stripe adds or takes off nothing, there is no reverse charge, and the workspace checkout shows the same total to everybody (`src/lib/pricing/checkout.ts`). Stripe's page asks for the billing address and, optionally, the business name and tax ID (`tax_id_collection`, in the API). **Open, for the accountant:** how to invoice and declare sales to companies in other EU countries, and to customers outside Spain in general (OSS).
4. Customer Portal: enable it (cancel, change card, invoices).
5. Webhook endpoint `https://<api>/webhooks/stripe`, events: `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`. Copy its signing secret into `STRIPE_WEBHOOK_SECRET`.
6. Do steps 1–5 in **test mode** first, then repeat in live mode.

## 3. Clerk (production instance)

From PAID_BACKEND.md step 1b:

1. Enable **Organizations**.
2. Create roles `org:owner`, `org:admin`, `org:editor`, `org:reviewer`, `org:viewer`, `org:guest`. The role given to whoever creates a company must be `org:owner`.
3. Webhook `https://<api>/webhooks/clerk` subscribed to `user.created`, `user.deleted`, `organization.*`, `organizationMembership.*`; secret into `CLERK_WEBHOOK_SECRET`.
4. Add `https://<api>` to the allowed origins if Clerk asks for it.

## 4. SPA (this repo)

In `C:/repo/ifc-cf-pages/.env.production.local` (see docs-planning/31 for the build/deploy routine — never two builds at once):

| Var | Value | Effect |
|---|---|---|
| `VITE_API_URL` | the API URL | already used by certificates; needed by every paid call |
| `VITE_CLERK_PUBLISHABLE_KEY` | `pk_live_…` | already there |
| **`VITE_BILLING_ENABLED`** | `true` | **the switch.** Account modal + dashboard: “Go Pro” opens Stripe Checkout instead of the email capture. Workspace checkout: real Stripe redirect instead of the preview stub. |
| `VITE_FEATURE_CLIENT_MAIL` | `true` | takes "Soon" off Client updates. Set it after `FEATURE_MAIL_SEND` is on in the API and `/unsubscribe/` is deployed |
| `VITE_FEATURE_AUTOMATIONS`, `VITE_FEATURE_API` | `true` | take "Soon" off Automations and API. Set them after `FEATURE_AUTOMATIONS` / `FEATURE_API` are on in the API and the runner is up |
| `VITE_FEATURE_PRICING` | `true` | only when you want plans and the workspace public (see gap table) |

Paid workspace screens read the API only with a signed-in session and `VITE_API_URL`; otherwise they show sample data. If the server answers a flag is off they say “This feature is switched off on the server for now” instead of an error.

## 5. Smoke tests (in this order, Stripe test mode first)

1. `GET https://<api>/health` → the new `API_VERSION` and `ok`.
2. Signed out, open `/` and a model: the free viewer works, **no** request to the API or Clerk before a click (docs-planning/01 rule 1).
3. With `VITE_BILLING_ENABLED` **unset** (current build): “Go Pro” still adds you to the list — nothing changed.
4. With it **on**: sign in → Go Pro → Stripe test card `4242 4242 4242 4242` → back on `/?billing=success` → within 30 s the account shows **Pro** (`ClerkSessionBridge` polls `/entitlement`). Check the `users` row and the Stripe webhook log (200).
5. Declined card `4000 0000 0000 0002` → back with nothing charged; cancel on the Stripe page → `?billing=cancel`.
6. Customer Portal opens from the account; cancel there → `customer.subscription.updated` → plan back to free at period end.
7. Workspace (`?preview=pricing` until public): Quality, Reception, Integrations show “Connected to your workspace”; add a webhook to a Slack test channel and see the alert; remove it.
8. A flag you left off (e.g. `FEATURE_MIDDLEWARE`) → its screen says it is switched off, nothing breaks.
9. Repeat 4 in live mode with a real card and refund yourself from the Stripe dashboard.

## 6. Rolling back

- SPA: remove `VITE_BILLING_ENABLED` and rebuild — the email capture comes back.
- API: `FEATURE_BILLING=false` (a var, no deploy) → checkout answers 503 `service_disabled`, which the SPA already turns into the waitlist.
- Migrations are additive: no down-migration needed to roll back code.
