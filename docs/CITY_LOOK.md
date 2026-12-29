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

0. **A palette says how a thing looks; a light needs how much it reflects.** The tables
   of walls, roofs and roads are written as they are seen. They used to be handed to the
   lights as they stood, as if they were reflectances: a brick read as (0.60, 0.38, 0.30)
   is (0.32, 0.12, 0.07) of light. That alone turned brick pink, tarmac grey and the whole
   city one pale beige. `city-palette.ts` (`toLinear`) is the one place that converts.
1. **Matte and quiet.** Values are brought together in stops (`settle`), because an eye
   counts ratios, and chroma drops by a quarter to a third. A surveyed colour keeps its
   hue and value and only has its chroma capped.
2. **A clear key and a readable shade side.** A shaded wall is darker and cooler,
   never black. The ground bounces: `sky.ground` in each preset is lit pavement.
3. **Tones go up in steps.** Tarmac 0.07, tiled roofs about 0.2, paving 0.30, walls
   about 0.45 (linear luminance), tarmac cool and paving warm. Each tone was reasonable alone before, and in a picture pavement,
   roofs and open ground were within five levels of 255. `city-tones.test.ts`
   holds the steps.
4. **The sun is exposed for.** The look buttons use the site's real sun, which is
   19° high in a Barcelona Christmas and 62° in June. `keyIntensityFor` opens the
   key for a low one, by a third at most: more burns the walls it meets head on. The hemisphere light is the look's
   (`LOOK_HEMISPHERE`), never the UI theme's.
5. **One sum of light for everything.** `skyFill` + `sunLight` (map-look) is what the lit
   materials work out for themselves. The painted map (`paintedTint`), simple detail and
   the far city (`setFacadeLook`) are told the same sum, so they stand in the same day.
   A photograph has its own light in it and takes `groundTint`, which only gives the
   exposure back. After dark all of them go to the preset's own tints.
6. **After dark the street has its own light.** `setStreetGlow` is one uniform for
   every street, near and far, detailed or simple. It gathers in pools some 20 m apart
   (`lampPools`) with the same mean; they stand for no lamp, and none is placed. It adds no pass and no draw call.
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
11. **The ground is laid at its real size.** Slabs 60 by 40 cm, setts 20 by 14, kerb
   stones a metre long, tarmac of centimetre chippings. One texture is read at two scales: the
   aggregate at 1.28 m a tile for the street, the weathering at 17 m for the roofs,
   weaker from high up. A joint knows its width in pixels across and along the view.
12. **A court is never blue.** Without a surveyed surface it is brick red, or green
   for tennis: teal under this sky was a pond. Unmapped ground in a town is trodden
   earth (`uTownGround`), not a flat card.

11. **A shadow has an edge.** See "The sun's shadows" below.
12. **Shade is grey before it is blue.** Tarmac in the shade shows nothing but the
    sky's fill, and with a quarter of the sky's chroma it was navy. `SKY_LIGHT_CHROMA`
    leaves a sixth, and the viewer's own blue fill keeps a quarter of its colour by day. The sun carries the colour instead: `keyColorFor` warms it as it
    sinks, so a lit wall differs from a shaded one in hue and not only in value.
13. **The first 550 m are clear.** The haze starts behind what is being looked at.

14. **Light dies between walls** (`city-openness.ts`). Once per district, from the outlines
    and heights already loaded, a small picture says what share of the sky each place
    sees, ground and roofs apart. Lit paving, the painted map and the facades take that
    share off the sky's light and never off the sun's. One texture read, no pass.
    It is worked out from estimated heights where the map has no others. `?openness=0`
    turns it off. Simple detail does not use it.
15. **Names are pale over the city** (`SCENE_NAMES`). Ink needs paper. Over walls, water and
    shade, pale letters with a soft dark edge hold everywhere. A quarter fewer than on
    the flat map.
16. **Water is deeper under the scene** than on the flat map, and all of it is: the 3D
    water, the painted relief and the tiles beyond ask `getSceneMapStyle`. Its waves fade
    before the eye can join them into stripes, and a quay darkens the water at its foot.
17. **The sky has weather.** Soft clouds are painted into the dome (`cloudField`), white by
    day and lit by the sun when it is low. At night there are stars (`night-sky.ts`): one
    draw of points, from a fixed seed, not a star chart. A drawing look has neither.
18. **Large flat things keep a scale.** Paving is laid in panels of six metres with a drain
    between them, each a shade of its own; tarmac has mended patches; both fade into the mean
    from a roof. The upright side of a rail or slab reads its height, so grain never runs
    down it in streaks.
19. **`western-europe`** (45 to 50.2 north, 5 west to 7.6 east) is a region of its own for
    buildings: pale limestone walls, zinc and slate roofs, few tiles. Its plants stay those of
    `northern-europe`. Simple detail picks one of the region's roofs per building, as the far
    city does.

## The sun's shadows

One 2048 map over the district came out at 1 to 2.4 m a texel, with a bias that
grew with the depth of the scene to over two metres: gradients instead of edges,
no shadow at all under trees, lamps and railings, and nothing touching the ground.

- **Two maps** (`sun-cascade.ts`). The near one covers what the camera looks at: 6 cm
  a texel in a street, 13 cm from a roof, half a metre from high up. The far one is
  four times wider. They blend over the last tenth of the near one.
- **How it reaches every material.** The far map belongs to a second directional
  light of zero intensity, so three.js binds it like any other; the lighting chunk is
  patched once to blend the two. If a new three.js moves those lines, the patch steps
  aside and `sun-cascade.test.ts` fails.
- **No crawling edges.** A map moves in steps of 256 whole texels and changes size in
  steps of √2.
- **Drawn when needed.** A map is drawn again when its box, the sun or the casters
  change (`casterSignature`, looked at three times a second).
- **The painted map takes shade too.** Relief and map tiles are unlit; `sunShade` reads
  the same maps, and `groundShade` works out how dark, so a shadow no longer stops where
  the paving ends.
- **Sun Study** keeps framing the near map round the model; the far one follows its sun.
- `tree-contact.ts` lays the shade a crown keeps under itself: one draw for all trees.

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

## Mountains

A mountain site is won or lost on its light, not on its triangles.

- **The relief.** In the Pyrenees the ground comes from Mapterhorn
  (`dem-sources.ts`): the 5 m national surveys, open and without a key. The IGN's
  own coverage service answers whole metres, which drew every slope as terraces,
  and the global mosaic is 25 m there. The land round the site is read from the
  same source, a sample every 14 m, with a coarser ring out to 43 km each way
  (`coarse-dem.ts`, `outer`), so the horizon has mountains and no edge.
- **Light is read from the relief** (`mountain-picture.ts`, `mountain-relief.ts`).
  A far tile is a grid of a hundred metres a cell. Two pictures made once in the
  worker say which way every 14 m of ground faces and whether it is a rib or a
  gully; another, made when the sun moves, holds the shade mountains throw on each
  other. Every ground material reads them, summer and winter, near and far.
- **Woods.** Where the wood is, the map says; each tree is an estimate. Round the
  view they stand as models 5.4 m apart (`alpine-woods.ts`): the budget sets how
  far they reach, never how thin they are. Past them the ground itself paints the
  wood (`forest-shader.ts`): every pixel walks its line of sight down through a
  height map of a fir wood, so there are spires, gaps and a lit side for no
  triangle at all, until a tree is smaller than a pixel. Models and paint share
  their colours and their light, and hand over tree by tree.
- **Houses** nobody described get a stone foot, boards or render, timber balconies
  and a slate roof that stands out past the walls (`alpine-houses.ts`), above about
  1000 m in the Pyrenees and lower further north. An estimate; tags win.
- **Decks over a river** that carry a run (`snow-platform.ts`) rest on both banks
  and carry the same snow. A `man_made=bridge` outline with no groomed ground on it
  stays a bridge.
- **Below the snow.** A district lower than the resort's snow line (a town down the
  valley) keeps bare roofs, green trees and its own flats, under white peaks. Only
  what is as small as a house gets the mountain house's look there.
- **Winter streets.** Tarmac is cleared, pavements are trodden snow
  (`attachTroddenSnow`): the two share a mesh and are told apart by the tone paving
  is given. Rivers run dark between snowed banks with boulders along them
  (`river-stones.ts`, an estimate, one draw call).
- `?mountains=0` turns off the relief light and the painted woods, to compare.

## Facades and roofs

- **One face, one window grid** (`facade-runs.ts`). Consecutive edges that turn
  gently are measured as one wall; the chords of a curve are shaded smoothly.
- **Depth without geometry.** Near by, the shader follows the line of sight into the
  reveal of each window, on to the railing and slab half a metre out, and follows
  the sun the same way for their shadows. It folds flat once a pixel is wider than
  about 10 cm. Nothing is added to the mesh.
- **Window patterns.** Each region has a handful (`rhythms`): shutters, framed sashes, wide
  bands, tall plain openings. One is drawn per building from its id. Towers have four of
  their own: ribbons, sheer glass, upright piers, a deep grid, with glass of four tints.
- **Up close** a red wall shows its bricks and a stone base its blocks; a clay roof shows
  its tiles and any other its seams. Each is gone before it is finer than a pixel.
- **A shop has a room behind the glass**, met by the line of sight: floor, ceiling, a back
  wall with blurred goods. No name, no brand. One in three has an awning. All invented.
- **Glass shows the far side of the street** below a guessed skyline and the sky above it.
- **At night** homes are warm, some cooler; offices are white and go dark a floor or a corner
  at a time. Only the crown of a tower is washed by its own lamps.
- **A flat roof** within 450 m has a parapet with two sides and a coping, within
  300 m a dark corner at its foot, and tiles, gravel or membrane in metres of its own. A stair
  head and a flue stand on roofs with room for them. They are invented, like the
  windows, and no source is claimed for them. From 450 to 800 m only the stair head
  is left: a coping costs a quad per edge.

## Houses (2026-12)

A house is more than a prism with a printed front. Near the site (450 m for roofs, 330 m for
what stands out of the walls), at Detailed and Showcase:

- **Roofs over any outline** (`roof-form`): a straight skeleton. Every wall sweeps the slope that
  stands on it; a wall that stays still while the others move is a gable. One method gives hips,
  half hips, the crossed gables of an L or a T, and with the height bent on its way up mansards,
  gambrels and barrels. It covers the whole outline once or returns null, and then the old hipped
  distance field stands in: never a hole or a spike. `roof-build` adds eaves, boards, ridge caps,
  party walls through the roof, dormers, skylights and chimneys. Past 450 m only slopes and gables.
- **Whose height is it.** `height` is to the ridge, so the roof is taken out of it.
  `building:levels` counts storeys, so a tagged roof stands on top of them.
- **Families** (`house-families`): London terrace, Dutch canal house (`dutch-gable`: spout, step,
  neck, bell), Japanese house, North American house and hillside row, northern and Mediterranean
  house, Haussmann block. Chosen by use, size, neighbours and country, seeded by the id. A tagged
  shape, height, angle, direction, colour or material always wins.
- **What stands out of a wall** (`house-relief`): balconies, glazed galleries, bay windows, sills,
  cornices, doors with steps, porches, garages, air conditioners. Every one is a copy of ONE box or
  ONE balcony (`house-relief-layer`), shared out in 110 m squares that disappear when their parts
  are smaller than a pixel. The windows stay in the shader, on the same grid (`openingOf`): change
  one and the other must follow. Where a balcony is a body the wall says so (kind 6 and 7), and
  where the door is one the window width goes negative, so neither is drawn twice.
- **Flat roofs that are lived on** (`roof-terrace`): a top floor set back in Mediterranean blocks
  whose storeys were counted, pergolas, planters, flues, aerials.
- **Which wall is the front** (`house-streets`): the one with a street before it, service roads and
  tunnels aside.
- `lowHouses`: a small Japanese plot nobody measured is two floors, not the district's median.

All of it is an ESTIMATE unless tagged. On a low device the walls keep their drawn balconies.

## Blocks of flats (2026-12)

`housing-estates` decides at parse time which family a block of flats is of; `housing-front` draws it;
`housing-yards` lays out what lies between the blocks. Nothing is chosen by the name of a place.

| Family | Read from |
|---|---|
| `bloc-es` | Mediterranean region; a slab (≥ 26 m, up to 17 m deep) or a tower of 9 storeys with nobody against its long sides |
| `danchi` | Japan; `building=apartments`, ≥ 36 m long, 5.5 to 17 m deep, not hemmed in |
| `zeile`, `platte` | Germany and its neighbours; a free slab of up to 5 storeys, or of 6 and more without a pitched roof |
| `siedlung` | the same region; `start_date` 1919-1939, `building:architecture` of the modern movement, or a low chain of stairs |
| `blockrand` | the same region; flats that share walls and have 4 storeys or more, or a closed court |
| `reihe` | `building=terrace`, or four and more `building=house` that share walls in a line |

- **Which side is which**: mapped entrances first, then the nearest way (for a danchi the north, where
  its galleries are). Stairs one side, balconies the other, blank ends. A door stands where it is
  mapped, else one to every stair (`STAIR_M`). A shop mapped at a door makes a ground floor of shops.
- **One wall, one front**: `straightSpans` joins the edges an entrance or a neighbour splits. A garage or a
  mapped shop (`wall-openings`) takes its bay; the way in moves to the next free one.
- **Between the blocks**: mapped bicycle stands, containers and playgrounds go where they are mapped
  (`observed`). Paths to the doors, hedges, bins, racks, washing lines and the trees of a lawn or a rear court are the viewer's own
  (`visual-only`), and are left out where the mapped thing is near.
- **Cost**: no draw call of their own. Bodies are copies in the kit of `house-relief`, within 330 m; from
  further away the pattern in the facade shader (4: concrete panels, 5: plain render) is what is left.
- A ground floor over 3.3 m is a shop front to the shader: that of a block of flats stays clear of it.
- Guessed: heights of danchi without storeys (31 m if longer than 58 m, else 14.6 m, basis kept as a guess),
  the trades, the blinds, the washing, which balconies were glazed in.

## Monuments

`monumentShape(tags)` reads `man_made`, `historic` and `building`, never a name.

| Shape | Tags |
| --- | --- |
| arch, column, obelisk, chimney, tower, water tower, lattice, lighthouse | `man_made=*`, or the matching `building` / `tower:type` value |
| monument (stepped base, shaft, cap) | `historic=monument` with no better tag; a memorial, statue or fountain that is also mapped as a building |

An outline with more than 18 m of clear width is a building, whatever
`historic=monument` says: the tag is also put on listed palaces.

They keep the tagged height. Without one, it is estimated from the footprint.

## Shrines and temples (Japan)

`japanese-precincts` decides which buildings of a district belong to one, what
each is and where it looks; `japanese-halls` builds it from the parts in
`japanese-kit`; `japanese-court` lays the gravel and the trees of the grounds.
It works from tags (`religion`, `building=shrine|temple|pagoda`,
`man_made=torii|ceremonial_gate`, a mapped roof), then the place (inside the
grounds, crossed by the path, over a tap), then the size. No names and no
coordinates, except that it is only for Japan.

- An outline is the EDGE OF THE ROOF: that is what an aerial photo shows. The
  walls stand back from it. A gateway drawn as an outline is the outline of its
  lintel; one drawn as a line runs from post to post.
- A hall opens towards its gates, torii and paths; to the south when nothing says.
- Paint and roof are one choice for a whole precinct: what a mapper said of any
  of its buildings, or typical from the id of the grounds.
- `style.sacred.estimated` is always true, and what nobody mapped (lanterns,
  gravel, trees) has `#est` in its id and the `visual-only` provenance.

An outline in several wings, or one drawn round its courts, has no single roof: `japanese-wings.ts` makes the roof climb
from every eave at one pitch until it meets the slope from the other side, and leaves the courts open. Roof tiles, copper
sheets and bark are drawn per pixel (`SKIN.roof` in `store-skin-shader.ts`, metres along the eave and up the slope), so
they cost no triangles and fade with distance.

## Department stores and shop signs

`mall-kinds` tells three things apart, by levels, height, footprint and
neighbours: the hall with a car park (`mall-form`, as before), the tall store in
a street (`mall-block`), and, in the sign cities of East Asia, the narrow
building with a business on every floor (`shop-signs`). Both new kinds know which
of their walls look at a street and how big a street it is.

What a store is clad in (display windows, panels, fins, louvres, bands of light,
signs, screens) is drawn per pixel in the facades' one material by
`store-skin-shader`: a quad says which with a negative `aFacB.x`. No textures and
no draw calls of their own. Signs and screens carry flat shapes and colours only:
never a letter, never the mark of a firm.

The walls of a store no shop window looks out of are `store-flank`: stairs with a slit of
windows, goods doors, grilles of the plant floors, ducts, a blank sign high up.

## Ordinary buildings of an East Asian street (2026-12)

In the sign cities (Japan, Korea, Taiwan, Hong Kong) `mall-kinds` (`streetForm`) says what each
building without a front of its own is. Never by the name of a place: by use, footprint, height and
by how much trade is mapped within about 125 m (shop buildings, and mapped shops at half each).

| Form | Read from | Drawn by |
|---|---|---|
| `zakkyo`, a business a floor | generic or shop building of up to 520 m2 and 11 to 46 m where the street trades | `street-forms` |
| `office` | `building=office` and its like; generic or shops of 46 m and more, or bigger than a zakkyo where the street trades | `street-forms` |
| `flats` | `building=apartments` that is no danchi; generic of 10 to 46 m where nobody trades (Japan) | `housing-front`, family `mansion` |
| house | small plot, height a guess, away from shops; and half of those among shops where the quarter is low | `house-relief`, with the door, frames and poles of `house-jp` |

- **Which wall is which**: the best street gets the front and the way in, a wall with a neighbour
  within 2.2 m that is tall enough is blank, the rest is a back with its machines and steel stair.
- **The way in** of a zakkyo is cut out of the wall in an end bay no mapped shop has: a lobby 1.45 m
  deep, or on about one in three an open stair up to the roof.
- **Heights nobody gave** differ from plot to plot where the street trades. They stay guesses: the
  panel says so, and says `drawn as` what, as an estimate.
- **Light**: a box brighter than 1 in the kit is a fitting (`LAMP`), opal by day and lit after dark. The
  warm wash of a street is measured from the foot of each wall, not from one level for the whole map.
- **Cost**: bodies are copies of the kit within 330 m (a tower: up to 700 m), the smallest ones within 170 m. The band
  pattern (6) and the window pattern (7) of the facade shader draw tiles, close up only.

## Chinese cities (2026-12)

Four things tell a Chinese city from any other, and each has its rule. None asks for a name.
They apply where `isChineseBuilt` says so (China east of the plateau, Taiwan, Hong Kong, Macau).

| What | How it is recognised | Drawn by |
|---|---|---|
| Temples, listed gardens and the old market beside them | an area with a Buddhist, Taoist, Confucian or folk `religion`; a garden with a listing, a date or `garden:style=chinese`; `building=pagoda` alone | `chinese-kinds.ts` says which building is the main hall, the gate, a tower, a gallery, a pavilion; `chinese-forms.ts` and `chinese-roof.ts` build it |
| Stone offices of the treaty ports | listed, or dated 1880 to 1942, with 4 to 20 counted floors. A small building against one, a floor higher, is its turret | `chinese-fabric.ts`, `masonry-front.ts` |
| Lane neighbourhoods | three or more long narrow rows side by side, less than 6.4 m apart: blocks of flats stand further from each other | `chinese-fabric.ts`, `lane-houses.ts` |
| The old town between them | small plots packed together, without a height | the same, one house at a time |

- **The outline is the map's, and it is the eaves'.** A mapper draws a temple from the air.
- **Everything else is an estimate**: storeys nobody counted, columns, cornices, dormers, the
  wall round a temple and the archway where its axis leaves the plot. `height.estimated` stays
  true and the tone of tiles is dark grey unless `roof:colour` says otherwise.
- **The roof is the building.** The slope hangs as a curve, the corners sweep up, and ridges,
  hips and the boards under the eaves all read the same surface, so they meet.
- **Near and far.** Columns, brackets, railings and stairs to 320 m; the relief of stone fronts
  and lanes to 450 m. Past that only the shape is left. `simple` keeps plain volumes.
- **It is part of the one mesh of the district**: same draw call, same pick.
- Elevated city roads get troughs with a hedge outside their barriers (`chinese-elevated.ts`).
  The plants are scenery.

## Pictures

`scripts/geo/city-shots.mjs --looks daylight,night,golden,maquette` calls what the
look buttons call. Pictures taken with `--look` before 23 December 2026 only wrote
the store and are all daylight. `--model` shows the IFC model, `--theme dark` the
dark UI. Do not edit files under the project while it runs: the dev server reloads.
