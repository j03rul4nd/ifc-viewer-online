# T-373 — Paid-direction pages (D-370)

Source: docs/business-growth/07 (landings per ICP, VSL verdict, two scripts), 06 (prices), 08.

## What shipped
- **IFC delivery control** ×10 — `scripts/seo/generate-offer-landings.ts` (`npm run seo:offers`), copy in `scripts/seo/offer-landings/copy-<lang>.ts`.
  EN `/ifc-delivery-control/`, ES `/es/control-entregas-ifc/`, DE `/de/ifc-lieferkontrolle/`, FR `/fr/controle-livraisons-ifc/`, PT `/pt/controlo-entregas-ifc/`, IT `/it/controllo-consegne-ifc/`, CA `/ca/control-lliuraments-ifc/`, ZH/JA/TH `/xx/ifc-delivery-control/`.
  The buyer pages `/for-contractors/` (`/es/para-constructoras/`…) stay the buyer story; these pages are the offer (no shared slugs, test-guarded).
- **One-off IFC compliance report (19 €)** ×10 — EN `/ifc-compliance-report/`, ES `/es/certificado-ifc/` (the free tool page `/es/informe-calidad-ifc/` is untouched), DE `/de/ifc-pruefbericht/`…
- Page order: outcome hero → 3 measurable outcomes (labelled estimates) → cost of doing nothing → demo video → 4-step clickable demo → ROI calculator (delivery only) → price (Project 149/119 €, founder −30 %; report 19 €, pack 5 = 69 €, Pro 29/24 €) → objections → trust/privacy → early-access form → FAQ.
- **Honest CTA**: billing off. The primary button jumps to `#early-access`; the form posts to the email Worker with source `offer:<page>:early_access`, then fires `email_captured` + `lead_submitted`.
- **Live demo**: `LIVE_DEMO` in `offer-landings/pages.ts` is `null` because T-372 has no demo URL yet, so "try it" goes to the free validator. Set it when T-372 ships and run `npm run seo:offers`.
- **Videos (doc 07 §4 verdict: no long VSL, short demos)**: `public/videos/offer/delivery-demo.webm` (84 s, 3.1 MB) and `report-demo.webm` (63 s, 3.1 MB). Both are real Playwright recordings of the viewer with the repo fixture `Ifc2x3_Duplex_Architecture.ifc` and the IDS `scripts/video/fixtures/project-requirements.ids` (5 requirements; the fire-rating one fails on 57 walls). No sound, `preload="none"`, no autoplay, poster, WebVTT captions ×10 written from the copy (`public/videos/offer/captions/`). Recorder: `node scripts/video/record-offer-demos.mjs delivery|report` (dev server on :3373, headed Chrome; headless renders a blank 3D view).
  - webm only: this machine only has Playwright's ffmpeg build (VP8 only, no x264), so there is no mp4. The generator adds an mp4 `<source>` automatically if `*-demo.mp4` is ever added.
  - The two videos are about 84 s and 63 s, a bit over the delivery script's 75 s; caption timings follow the actual recording.
  - The report video shows the app's own "Copy for AI" button in the validation panel (product UI, not our copy). Re-record if that is unwanted.
- **Step demo** uses 4 stills per video (`*-step-1..4.jpg`). Report steps 1 and 2 look nearly identical; could be improved later.
- **Events** (surface `offer_page`, props page/icp/lang): `landing_viewed`, `cta_clicked{cta}`, `demo_video_played{video_id}`, `demo_video_progress{video_id,pct 25/50/90}`, `interactive_demo_step{step}`, `roi_calculated{models/hours/rate buckets, returned_pct, hours_saved, net_eur}`, `lead_form_focus`, `email_captured`, `lead_submitted`, `lead_form_error`. Same cookieless PostHog EU pattern as /pricing/, skipped on opt-out/GPC/DNT/localhost.
- **ROI**: hours = models × h/model × (1 + returned %) × 0.75; money = hours × rate; net = money − 149 €. The 0.75 and the defaults (20 models, 1.5 h, 40 %, 45 €/h) are stated as assumptions on the page.
- **Buyer pages ×10**: the main button now opens the offer's early-access form (contractors → delivery, engineering → report), and an offer box under the hero plus a related link point to the offer page.
- **Home "viewer at work"**: two new real-capture cards, *IDS check* (frame of the demo video) and *delivery control* (review-queue capture, sample data, early access). Five cards in total; the language shells' share-image alt now looks up the skyline card by id.

## Checks
- `tsc -b` 0. Targeted suites: offer, solution, serp-budget, home landing → 162/162. Full suite: see the PR.
- Already failing on main, not caused by this work: `core-landings` "lists every page… in the sitemap" (the sitemap has duplicate pricing blocks after core) and `landing-chrome` idempotence on `public/agv-digital-twin` (CRLF in the working copy).
- Browser: static server on `public/`, Playwright, EN/DE/ES × desktop 1366 / phone 390, both offer pages plus /es/para-constructoras/ and /de/fuer-ingenieurbueros/: no console errors, no horizontal overflow, ROI output verified (30 models → 47 h, 2.126 €, 1.977 €), events recorded. Screenshots in `T-373-shots/` (script `scripts/video/shots-offer-pages.mjs`).
- Translations: ES was proofread; the other languages passed only shape, length and link-key checks.
