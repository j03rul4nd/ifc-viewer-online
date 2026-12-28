# The city's streets, near the model

How the district's streets are drawn from OpenStreetMap. Far streets (beyond the
district): GIS_MAP_MODE.md, "Streets of the far city". Tunnels, trenches and decks:
VERTICAL_INFRASTRUCTURE.md. Colour and light: CITY_LOOK.md.

## One surface

A junction in OSM is rarely one node: an avenue with two carriageways has four to
twelve. Solved node by node, each made its own fan of asphalt and the fans
overlapped. Now everything on the ground is joined as polygons, and kerb, pavement
and islands all come from that one outline.

| Step | File |
|---|---|
| What lies on the ground, and what a structure carries (ribbons, as before) | `street-plan.ts` |
| Asphalt, pavement, paths, kerb lines, islands | `street-surface.ts` |
| How far the pavement reaches: to the facade or the kerb | `street-pavement.ts` |
| Kerb with a height, lowered at crossings | `street-kerbs.ts` |
| Striped wedge where a slip road parts, and the taper where a street loses lanes | `gore-areas.ts` |
| Lane beside a slip road, shared out between the street and a deck; raised roads that meet as one deck (see VERTICAL_INFRASTRUCTURE.md) | `gore-areas.ts`, `deck-merge.ts` |
| Where paint ends, and what holds traffic there | `paint-plan.ts`, `road-paint.ts` |
| `highway=crossing` nodes given the line they stand for, crossings side by side made one | `crossing-nodes.ts` |
| What a square is laid in, and which way | `plaza-paving.ts` |
| Lines of a court, where its outline has that court's size | `court-lines.ts` |
| Slabs, setts, kerb stones and tarmac at real size | `surface-shaders.ts`, `surface-textures.ts` |
| Stairs on a slope, and the width they have room for | `stair-flight.ts`, `stair-mesh.ts`, `stair-room.ts` |
| Metro entrances, underpass stairs, lifts | `metro-entrance.ts`, `metro-entrance-mesh.ts` |
| Mouths of station halls, buffer stops | `station-yard.ts` |
| Raised stations: columns off the lanes, stairs and lifts to the pavement | `elevated-station.ts` (see VERTICAL_INFRASTRUCTURE.md) |
| Railway viaducts, ballast between tracks | `rail-viaduct.ts` |

## Heights

One function gives the height of a street, and everything on it reads that one: asphalt,
kerb, pavement, paint, furniture, trees, traffic, walking.

| Step | File |
|---|---|
| The long profile of each street: ways joined into lines, a smoothing spline, the widest first; a later line takes the level of the carriageway it runs into and of the one it lies against | `street-levels.ts` |
| Flat across from pavement to pavement, then a 1 : 1.5 bank back to the measured hill | `terrain-grading.ts` |
| The relief split 2 × 2 or 4 × 4 where its grid (6 to 14 m) cannot show that, seams sharing every vertex | `ground-near.ts`, `geo-terrain.ts` |
| Lawns and squares cut along those triangles, streets laid with 3 cm of tolerance | `ground-conform.ts`, `ground-drape.ts` |

`TerrainPatch.sampleGroundM` answers with the street's own level on a graded street and
with the drawn triangles elsewhere. The drawn ground is pushed down wherever it would
come up through a carriageway or the pavement beside it. Where one street runs above the
next, closer than a cell, the pavement of the upper one ends in a low wall (`pushWalls`).

`street-ground.test.ts` measures it on real heights (El Carmel, Zürich Central):
slope across, bend along, pavement against kerb, ground above asphalt. The heights are only
as good as their source: the global mosaic reads the quays of Zürich up to 15 m wrong, and
a street there is smooth but not at its true level.

### Ground that goes with a street (2026-12)

Two kinds of ground are not the street but take its level (`GroundPad` in `terrain-grading.ts`).

- **A car park is as level as its aisles.** The bank of a street higher up used to come down
  over the bays, and the edge of the asphalt climbed it in steps.
- **The pavement beside a ramp keeps the street's level up to the ramp's wall**
  (`ramp-approach.ts`). A road going down to a tunnel lies on the ground by its tags, so it
  had a bench of its own that pulled the pavement down into the wall. For its last 100 m, and
  only where a street runs beside it within 14 m, the ramp leaves the ground to the street.
  Its descent does not change: `sunk-ways` lays it out from the mouth. Alone in open country
  a ramp keeps its slopes.

### A model that is one house of a block (2026-12)

Mappers draw a block, a campus or a row of houses as one building. A model of one house of it lies
wholly inside, and an outline over six times the model's plan is never taken away for it
(`context-suppression`), so the model was hidden. `model-in-block` cuts its plot out: the rest of
the building stands, with blank party walls along the cut (`plots` of a building). Strips thinner
than 3 m left between the model and the street go too. Not for a model on a roof (foot over 2.5 m
above the ground), nor for a flat, a shop or a network. `setContextSuppression({ openBlocks: false })`
turns it off, and a building in `keep` stays whole.

### What the ground is asked (2026-12)

Laying streets on a hillside asks the ground's height some millions of times. `untouched`
(`ground-near`) answers at once where no correction reaches; `curveReader` keeps the sixteen samples
of a cell; `drapeSteps` asks nothing about faces too small to split. The scene is the same, triangle
for triangle; the road layer of a dense estate takes 11 s of work instead of 25, the greens 3 instead of 13.

### Hillsides and low houses (2026-12)

- **Houses from Spain's cadastre** (`catastro-source`). Asked for from the site outwards, two tiles
  at a time, for up to 75 s; a tile that fails is left out and the rest goes on. The houses join
  the scene as they come. Where they stand apart in gardens (`estateTiles`) the plots and the
  open-air pools are asked for next, then the ring of houses round them, then theirs. A pass that
  arrives while the district is being drawn waits for it to end.
- **Plots** (`garden-plots`). Outlines and pools are the cadastre's. Walls, hedges, gates, drives,
  beds and trees are typical ones, marked as estimated. Nothing in mapped parks, city blocks or fields.
- **Houses in volumes** (`villas`). A lone house is drawn from its parts, each as high as its own
  floors: tiles or a flat roof over the main one, a lower garage, a foot of stone on a slope. A
  building the hill would cover is raised by what is missing to show it.
- **Railway cuttings** (`rail-cutting`). A bridge whose street has a junction at its end cannot
  climb, and a tunnel under a street has its mouth below it: there the track is down, 7.6 m under
  the street, and comes up at 2 %. Where the elevation does not show it, the ground is dug to it
  with a floor and earth banks. Never where streets or houses leave no room for banks, at level
  crossings, or into a real hill (`tunnel-ground`).
  Tracks side by side share one level. More than
  three abreast are left to the elevation, which shows a cutting that wide. The shade of a
  viaduct, mapped as a short tunnel, says nothing. Footbridges, motorways and viaducts in pieces
  say nothing about the track under them.
- **Out of a passage uphill** (`sunk-ways`). The ramp gains on the hill at 6 out of its 9 %, up to
  17 % in all: at the grade of level ground it ran on up the slope between walls. Past the ramp
  the road lies on its hillside, however steep that is (`vertical-network`).
- **A bridge in line with its street** (`vertical-network`). Where it owes nothing to what is
  below, the deck goes straight from bank to bank, and the street it comes down to keeps its level
  (`road-alignment-levels`).
- **Wings of a tunnel front** (`tunnel-portal`) end where the ground before them is as high as what
  they hold, so none lies across the street beside the cutting.
- **Dry streams** (`stream-bed`). A small stream with `intermittent=yes` is a bed of gravel that
  swells and narrows, about a metre below the land, with stones and cane. A gully the elevation
  already has is not dug again; streets and walls stay as they are.
- **Open ground** (`natural-ground`, `city-openness`). How built up a place is (floors over the
  ground, about 60 m round) decides what unmapped ground looks like: yards and worn earth in a
  city, dry grass, earth and scrub in an estate and past the last house. By climate, and only
  where that is known. Not on a photograph.
- **Southern woods** (`feature-variation`). Conifers round the Mediterranean are pines; the ground
  under them is needles and earth with scrub, and rough grass is straw. Lawns stay green.

## Every square metre once

Squares, courts and car parks used to be sheets over the pavement, each with the tone
of its tag, so a square mapped in three pieces was three patches. They are part of the
same join now. The order: carriageway, then car parks (level with it, inside the kerb),
then the smaller floor over the larger one, then pavement, then paths. Floors of one
look and less than 35 cm apart are one floor. `ground-partition.test.ts` samples a real
square and finds one surface at each point.

A floor of more than 90 m² ends in a course of stone 90 cm wide, and paving ends
against a lawn in an edging of 16 cm. Against ground nobody mapped there is no edging:
it would draw the limit of the data.

The kerb is cleaned after the join. Pieces of pavement narrower than 3.2 m and smaller
than 14 m² that hang from a larger one are teeth left by ribbons of several widths
(`smoothTeeth`), and bends under 75° are drawn round to 6 cm (`softenBends`).

## Car parks, shopping centres, ways through buildings (2026-12)

**Bays** (`parking-bays`, `parking-lots`). OSM has the outline of a car park, often
its aisles, sometimes a count. Bays are laid out along the aisles, 2.5 by 5 m,
square to them where there is depth and along them where there is not; a lot with
no aisle gets the ones its size asks for. Each bay is tested against the outline,
the aisles, paths, trees, buildings and the other bays. `capacity` is the check:
what fits over it becomes kerbed islands at the ends of rows. The lines go with
the road's own mesh; the parked cars are invented and ride the scenery switch.

**Multi-storey car parks** (`parking-decks`) are open decks with parapets, columns,
a ramp well and bays on the roof, in the buildings' own mesh.

**Shopping centres** (`building-kinds`, `mall-form`): `shop=mall|department_store`
on the building, or on the plot round it. Panels instead of flats' windows, a
glazed way in on the longest free walls, skylight and coolers on the roof. The
sign is blank on purpose.

**A building its parts describe only in part** (`building-parts`): where the
outline states a height that no part comes near, that height belongs to the rest
of it, and the parts are cut out of the outline (`outlineRemainder`). It used to
be capped at the median part, and a store of seven floors became one of one.

**Ways through buildings** (`building-passages`): `tunnel=building_passage` opens
both facades it meets.

## Bus stops, terminals and what is painted for them (2026-12)

One stop is mapped up to four times: pole, platform, shelter, and the place on the road where the bus halts.
`bus-stops.ts` reads them as one, from the raw answer, and keeps what each adds. The rest builds from that:

- `bus-stop-plan.ts` finds the road, the side the doors open to (either driving side), the kerb and the room behind it, and
  slides the model along the kerb until it is clear of trees, posts, walls, metro mouths and crossings. A cycle track between
  stop and road makes the strip outside it an island when a stop fits there. Where a shelter does not fit there is only a pole.
- `bus-stop-models.ts` has the models: glass shelter, pole with a flag, Japanese shelter and pole, bay board, bench, bin.
  Which form a country uses, and what it paints, is in `bus-stop-style.ts`. No operator's sign or colour; the words are the
  mapped name and number.
- `bus-paint.ts` paints the place: yellow box and BUS, or a zigzag at the kerb where the lane is already the buses' (Spain);
  a white box and バス停 (Japan); the British cage; the German zigzag. Two stops in a row share the kerb (`kerbShares`).
- `bus-island-mesh.ts` builds the platforms of a terminal: kerb, yellow line, columns, roof, numbered bays. Between the
  platforms all is asphalt (`terminalAprons`), because the survey draws only the middle of those roads.
- A stop brings its own pavement (`stopPavement`), joined to the street's. A trunk road with a stop on it gets no crash rails.
- `bus-standing.ts` puts a bus at one stop in three. It is scenery: off by default, and it comes off the cars' budget.

Estimated, and in `estimated` of each plan or `approximate` on the layer: the exact place along the kerb, a shelter nobody
mentioned (never drawn), the height of a terminal's roof, and ALL the paint of the stops, which nobody maps. `bus_bay` is not
read: none of the saved boxes has one.

## Off the main thread

Joining the polygons is about half the road layer's work. `street-surface-runner.ts`
sends it to `street-surface.worker.ts` as flat arrays (`street-surface-wire.ts`) and
the sliced build waits for the answer. Without a worker, or if it fails, the same
function runs here in slices. The synchronous `buildLinearLayer` never uses it.

It works in 100 m tiles. Two neighbours read the same margin, so they cut the same
shape and their kerbs join end to end.

A ring of water or green with hundreds of points is cut to each work tile before it is joined: a
lake a hundred kilometres long came whole to every tile, and the road beside it took minutes.

## What is estimated

OSM does not say it, so it is a usual value: kerb height (14 cm) and stone (30 cm),
corner radius (6 m), the striped wedges, the taper where lanes end (3.5 m along for
each one across, 18 m at most; 12 and 60 m on fast roads), the lane beside a slip road
(11 for one, 120 m at most), the border course of a square, the colour of a court
without a surveyed surface, the ground between buildings that nobody mapped, pavement width where nothing is mapped, the
size and depth of a metro opening, the depth of tunnels, trenches, railway
cuttings and dry stream beds, what grows on open ground, the riser of a stair. Meshes of estimated depth carry `userData.approximate`. A lift is drawn only
where one is mapped. The metro sign is generic: no operator's logo.

## Pictures of the hard places

`scripts/geo/city-sites.json` lists real places with a fixed camera from the air, from
a rooftop and from the street. `scripts/geo/city-shots.mjs` photographs them with
saved OSM data, so two versions of the code draw the same place with the same camera:

    node scripts/geo/city-shots.mjs --url http://localhost:3397 --osm <dir> --out <dir> --tag now

`<dir>/<box>.json` is the answer to the app's own Overpass query for that box, saved
once. Frame rates are measured with `npm run bench:map`, never with these pictures.

## Tests with real data

`src/lib/geo/__fixtures__/city/` holds cropped OSM extracts (© OpenStreetMap
contributors, ODbL): hairpins, a dual carriageway, a roundabout in pieces, a small
roundabout, a slip road, a square of overlapping floors, stairs, metro entrances, two interchanges, a tunnel mouth.
