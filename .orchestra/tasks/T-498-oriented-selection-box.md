# T-498 — Selection box hugs the element (upright oriented box)

## Change
- `src/lib/orientedBox.ts` — pure: 2D convex hull (monotone chain) of the XZ
  footprint, minimum-area rectangle over hull edges (rotating calipers), extruded
  to world-Y min/max; padding, 12-edge segments, stride sampling. Ties keep the
  axis-aligned orientation, so axis-aligned elements get exactly the old box.
- `src/lib/viewer.ts` — `addSelectionBox` uses `renderIds()` (aggregate parts),
  reads `getItemsGeometry` for those ids only, applies part transform + model
  matrixWorld, strides to ≤ 200k points, and checks every point lies inside
  `getMergedBox` (+2% tolerance); any failure/missing API → the old AABB.
  Same colour, opacity 0.9, depthTest off, 0.05 padding. Geometry AND material
  disposed on reselect/deselect/model removal; a sequence number drops stale
  async results. Camera framing untouched (still AABB).
- `src/lib/orientedBox.test.ts` — 6 tests.

## Evidence (Chrome + dev server, headless GPU)
- `T-498/a-vienna-wand-004-54160-top.png` — Wand-004 #54160 from above: box turned with the wall.
- `T-498/b-vienna-wand-004-54160-iso.png` — same, iso: thin slab, not a cube.
- `T-498/c-vienna-wand-004-25720-top.png` — #25720 from above.
- `T-498/d-duplex-5399-axis-aligned-iso.png`, `e-…-top.png` — Duplex #5399 unchanged (axis-aligned).

Note: `frameElement(..., { view })` takes a FitView object `{azimuthDeg, elevationDeg}`;
passing a string yields an empty frame (script error, not a viewer bug).
