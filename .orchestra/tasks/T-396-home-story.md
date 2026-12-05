# T-396 — Rewrite the home page as one story

## Who lands (SPINE.md, D-370)
- **BIM coordinator at a contractor or engineering firm** (ICP). Receives models from subcontractors and designers; has to accept or reject them.
- **Engineer or designer delivering a model.** Wants it accepted first time, without a round of comments.
- **Anyone searching "ifc viewer"** (most of the traffic, GSC). Has a file and wants to open it, free, now.

Their question in the first 5 seconds: *"Can I open my IFC here, now, for free, and will it tell me if the model is any good?"*
Answer above the fold: yes, drop it in, a score in seconds, nothing uploaded.

## Narrative, section by section
| # | Section | Purpose | One next action | Event |
|---|---|---|---|---|
| 1 | **Hook** (hero) | The pain in their words: a model sent back, a model accepted that should not have been. h1 = searched term + result. | Open an IFC (one primary button; sample model and delivery check as text links). | `landing_cta_clicked` (existing, App.tsx), `section_viewed:hero` |
| 2 | **Proof** | The Health Score capture: 77/100, what to fix first, painted in 3D. Real capture, real numbers. | Same button: open your own. | `section_viewed:proof` |
| 3 | **How it works** | 3 steps with numbers: drop the file (nothing uploaded) → score 0–100 from 44 rules in seconds → fix, export, send the report. | Open an IFC. | `section_viewed:how` |
| 4 | **The two jobs** | Deliver a clean model (IDS capture) / accept a subcontractor's model (review queue capture). Developers get one text link to the SDK. | Check against IDS / see the delivery check. | `section_viewed:jobs` |
| 5 | **Trust** | Runs locally (verify in DevTools), open source, IFC2x3/IFC4/IFC4.3, exports from Revit, ArchiCAD, Tekla, Allplan... Comparison with Solibri/Flinker stays as the objection table. | Read the privacy policy / GitHub (text links). | `section_viewed:trust` |
| 6 | **Paid step** | After the reader has seen the free tool: delivery control for receivers, honest early access, price on /pricing/. | Request early access (delivery control page). | `section_viewed:paid` + existing `pro_entry_click` on pricing link |
| 7 | **More** | The rest of the viewer (city context captures, features list), the guides, fix pages and integrations: internal links for SEO, low on the page. | Any link. | `section_viewed:more` |
| 8 | **FAQ** | Objections: upload? NDA? IT verification? size? price? | — | `section_viewed:faq` |
| 9 | **Final CTA** | One button: open an IFC. Email capture stays under it. | Open an IFC. | `section_viewed:final`, `email_captured` |

Removed or merged: compatible strip and stats strip (into Trust), privacy section and open-source callout (into Trust), the three profile cards (into Jobs), the generated illustration (not a capture), duplicate GitHub buttons.

## Rules for the copy
Short sentences, product nouns and numbers (44 rules, IFC2x3/IFC4/IFC4.3, seconds, 0–100). No buzzwords, no triplets everywhere, few dashes, no emoji. EN first, then es, ca, de, fr, it, pt, ja, zh, th written as a native would. Copy lives in `src/components/landing/home-story.ts`; the static shell (`scripts/seo/home-story-html.ts`) renders the same data so React and the no-JS page match.

## Analytics note
`track()` in `src/lib/analytics.ts` is private and that file is being changed by another agent (throttling). The page emits `section_viewed` through `observeSections()` (once per section per page view) to a sink; wiring it to PostHog needs a one-line exported `trackSectionViewed` in analytics.ts, left to that agent's PR.

## Acceptance
- [ ] One h1 (kicker + result) in React and shells; title/desc unchanged; hreflang/JSON-LD intact.
- [ ] One primary button per viewport; secondary actions are text links.
- [ ] EN/ES/DE at 1280 and 390, light and dark, no horizontal overflow; shots in `T-396-shots/`.
- [ ] `tsc` 0, scripts/seo + landing vitest green, build OK.

## Informe
(filled at the end)

- STATUS done. Order: hero, proof, how (3 steps), jobs (deliver/receive), trust, compare, paid (delivery control early access), more, guides, fix, integrations, FAQ, final. Shots before (live) / after (local build) in T-396-shots. tsc 0, landing 116 + scripts/seo 450 tests green, build OK, no overflow EN/ES/DE 1280/390 light+dark.
- Pending: export trackSectionViewed in analytics.ts (section-views.ts picks it up automatically).
