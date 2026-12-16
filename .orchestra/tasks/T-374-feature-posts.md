# T-374 — Feature posts for delivery control (×10 languages)

Branch `feat/feature-posts`. Four posts that build topical authority around the free delivery control page (`/delivery/`, T-372) and the paid "IFC delivery control" direction (SPINE). Optional post 5 (IFC 4.3 infrastructure deliveries) skipped: `ifc-4-3-validation-false-positives` and `ifc-4-3-infrastructure-explained` already cover that query.

## Posts (EN URL; same slug under /<lang>/blog/ for es de fr pt it ca zh ja th)

| Slug | Category | Target queries | Not to cannibalise |
|---|---|---|---|
| `/blog/ifc-delivery-control-walkthrough/` | delivery | ifc delivery control, check IFC submissions, accept or reject IFC model, IFC requirements package | review-subcontractor-ifc-models (paid workspace preview) |
| `/blog/ids-template-for-subcontractors/` | validation | IDS template, sample IDS file, IDS for subcontractors, information delivery specification example | ids-information-delivery-specification-guide (what IDS is), ids-check-local-workflow |
| `/blog/ifc-handover-acceptance-iso-19650/` | delivery | IFC handover checklist, ISO 19650 acceptance, review and accept information model | iso19650-ifc-checklist + how-to-check-ifc-model-before-delivery (sender side), ifc-acceptance-criteria (the table) |
| `/blog/verifiable-ifc-quality-report/` | validation | IFC quality report, prove BIM model quality, verifiable IFC report, IFC SHA-256 | ifc-model-handover-documentation |

## Files
- `src/lib/blog-delivery-control-en.ts` — structure + EN words (`buildDeliveryControlPosts`).
- `src/lib/blog-i18n/delivery-control-<lang>.ts` ×9, wired in each pack and `blog-posts.ts`.
- `public/samples/ids/subcontractor-delivery-baseline.ids` — downloadable sample IDS (5 specs, IFC2X3/IFC4/IFC4X3_ADD2), guarded by `src/lib/ids/ids-public-sample.test.ts`.
- Images `public/blog/images/delivery-control-*.jpg` (captures of `/delivery/?demo=1` on a production build), covers + hero variants via `scripts/og/build-blog-covers.mjs`.

## Links / CTAs
- Every post: callout to `/delivery/?demo=1` (+`&lang=xx`), related posts, a `tool` block (validator or fix guides). Handover post links 5 `/fix/<rule>/` guides per language and the `/fix/` hub; walkthrough links `/fix/`. Validation-category posts get the validator pillar link from Blog.tsx. End-of-post lead form comes from BlogCta; early access form is named on /delivery/.

## Honesty
Claims follow `src/lib/delivery/*`: local only, report = file SHA-256 + report fingerprint, proves "not edited / this file", not who ran it. Signed certificate, portal, hosted history = early access. No prices, no AI.
