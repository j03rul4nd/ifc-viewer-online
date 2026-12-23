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
| Buildings are one colour family; landmarks are the exception | `city-palette.ts` pulls every wall and roof towards one mid tone. A colour tagged in OSM keeps its hue, with less chroma |
| Landmarks are their own objects, not extruded footprints | `monument-shapes.ts`: a small stone shape chosen by tag |
| Roads are part of the base map, coloured by class | Under the 3D scene we do the opposite: our streets are drawn in asphalt, so the map below them is asphalt too |
| Fog gives depth and hides the far edge | The haze starts at the same place and closes sooner (`atmosphere.ts`) |

Sources: [style specification, layers](https://docs.mapbox.com/style-spec/reference/layers/),
[Standard style guide](https://docs.mapbox.com/map-styles/standard/guides/) and the
[GL JS v3 migration guide](https://docs.mapbox.com/mapbox-gl-js/guides/migrate-to-v3/).

## The direction

1. **Matte and quiet.** Walls sit in a narrow band of value with half the chroma
   they had. Variety is small steps between neighbours, not different materials.
2. **A clear key and a readable shade side.** A shaded wall is darker and cooler,
   never black. The ground bounces: `sky.ground` in each preset is lit pavement.
3. **Detail fades before it aliases.** Every line in the facade shader knows its
   width in pixels and settles into the average tone of its bay. Randomness is
   read from integers (`kindSeed`): a hash of an interpolated float gives a
   different number per pixel, and that was the noise in the windows.
4. **Nothing invented without saying so.** A monument has no windows because
   nobody mapped any. A height taken from the footprint is marked as estimated.
5. **The map under the scene is ground, not a second map.** `getSceneMapStyle`
   has the land, water, names and widths of the chosen style with neutral roads,
   and nothing that runs underground. The flat minimap keeps `getMapStyle`.

## Monuments

`monumentShape(tags)` reads `man_made`, `historic` and `building`, never a name.

| Shape | Tags |
| --- | --- |
| arch, column, obelisk, chimney, tower, water tower, lattice, lighthouse | `man_made=*`, or the matching `building` / `tower:type` value |
| monument (stepped base, shaft, cap) | `historic=monument` with no better tag; a memorial, statue or fountain that is also mapped as a building |

They keep the tagged height. Without one, it is estimated from the footprint.
