# T-375 — Visual IDS 1.0 editor in delivery control

## What
`/delivery/` → "1. Requirements" → IDS fieldset → **Write requirements / Edit requirements** opens `IdsAuthor` (lazy chunk).
- Specs: name, description, spec cardinality (at least one / zero or more / none), IFC versions (IFC2X3, IFC4, IFC4X3_ADD2).
- Applicability + requirements for all 6 facets (entity, attribute, property incl. dataType, classification, material, partOf with relation), requirement cardinality, values: any / exact / enumeration / pattern / range / length.
- Draft validation (`validateDraft`): empty values, IFC class casing, invalid regex, min>max, bad lengths, empty enum, dataType, partOf relation, no applicability, no version. Export blocked until 0 issues; issues shown per facet.
- Learn from model: probe IDS (`learnProbeDoc`) run in the IDS worker with `returnElements` → `profileModel` → per-class checkboxes (name, material, classification, properties with % coverage); non-property ones ≥95% preselected; specs use the model schema version.
- Live preview: reference IFC; draft re-run in the IDS worker 700 ms after each edit, previous run aborted; pass/fail per spec + totals.
- Templates ×10 languages: naming (ISO 19650), COBie-lite handover, structural, MEP, IFC 4.3 infrastructure.
- Import .ids, download .ids, "Use in package" (sets the package IDS).
- Analytics: `ids_authored_spec` {source, facet_count, spec_count}, `ids_exported` {target file|package, …}, `ids_template_used` {template}.

## Files
`src/lib/ids/ids-author.ts` (+ `.test.ts`), `src/components/delivery/IdsAuthor.tsx`, `PackageBuilder.tsx`, `src/lib/analytics.ts`, `src/locales/*/delivery.json` (`author.*`, `builder.idsWrite/idsEdit`).

## Verification (2026-12-04)
- tsc -b 0. vitest: `ids-author.test.ts` round-trips every parseable buildingSMART fixture + built-in examples + templates (normalised semantics equal, second export byte-identical); full suite only pre-existing `scripts/` failures (blender, landing-chrome).
- Browser (vite dev): EN Duplex learn (177 suggestions) + naming preview; DE structural on HelloWorld (3 pass / 3 fail); ES COBie at 390 px, no horizontal overflow (fixed fieldset min-width); "Use in package" sets the IDS. Shots in `T-375-shots/`.

## Gaps
- Learn-from-model on very large models returns all gathered elements to the main thread (one-off, but memory heavy).
- No drag reorder of specs/facets; no xs:base type picker for ranges (writes xs:double).
- Live preview loads the reference IFC in memory per edit (copied buffer per run).
