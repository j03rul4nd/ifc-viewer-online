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
| Where paint ends, and what holds traffic there | `paint-plan.ts`, `road-paint.ts` |
| `highway=crossing` nodes given the line they stand for, crossings side by side made one | `crossing-nodes.ts` |
| What a square is laid in, and which way | `plaza-paving.ts` |
| Lines of a court, where its outline has that court's size | `court-lines.ts` |
| Slabs, setts, kerb stones and tarmac at real size | `surface-shaders.ts`, `surface-textures.ts` |
| Stairs on a slope, and the width they have room for | `stair-flight.ts`, `stair-mesh.ts`, `stair-room.ts` |
| Metro entrances, underpass stairs, lifts | `metro-entrance.ts`, `metro-entrance-mesh.ts` |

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

## Off the main thread

Joining the polygons is about half the road layer's work. `street-surface-runner.ts`
sends it to `street-surface.worker.ts` as flat arrays (`street-surface-wire.ts`) and
the sliced build waits for the answer. Without a worker, or if it fails, the same
function runs here in slices. The synchronous `buildLinearLayer` never uses it.

It works in 100 m tiles. Two neighbours read the same margin, so they cut the same
shape and their kerbs join end to end.

## What is estimated

OSM does not say it, so it is a usual value: kerb height (14 cm) and stone (30 cm),
corner radius (6 m), the striped wedges, the taper where lanes end (3.5 m along for
each one across, 18 m at most), the border course of a square, the colour of a court
without a surveyed surface, the ground between buildings that nobody mapped, pavement width where nothing is mapped, the
size and depth of a metro opening, the depth of tunnels and trenches, the riser of a
stair. Meshes of estimated depth carry `userData.approximate`. A lift is drawn only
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
roundabout, a slip road, a square of overlapping floors, stairs, metro entrances, an interchange, a tunnel mouth.
