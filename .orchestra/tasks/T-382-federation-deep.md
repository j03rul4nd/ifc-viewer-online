# T-382 — Federation deep: coordination check, summary, clash persistence

## What shipped (branch feat/federation-deep)
- `lib/federation-scan.ts` (+ worker, client): streaming STEP reader (4 MB chunks, follow-up passes only for referenced ids). It reads unit (SI prefix / FOOT / INCH), app and org, IfcMapConversion + CRS, IfcSite lat/long and base point (full placement chain), true north, storeys, first IfcGrid (axes through the placement) and element counts. Files over 700 MB are skipped and shown as "too large".
- `lib/federation-alignment.ts`: diagnosis per pair against a reference file. It checks units, missing georef, base-point offset (map conversion first, else IfcSite placement), rotation / true north, far-apart boxes, stacked boxes, storey offset (name match, then nearest), storey set mismatch, lat/long distance and hand-rotated models. Fixes it can compute: base point, shared grid (common axis tags), storey, bounding box.
- `components/FederationCheck.tsx`: "Coordination check" toggle in the Scene panel's FederationBar. It shows a summary table (discipline, schema, unit, elements, georef, validation score) and a diagnosis with a fix hint per issue. One-click temporary alignment goes through useScenePlacement (in undo history) and has an Undo button. Texts in 10 languages (`lib/federation-check-i18n.ts`).
- The .ifcfed.json stays v1, with new optional sections: `models[].summary`, `alignment` (issues + applied moves, refIds), `clash` (matrix, stats, ≤1000 results, decisions). They are validated on parse. On open, clash decisions merge into clashStore (newer wins).
- Clash: CSV export (formula-injection safe, UTF-8 BOM), plus events `clash_run {pairs, elements, clashes, ms}` and `clash_exported {format: bcf|csv|report}`, and `federation_alignment_checked {models, issues}`.

## Decision for Joel
Clash detection stays **Pro** (`clash_detection`). AGENTS.md rule 1 makes new professional tools paid, so I did not move it to free. The coordination check and summary are free, since they extend federation, which is already free.

## Verification
- `tsc --noEmit` passes with 0 errors.
- vitest: 7 files and 82 tests pass, among them the new alignment tests (STEP parser, units, grid, storeys, pair diagnosis, real F8 A/S/M fixtures) and the deep-session tests (manifest round trip, caps, malformed input, CSV, cross-model narrow phase on synthetic boxes, i18n parity).
- `vite build` passes. FederationCheck is a 8.7 kB lazy chunk and the scan worker is 9.2 kB.
- Browser check with hotel-vela A + S + M and poblenou S:
  - The three hotel-vela files "line up with the reference".
  - Poblenou is flagged with: base points 4162 m apart, 45° rotation, lat/long 4169 m, storey datum 1.325 m, 5 storeys unmatched.
  - Aligning by storey and then Undo both work.
  - Screenshots are in `T-382-shots/`.

## Performance
Reading 4 files (6.9 MB of IFC) took 0.17 s in the worker. The main thread never parses: only the bytes are copied to the worker.

## Known limits
- A pivot rotated by hand is not modelled, so only bounding-box alignment is offered for it.
- Rotation from the map conversion is reported but not applied (the fix only translates).
- Only grid axes drawn as IfcPolyline are read.
- The storey-offset issue keeps showing after an alignment because it describes the files themselves.
