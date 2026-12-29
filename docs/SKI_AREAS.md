# Ski areas on the map

Any project that lies in a ski area gets its pistes, lifts and winter ground from
OpenStreetMap, anywhere in the world. The Grandvalira twin (`?scene=grandvalira`) paints
its runs and draws its lifts with the same code.

## What is mapped, what is estimated

| Drawn | From OpenStreetMap | Estimated (and said so) |
| --- | --- | --- |
| Pistes | line or outline, type, grade, number, `width` when tagged | width by grade when nobody mapped it, the soft wander of the edge |
| Lifts | the line, pylons, stations, kind, seats, capacity, bubble, number, name | pylon heights, cable sag, height of the wheel, shape of the stations and towers, colour |
| Huts and restaurants | the place, its name, its outline when mapped, whether it serves outside | a house where only a point is mapped, every terrace and what stands on it |
| Marker poles, nets | colour and number of the run | where each one stands |
| Snow guns | nothing | that a groomed run under the tree line has them, how many and where; never drawn at work |
| Banks of a mountain river | the river's outline, the relief | how steep a bank is: a rise the relief's grid is too wide to know |
| Snow | nothing | a rule of altitude, slope and aspect: **illustrative, not the current snow**; with a measured source, see *Measured snow* |
| Roofs of the village | shape when tagged | a pitched roof on small buildings with no shape mapped |
| Station buildings | outline, height when tagged | without a height, as high as the rope that goes in |
| Rivers and lakes in winter | their outline | ice on standing water, snowy banks on running water |

The panel says the same (Map, Surroundings, "Ski area"), with a switch for the winter
ground and one that fills the pistes with the colour of their grade.

## How it works

1. **Query** (`ski-context.ts`, `skiQueryParts`). A few statements at the end of the one
   Overpass query, over 6 km instead of 1.4. The first looks for `piste:type` and
   `aerialway`; pylons, station buildings, woods, peaks and places to eat (with the houses
   round them) are only looked for round what it found, so over a city they cost nothing.
   Their cap is a quarter of the district's.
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

Close by, the groomed snow shows passes, their windrows and the ribs of the tiller, each only
where a pixel is finer than it. Away from the runs a slope steeper than snow lies on shows earth
and stones, by the ground's own triangles (`cut`): the relief's grid is too wide for a river bank.

Grades are coloured as in the country: red for intermediate in Europe and Japan, blue in
North America, Australia and New Zealand. A link with no grade has no colour at all.

## Lifts

`solveCable` raises pylons until the cable, sag included, clears the ground on every span,
and never lets a pylon pull the cable down. Cabins and chairs run in the vertex shader from
one small texture per resort: no work per frame on the processor. They move only while
frames are being drawn for something else and stand still under *reduce motion*.

The rope leaves a station level: `withExits` adds a point at the mouth of the hall (the wall of
a mapped building, or the nose of ours) as high as the wheel, with no tower under it. The tower
next to a station is lower than the rest. Without both, cabins went out through the roof.

`lift-types.ts` decides what a line **is** and gives its measures: gondola, pulsed groups,
tri-cable, cable car, goods lift, detachable and fixed-grip chairs, mixed chairs and cabins,
T-bar, J-bar, platter, rope tow and carpet. Tags win; without them the rules are:

- a "gondola" with more than 16 seats a cabin is a tri-cable; one with so little capacity
  that its cabins would be more than 260 m apart runs in groups;
- a chair with a bubble or six or more seats lets go of the rope in its stations; up to
  three seats it does not; four depends on its length and on the speed its mapped ride time gives;
- places over people per hour give the distance between vehicles.

| Module | Draws |
| --- | --- |
| `lift-parts.ts` | cabins, chairs, tow bars, towers with their sheaves, near and far shapes |
| `lift-stations.ts` | the hooded terminal, the bare wheel, the hall of a cable car, drag ends; gates at the bottom, a ramp at the top; the bay in a mapped building's wall, where the wheel turns |
| `lift-lod.ts` | sorts near and far by the camera, a few times a second |
| `ski-lift-motion.ts` | the ride; detachable lifts slow down in their stations, a cable car's two cabins go to and fro |
| `ski-signs.ts` | one sheet with the mapped numbers and names, on boards |

Not drawn as lifts: funiculars and rack railways (they are railways in OpenStreetMap, drawn
by the rail layer inside the district only), zip lines, and anything planned, given up or
inside the mountain. There is no garage for the cabins: nothing in the map says where one is.

## Huts and restaurants

`ski-places.ts` keeps the places within 60 m of a run or a lift that are **not** in a street
(more than seven other houses within 70 m): those are doors in buildings the village already
has. With an outline, the mapped building stays and gets a terrace on the wall that faces the
snow; with only a point, `ski-huts.ts` draws a house and says it is invented. On ground that
falls more than 3 m under it the terrace is left out. Tables, parasols, deckchairs and ski
racks are instanced and drawn within 260 m.

## Roads in winter

Farm tracks and paths are under the snow. A service road or a footway stops at the edge of a
run and goes on at the other side (`offPiste`); public streets and bridges stay whole. Of the
pieces only those a plough can still drive to are cleared (`stillReached`): one between two runs
would be a strip of tarmac in the middle of the snow. A car park in winter has no planted islands.
A riverside promenade the city would guess (`promenade-*`) is never drawn in a ski area.

Snow is lit above plain white because every film curve holds white back to grey. How far depends
on the curve in use (`snowLift`): AgX needs about twice what ACES does.

## The river

A stream falls with its valley. Its bed and its banks follow the water's own surface at each
place (`river-bank.ts`, `pond-carve.ts` with a level that is a function); cut at one level, the
lowest, the upper reach ran in a gorge with walls of snow.

## A model of a station

`skiReplacedBy(ski, plans)` says which mapped things a model takes the place of: station
nodes and buildings it covers, and the ends of lifts that finish inside it or within 25 m
of its walls. Those ends lose their generic station and the line comes in through the near
wall on its own axis (`dockPoint`). A lift that only passes over keeps both stations.
Switching off "hide what the model replaces" gives everything back, and so does hiding the
model: a model that is not on screen stands nowhere.

Without an Overpass reply the district comes from the vector tiles, which have no pistes or
lifts: there is then no ski area to dock to.

The height of the wheel inside the model is an estimate (the family's usual height over
the ground there). `scripts/geo/make-ski-station-ifc.mjs` writes a small invented station
to try it with.

## Paths and routes

`trail-data.ts` reads footpaths, forest tracks, bridleways, steps with a `sac_scale`, ski-tour and
snowshoe lines, and the `route=hiking|foot|ski` relations they belong to. They hang off runs or
off a peak with its height mapped (`trailQueryParts`), so a city asks for none. A mountain with
paths and no runs is a place of its own (`isTrailPlace`): it opens in summer, a resort in winter.

A path is painted by the ground, not laid over it (`trail-field.ts`, `trail-shader.ts`). Each texel
holds the line that passes by (how far, which way it runs, metres walked, which look) and the
shader measures every pixel to that line. So it cannot float or fight the ground for a pixel,
costs no triangles, and a zigzag keeps its points. Worn earth, gravel, wheel tracks with grass
between, planks, log steps; under snow a hint of a trough, or a track where people go up on skis or
snowshoes. A named route has its own line (`colour`, `osmc:symbol`, else brown on
foot and violet on skis, a colour no run has): dashes on foot, unbroken on skis, faint for a summer path in winter. Posts with boards where paths meet, stakes
and small bridges are objects (`trail-objects.ts`); where they stand is invented.

## Regions

`woods-by-region.ts` has the tree line, the share of birches and how deep the snow lies, by place on
Earth: typical figures, never a survey. Mapped `leaf_type` wins. Birches are `birch-trees.ts` (near:
real boughs and cards of twigs or leaves; far: cards; further: `birchTile` in the painted wood).
Above the tree line the ground paints dwarf pine, turf and stones; mapped scree is painted too.

Deep-snow country (`deepSnow`, today the Sea of Japan side) also gets laden firs (`snow-trees.ts`),
walls of ploughed snow along the streets (`snow-banks.ts`) and its own houses (`snow-lodges.ts`):
concrete or dark-timber blocks with flat roofs, small lodges under steep metal. Heights nobody
mapped are guessed from the footprint and stay marked `estimated`.

Runs mapped as lit have masts and pools of light once the look is dark (`night-runs.ts`),
and snow and woods dim with it (`setLight`, by how far the windows glow). Runs left
ungroomed, moguls and gladed runs have their own snow and a broken edge line.

## What lifts and pistes are doing

Off until the twin has the two sources of `ski-source.ts`: one address read twice, its `lifts` and
its `runs`, in the shape of `connectors/lift-status.ts` (`{ updatedAt, lifts: [{ id, osmRef, name,
status }], runs }`). `sim:ski-day` is the simulator: a day in 24 seconds, with a stop for wind.
`SkiOnMap.tsx` passes the answers to `geo.setSkiStates`; then

- a lift runs, slows to a stand or, when nobody reported it, is drawn as a sieve (`ski-lift-motion.ts`)
- a run keeps the colour of its grade: closed is barred across, unknown is dotted (`SKI_STATES` in the ground shader)
- signs with a shape for each state stand over lifts and named runs (`ski-state-plates.ts`)
- the card of a lift or a run says it in words, with the hour and where it comes from

What is not in an answer, a word nobody knows and an answer older than 15 minutes are all UNKNOWN,
never closed. A resort's own status page is no open data: ask the resort before pointing a source at it.

An IFC with an `IfcTransportElement` called "Drive wheel" near the end of a mapped lift takes its
rope: `setLiftWheels` gives its middle, and the rope stays level as far as the model's outline.
`public/scenes/el-tarter-gondola.scene.json` shows all of it (station: `scripts/samples/build-ski-base-station.py`).

## Pictures

`scripts/geo/city-shots.mjs` with the sites `soldeu*`, `baqueira*`, `courchevel*`,
`zermatt*`, `nevada*`,
`hirafu*`, `annupuri*`, `moiwa*` and `yotei*`;
`scripts/geo/ski-twin-shots.mjs` for the twin; `scripts/geo/ski-film.mjs` for a scene file with states, at a fixed time step.

## Measured snow

`measured-snow.ts` reads the measuring points of the Open Data Hub South Tyrol (CC0, no key,
browsers allowed). A scene carries a twin source with the id `map-snow` and that address
(`snowUrl(ids)`); there is no switch for it on the map.

- **Asked once in 15 minutes** at most: the runner has that floor for these addresses, and the
  answer is kept in the tab, so a page opened again does not ask again.
- **48 hours.** People read these points by hand, once a day at best, and some have not been read
  for years. An older value is never shown as today's: the label gives the date and no figure.
- `LastUpdate` has no zone. It is the clock of Italy, and only day and hour are printed.
- A label says *measured* when its binding has `label.measured` (the time zone). The box on the
  map is another one than that of the simulated day: the two words never share one.

**The white of the ground** follows it from two points of different height on
(`snowByHeight`, `showSnowDepth`): straight lines between the points, 5 cm less for every 100 m
below the lowest (an assumption, a typical figure), nothing above the highest. Where that gets to
zero is the snow line, and thin snow lets ribs, stones and turf show. It is a drawing made from
those points and the box says from how many. It is compiled in only then (`SKI_DEEP`): without a
source the shader is the one it was, letter by letter. Groomed runs stay white: snow is made on them.

The demo is `public/scenes/reinswald-gondola.scene.json`, written by
`scripts/samples/reinswald-scene.py`. Its station comes from `build-ski-base-station.py
reinswald`, the gauge from `snow_gauge.py`; the heights they stand at were read from the drawn
ground and are in `reinswald-ground.json`. A second gauge at the top is a file of its own, more
than 25 m from the end of the lift: closer, a model takes the place of the mapped station.
