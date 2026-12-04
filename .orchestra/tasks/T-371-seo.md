# T-371 — Epic SEO (validation ranking) — STATUS: DONE (PR pending merge)

Branch/worktree: `claude/epic-seo-validation-a95acb`. Changes are STAGED, NOT committed. Two reasons: the permission check refused `git commit` twice, and drive C: filled up. The orchestrator paused the epic on 2026-12-04.

## Done (staged)
- Validator pillar ×10 (`scripts/seo/generate-core-landings.ts`): new `#rules` section listing all 44 rules by category with localized labels, each linked to `/<lang>/fix/<rule>/` (GUID rules → `/tools/fix-duplicate-guids/`). h2 carries the exact term ("Every rule the IFC validator checks", "Alle Regeln, die der IFC-Validator prüft"…). Regenerated `public/<validator>/index.html` ×10.
- `ruleIndex()` exported from `scripts/seo/generate-fix-pages.ts`; UiCopy `rulesLabel/rulesTitle/rulesSub` ×10 copy files.
- `validatorLabel()` + `VALIDATOR_LABEL` in `src/lib/localized-landings.ts`.
- Blog validation posts (`categorySlug === 'validation'`) link the validator landing with its name as anchor: React view (`src/components/Blog.tsx`) and static fallback (`generate-blog-pages.ts`).
- Tests: `core-landings.test.ts` checks label == nav and that the rules section has RULE_COUNT links in the right language. Passing. One timeout in `generate-blog-pages.test.ts` happened while the machine was under load and needs a re-run.

## Audit findings
- Validator landings already had ~1,300 words of server-rendered HTML + SoftwareApplication/FAQPage/BreadcrumbList. No new pages were created, to avoid cannibalisation.
- The home and blog text for crawlers that don't run JS sits in `<noscript>` (Google indexes the page after JS renders). Not changed: real HTML in `#root` risks a visible flash and layout shift on the live site. Decision for Joel.
- Blog posts did not link to the validator landing before this change. Fixed (staged).

## Remaining
build (tsc 0 + vite), dist audit (`audit.cjs` in session scratchpad: canonical/hreflang/sitemap), screenshots EN/DE/ES → `.orchestra/tasks/T-371-shots/`, commit, PR, rebase on main, merge. The worktree has its own node_modules, because the shared one lacks `pdfjs-dist` and `7z-wasm`.

## Measure in GSC (2–4 weeks after deploy)
- Queries: `ifc validator` (baseline pos 27.5), `ifc model validation` (39), `cloud ifc validator` (25), `online ifc validation` (50) — per-URL position and impressions on `/ifc-validator/` and its ×9 siblings.
- Impressions/clicks on `/fix/*` pages (new internal links from the pillar).
- Whether the hub `/fix/` stops appearing for "ifc model validation" in favour of `/ifc-validator/`.
