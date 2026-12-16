# T-950 — Redesign /pricing/ as a conversion funnel

Branch `feat/pricing-funnel-t950` (worktree `C:/repo/ifc/.claude/worktrees/agent-ac61d919dbe47a025`). The name `feat/pricing-funnel` was taken by a stale branch.

## Audit (before, EN; viewport-heights at 390x844 / 1280x800)
Total: **16.2 vh** mobile / **8.6 vh** desktop (de 16.8 / 9.0).

| # | Section | 390 | 1280 | Problem |
|---|---|---|---|---|
| 1 | Hero (pain: 4 in 10 models bounce) | 0.3 | 0.3 | Good hook; keep |
| 2 | Plans (4 cards + capture each) | 4.4 | 1.4 | On phones each card carries a screenshot: 4 screens before anything else |
| 3 | Ladder free → €19 pack → Pro (tripwire form) | 1.1 | 0.6 | Repeats prices, but it is the soft first email ask: keep |
| 4 | ISO "delivery control in 4 steps" strip | — | ~0.7 | Same story as the scenes block: redundant |
| 5 | Organization / API / Enterprise cards | 1.0 | 0.5 | Minority audience; wall in the middle of the decision |
| 6 | Now vs coming split | 1.0 | 0.5 | Risk reversal placed before the proof |
| 7 | Notify form | 0.6 | 0.5 | Firm ask before proof/objections; never repeated at the end |
| 8 | Scenes (3 real captures) | 1.5 | 0.6 | Proof arrives after the ask |
| 9 | Workspace clip + 10 feature cards | 2.2 | 1.7 | Wall of 10 cards |
| 10 | Compare vs Revit/Solibri | 0.5 | 0.4 | ok |
| 11 | FAQ (10) | 0.9 | 0.9 | ok (already accordion) |
| 12 | Close (CTA) | 0.3 | 0.2 | No email capture at the close |

No sticky CTA on phones.

## New order (sales-letter arc)
1. Hook: hero (pain + promise, two CTAs), unchanged.
2. Plans at once (phone hides card captures) + founder line + **soft ask** ("not ready? start free, email at the end").
3. Step-up ladder with the €19 reservation (soft capture #1).
4. Proof: 3 real scenes + workspace clip; the 10 features folded in `<details>`.
5. Deal / objections: compare vs usual options → free now vs coming (risk reversal) → larger-team plans folded.
6. FAQ (objections first).
7. Finale card: close CTA (check your model free) + **firm ask** with the one email form (January 2027, founder price, nothing charged before).
8. Sticky phone bar (Open viewer / Get notified → #notify), hidden while hero, close or form are on screen.

## Informe
- After: **10.4 vh** mobile / **7.5 vh** desktop (EN); all 10 languages 9.6–10.9 / 7.0–7.8; no horizontal overflow at 390 or 1280 in any language.
- New copy ×10: `scripts/seo/pricing/funnel-copy.ts`. Generator: `scripts/seo/generate-pricing-pages.ts`. Test: `scripts/seo/pricing-funnel.test.ts`.
- Events and email sources unchanged; new `data-cta`: `sticky_free`, `sticky_notify`.
- Pre-existing bug, not fixed: on a CRLF checkout the generator's sitemap rewrite truncates `public/sitemap.xml` (restored, not committed). `videos-page` llms.txt test also fails on CRLF (unrelated).
- Screenshots (not committed): `.orchestra/tasks/T-950-shots/` in the worktree (en/es/de/ja × 390/1280).
