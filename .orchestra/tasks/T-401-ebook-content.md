# T-401 — Write and render the 3rd handbook "IFC Export Problems, Solved"
## Objetivo
A professional, genuinely useful paid handbook (list price 19 €) with step-by-step fixes for the 10 most recurring IFC pains.
## Contexto mínimo necesario
- Repo C:/repo/ifc. Existing pipeline: scripts/ebook/books.mjs (BOOKS), content.mjs / content-bim.mjs as examples, render.mjs (cover themes), build-ebook.mjs; `npm run ebook -- <id>`. Web registry src/lib/ebook.ts (EBOOKS, ids must match). Memory notes: pages count is enforced by build; {{n}} placeholder; render gotchas already solved.
- Research + sources: .orchestra/tasks/T-400-paid-ebook-research.md. OPEN each URL before citing it; drop any that do not say what's claimed. Add OSArch/community threads if you find them.
- Decision: .orchestra/DECISIONS.md D-400.
- Do NOT touch: EbookView.tsx, generate-ebook-page.ts (T-403), anything in public/ besides the new book's output.
## Contenido
- id `ifc-export-fixes`, slug `ifc-export-fixes`, new cover theme (distinct colour from dark indigo and paper teal).
- Per chapter: symptom → how to confirm it (using ifcvieweronline.eu: validator, properties panel, Health Score, IDS) → root cause → fix per tool (Revit, Archicad, Tekla, Civil 3D where relevant) → checklist → sources.
- Add a real screenshot per chapter: capture our own viewer on a sample IFC from the repo (public/models or fixtures) with Chrome headless/playwright. Also diagrams (inline SVG): coordinate systems, pset mapping flow.
- Myths chapter, a one-page pre-delivery checklist, and a bibliography with links.
- Editorial rules: no invented stats, no fake case studies, standards cited by name and part, no mention of AI anywhere. Paraphrase sources.
- Do not mention it is free or a Pro bonus.
## Criterios de aceptación
- [ ] `npm run ebook -- ifc-export-fixes` produces PDF + cover PNG + OG card; ≥ 45 pages; TOC page numbers correct.
- [ ] Every cited URL was opened and matches.
- [ ] EBOOKS entry added (mark `paid: true, priceEur: 19`, pdfFile path NOT under public/ — output PDF to `private/ebook/` gitignored; cover/OG can stay public).
- [ ] `npx tsc --noEmit` 0; existing ebook build still passes.
## Formato de vuelta (≤ 250 palabras)
STATUS · CAMBIOS · VERIFICADO · RIESGOS · SIGUIENTE. Do not commit.

## Informe
STATUS: partial. The book is done; one existing test fails until T-403.
- Worktree C:/repo/ifc/.claude/worktrees/agent-a6965a6848bfb67db, branch worktree-agent-a6965a6848bfb67db. Not committed.
- CAMBIOS: new scripts/ebook/content-fixes.mjs (10 problem chapters + myths + checklist + bibliography, 5 inline SVG diagrams, 9 real screenshots). New scripts/ebook/capture-shots.mjs (runs against the vite dev server and writes scripts/ebook/shots/ifc-export-fixes/*.png). render.mjs: `figure` and `svg` blocks, an 'ember' cover/OG theme, and paid variants of the colophon and OG card (no "free" or "share" wording). build-ebook.mjs: `spec.pdfDir`. books.mjs: new entry with pdfDir private/ebook. .gitignore: /private/. ebook.ts: `paid` and `priceEur` fields plus the entry (49 pages, €19). Blog.tsx: the free shelf filters out paid books.
- VERIFICADO: `npm run ebook -- ifc-export-fixes` gives 49 pages, TOC checked on 4 pages. tsc --noEmit exits 0 with --max-old-space-size=8192. Every cited URL was fetched (curl) and its text checked against what the book says. Dropped the URLs that were unreachable (Autodesk caas, Graphisoft, Tekla, bSI HTML: 403/JS) or 404 (Bonsai). For OSArch, the correct paths were found and used. Headless-browser fetching was denied by permissions.
- RIESGOS: (1) scripts/seo/serp-budget.test.ts throws: SEO['ifc-export-fixes'] is missing from generate-ebook-page.ts (T-403's file). (2) Pre-existing: ifc-delivery now renders 66 pages, but the registry says 64, so the full `npm run ebook` exits 1. I reverted its outputs. (3) Main C:/repo/ifc/node_modules is empty (only .vite), so I used node_modules from worktree agent-a11336179e4d2b615.
- SIGUIENTE: T-403 adds the SEO copy and the paid landing. Change ifc-delivery pages to 66.
