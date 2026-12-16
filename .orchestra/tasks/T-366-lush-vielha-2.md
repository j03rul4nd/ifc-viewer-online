# T-366 — Richer stylized woods and meadow (Vielha, Presentation)

## Informe
STATUS: done (branch feat/lush-vielha-2, not pushed)
CAMBIOS:
- `feature-variation.ts`: `altitudeShape` (conifer share rises with height above the model and on north faces; palms and columnar trees left alone) and `clumpTone` (one brightness/warmth per 40 m stand). Tests added.
- `osm-scene.ts`: only in Presentation on mountain sites — species set per grown tree from relief and aspect, a per-stand tint on authored and procedural crowns, crown width ±30 % and height 0.76–1.26.
- `natural-ground-shader.ts`: ~35 m meadow colour patches, ~18 m wildflower drifts (white, buttercup, violet) with denser specks inside them, and a mottled, lighter wood floor so the wood edge blends into the meadow. This is shader math only, so the draw and triangle budget stays the same.
- `undergrowth.ts`: grass tussocks up to 1.8× taller within 80 m of the model (they already sway).
VERIFICADO: tsc clean apart from packages missing from the borrowed node_modules (spark). Geo tests 2386/2387; the ICGC flake passes when run alone. Simple mode is identical to #794 (3610/891 trees, 2.69 M tris, 188 calls). Presentation slope view: 1.87 M tris, 199 calls, 44 fps.
IMÁGENES: before-*-public.jpg vs a3-slope-snap-png / a1-panel; public/images/gis/fzk-haus-* recaptured (jpg+XMP, webp).
RIESGO (pre-existing, also on #794): the tree layer is sometimes rebuilt ~30–60 s after load into another layout (~7 k trees, mostly conifer, sparse near the model, 5.6 M tris / 26 fps even in Simple). This is nondeterministic and probably caused by the montane/elevation or Catastro rebuild timing. It is a mobile risk. The slope shot was taken before that rebuild.
