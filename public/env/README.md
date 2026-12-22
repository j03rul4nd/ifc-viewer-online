# Environment maps

| File | Source | Author | Licence |
|---|---|---|---|
| `kloofendal_overcast_1k.hdr` | [Poly Haven — Kloofendal Overcast](https://polyhaven.com/a/kloofendal_overcast) (1k HDR, 1.6 MB) | Greg Zaal | CC0 1.0 |

Used only by the viewer's photo look (`src/lib/presentation/photo-look.ts`), loaded on demand
when client/presentation mode turns it on. The photo look uses tuned PBR parameters per material
(concrete, glass, steel, timber, brick, plaster, MEP) and no texture files; if ambientCG (CC0)
textures are added later, credit them here.
