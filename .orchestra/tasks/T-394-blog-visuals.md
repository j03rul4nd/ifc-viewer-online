# T-394 — Real product visuals for 8 weak high-SEO blog posts

Source audit: T-393. Branch `feat/t394-blog-visuals` from live commit a44e57d13, worktree `C:/repo/ifc-t394`.

## Informe

**Capture.** `scripts/blog/t394-shots.mjs` (Playwright + system Chrome, swiftshader, 1440x900, dark theme) against `vite` dev on :3494, loading repo samples: Hotel Vela A/S/M IFC4 (`public/models/hotel-vela/`), `tests/fixtures/pain/low-score.ifc`, IDS `public/samples/ids/subcontractor-delivery-baseline.ids`. Before each shot it hides the Founder-price/email form and any button with assistant wording. Crops + JPEG q84 via PIL (1200 px wide max). No video clips (no ffmpeg on PATH; optional in brief).

**Visuals (public/blog/images/<slug>-<n>.jpg):**
| slug | n | shot | size | section |
|---|---|---|---|---|
| best-free-ifc-viewer | 1 | 3-model federation | 1200x750, 67 KB | Which free viewer for which job |
| best-free-ifc-viewer | 2 | tree + properties of curtain wall | 1200x750, 85 KB | Browser viewers that keep the file… |
| ifc-model-checker-guide | 1 | validation, score 93 | 1200x750, 64 KB | Level 2 |
| ifc-model-checker-guide | 2 | maximised issue list + how-to-fix | 1122x600, 64 KB | Level 2 |
| ifc-model-checker-guide | 3 | IDS result 72/100, 2 pass 3 fail | 640x455, 28 KB | Level 3 |
| browser-vs-cloud-ifc-validation | 1 | model + properties | 1200x750, 73 KB | How WebAssembly Changed… |
| browser-vs-cloud-ifc-validation | 2 | validation 93 | 1200x750, 64 KB | Where IFC Viewer Online Fits… |
| ifc-health-score | 1 | score 36 Poor, 84 errors | 1122x320, 26 KB | Score Ranges |
| ifc-health-score | 2 | score 93 Excellent | 1200x750, 64 KB | How IFC Viewer Online Implements… |
| how-to-check-ifc-model-before-delivery | 1/2/3 | validation / IDS / export dialog | 64/28/34 KB | Step 3 / Step 4 / Archiving |
| solibri-alternative | 1/2 | issue list / export (BCF) | 64/34 KB | When Browser-Based… / Complement |
| common-ifc-model-errors | 1/2 | 84 errors / spaces w/o area | 26/64 KB | Overview / 4. Missing Psets |
| how-to-validate-ifc-file | 1/2 | validation 93 / score 36 | 64/26 KB | Option 3 / When the Score Comes Back Low |

**Blocks.** `image` blocks (alt, caption, width/height, credit) inserted before the next h2 of the target section, in EN (`blog-posts.ts`, `blog-comparisons-en.ts` for best-free) and in all 9 locale packs (`src/lib/blog-i18n/{es,de,fr,pt,it,ca,zh,ja,th}.ts`) at the same h2 ordinal — the pack parity test ("keeps the structure of the original… media") requires every language, not only ES/DE/FR. Alt/caption translated per language.

**Verification.**
- `blog-i18n.test.ts`, `serp-budget.test.ts`, `blog-feature-demo.test.ts`: 102/102 pass (parity included).
- `blog-images.test.ts`, `blog-covers.test.ts`, `generate-blog-pages.test.ts`: failed only on hard-coded 30 s/60 s timeouts (cold worktree, disk at 99 %); checked by hand: all 18 files exist, JPEG magic bytes, referenced 10× each.
- `npm run build` NOT run: it copies `public/` (4.5 GB) into dist and C: had 4.4 GB free.
- `tsc --noEmit`: 83 errors, 0 in blog files; all come from 5 packages missing from the junctioned `C:/repo/ifc/node_modules` (7z-wasm, @sparkjsdev/spark, mediabunny, pdfjs-dist) — env, not this change. Needs `npm ci` in a worktree with disk space.

**Risks.** Screenshots show the English UI in every locale (captions say so in ES/DE/FR/PT/IT/CA). Dark theme captures.
