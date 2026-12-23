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

## Evidence (real browser, Chrome + dev server)
- `T-497/vienna-missing-material-view-in-3d.png` — Missing material "Show in 3D",
  issue 1/239 (Decke-005, an aggregate) highlighted with its box.
- `T-497/vienna-wand-004-selected-framed.png` — Wand-004 #54160 selected,
  `frameElement` = true, `getElementsBox([54160])` non-null.
- `T-497/own-geometry-wall-selected.png` — Duplex wall #5399 (own geometry):
  highlight, frame and box as before.
