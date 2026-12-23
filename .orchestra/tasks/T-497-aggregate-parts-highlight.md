# T-497 — Show elements whose geometry lives in aggregated parts

## Goal
Selecting, framing, boxing, isolating or flagging an element with no geometry of
its own (Revit IfcWall -> IfcBuildingElementPart via IfcRelAggregates; also
IfcRelNests) did nothing. Reproduced on the TU Wien model
(`public/models/tuwien-vienna/vienna-apartment-building.ifc`, CC BY 4.0): all 239
"Missing material" walls, e.g. Wand-004 #54160 -> parts #54212, #54267, #54319.

## Change
- `src/lib/aggregate-parts.ts` — `createAggregateExpander()`: per model, reads
  `getItemsIdsWithGeometry()` once (lazy, cached), fetches `IsDecomposedBy` /
  `IsNestedBy` only for the IDs being expanded (cached per ID), recurses with a
  cycle guard. Fast path returns the IDs unchanged when they all have geometry.
  `forget(modelId)` on model removal / clear.
- `src/lib/viewer.ts` — one `renderIds()` used by: selection highlight and reset,
  reassertSelection, selection box, getSelectionBounds, frameElement,
  frameElements, focusOverlayIssue, getElementsBox, isolateElements,
  applyFilters (isolated element), and the overlay controller target (validation
  / IDS highlights; serialised per model so ghost and issue paints keep order).
  Selection stays the parent (Properties shows the wall).
- `src/lib/aggregate-parts.test.ts` — 6 tests.

## Evidence (real browser, Chrome + dev server, commit 9f37b514b)
- `T-497/a1-missing-material-show-in-3d.png` — Missing material "Show in 3D", issue 1/239 (Decke-005, an aggregate) highlighted.
- `T-497/a2-wand-004-selected-framed.png` — Wand-004 #54160 isolated + selected: its parts drawn and highlighted, `frameElement` = true.
- `T-497/b-isolate-then-clear-all-visible.png` — isolate then clear in quick succession: whole model visible.
- `T-497/c-duplex-5399-selected-isolated.png` — Duplex wall #5399 (own geometry): select, frame, isolate as before.
- `T-497/d-two-models-isolate-vienna-wall.png`, `d2-…` — Duplex + TU Wien loaded, isolate a TU Wien wall without a model id: the wall stays visible.
