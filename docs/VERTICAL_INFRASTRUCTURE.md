# The vertical infrastructure engine

How map mode decides **where things sit in the third dimension** — roads that climb onto
bridges, dive into bores, cross each other at different levels, and run over water.

Companion to `URBAN_3D_INFRASTRUCTURE_FINDINGS.md`, which is the diagnosis that led here.
This document is the design as built, and it is the one to read before changing anything
about heights.

The engine is generic. Barcelona's Port Vell is the stress test, not the subject: there is
no coordinate, city or landmark special-cased anywhere in it. The one deliberate exception
is an authored landmark model, which is a different kind of thing and is kept apart.

---

## The one rule

> A vertical profile that is mathematically correct is worth nothing if the mesh built
> from it has too few degrees of freedom to express it.

Both halves of that sentence cost real debugging. The solver was right, produced a proper
`ramp → deck → ramp`, and the terrain-off renderer emitted the span as **one quad between
the two ramp ends**, because the only thing that had ever asked for subdivision was the
DEM — and with no DEM it asked for none. The deck was real, correct, and nowhere.

So the solver, the tessellation and the renderer are one chain with separate
responsibilities, and the tests check both ends of it.

---

## Who owns which height

Each stage answers exactly one question, and no stage re-derives another's answer.

| Module | Owns | Never does |
|---|---|---|
| `terrain-truth.ts` | **raw sample → resolved ground.** Water clamping, obstruction rejection, robust corridor statistics, sample caching. | Know about scene coordinates, structures or OSM tags |
| `ground-frame.ts` | **datum ↔ scene z.** Exaggeration, the anchor, the sea datum, densification against DEM spacing. | Know what is standing on the ground |
| `vertical.ts` | **semantics.** Tags → functional type × structure, the resolution hierarchy, clearance and grade tables, the slope-constrained profile solver. | Touch THREE, a raster, or scene z |
| `vertical-network.ts` | **the network.** Level crossings, chains, ramps, junction agreement, and the sampler that answers the profile as a function of distance. | Decide what anything looks like |
| `osm-scene.ts` builders | **profile → triangles.** Tessellation, materials, render offsets. | Re-invent structural logic |

`vertical.ts` is free of THREE on purpose: `osm-features.ts` imports it, and that runs in
the Overpass worker, which must not pull a 3D library in to read a tag.

## The four vertical quantities

Kept distinct, because collapsing any two of them is how every bug in this area started.

```
rawElevation        what the raster returned. Possibly a rooftop, a ship, a void.
groundElevation     the estimate of bare ground.        terrain-truth
structuralElevation the offset a bridge/tunnel/quay adds. TRUE METRES, never exaggerated.
worldElevation      the scene z finally emitted.
```

and the conversion, which appears in exactly one place per builder:

```ts
z = frame.zAtElevationM(groundM) + (elevationM − groundM) × mToN
//  └─ ground: exaggerated ─┘     └─ structure: true metres ─┘
```

Running the whole absolute elevation through `zAtElevationM` instead is the bug that made
bridge decks float **18 m at the ×3 slider** while their own decks stayed 1.2 m thick.

**`structuralZ` vs `renderLift`.** The centimetre constants at the call sites — the 0.25 m
asphalt lift, the 0.02 m on paint, the kerb drop, the platform lip — are *render offsets*.
They exist only so coplanar things do not fight for the same depth. They are never metres
of structure, never feed back into the solver, and never affect the elevation two segments
agree on at a join.

---

## Vertical resolution hierarchy

When several sources speak about a structure's height, this is the order and the reason.
The confidence label travels with the answer so a later heuristic — or a debug session —
can tell a measurement from a guess.

| # | Source | Confidence | Why it ranks here |
|---|---|---|---|
| 1 | `min_height`, or `ele` differenced against trusted ground | `surveyed` | Somebody measured it |
| 2 | **What the way actually crosses** — a real segment intersection against lower-layer ways, with clearance from the crossed type (road 5.0 m, rail 6.0 m, footway 3.0 m) | `inferred` | Geometry cannot be stale or mistyped |
| 3 | `layer`, as an **ordering** | `tagged` | It says *above*, not *how far* |
| 4 | Default per structure (bridge 5.0 m, bore 7.0 m, cutting 4.5 m) | `assumed` | It has to be somewhere, and the ground is the one place it is not |

**`layer` is not metres.** `layer × 5 m` is the naive move this refuses. Only 1.1 % of ways
in the benchmark district carry a layer at all, over six distinct values; multiplying it
out would lift every `layer=1` way five metres whether or not anything passes beneath it,
and would flatten a genuine three-level interchange into even steps matching no structure
on earth. `LAYER_SEPARATION_M` is used **only** to separate levels already known to be
stacked — never to give a lone way a height.

An `ele` that contradicts its own structure — putting a bridge underground — is treated as
a datum mismatch and skipped, not honoured.

---

## Structure is a property, not a category

```
functional type   road · railway · pedestrian · water     what it is FOR
structure         ground · bridge · tunnel · covered ·    how it is CARRIED
                  trench · floating
```

Both are recorded, and neither replaces `FeatureKind`. This is the modelling fix the whole
engine rests on: `classifyFeature` used to return `bridge`, so a street that crossed a
river **stopped being a street** — it left the road graph, lost its junctions, its width
solving and its markings, and reappeared as an unrelated slab.

Two consequences worth naming:

* `tunnel=building_passage` and `covered=yes` resolve to **at grade**. They are arcades and
  gateways — the ground floor of the street. A blanket "tunnel means delete" removed 114 of
  the 226 tunnel-tagged ways in the benchmark district, 95 of which carry no other signal.
* `layer < 0` with no tunnel tag, or `cutting=yes`, resolves to an **open trench**. That is the only thing
  identifying a ring road in a cutting; draped on the surface it runs through the district
  it is supposed to pass beneath.

---

## How a ramp appears

Nobody generates one. There is no ramp-length constant anywhere.

The unit of solving is the **chain** — a maximal run of ways through degree-2 nodes — so
`street … bridge … street` is one problem. The deck's interior is pinned **hard**, the
surrounding ground is **soft**, and `lipschitzEnvelope` returns the closest profile to
those wishes that never exceeds the maximum grade. The ramp is what that constraint
produces on its own, at exactly the design gradient, over exactly as much length as the
geometry has room for.

It is exact and O(n): a Lipschitz-continuous profile through a set of hard seeds lies
between an upper and a lower envelope, each computable in one sweep, and the answer is
each vertex's own wish clamped between them. No iteration, no convergence criterion, and
no dependence on the order the ways arrived in.

A structure's **end** vertices wish for the *ground*, not the deck. That asymmetry was a
real bug: with the ends wishing for the deck, the entry ramp inherited the approach's
ground target and the exit ramp inherited the deck's, so one side ramped correctly and the
other left at deck height and dropped at twice the legal gradient.

### Vertical curves

The envelope is made of straight ramps, so a deck had a corner wherever a ramp began.
`easeProfiles` rounds them: a few smoothing passes over the solved levels, with the stations
beyond the limit (clearance, junctions, grade) held. Where a ramp only comes down to the
street, that end wishes for the ground but does not **hold** it: held, it lifted the streets
of a steep river bank 3 to 5 m into the air.

### Roads off the ground (2026-12)

The solver says which heights are possible. Four modules make a road of them:

| Step | File |
|---|---|
| One long profile per line of road, whatever cut it into ways; a slip road has the level of the road it touches all along the stretch where they touch | `road-alignment-levels.ts` |
| Motorways, trunk roads and their slips as curves through the mapped points, one tangent at each node, at most 1.3 m off the chord | `road-alignment.ts` |
| Raised roads that touch at one level joined into a **sheet**: one outline, one asphalt, one level at any point. Barriers and walls follow the outline and nothing else | `deck-merge.ts` |
| The same sheets out of a scene, and their concrete | `deck-merge-scene.ts` |

- A slip road is mapped into the middle of the road it joins. `gore-areas.ts` (`laneBeside`)
  gives it a lane alongside, which goes past the node and narrows 1 : 11 over 120 m at most.
  Where a fast road loses lanes the taper is 1 : 12 over 60 m at most. Both lengths are
  **estimates**, as OSM does not map them.
- A road that climbs over itself is cut into two sheets; a cut has no wall and the barrier
  runs on over it.
- Not every grade can be kept: a short way with a street close under it has no length to
  climb in, and goes over 8 % (the design limit) rather than through the street.
- Cross slope in bends is not modelled: decks are flat across.

### Junctions

Chains end at junctions, and every arm must arrive at one height or the crossroads tears.
Chains are solved free, the node is pinned to the **mean** of what its arms wanted, and the
chains are re-solved — three passes, then a hard snap so agreement is a guarantee rather
than a hope. The mean is the continuous choice; the maximum would jack a junction up to its
most ambitious arm and put a step in all the others.

A junction also has a **vertical test**. Arms that genuinely meet agree to the millimetre,
because the solver pinned them; a spread approaching a storey proves two different levels
were snapped together, and no junction surface is drawn at all. A small gap is a blemish; a
sheet of asphalt fusing a deck to the road beneath it is a lie about the city.

---

## Tessellation: mandatory breakpoints vs adaptive subdivision

Three independent reasons to put a vertex somewhere, and the maximum wins.

1. **Mandatory breakpoints** — every station where the profile's *slope changes*. Never
   dropped, never traded against a budget. The solved profile is piecewise linear, so these
   are the only places it bends: put a vertex at each and the mesh reproduces the profile
   **exactly**, with not one vertex more than the shape requires.
2. **Adaptive samples** — error-bound refinement where a straight segment would misstate
   the profile by more than 12 cm. Tested at the quarter points as well as the midpoint,
   because a symmetric hump has zero midpoint error and is invisible to a midpoint test.
3. **Terrain** — the DEM's own resolution. Entirely independent of the other two: flat
   ground still needs a ramp subdivided, and a flat road still needs a hill subdivided.

Measured on a 90-way grid city with 30 structures:

| Rule | Terrain OFF | Terrain ON |
|---|---:|---:|
| Uniform at profile spacing | 106× | 1.64× |
| Blanket "cut every 40 m" | 42× | — |
| **Slope-change breakpoints + error bound** | **1.67×** | **1.01×** |

A dead-straight street bends nowhere and costs exactly nothing.

---

## Terrain: correcting a wrong DEM, not making room for structures

The terrarium mosaic this app fetches is a radar **surface** model. Measured on its own
z15 tiles over the benchmark district: a Gothic-Quarter street reads 29.8 m against a real
~10 m, a flat quay reads 8.5 m, a 99 m hotel reads 0.0 m, and **open harbour water reads
+4.7 m** — the beam came back off moored vessels.

Two responses, and they are not the same job:

* **Correcting an anomaly** is legitimate. A sample standing well above its own
  neighbourhood floor is an object, not the ground, and the floor is used instead. Mapped
  water overrides the raster outright, because a harbour of artefacts has no ground in the
  window to find.
* **Deforming the terrain to accommodate infrastructure is not done.** Bridges live above
  the ground and tunnels below it. The height grid is never carved; where the ground has to
  be open, it is opened when it is drawn (next section).

### Cuttings, tunnel mouths, banks

`sunk-ways.ts` gives every way that goes below the street a depth: tunnels their headroom
plus a roof, trenches 4.5 m (or the level that was measured, see below), and the street
that leads to them a ramp. `earthworks.ts` turns those levels into regions: **cuts**
(ground open), **banks** (raised on earth), **spans** (a bank with something passing
through it) and **portals**. `road-structures.ts` builds the concrete: retaining walls with
coping and handrail, headwalls and lit bores (below), deck sides, soffits,
barriers, piers. Neighbouring strips are merged first, so there is no wall between two
carriageways of one trench or one deck. A dip that nowhere reaches 1 m is not dug.

**How the ground is opened.** Terrain, map tiles, paving, grass and kerbs come from half a
dozen builders and shaders. None of them learns about holes. The inside of the trench is
drawn first (`renderOrder` -20), then an invisible lid over the opening (-18: depth, no
colour), so whatever belongs to the ground fails its depth test there. It is the same with
the relief on or off. `groundHeightAt` answers with the level of the road inside an opening,
and street furniture and trees keep out of it (`openingAt`, `clearOfOpenings`).

Raised and sunk parts write depth and are not part of the coplanar asphalt stack: a ramp
wall in that stack was painted over the road in front of it.

**Bores.** A mouth has a frame, a pale band of tiles along both walls, a row of ceiling
lights and the lane marks going on; the light falls off over up to 60 m, and two mouths of
one short tunnel each take half of it. The lights are bright vertices, not lamps.

**Joints.** Where a ramp or a deck comes down to the street, its last metres take the
cross slope and the lift of the street (`settledZ`, from 2.2 m above the ground down), and
the ribbon laps over it. Neighbouring pieces of one deck lap over each other, because each
is cut square to itself.

**Concrete.** `concreteMaterial` draws clouds and streaks in world metres, and a joint every
2.4 m or so: the attribute `aPanel` counts the panels along a wall, whole ones per piece. A
joint narrower than a pixel is widened to one and made paler by as much, so it never flickers.

**All of this is estimated.** OSM says that a road is in a tunnel, not how deep. The meshes
carry `userData.approximate` and `confidence: 'estimated'`.

A few readings of the tags that matter:

* A short tunnel (up to 60 m, no layer) with only bridges above it is the shadow of a
  viaduct: `covered`, at grade, drawn.
* A street mapped as a tunnel under a line on an `embankment` stays at grade and the line is
  raised.
* A row of mouths side by side stands in one oblique headwall (`Portal.skew`).

### A sunk road is read as one road (2026-12)

A ring road goes down, runs open between walls, passes under a square and comes up two
kilometres on, cut into thirty ways of which only the covered ones carry a tag. And a survey of
the bare ground read every 7 m shows its slot as a valley with blurred banks. Way by way that gave
three errors: a trench dug 4.5 m into the bottom of a valley already 4 m deep, an untagged cutting
drawn as a road in a grass valley, and pits over covered roads (up to 14 m of them over the Glòries
tunnel in Barcelona).

`road-context.ts` (pure) follows the carriageway from every way the map has under the street, for as
long as there is a bank on both sides (or no room to come up before the next tunnel), and names each
stretch: `down`, `open`, `covered`, `up`, `grade`, `viaduct`. It stops where a street comes in at
grade: a low place that streets lead into is low, and that is all. An untagged stretch also needs a
street running along the top of the bank: that is what retaining walls are for. The banks of an
interchange stay earth. A piece mapped only `covered`
inside the run is one more roof, carried as a tunnel. The level of an open stretch is what the
survey saw; where it saw nothing, the usual 4.5 m.

`relief-cut.ts` then takes the valley out of the ground: a skin stretched over the slot from bank to
bank, only ever raising. It covers the open stretches and the tunnels up to 250 m in from a mouth
(cut and cover); farther in, only a slot with steep sides 5 m deep that is no higher than the road can
have climbed from its mouths, so a bore under a hill leaves the hill's own valleys alone. What is dug afterwards is the road's own trench, once.

`scene-road-context.ts` ties it to a scene: `groundCorrectionSteps` (geo-system) raises the ground
and leaves the sunk stretches out of the street grading; `sunk-ways.ts` asks the same context for the
road's level through the ground function it is given (`bedOf`), so the heights, the walls, the click
and the walk all read one answer. Slip roads start at the level the ring road has where they leave.

Limits: evidence from the elevation only where it is a bare-earth survey (`bareEarth`); a radar
surface shows a street between buildings as a valley too, so there, and with the relief off, only the
map's tags count. Levels are good to a metre or so. Railways in cuttings are not followed yet, and
the far city (`city-streets`) still draws the survey as it is, valley and all.

### Car parks under the ground (2026-12)

A car park is not a road tunnel. Its ways carry `vertical.carPark`
(`parking-access`), and with it:

| | road tunnel | car park |
|---|---|---|
| headroom | 5.0 m | `maxheight` + 0.1, else 2.3 m |
| slab over it | 0.9 m | 0.45 m |
| ramp, wanted / most | 9 % / 17 % | 14.5 % / 21 % |
| wall beside the lane | 0.55 m | 0.30 m |
| floors | 7 m down | first floor about 3.4 m down, 3 m each |

A way is a car park's when it says `service=parking_aisle`, when an
`amenity=parking_entrance` is on it, when its `maxheight` is under 2.6 m, or when
it joins one that is. What the map leaves out is made only where there is a sign
of it:

- a drive that simply ends at an underground entrance, or at a tunnel mapped
  `indoor=yes`, gets a stub of bore (`#ramp`), so that the ramp has a mouth;
- one that ends at or in a building gets a **garage door** in the facade
  (`#door`) and the street stays whole: the way down is inside;
- an entrance with neither a way nor a wall draws nothing.

A bore that turns off at the very foot of its ramp goes 7 m straight on first
(`straightenMouths`): the mouth faces along the bore, and at a right angle it
stood beside the ramp with its end open to the sky.

The furniture (height bar, barrier, ticket post, the "P") stands on the solved
mouth: `parking-entrance-mesh`. All of it is `approximate`.

Below the ground (x-ray, cut) `building:levels:underground` is drawn as floors
under the building and the car park's ways at their solved depth
(`basement-floors`). How many floors is data. How deep is an estimate.

### Street bridges

A bridge between two banks with nothing driven underneath is not a structure with a road on
top: it is a piece of street. Cut into one ribbon per mapped way it showed gaps between the
carriageways, and it met the street with a step. `street-bridges.ts` groups the ways that
share a mapped outline or touch each other, and gives them **one** deck, one level (from
bank to bank, with a small rise) and one edge. The street machine then draws the
carriageway, kerbs, pavement and paint as if it were ground, and `bridge-body.ts` builds
what is under it: fascia, girders or arches, piers with cutwaters, abutments, parapet or
railing.

Tram tracks on it, and wherever a track runs in a carriageway, are two grooved rails flush
with the asphalt (`trackRuns`, `rail-detail.ts`): no ballast, no sleepers.

Not one of them: a bridge with a road or a railway below its middle, one that goes on as
another structure, one that forks, one that does not reach a street at both ends, one longer
than 700 m. Those stay with the solver. Its ways are left **out** of the solver
(`bridgeProfile`), so it cannot lift the streets round it.

`bridgeForm` takes the shape from `bridge:structure`, `material`, `historic` and the age, and
from length and headroom when they say nothing. That is then `estimated`.
`streetBridgeZ(vertical, nx, ny)` answers with the level of the deck; street furniture and
the walking camera ask it.

### Viaducts: what a deck is built of (2026-12)

Everything a bridge carries that is not street goes through the solver, and is drawn in two
passes. `deckBay` lays the slab, its cornice and its edge quad by quad with the road. What is
under it cannot be drawn like that: a beam does not stop where OSM cuts a way. So
`bridge-decks.ts` first joins the ways of one deck end to end (`planDecksSteps`), and gives
each stretch in the air one form, one depth and one row of piers.

| Step | Where |
|---|---|
| Which form: box girder, slab, precast beams, steel plate girder, masonry arches, light footbridge (`deckKind`); arch, truss, cable-stayed, suspension (`bridgeForm`, `greatSpans`) | `bridge-form.ts`, `bridge-decks.ts` |
| Where piers stand and how deep the beam is (`placeSupports`, `beamDepthM`) | `deck-supports.ts` |
| Beams, piers, bearings, abutments, joints | `bridge-viaduct.ts` |
| Arches, trusses, towers and cables | `bridge-spans.ts` |
| Barriers of the deck: cast barrier on motorways, steel rail on service roads, railing in town (`DeckEdge`, `deckEdgeOf`) | `road-structures.ts`, `bridge-scene.ts` |
| Medians, steel rails, gantries, lamps along motorways | `road-furniture-motorway.ts` |

Rules worth keeping:

* **The tags win; without them the form is an estimate and says so** (`estimated`). Almost no
  viaduct in OSM has `bridge:structure`: the guess goes by span, height, class and width.
* **An old truss with less than 7 m under it stands over the road** (`through`): two bent
  trusses with the traffic between them, not a girder that would be in the water.
* **A great span needs a tag.** No arch, truss, tower or cable is ever guessed for a viaduct.
* **Two decks on one mapped bridge are told apart by the layer of the outline.** If one runs
  under the other it hangs from the arch of the upper one, and has no arch or pier there.
* **A pier never stands on a road, a track or a lane below.** It moves along the deck, then
  changes its form, and if there is no room the span gets longer and the beam deeper.
* **The furniture says only what the map says.** Gantries need `destination` or `turn:lanes`
  and their panels are blank. Lamps need `lit=yes`. Barriers are estimated.
* **An underside is lit by the ground.** The concrete material gives back part of the light
  that falls beside the bridge (`FROM_BELOW`); without that every soffit is black at noon.

All of it is for `quality: 'detailed'`. `simple` keeps the plain slab.

---

## The waterfront

A harbour is where every assumption in this document is tested at once, and it
needed three things that did not exist.

**The sea is nobody's polygon.** OSM maps the SHORE as a directed line —
`natural=coastline`, land on the left, water on the right — and leaves the water
implicit, because a polygon for the Mediterranean would be absurd. Measured on
the benchmark district, the only water polygons of any size are three marina
basins; the open Port Vell basin and the sea beyond it are pure coastline. So
the generator drew **no sea at all** and hung the Barceloneta over nothing.

`coastline.ts` assembles it: join the ways into chains, clip to the fetch box,
then walk each chain forwards and continue along the box boundary CLOCKWISE
until the next chain's entry. Clockwise is not arbitrary — water is on the right
of the direction of travel, so keeping the boundary on the right encloses the
water rather than the land. The result is emitted as an **ordinary water
feature**, deliberately: the water layer, its material, the layer toggle and the
DEM water mask then all work on it with no new path and no new contract.

Where the shoreline is too fragmentary to close — a way that dangles inside the
box because it continues in a tile we did not fetch — no sea is produced. An
empty answer is correct inland and safe everywhere else; inventing the rest of a
coastline would invent a coast.

**A quay's height is not a property of the ground under it.** There is no ground
under it. `buildPierLayer` puts piers, quays, breakwaters, groynes and docks on
the **sea datum** plus a freeboard, which is what stopped the Moll d'Espanya
being drawn inside its own harbour: the raster reads +8.5 m on that flat quay
and +4.7 m on the open water beside it. The mechanism is the one railway
platforms have always used — triangulate, lift a constant unexaggerated height
above the datum, give it a side face — and only the datum changed.

**None of it was being requested.** The Overpass query had no `natural=coastline`,
no `man_made=pier|quay|breakwater|groyne`, no `waterway=dock`, no
`landuse=harbour`. The new group is sized from the data — the district's entire
waterfront is about 55 elements — and paid for by cutting the bridge group,
whose linear half was redundant: a `bridge=yes` highway is a highway and already
arrives with the streets.

---

### Rivers, their banks, and where the ground ends (2026-12)

Three things made the shore of every river a row of teeth, and each has its own module.

- **A river falls** (`river-surface.ts`). One mapped as an area was drawn level at its
  lowest reach. The polygon of the Limmat runs for kilometres past Zürich, and at Central
  its water lay some ten metres under its own bed. The level now follows the
  elevation along the banks: a low percentile in windows of 160 m, read smoothly between
  them. A body that falls less than 1.5 m keeps its single level. Lakes and the sea do too.
- **The elevation has a river of its own** (`bank-mend.ts`), flattened into it from another
  outline. Land that the map has dry and the elevation has at the water's level, with
  ground 2.5 m or more over it just inland, takes the height of that ground. It is an
  estimate, made only there. Beaches, slopes that come down by themselves and mountain
  sites are left as measured. Water levels are always read from the elevation as it came
  (`GroundFrame.surveyM`), or mending a bank would lift the river beside it.
- **The ground ends at the mapped line** (`shoreline.ts`), not at a vertex of a 6–14 m grid.
  A distance picture of the shore (half a metre a texel, 2048 at most) tells the ground's
  materials where to stop, the bank keeps its height up to that line, and a wall closes the
  step to the water: stone with a coping where the bank is a metre or more over it, earth
  where it is lower. The wall is not surveyed. All of it is off while the water is hidden
  and over a photograph, because there would be a hole where the ground was.

What it does not fix: where the elevation has a hill for a quay (30 m data with the houses
in it), the street beside the river still climbs it.

### Beaches, harbours and lakes: one picture of the shore (2026-12)

The water, the sand and the ground each used to guess where the shore was. They now read it
from one picture, built once a scene, and what is drawn over it has its own modules.

- **The picture** (`water-field.ts`): 1640 m of side round the model, 1024 texels (512 on a
  low tier). Signed metres to the mapped shore, what the land behind it is (sand, natural,
  built) and how open the water is, from sixteen rays that breakwaters stop. Outside it the
  water is what it was. Where the fetched sea is cut the distance jumps in one texel, and the
  shader takes that for open water and not for a shore.
- **Water and sand** (`water-shaders.ts`): shallow to deep, surf only on sand with room for
  waves, froth at the line, calm water in canals and harbours, and on the beach the strip the
  waves keep wet, the weed they leave and the pits people walk. Breakers and run-up share a
  clock. Shingle (`natural=shingle`, or a beach whose `surface` is stones) has stones in place
  of ripples; a beach with `surface=grass` is a lawn. **Depth, waves and surf are estimates**:
  OSM has none of them.
- **The slope of a beach** (`beach-profile.ts`, `beach-shore.ts`): from the mapped line the sand
  climbs to a berm of 0.9 to 2.2 m in 18 m and meets the measured ground at 29 m. No wall and no
  bank there. Built sea shores that the elevation has flush with the water are held 1.3 m over
  it for 60 m inland. Both are estimates, made only there.
- **What stands in the water** (`port-waterfront.ts`, Detailed; Simple keeps `buildPierLayer`):
  - A pier stands on piles at the height of the land it leaves, 1.5 m over the sea at least,
    and 0.75 m on a lake, over the level of that lake.
  - A pontoon floats at 0.55 m between guide piles, with fingers. It is one when `floating=yes`,
    or when it is under 6.5 m wide in a marina or touches no land.
  - Breakwaters, groynes and rock shores are blocks of stone from the crest to under the water.
  - Quays get bollards, fenders and ladders on the mapped shore, not on their line.
  - The water is pulled toward the eye with the rest of the ground and is drawn last. What
    stands in it needs the same pull (`overWater`), or it goes under from a hundred metres off.
- **Cargo** (`port-cargo.ts`): cranes stand where they are mapped, turned to the nearest water,
  at the usual size of their class. Containers are **scenery**, off with the parked cars: OSM
  says that an area is a container terminal and never where a box is. Tanks and silos are
  shapes in `monument-shapes.ts`.
- **Boats** (`marina-boats.ts`) are scenery too. They moor at pontoons mapped as areas as well
  as lines, on the level of the water they are in, and never on a deck. Detailed draws plain
  hulls (`port-shapes.ts`), Showcase the authored ones.
- **Reeds** (`lake-banks.ts`) along the natural banks of lakes and rivers and over wetlands, by
  what the map has behind the shore. Presentation, like the shrubs under the trees.

## Power, industry, dams, walls (2026-12)

What a project stands beside and is neither a building nor street furniture. `infra-tags` reads
the tags, `infra-features` makes one feature of kind `furniture` with `style.infra`, and
`infra-layer` builds each kind in slices, under the same switch as the furniture.

| Module | Draws | From the map | Usual for its type, never measured |
|---|---|---|---|
| `power-lines`, `power-towers`, `power-wire` | Supports at the line's own points, conductors hung as catenaries from arm to arm, strain strings at corners | place, joins, voltage, cables, design, height when tagged | untagged height, spacing of the wires, sag |
| `power-yard` | Substations: double busbar, bays, gantries, transformers | outline, voltage, transformers when mapped | the bays and every height |
| `wind-turbine` | Tower, nacelle, twisted blades | place, hub, rotor, power | untagged size, the way it faces |
| `solar-field` | Rows of tables on the slope | outline | rows, tilt |
| `industrial-tanks`, `industrial-works`, `bund-mesh` | Tanks with floating roof, cone or dome; chimneys, masts, pipelines; the dykes round the tanks | outline or point | roof type, how full, untagged height |
| `dam-plan`, `dam-mesh` | Crest, downstream face, toe | outline; crest, foot and lake from the relief and the water | the profile between them |
| `wall-plan`, `wall-mesh`, `wall-material` | Walls, fences, hedges by material; retaining walls | line, material, height when tagged | untagged height |

**Nobody may read a clearance off a guess.** Each group carries `userData.estimated` in words and
a list by OSM id (`supports`, `turbines`, `works`, `walls`, `dams`) with `estimated: true|false`.
Conductors always hang an estimated amount, even between towers of a tagged height.

A pole whose line nobody mapped stands without wires: which poles are joined is not in the data.

An untagged tower is raised, up to 1.6 times its class, until its wires clear the ground and the
roofs under them, as the real one had to.

**The ground.** A raster smears a dam and a retaining wall over tens of metres. `underDams` holds
the ground inside the body of the dam. `heldGround` gives a retaining wall its step back, only
where the relief already shows one of half a metre or more, and before the streets are graded: a
wall never tilts the asphalt at its foot. On the flat map there is no dam and a retaining wall is
a low one.

Not drawn: conveyors, locks, weirs, the powerhouse and spillways of a dam, trackers of solar
farms, cooling towers mapped as a point.

## The rides of a park (2026-12)

`ride-tags.ts` reads what is mapped, `ride-line.ts` joins the pieces of a track and samples it every metre, `ride-circuit.ts` works out how high it goes, `ride-track-mesh.ts`, `ride-slides.ts` and `ride-models.ts` build it, `ride-layer.ts` puts them together inside the infrastructure layer.

A mapped coaster is a line with a layer and next to nothing else. From the map: the line, which pass is on top, tunnels, covers, colours, the building it runs through. **Worked out, and called an estimate in the panel**: the height (from the longest straight and the length, unless `height` or `maxheight` says it), the hills, the supports, the train. Wood is taken from `material`; without it, two circuits that run side by side all the way are drawn in wood, and so is one woven through them. That is a guess.

- A loop is drawn only where the line doubles back on itself within a few metres. More than sixteen such places is a wild mouse, not sixteen loops.
- Two passes that cross are 4.4 m apart. The layers decide which is on top.
- The supports keep off roads, paths, buildings and other passes. Where nothing fits, there is none.
- A slide starts in the building its line starts in, if that is small enough to be a stair tower, and only goes down.
- `amusement_ride`, `maze` and halls stay the buildings they are: nobody said what is in them. Only a round outline gets a deck and a canopy.

What is seen from afar is two meshes, steel and timber. Ties, rails to hold on to, gates and stairs are cells of 90 m that disappear beyond 260 m.

## Landmarks are allowed to be specific. The engine is not.

One building in the benchmark district is authored rather than generated, and
the dividing line is worth stating because it will come up again.

The procedural extruder is a **strict single-ring vertical prism** — one
outline, two z values, the same plan at the top as at the bottom. Handed the W
Barcelona's real footprint and `height=99` it produces a 99 m prism: right
volume, right position, unrecognisable. The building's identity is that its plan
changes at every one of its 26 storeys.

So `scripts/blender/build-hotel-vela.py` authors it, and is allowed to know that
this particular building is a curved sail, because a landmark's silhouette is
not derivable from its tags. **Nothing in `src/lib/geo` knows about it** — no
coordinate, no name, no city is special-cased anywhere in the infrastructure
engine. Port Vell is a stress test, not a subject; the same code has to work in
Rotterdam, Hamburg or Hong Kong.

### It stands on its own footprint

The plan is not invented either. `hotel_vela_site.py` carries the real
OpenStreetMap geometry, so the two things a landmark has to get right — WHERE it
is and WHAT SHAPE it is — both come from survey:

| | source | |
|---|---|---|
| plot | way `908035012` | 8 466 m², 127.3 × 100.6 m — the podium |
| sail | way `908035013`, a `building:part` | 2 332 m², 81.5 × 44.4 m — the tower plate |

and the tags settle the rest: `building:levels=27`, `building:levels:underground=2`,
`height=98.8`, Ricardo Bofill, 2009. Because the outlines arrive as metres
east/north, the grid rotation is **zero** — there is no orientation left to guess
at, which is exactly what a landmark gets wrong when its plan is invented.

### Delivered the way a project is

Three files sharing one origin, one grid and one storey list: architecture,
structure and services. Each is complete on its own and none repeats another's
geometry — the floor plates live in STR, the envelope in ARC — which is what
makes federation mean something rather than being three copies of a building.

`hotel-vela-ifc.test.ts` asserts what a prism would otherwise pass: the plan
narrows monotonically on both axes across the SAIL levels (the podium is
deliberately constant), one edge holds still while the other sweeps in, and the
disciplines agree — same origin, same storeys, same roof outline.

That last one is not theoretical. The three files are built by three separate
Blender processes, so it is entirely possible to change the massing, rebuild one
of them and ship a set whose architecture and structure describe different
buildings. It happened here: the taper's pivot moved, only ARC was regenerated,
and the structural plates kept the old shape. Every file was still valid,
schema-clean and self-consistent, and nothing else noticed.

---

## Terrain OFF is a first-class citizen

The presence of a DEM is **not** a semantic signal. Only the function answering "what is
the ground here" differs; everything downstream is identical, and tests assert that terrain
OFF and a flat DEM produce the same structures, the same phases and the same elevations to
six decimals.

This falls out of the design rather than being maintained: with no sampler, ground is a
constant and a structural offset is still true metres above it, so an overpass still clears
the road beneath it by 5 m on a flat map.

Every terrain change — on, off, exaggeration, micro-relief — rebuilds the layers. Nothing
caches a height across that boundary.

---

## Failure and fallback behaviour

What happens when the data does not cooperate. All of it is deterministic: the same scene
and the same data produce byte-identical geometry, and no decision depends on the order
features are processed in.

| Situation | Behaviour |
|---|---|
| No `layer`, no `ele`, no crossing found | Default clearance for the structure type, confidence `assumed` |
| Mistyped `layer` (`99`) | Clamped to ±5 |
| `ele` contradicting the structure | Ignored; falls through to the next source |
| `ele` over ground the resolver does not trust | Ignored — a good measurement differenced against a bad one is worse than either |
| Contradictory tags (`bridge` **and** `tunnel`) | Precedence order decides; output is always finite |
| Span too short to ramp at the design grade | The approaches take the climb first; if still impossible the error is **shared** across the transition rather than concentrated in a step, and the profile is flagged `relaxed` |
| DEM spike under a span | Trimmed maximum: at least one top sample is always discarded, so one bad pixel cannot set a viaduct's height |
| DEM reads high over mapped water | Clamped to the sea datum |
| Degenerate way (< 2 points, duplicate points) | Skipped; never emits NaN |
| Way split into several ribbons | All pieces resolve through `sourceId` to one profile — never by parsing a generated id |

---

## Debugging a height

In dev, the console has the whole chain that produced a number, which is otherwise
unrecoverable once it is a triangle:

```js
__geoVertical.summary()      // census: structures, confidences, grade-relaxed count
__geoVertical.describe('w51')// per-station ground, elevation, offset and phase
```

`describe` prints the way's functional type, structure, confidence, length, mandatory
breakpoints, and a station table — which is enough to say *why* a road is where it is
rather than only *that* it is wrong.

---

## Where the tests are

| File | Covers |
|---|---|
| `terrain-truth.test.ts` | Water anomaly, obstruction rejection, spike trimming, determinism, sampling cost |
| `vertical.test.ts` | Tag semantics, the resolution hierarchy, the slope solver |
| `vertical-network.test.ts` | The six synthetic scenarios, crossings, adversarial cases, fast-path equivalence against an exhaustive reference |
| `vertical-mesh.test.ts` | **Solver output vs rendered geometry** — the regression for the one-quad bridge, portals, C0 continuity, terrain ON/OFF parity, geometry density |
| `earthworks.test.ts`, `city-levels.test.ts` | Openings, mouths, platforms over streets; an interchange, a tunnel mouth and an embankment from real OSM data |
| `road-alignment.test.ts`, `deck-merge.test.ts` | Curves of fast roads; one sheet per merge, no barrier inside a lane, levels without a step, on two real interchanges |
| `road-context.test.ts`, `relief-cut.test.ts` | Sunk roads followed as one road over the real elevation: an untagged cutting, a trench the survey already shows, a covered road shown as a pit; what is left alone |
| `street-bridges.test.ts` | Which bridges are part of the street, their level and form; a river bridge and a tram bridge from real OSM data |
| `bridge-decks.test.ts` | Form of real bridges (Porto, Rotterdam, Paris, two interchanges), piers clear of what passes below, faces outward, triangle budget |
| `terrain-integration.test.ts` | Every layer against one shared surface, under exaggeration |
| `coastline.test.ts` | The sea, from a directed shore: which side is water, bays, split ways, dangling shorelines |
| `station-levels.test.ts`, `station-yard.test.ts` | Depths of real stations (King's Cross, Sants), what joins what, tracks and their clearances; hall mouths and buffer stops |

| `beach-shore.test.ts` | The slope of a beach, the picture of the shore, and both on a real beach and marina |
| `port-waterfront.test.ts` | Which deck floats, how high each stands, armour, container yards, port tags and the query |
| `road-joint.test.ts` | No piece of road runs away where two of its stations are one point (real slip road out of a cutting) |
| `hotel-vela-ifc.test.ts` | The landmark: a form the extruder could not have produced |

## Underground IFC models (subsurface view)

An IFC that lives below grade — a road in a tunnel, a cut-and-cover station, a
metro platform — is placed at its **true depth** by `ground-frame` and is never
snapped to the DEM. That is correct, and it is also why it was invisible: the
terrain is opaque and depth-writing, and the surface camera stops at 88°.

`subsurface.ts` + `geo-system.setSubsurfaceMode()` add four views:

| Mode | What happens | For |
|---|---|---|
| `surface` | The normal map. The camera stays above the horizon. | Buildings |
| `under` | The city is put out and what is under the street is drawn by itself ([below](#under-the-street-underworld)). | Stations, metro lines and their trains; a buried model |
| `xray` | Every map surface under `geoRoot` drops to 28 % opacity and stops writing depth. | A long tunnel read through the hill |
| `cut` | Clipping planes (`clipIntersection`) remove the map over the model's footprint plus a margin, and earth-coloured walls follow the ground line down to the model's underside. | A station box, a portal |

Off the surface the camera may orbit under the ground plane (polar limit ≈ 179°).

- **Measured, not guessed:** `assessBurial` samples the ground on a 3×3 grid over
  the plan. At ≥ 40 % of the height buried, the panel offers the view. It never
  switches on by itself.
- **Sweeps, not hooks:** tiles stream and layers rebuild under the view, so the
  RAF re-sweeps `geoRoot` every 10 frames. Materials are keyed in a map, so a
  surface is never faded twice. Restoring puts back **only** the fields the mode
  changed, because the basemap's hole under the terrain changes on its own.
- **One intersection per material:** a material that already clips (the
  basemap's terrain hole) is left out of the cut. Where it matters, it lies under
  the terrain, and the terrain is cut.
- **Not persisted.** The view belongs to the model being looked at.
  `disable()` returns the map to `surface`.
- **Entry points:** the panel (Quick setup), `?map=terrain,cut|xray`, and the SDK
  `setSiteContext({ subsurface })` / `getSiteContext().subsurface`.

### How a model meets the street (`model-ground.ts`)

A metro entrance is a hole in the pavement, a car park is a ramp, a station is a
stair and nothing else. So the model is measured against the ground **as it is
drawn**, in 0.2 m cells turned to the drawing's own direction, and every cell is
one of four things:

| | Where | What the map does there |
|---|---|---|
| `above` | the model stands over the street | gives way to it, buildings included |
| `floor` | the model has a floor at the street | its ground, paving, kerbs and furniture give way |
| `open` | a stair, ramp, escalator or light well comes up to the street | the ground opens, so you see down into the model with no x-ray |
| `below` | only the model's roof is under there | nothing: street, trees and buildings stay |

- **Outlines, not boxes.** Edges snap to the model's own vertices, so an opening
  ends on the wall and not on a cell. A model over 2 M vertices is not measured,
  and falls back to its plan as before.
- **Nothing is cut** (`model-ground-mesh.ts`). As in the openings of the roads, a
  lid that writes depth and no colour lies over the opening; the model is drawn
  before it and the ground after. It holds with the relief on or off. What is
  added is a lining from the paving down, a kerb where nothing of the model holds
  the edge, and earth round the model instead of sky.
- **What the map loses is compared by level** (`model-context.ts`,
  `explainSuppression`): `above` with buildings, `floor` and `open` with what
  stands on the street, `below` only with what the map also has underground. A
  mapped mouth goes when it is within 9 m of one of the model's own, or over the
  model's hall, where its shaft would come down through the roof; a lift beside
  the stairs is another thing. Under the ground a station takes tracks, platforms
  and passages, never the road tunnel beside it. Each has its reason, the panel lists them,
  and any can be brought back. Hiding, moving or removing the model restores the rest.
- **What the model is** (`model-kind.ts`) is read per file: IFC class first, then
  the names of building, storeys and rooms in ten languages, then how deep it
  lies. It carries a confidence and its reasons, and the user can correct it.
- **Its height** (`model-fit.ts`): the storey you walk in by should meet the
  pavement. When it does not, the panel proposes how far to raise or lower the
  model and says why. It is never applied by itself, and a file that states its
  height is told apart.
- **Cut at a storey:** in the `cut` view, `setSubsurfaceMode('cut', { y, nextY })`
  clips the model above one storey. The city round the pit stays whole. The pit
  is turned with the model.

`scripts/geo/make-test-ifc.mjs <dir>` writes four invented models (metro entrance,
three-level station, car park with a ramp, house with a basement), marked as
invented in name and header. `city-shots.mjs --ifc <file> --ifc-at lat,lon,degrees`
photographs one where a hard place is.

### Under the street (`underworld/`)

The x-ray fades the map and lays everything over it. This view answers another
question, *what is down there and how deep*, and draws only that.

| File | What it does |
|---|---|
| `under-plan.ts` | Pure geometry: tunnels, platforms and their rooms, passages, stairs, exits, the sheet of the city above, the list of stations with their floors |
| `under-mesh.ts` | Its materials: solid, glass, edges, a grid under the deepest rails, the lights of the trains. Five draw calls. The dark, and the curtain between the two worlds |
| `meet-platforms.ts` | Brings the rails to the height of the platform they run along. Pure |
| `names.ts` | Mapped names in the reader's language (`name:es`, `name:en`) with the local one beside it. Pure |
| `under-pose.ts` | Where to look from, the move there, which names have room. Pure |
| `under-view.ts` | Going down and back, floors, lines, following a train, what is under the pointer |
| `components/geo/UndergroundView.tsx`, `GoUnder.tsx` | The depth rule, the names, the card; the button |

- **The city is not faded, it is not drawn.** `geoRoot.visible` is false while
  somebody is below, and the view hangs from a root of its own with the same
  matrix. No material of the map changes, so nothing has to be put back, and a
  frame costs less than one of the street. Tiles, shadows and city detail rest.
- **The curtain.** Going down, a dark sheet drawn after the city dims it and
  clears its depth, so the glass and the lines below show through while the
  street goes. Then it lifts on what is solid. With reduced motion there is
  neither curtain nor camera move.
- **Order of reading:** trains and platforms solid and lit; passages, stairs and
  exits as thin glass with edges; tunnels as glass in the colour the map gives
  the line; road tunnels and the city above barely there.
- **Trains run in the tunnels that are drawn:** both come from `buildTrainScene`,
  with the same `SolvedDepths`. A scene's given rails count too.
- **Rails meet their platform.** `layer` only orders what crosses, and the depth
  worked out from it left Tochomae's trains 14 m under its platforms. A tunnel
  that runs along a platform's edge for 40 m is brought to it, and goes back to
  its own depth at a grade a metro climbs. Only in this view; still an estimate.
- **A station is a name.** Passages join a whole district into one solved
  station (Shinjuku). Here platforms go to the nearest station name of the company
  that runs the track beside them (`operator`), or the nearest of all, and
  a station lists only the floors near its own platforms and the lines whose
  tunnels run along them. The map's route relations are not asked for, so a
  track without a name lists no line rather than a guessed one.
- **Depths say what they are.** Those of the map carry `≈` and the sentence that
  they are estimated. With a model of the user's own under the street, its
  storeys take the rule's place, measured, and `setSubsurfaceMode('under', { y, nextY })`
  cuts it above one of them.
- **The model is the truth where it stands** (`skip`), as in the other views.
- Loaded and built the first time somebody goes down. Off, it costs nothing.

`scripts/geo/under-shots.mjs` takes pictures and films of it from saved data.

### OSM underground context (`underground-layer.ts`)

In the x-ray and cut views the stations of the map are drawn **at depth** as a
cutaway (next section), and road tunnels as open troughs: floor, low walls and a
dashed line, so that a tunnel does not hide what runs under it.
`buildUndergroundTraces` draws the same ways as lines on the ground.

- **The depth is estimated, and says so.** OSM maps no depth. A road tunnel has a
  typical 10 m, and each `layer` step below −1 adds 6 m. Every mesh carries
  `userData.approximate`, and the panel prints a warning with the counts.
- **Portals:** a tunnel end that does not continue into another tunnel way climbs
  at 6 % (road) or 3 % (rail) to the depth that the surface digs down to there
  (`PORTAL_DEPTH_M`: headroom and roof), not to the street itself.
- **The IFC wins:** nothing is drawn inside the model's plan plus the cut margin.

- **The depth is estimated, and says so.** OSM maps no depth. The layer uses a
  typical depth per system (road 10 m, rail 14 m, metro 18 m), and each `layer`
  step below −1 adds 6 m. Every mesh carries `userData.approximate`, and the
  panel prints a warning with the counts.
- **Portals:** a road or mainline tunnel end that does not continue into another
  tunnel way ramps up to the surface at 6 % (road) or 3 % (rail). The ramp is
  capped at 40 % of the way's length. Metro ends are **not** ramped, because a
  metro way usually ends at the edge of the query box, not at a portal.
- **The IFC wins:** nothing is drawn in the pit, nor under the model's own
  underground plan in the other views.
- **Not swept:** the layer's materials carry `userData.subsurfaceOwned`, so the
  x-ray fade and the cut leave them alone.
- **Fallback tiles:** OpenMapTiles carries the OSM railway value in `subclass`.
  Before this change the fallback turned every metro into `railway=rail`.

### Stations, level by level (`station-levels.ts`, `station-xray.ts`)

`solveStationLevels(parts)` is a pure model of what is under a street, from the
tags of platforms, corridors, rooms, stairs, escalators, lifts, tracks and
entrances. It always answers, and says of each level how it knows:

| Confidence | Means | Drawn with |
|---|---|---|
| `mapped` | The level itself is tagged. Never said of a depth: OSM has none | — |
| `deduced` | A level read from `layer` or from what it joins; a depth worked out from stairs or escalators | Solid walls and depth rod |
| `typical` | Nothing measures it: `LEVEL_DEFAULTS` | Dashed walls and depth rod |

Every depth written in the view carries `≈`.

- **Order first, metres after.** `level` gives the order. Where only `layer` is
  tagged it is calibrated in each station against the parts that have both,
  because a mapper's layer −2 can be the first basement.
- **Metres come from what joins two levels:** steps × 17 cm, else an escalator at
  30°, else the run of a stair. Two levels are never closer than headroom and a slab.
- **Tracks** are held at their platforms and at the mouths, then relaxed: grade,
  clearance where one passes another (by `layer`), cover under the street,
  neighbouring tracks together.
- **`level:ref`** (`B1F`) names a floor on its plate and in the legend, and gives
  the storey where `level` is missing. Only basements are read: `2F` is the first
  floor up in one country and the second in the next.
- **Colour is the level**, the same in every station (`levelTone`): floors, walls,
  depth rod, plate, and the legend in the subsurface panel (`levelKeys`).
- **Not read:** `building:levels:underground`. A ramp for people
  cannot be told from a footway in a tunnel, so it is drawn as a corridor.

`stationAt(model, { lat, lon }, reachM)` answers which mapped mouths, corridors,
platforms and tracks belong to the station at a point. Their ids are those of the
map features (`w123`, `n123`). `stationsOf(features)` keeps the solved model of a
set of features. The largest interchange measured (Shinjuku, 1,402 parts) takes 0.3
to 0.6 s to solve, so solving and drawing are step generators run in slices when the
x-ray or cut view is first opened, never for the surface map.

### Station mouths and station halls at street level

| What | Where |
|---|---|
| Which stairs go down from the street, from which end, with an escalator beside them, and to which side the passage turns at the foot | `resolveStreetAccess` in `metro-entrance.ts` |
| What is mapped round a mouth: paths away from it, a small building round its stairs, stairs up to a station over the street, a level that is not the street's | `entrance-evidence.ts` |
| Where the door is in a building | `entrance-doors.ts` |
| Which form each mouth takes and where it stands | `entrancePlanSteps` in `metro-entrance.ts` |
| Railing, wall, lift, and the inside (steps, landing, passage, lamps), painted by a shader since the ground is never cut there | `metro-entrance-mesh.ts` |
| Stair house, glass roof, door frame, hall doors, gate, sign | `entrance-models.ts` |
| Exit numbers and names, all in one picture | `entrance-plates.ts` |
| What the custom of a country is where nothing is mapped: sign, roof | `entrance-style.ts` |
| Where surface tracks go into a hall, buffer stops, what lies under a roof (no wires or masts there) | `station-yard.ts` |
| Canopies over platforms and tracks: their underside, columns down the middle of the platform, beams and lamps. Where the columns stand is an estimate | `station-yard.ts` |
| Least height of a roof whose height is a guess: over a platform 4.4 m, a track 6.8 m, a hall 7.5 m and 0.6 m more per track, up to 14 m. A mapped height is never touched | `station-roofs.ts` |
| Platform coping and tactile strip, none between two joined platforms | `platformEdgeStrips` in `osm-scene.ts` |
| What tags of tracks and platforms say between them: a covered track stays at street level, `level=2` between two raised ways is raised, a platform is where the doors of its trains are, a sheltered one gets a canopy | `station-platforms.ts` |

### Raised stations

A station over the street is put together from what OSM has of it (tracks on a
viaduct, an outline, now and then a platform) and drawn as one thing. None of
its heights is a survey: the layer carries `userData.approximate`.

| What | Where |
|---|---|
| Which tracks, platforms and outline are one station; its storeys, platforms (mapped, or estimated from the room beside the tracks), hall and roof, section by section | `station-form.ts` |
| Tracks level along the platforms, 3.4 % at most on the way there; room for street and hall under them; headroom over what passes below; platforms on an embankment too | `elevated-station-levels.ts` |
| Platforms, hall, columns, roof, ways up from the pavement. No column stands in a lane: median, kerbs, or a portal over the street | `elevated-station.ts` |
| Decks and ballast shared by tracks side by side, their parapets and columns | `rail-viaduct.ts` |

Order of trust: a mapped platform before an estimated one, the floor of the
footbridges that arrive before an assumed hall, a mapped roof before a canopy.
The outline and platforms of a raised station carry `style.raisedStation` and are
not drawn by the building and rail layers. If a model takes the outline's place,
the whole station goes with it.

**Where a mouth stands.** Best evidence first: the mapped stairs, the mapped path
out of the building, the wall, the edge of the pavement. A node inside a building
is not a wish for the nearest wall: the door is where its path leaves, and a wall
with another building behind it is never a door. `shiftM` and `movedFor` say how far
a mouth stands from its mapped point and what was there.

**One mouth, one thing.** Two nodes on one flight, on one stair house or on one point
are one plan (`also`). An outline of at most 110 m² and one storey with the stairs
inside is their house: it is drawn as one, and the blind building is dropped
(`drawn-as-stair-house`).

**Nothing at the street** for a mouth on a deck or down in a concourse (`offStreet`),
and no hole for stairs that go up: those stay stairs, with the sign at their foot.

| Form (`type`) | When |
|---|---|
| `kiosk` | A small building is mapped round the stairs |
| `doorway` | In or on a building: frame flush with the wall, stairs behind |
| `hall` | The same for a railway station: pairs of glass doors under a canopy |
| `gate` | A railway station's entrance under a viaduct, nothing else mapped |
| `canopy` | `covered`, or an escalator |
| `shelter` | The same, or nothing said, where pavement stairs normally have a roof (an estimate: `estimated` has `type`) |
| `walled`, `open` | A wall or a railing is mapped round it; `open` also when nothing is |
| `wide` | 4.2 m or more: a handrail down the middle |
| `narrow` | A building's wall stands in for one side of the parapet |
| `raised` | Stairs up to a station over the street |
| `lift`, `sign` | A cabin; only a post, where nothing says more or there is no room |

`scripts/geo/entrance-audit.ts` lists every mapped mouth of a saved reply beside
what is drawn for it: type, distance, turn against its stairs, overlaps, and why
one is not drawn. Run it after any change here.

### "From above" marks (`setSubsurfaceMarkers`)

These marks appear in every mode, the plain map included. They are on by
default and persisted:

- the outline of a buried model, draped on the street;
- the OSM metro and tunnel traces.

This is the "show from above" setting. The x-ray and cut views are "show from
below". In the panel, the SDK (`subsurfaceMarkers`) and the site state
(`underground` counts), the two can be combined.

### Demo model: Drassanes (L3)

`npm run metro-drassanes` → `public/models/metro-drassanes/BCN-IVO-DRS-XX-M3-A-0001.ifc`.

- **Plan:** the real OSM platforms (ways 1215124988/9) and the mapped entrances
  (`drassanes_site.py`).
- **Levels:** assumed, and flagged as assumed on every element
  (`IFCVO_Provenance`).
- **Tests:** `metro-drassanes-ifc.test.ts` checks that everything is under the
  street, that the platforms are the OSM rings, and that the roof has a void at
  each stair.
