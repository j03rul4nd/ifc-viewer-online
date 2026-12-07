# T-365 — Lush stylized Vielha: woods without rows, 3D undergrowth, house clearing

## Informe
STATUS: done (branch feat/lush-vielha, not pushed)
CAMBIOS:
- `tree-seeding.ts`: wood lattice turned by a per-region angle; each tree pulled 42 % towards the heart of its 3.2-spacing stand; each stand an age cohort (height ×0.78–1.22). Same tree count, no more contour rows.
- `geo-system.ts` `modelExclusion(true)`: hard 22 m tree-free garden, then feathered rings 34/46/58 m keeping 30/55/80 % of trees (stable per position).
- `undergrowth.ts` (new, pure) + `osm-scene.ts`: instanced low-poly shrubs (≤2200, at tree feet within 420 m + lone bushes in meadows) and 9-blade grass tussocks (≤3200, 5 m cells within 260 m; inside green polygons, or all open ground on montane sites). Only when detailed + showcase assets + terrain (Presentation). 2 extra draw calls, ~60 k tris.
- Tests: `undergrowth.test.ts` (3).
VERIFICADO (Vielha, 1600×900, slope pose):
- Presentation: before 2.39 M tris / 197 calls / 59 fps → after 2.44 M / 199 / 59.7 fps.
- Detailed: 1.958 M/195/58.3 → 1.950 M/195/58.3. Simple: 2.70 M/188/60 → 2.69 M/188/60.3.
- Note: tree count/species varies between runs in BOTH builds (montane classification depends on when the elevation arrives) — up to 4.5 M tris on some runs; not caused by this change.
IMÁGENES: `.orchestra/tasks/T-365-shots/` b1-slope (before) / a2-slope-snap-png (after), a2-panel; public/images/gis/fzk-haus-* recaptured (jpg+XMP, webp).
PENDIENTE: wood-floor "fringe" flat discs at wood edges still look like lily pads from above; nondeterministic montane timing (see note).
