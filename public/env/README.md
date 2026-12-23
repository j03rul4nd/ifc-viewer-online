# Environment maps

| File | Source | Author | Licence |
|---|---|---|---|
| `pbr/concrete_color.jpg`, `pbr/concrete_rough.jpg` | [ambientCG — Concrete034](https://ambientcg.com/view?id=Concrete034) (1K-JPG, resized/recompressed) | ambientCG (Lennart Demes) | CC0 1.0 |
| `pbr/timber_color.jpg`, `pbr/timber_rough.jpg` | [ambientCG — Wood066](https://ambientcg.com/view?id=Wood066) (1K-JPG, resized/recompressed) | ambientCG (Lennart Demes) | CC0 1.0 |
| `kloofendal_overcast_1k.hdr` | [Poly Haven — Kloofendal Overcast](https://polyhaven.com/a/kloofendal_overcast) (1k HDR, 1.6 MB) | Greg Zaal | CC0 1.0 |

Used only by the viewer's photo look (`src/lib/presentation/photo-look.ts`), loaded on demand
when client/presentation mode turns it on. Concrete and timber get the ambientCG maps by
world-space triplanar projection (350 KB total); the other classes use tuned PBR parameters.
