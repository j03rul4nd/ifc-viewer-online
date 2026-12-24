# Ski areas on the map

Any project that lies in a ski area gets its pistes, lifts and winter ground from
OpenStreetMap, anywhere in the world. The Grandvalira twin (`?scene=grandvalira`) paints
its runs and draws its lifts with the same code.

## What is mapped, what is estimated

| Drawn | From OpenStreetMap | Estimated (and said so) |
| --- | --- | --- |
| Pistes | line or outline, type, grade, number, `width` when tagged | width by grade when nobody mapped it, the soft wander of the edge |
| Lifts | the line, pylons, stations, kind, seats, bubble | pylon heights, cable sag, height of the wheel, shape of the stations |
| Marker poles, nets | colour and number of the run | where each one stands |
| Snow | nothing | a rule of altitude, slope and aspect: **illustrative, not the current snow** |
| Roofs of the village | shape when tagged | a pitched roof on small buildings with no shape mapped |

The panel says the same (Map, Surroundings, "Ski area"), with a switch for the winter
ground and one that fills the pistes with the colour of their grade.

## How it works

1. **Query** (`ski-context.ts`, `skiQueryParts`). Three statements at the end of the one
   Overpass query, over 6 km instead of 1.4. The first looks for `piste:type` and
   `aerialway`; pylons, station buildings, woods and peaks are only looked for round what
   it found, so over a city they cost nothing. Their cap is a quarter of the district's.
2. **Worker** (`ski-context-field.ts`). The pistes are merged into one **distance field**:
   per texel, how far inside the groomed ground it is and how far from the middle of its
   run. Lines and areas that touch become one surface by themselves, because the field
   keeps the larger value: a junction has no edge in it. This is why there is no polygon
   union here, unlike the streets.
3. **Ground** (`ski-ground-shader.ts`). The ground's own material paints snow, rock, woods
   seen from above and the pistes. Nothing lies on the relief, so nothing floats, sinks or
   flickers at any distance. The code is compiled into the materials only while a ski
   area is loaded: a city's shaders are byte for byte what they were.
   It is switched by a `define`, not by the program key: hooks added later keep a copy of
   the key, and the relief then stayed green when it was ready before the ski area.
   From a whole valley away a run is filled with its colour, as on a piste map.
4. **Objects** (`ski-context-layer.ts`): lifts (`ski-lifts3d.ts`), poles, nets and wands
   (`piste-furniture.ts`) and the woods past the district, all instanced.

Grades are coloured as in the country: red for intermediate in Europe and Japan, blue in
North America, Australia and New Zealand. A link with no grade has no colour at all.

## Lifts

`solveCable` raises pylons until the cable, sag included, clears the ground on every span,
and never lets a pylon pull the cable down. Cabins and chairs run in the vertex shader from
one small texture per resort: no work per frame on the processor. They move only while
frames are being drawn for something else and stand still under *reduce motion*.

Not drawn as lifts: funiculars (they are railways in OpenStreetMap, drawn by the rail
layer inside the district only), goods lifts and zip lines.

## A model of a station

`skiReplacedBy(ski, plans)` says which mapped things a model takes the place of: station
nodes and buildings it covers, and the ends of lifts that finish inside it or within 25 m
of its walls. Those ends lose their generic station and the line comes in through the near
wall on its own axis (`dockPoint`). A lift that only passes over keeps both stations.
Switching off "hide what the model replaces" gives everything back. Hiding the model does
not: its plan still counts, as it does for the mapped buildings.

Without an Overpass reply the district comes from the vector tiles, which have no pistes or
lifts: there is then no ski area to dock to.

The height of the wheel inside the model is an estimate (the family's usual height over
the ground there). `scripts/geo/make-ski-station-ifc.mjs` writes a small invented station
to try it with.

## Pictures

`scripts/geo/city-shots.mjs` with the sites `soldeu*`, `baqueira*` and `courchevel*`;
`scripts/geo/ski-twin-shots.mjs` for the twin.
