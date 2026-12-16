# T-372 — IFC delivery control (requirements package + submission check)

## Demo URL (for landing / blog epics)

- **Demo (pre-filled requirements + 4 sample submissions checked in the browser):** `https://www.ifcvieweronline.eu/delivery/?demo=1`
- **Workspace (empty, receiver starts here):** `https://www.ifcvieweronline.eu/delivery/`
- A subcontractor link looks like `https://www.ifcvieweronline.eu/delivery/#r=<payload>` (payload in the fragment, never sent to a server).
- `?lang=es` (etc.) forces a language, as everywhere else. 10 languages.
- Analytics surface name: `delivery_control`.

## What it is

The paid product direction (D-370) is "IFC delivery control" for contractors / engineering firms that **receive** models. This page is its free, local core:

1. **Requirements package** (receiver, tab 1): title, issuer, minimum Health Score + rule profile (`basic`, `quality`, … or all rules), an IDS (import `.ids` or pick a built-in example), ISO 19650 file-name convention (same editor as the viewer's requirements links). Exports:
   - **Package file** `<title>.ifcreq.json` (`format: "ifc-delivery-requirements"`, `version: 1`, wraps the same `RequirementsPayload` the viewer's `#r=` links use). Re-open it with "Open a package or .ids file"; a bare `.ids` also opens as a package.
   - **Subcontractor link** `/delivery/#r=…` (deflate-raw + base64url, max 8000 chars; a big IDS says "send the package file instead").
2. **Submission check** (tab 2 / supplier view): drop several IFC files; each is checked headlessly, one at a time (isolated validator worker + IDS worker; the file never enters the 3D scene or stores). Per file: pass/fail per requirement, failing IDS specs, ISO naming issues, and a fix list from the remediation corpus (rule label + how-to-fix, localised).
   - **Report** per file: HTML (printable to PDF, embeds the JSON), JSON. Carries the file's SHA-256 and a **report fingerprint** = sha-256 of the canonical report JSON (`lib/certify/canonical`). Honest wording: it proves "not edited after the check" and "this exact file", not who ran it (the hosted signed certificate is the paid part).
   - **Receiver**: drop IFCs and/or the reports subcontractors sent → summary table, "Report not edited / edited after the check", "Same file as the report" when both are dropped, "made for another package" warning; Accept / Reject per file (kept in this browser, keyed by package id + file hash); exports **CSV** (formula-safe), **PDF** (print of the summary), **BCF** per file or all failing files (element issues + IDS failures).
3. **Early access** card (portal, hosted history, notifications): email via `/subscribe` with source `delivery_control:early_access:<role>` → `email_captured` (from NotifyMeForm) + `lead_submitted` `{ topic: 'delivery_control', category: 'early_access', role, source: 'delivery_control' }`. No billing.

Supplier mode = opened from a `#r=` link: package locked, no tabs, "download the report and send it".

## Analytics (counts/booleans only, never names)

| event | props |
|---|---|
| `requirements_package_created` | has_score, has_ids, has_naming, has_profile, source (`builder`/`imported_ids`/`imported_package`) |
| `submission_link_created` | has_score, has_ids, has_naming |
| `submission_checked` | pass, role, batch_size, score_bucket, ids_pass?, naming_pass?, demo |
| `submission_report_downloaded` | format (`html`/`json`/`csv`/`pdf`/`bcf`), scope (`single`/`summary`), pass? |
| `email_captured`, `lead_submitted` | early-access form, source `delivery_control…` |

## Files

- `src/lib/delivery/package.ts` — package file + `/delivery/` link codec, `packageId`.
- `src/lib/delivery/submission.ts` — report build/fingerprint/verify, fix hints, CSV, report + summary HTML (pure, no `t`).
- `src/lib/delivery/run-check.ts` — headless check of one file (validateBytes + runIds + checkNaming).
- `src/lib/delivery/delivery.test.ts` — encode/decode, check results, tamper detection, CSV safety.
- `src/components/delivery/*` — view, builder, download helpers.
- `src/locales/*/delivery.json` (+ `delivery-parity.test.ts`) — lazy namespace like `sketch`.
- `scripts/seo/generate-delivery-page.ts` — static `dist/delivery/index.html` shell (title, canonical, FAQ JSON-LD).
- `App.tsx` — route `delivery` (before the `#r=` → viewer rule); the viewer's `#r=` handler ignores `/delivery/`.

## Not done / follow-ups

- Hosted, server-signed certificate per submission (existing dark certify backend) — shown as early access only.
- IfcProject status/revision cross-check (`n.pj`) is evaluated on the file name only in /delivery/ (headless, no IfcProject read yet).
- Not in the sitemap yet (SEO epic decides).

## Verification (2026-12-04)

- `tsc -b` 0; `npm run build` OK (writes `dist/delivery/index.html`).
- vitest: new `src/lib/delivery/delivery.test.ts` + `src/locales/delivery-parity.test.ts` green; full suite has 12 failures, all pre-existing in `scripts/` (blender, shopify, seo sitemap/landing-chrome/blog-images, modal-migration, viewport-lane, colour-guard for other files). None touch delivery files.
- Browser-tested on the production build (`vite preview`): the demo checks 4 repo models (poblenou A/S/M + HelloWorld): 1 meets, 2 fail the "has walls" IDS, 1 fails ISO naming. The subcontractor link opens supplier mode and checks `hotel-vela/BCN-IVO-ZZ-XX-M3-M-0002.ifc`. A re-dropped HTML report shows "Report not edited · Same file as the report"; an edited JSON shows "Report edited after the check". Mobile 375 px OK. Shots in `T-372-shots/`.
- The sample models are clean, so they all score 100 on the `quality` profile and the demo's fix list reads "No rule found problems". A model with rule issues shows the localised fix hints.

## Verifier fixes (2026-12-04, second PR)

1. **Demo stall**: demo models now download one at a time with up to 3 attempts and are queued as each arrives (before, one failed `fetch` in `Promise.all` threw an unhandled "Failed to fetch" and dropped the whole demo). A validator or IDS worker that fails (WASM fetch, crash, watchdog) gets one fresh retry (`withRetry` in `run-check.ts`); if it still fails, the row shows "could not be read · Retry" instead of a fake "Does not meet". Production preview: demo ran 3 times in a row, ~2 s each, 4/4 files, no console errors. An injected worker failure recovered by itself; a persistent one showed Retry, which then completed.
2. **One `lead_submitted` per early-access signup**: `trackEmailCaptured(props, lead?)`. NotifyMeForm passes `lead={{ surface: 'delivery_control', … }}`, which replaces the generic `email_capture` lead instead of adding a second event.
3. **Decisions per submission**: `submissionId()` = file name + check time for an IFC check, and the report file's own hash for a dropped report. The same bytes sent twice are judged separately, and the CSV takes each row's own decision.
