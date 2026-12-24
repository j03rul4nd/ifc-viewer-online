# Product strategy — BIM Quality Assurance & Delivery Platform

> **Status:** source of truth for product direction from 2026-12-09 (D-38).
> It **refines** the conformance-CDE direction of 2026-07-04 (`docs/CDE_VISION.md`,
> `docs/CDE_ROADMAP.md`, D-27/D-28); it does not replace it. Where the two
> disagree, this document wins. Private detail (prices, costs, calls) stays in
> `docs-planning/` (gitignored), mainly docs 16, 25, 32 and 52.

## 1. Direction

From "free IFC viewer with premium extras" to a **BIM quality assurance and
delivery platform** for small and mid-size architecture, engineering and BIM
consulting firms: check, coordinate and hand over models with evidence and
traceability.

- The free viewer stays the acquisition engine (SEO, embeds, plugins). Nothing
  free today becomes paid or worse.
- Money is made when the work becomes **recurring and shared**: the same
  project, revision after revision, in front of a client or a supplier.
- Defensible position (unchanged from 2026-07): neutral checker (not a CDE
  vendor grading its own files), browser-first privacy (the IFC does not leave
  the machine unless the customer opts in), and an IDS/validation engine we own.

## 2. The ten modules → one flow

The modules are views of one flow, sharing one revision identity
(file sha256) and one evidence format:

`Project → Requirements (IDS/EIR/tender) → Revision upload → Quality Gate
(validation + IDS + naming + clashes) → Issues (BCF) → new Revision → Model Diff
→ re-check → Approval → Report / Delivery link`.

## 3. What exists today (verified in code, 2026-12-09)

Status: **live** (production), **dark** (built, off or not deployed), **partial**, **none**.

| Module | Status | Where it lives | Reuse |
|---|---|---|---|
| Viewer & model intelligence (properties, measure, section, federation, takeoff) | live | `src/lib/*`, `src/components/` | as is |
| Validation engine — 44 rules, Health Score | live | `src/lib/validator.ts`, `quality-score.ts` | evidence source for the gate |
| IDS 1.0 (all facets, bSI test cases), EIR→IDS, Excel→IDS | live | `src/lib/ids/`, `src/lib/eir/` | as is |
| Auto-fix (GUIDs, names) with measured after-score | live | `src/lib/autofix/` (D-36) | as is |
| Delivery check vs. package, fingerprinted report, CSV/HTML | live | `src/lib/delivery/` | **evidence input of the gate** |
| Quality Gate — 5 outcomes, blocking/observation/review, waivers, versioned policy | **partial (new, 2026-12-09)** | `src/lib/quality-gate/` | pure engine; UI and persistence next |
| Quality Gate server side (versions, /quality) | dark | `ifc-cloud-api` PR #1 (`FEATURE_QUALITY_GATE`) | merge after first payment |
| Clash detection (hard/clearance, matrices, grouping, suppressions, trend across versions, BCF) | live (Pro-gated, browser) | `src/lib/clash/` (BVH narrow phase, perf tests) | as is |
| Model diff (GUID + geometric matching, split view, report, BCF sync) | live | `src/lib/compare/` | as is; aggregate quantity deltas are the gap |
| BCF import/export, viewpoints | live | `src/lib/bcf*.ts` | as is |
| Team BCF issues (assign, comment, close) | dark | `ifc-cloud-api` `/issues` | |
| Signed certificate + public verify | live | `src/lib/certify/`, `cf-worker` | as is (frozen contract) |
| Organizations, roles, guests, ISO 19650 states, audit log | dark | `ifc-cloud-api` PR #1, Clerk orgs | needs Neon |
| Cloud storage of revisions | dark | v6 R2 presigned uploads | needs paid infra |
| Tender Compliance Manager (requirements with source refs, status, evidence) | partial | `src/lib/requirements/` (requirements link, ISO naming), `ManagedRequirementsPanel` (dark) | extend, see §6 |
| Professional reports with logo | partial | delivery HTML report; `CertificateBrand` dark | |
| Entitlements decoupled from payment provider | partial | `src/lib/plans/entitlements.ts`, `features.ts`; server checks in v6 | |
| openCDE Foundation / Documents / BCF API | none | — | Phase 4 |
| Billing | none (opens January 2027) | — | |

## 4. Earlier decisions this pivot touches

| Earlier decision | Status | Why |
|---|---|---|
| D-27 / D-28 (privacy invariant, immutable Submission, append-only AuditLog) | **kept** | Same foundations the gate needs. |
| Zero infra spend until the first paying customer | **kept** | The paid MVP is browser-first; server pieces switch on per customer. |
| Billing opens January 2027, founder −30 % first year only | **kept** | |
| Public prices in `src/lib/pricing/plans.ts`: Pro 29 €, Project 149 € (5 seats), API 99 € | **kept for now** | The pivot's 29/79/199 is a hypothesis (§7). Pro already matches. |
| `features.ts` `quality_gate` (T1) planned as Team + server | **amended** | The gate itself is browser-side and can ship in Pro; history/sharing stays server-side and team. |
| Roadmap v2 "distribution-led" and the Health Score as the hook | **kept** as acquisition | Monetization now leads with the gate, not the score. |

## 5. Paid MVP (first thing to sell, January 2027)

**"Gate your delivery"**, for one BIM coordinator or consultant (Pro):

1. Pick or write a gate policy (score threshold, IDS file, rules that block,
   naming, clash budget), versioned.
2. Run it on a revision in the browser → approved / approved with
   observations / rejected / pending review / processing error, with the
   reason for each check and justified waivers.
3. Export a branded report + BCF of the failures; the result is bound to the
   file hash, the policy fingerprint and the time.
4. Next revision: Model Diff + clash trend + "what got worse" against the last
   gate result.

Why this first: every evidence source already exists (live), no server is
needed (zero spend holds), and it is the moment a coordinator has to justify
work to someone else — the strongest willingness-to-pay signal we have.
Team/Project features (shared policies, approvals, storage, guests) follow as
**guided pilots** on the dark backend, switched on per customer.

## 6. Roadmap with real dependencies

| Phase | Epic | Depends on | Status / next step |
|---|---|---|---|
| 0 | Audit + this document + D-38 | — | done 2026-12-09 |
| 1 | QG-1 gate engine (pure) | delivery report | **done** (`src/lib/quality-gate/`) |
| 1 | QG-2 gate panel in /delivery/, policy editor, waivers, local policy store | QG-1 | **done** (`GatePanel.tsx`, `policy-store.ts`) |
| 1 | QG-3 gate report (HTML/PDF) with logo + BCF of failing checks | QG-1, delivery HTML | **done** (`report.ts`, branding in `GatePanel.tsx`) |
| 1 | QG-4 local gate history per model + "what got worse" | QG-1 | **done** (`history.ts`, history section in `GatePanel.tsx`) |
| 1 | ~~QG-5 clash evidence feed~~ **done**: opt-in in-file scan in /delivery/ (duplicates + structure × services), evidence per file sha; federated coordination stays in the viewer clash panel | QG-1, clash | |
| 1 | ~~Gate verdict in the Result column~~ **done** (badge next to Meets / Does not meet, kept in step with the panel) | delivery | |
| 1 | ~~DIFF-1 aggregate deltas~~ **done**: count and volume per class (before/after/Δ) in the revision panel and the XLSX "Quantities" sheet. Area pending: the geometry fingerprint has no surface area | compare | |
| 2 | Org/project/revision persistence, approvals, ISO 19650 states, team issues | first payment → Neon (v6) | dark, merge per pilot |
| 2 | Shared policies ("house standard"): **local slice done** — export/import policy file, policy travels in the package link and JSON and seeds the receiver; org-wide storage and external review links with expiry still need v6 | v6 | |
| 3 | Tender Compliance: requirement records with source doc/page, method, owner, status, evidence; compile verifiable ones to IDS/gate checks; optional AI proposals (opt-in, never auto-approved) | QG-1, requirements link | **designed** (`docs/product/TENDER_COMPLIANCE.md`, D-39); TC-1 core, TC-2 register panel, TC-3 evidence loop, TC-4 matrix (XLSX/print) + IDS import, TC-5 local PDF clause extraction done; next TC-6 (opt-in AI proposals) |
| 3 | Smart clash: soft clashes, ownership routing, new/resolved/persistent across versions (trend exists) | clash | |
| 4 | openCDE Documents/BCF API, batch validation, webhooks, supplier intake (Reception) | v6 | |

## 7. Pricing hypothesis (to validate, not shipped)

The brief proposes Pro 29 € · Studio 79 € (5 users) · Business from 199 €.
Current public prices: Pro 29 € · Project 149 € (5 seats) · API 99 €.
Since 24 Dec 2026 Project is **one price per company with all its projects**, not
per active project: a coordinator with six projects would have paid 894 € a month.
What bounds the cost is shared by the company (5 seats, 50 GB, 150 checks a month).
Difference is only the team tier (79 vs 149 €). **Not changed** until tested:

- Test: founder-list emails and pilot calls offer the team tier at both price
  points to separate cohorts; signal = pilot accepted with a card on file.
- Kill/raise criterion: if fewer than 3 of the first 10 qualified team calls
  accept 149 €, test 79 €.

Margin rule unchanged: nothing unlimited on the server; every server feature
has fail-closed caps (KV counters, kill switches default off).

## 8. Metrics that mean "will pay"

Tracked cookieless in PostHog (existing system). Signals, in order of strength:
a gate policy saved and reused on a second revision; a gate report exported or
sent; a second revision of the same stem checked within 30 days; an IDS file
imported; clash test saved. One-off "open an IFC" sessions are acquisition
only. Business metrics (MRR, ARPA, churn, gross margin, cost per check) start
with billing in January 2027.

## 9. Guardrails

No compliance certification claims (results are evidence that a check ran);
no client models or contracts sent to AI providers without explicit opt-in;
no production deploy, destructive migration or spend without the founder's yes.
