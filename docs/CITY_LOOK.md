# City look

How the drawn city is meant to look, and where each decision lives. The IFC model
is the subject; the city is the table it stands on.

## What we take from it

We studied how Mapbox Standard is described in its public documentation. Nothing
was copied from it: no asset, colour, shader or style file. These are the ideas,
and what each became here.

| What they document | What we do |
| --- | --- |
| Four light presets (day, dusk, dawn, night) that move colour temperature, sun direction and the balance of ambient to direct light together, never one alone | Our presets already work so. The day sun is now warmer, and the shade is filled by a pale sky and by light off the ground (`map-look.ts`) |
| Ambient occlusion on walls and on the ground at their feet; the documented default ground radius is 3 m, about one floor | `building-contact.ts` lays a 3 m strip round the feet, only near the site; the facade shader darkens the lowest 3.2 m of the wall |
| A vertical gradient on extrusions: the sides are slightly darker lower down | The same foot term, in the facade shader |
| Buildings are one colour family; landmarks are the exception | `city-palette.ts` pulls walls towards one light tone and roofs towards another. A colour tagged in OSM keeps its hue, with less chroma |
| Landmarks are their own objects, not extruded footprints | `monument-shapes.ts`: a small stone shape chosen by tag |
| Roads are part of the base map, coloured by class | Under the 3D scene we do the opposite: our streets are drawn in asphalt, so the map below them is asphalt too |
| Fog gives depth and hides the far edge | The haze starts at the same place and closes sooner (`atmosphere.ts`) |

Sources: [style specification, layers](https://docs.mapbox.com/style-spec/reference/layers/),
[Standard style guide](https://docs.mapbox.com/map-styles/standard/guides/) and the
[GL JS v3 migration guide](https://docs.mapbox.com/mapbox-gl-js/guides/migrate-to-v3/).

## The direction

1. **Matte and quiet.** Walls sit in a narrow band of value with a fifth less
   chroma than they had: at half, brick came out pink. Variety is small steps between neighbours, not different materials.
2. **A clear key and a readable shade side.** A shaded wall is darker and cooler,
   never black. The ground bounces: `sky.ground` in each preset is lit pavement.
3. **Tones go up in steps.** Tarmac 0.07, paving 0.39, roof decks about 0.5,
   walls about 0.65 (linear luminance), tarmac cool and paving warm. From above, roofs are the
   light part. Each tone was reasonable alone before, and in a picture pavement,
   roofs and open ground were within five levels of 255. `city-tones.test.ts`
   holds the steps.
4. **The sun is exposed for.** The look buttons use the site's real sun, which is
   19° high in a Barcelona Christmas and 62° in June. `keyIntensityFor` opens the
   key for a low one, by a quarter at most: more burns the walls it meets head on. The hemisphere light is the look's
   (`LOOK_HEMISPHERE`), never the UI theme's.
5. **What is unlit takes the exposure back.** Maps, photographs, water and simple
   detail have no light to balance, so `groundTint`, `mapTint` and `streetTint` keep
   exposure × tint near 1.04, the value they were chosen under.
6. **After dark the street has its own light.** `setStreetGlow` is one uniform for
   every street, near and far, detailed or simple. It is even along the street: no
   lamp is placed where none is mapped. It adds no pass and no draw call.
7. **The street layer is one-sided.** It is laid over the relief in order, without
   depth, so its underside showed through every rise as black cracks
   (`faceUpSteps`).
8. **Detail fades before it aliases.** Every line in the facade shader knows its
   width in pixels and settles into the average tone of its bay. Randomness is
   read from integers (`kindSeed`): a hash of an interpolated float gives a
   different number per pixel, and that was the noise in the windows.
9. **Nothing invented without saying so.** A monument has no windows because
   nobody mapped any. A height taken from the footprint is marked as estimated.
10. **The map under the scene is ground, not a second map.** `getSceneMapStyle`
   has the land, water, names and widths of the chosen style with neutral roads,
   and nothing that runs underground. Its land is a step darker than on the flat
   map: there it is paper, here it is what the buildings stand on. The flat
   minimap keeps `getMapStyle`. A look's tint depends on the map on screen
   (`mapTintOn`): a night map takes a gentle one, a day map the whole night.

## Trees

Every tree is one instance of a smooth low-poly crown (`tree-geometry.ts`, 180
triangles). From `detailed` up, the nearest ones of each species also get an
instance of a near tree (`tree-crowns.ts`): a trunk that forks and a shell of leaf
sprays, about 260 triangles, at most `NEAR_TREE_CAP` of them, none past
`NEAR_TREE_MAX_M`.

- **There is no swap.** Near the camera the far crown shrinks and darkens into the
  shade inside the tree while the sprays grow out of it. Both read the same
  distance in the shader, so they cannot disagree. The set is chosen again only
  after 3 m of movement, with a margin of 8 m.
- **Matrices are local to the layer.** In world units float32 has steps of 45 cm at
  the latitude of Barcelona: that, not the triangle count, dented the crowns.
- **Leaves are painted at run time** on one canvas (two broadleaf sprays, a fir
  bough, a palm frond). Alpha grows with the mip level, so sprays do not thin out
  and twinkle, and edges use alpha to coverage.
- A street tree has 2 to 3 m of clear trunk (`crownBase`), as thick as its height
  and crown ask for (`trunkRadiusM`).

## Facades and roofs

- **One face, one window grid** (`facade-runs.ts`). Consecutive edges that turn
  gently are measured as one wall; the chords of a curve are shaded smoothly.
- **Depth without geometry.** Near by, the shader follows the line of sight into the
  reveal of each window, on to the railing and slab half a metre out, and follows
  the sun the same way for their shadows. It folds flat once a pixel is wider than
  about 10 cm. Nothing is added to the mesh.
- **A flat roof** within 450 m has a parapet with two sides and a coping, within
  300 m a dark corner at its foot, and tiles, gravel or membrane in metres of its own. A stair
  head and a flue stand on roofs with room for them. They are invented, like the
  windows, and no source is claimed for them. From 450 to 800 m only the stair head
  is left: a coping costs a quad per edge.

## Monuments

`monumentShape(tags)` reads `man_made`, `historic` and `building`, never a name.

| Shape | Tags |
| --- | --- |
| arch, column, obelisk, chimney, tower, water tower, lattice, lighthouse | `man_made=*`, or the matching `building` / `tower:type` value |
| monument (stepped base, shaft, cap) | `historic=monument` with no better tag; a memorial, statue or fountain that is also mapped as a building |

An outline with more than 18 m of clear width is a building, whatever
`historic=monument` says: the tag is also put on listed palaces.

They keep the tagged height. Without one, it is estimated from the footprint.

## Pictures

`scripts/geo/city-shots.mjs --looks daylight,night,golden,maquette` calls what the
look buttons call. Pictures taken with `--look` before 23 December 2026 only wrote
the store and are all daylight. `--model` shows the IFC model, `--theme dark` the
dark UI. Do not edit files under the project while it runs: the dev server reloads.
