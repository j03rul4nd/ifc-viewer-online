# Site evidence (OBRA-1 to OBRA-4)

Joel's briefs: `/home/joel/joel/ronda-avances/encargos/OBRA-*.md`. The rules of `VERSION_ROUND.md` hold here: truth before not losing work, before clarity, speed, beauty and number of functions. What is not known is said.

## The first path, whole and small

> I drop 40 photos of three days. They sort themselves into visits. I see them on the plan of their storey, with where they looked and how far to trust it. I press one and see it beside the model from the same place. I press a wall and its photos come out, from the oldest to the newest.

Everything below is for that path. What is deeper (several mimes, walks drawn on the plan, QR, placing by pairs of points, scans) comes after, piece by piece.

## One record for all: a proof

`src/lib/evidence/types.ts`. A photo, a video, a panorama, a scan and a document are the same record; the first path makes only photos.

```ts
type From = 'file' | 'person' | 'deduced'
interface Fact<T> { value: T; from: From; /** How far it may be off, in the unit of the value. Null: nobody knows. */ margin: number | null; how: string; at: string; by?: string }
interface Proof {
  v: 1; id: string            // sha-256 of the original, so a file dropped twice is one
  projectId: string; kind: 'photo' | 'video' | 'panorama' | 'scan' | 'document'
  name: string; bytes: number; type: string; addedAt: string; by: string
  read: Reading               // what the file said, whole, never changed
  said: Said[]                // what came later: a person or a deduction, added on top, each with its undo
  links: Link[]               // version, element, issue, storey, zone
  kept: { work: boolean; original: boolean }
}
```
- **When, where, which storey, where it looked** (`whenOf`, `whereOf`, `storeyOf`, `lookOf` in `facts.ts`): the last thing a person said, then the file, then what was deduced. Each answer carries its source and its margin, and the screen says both.
- Undoing a correction gives back what there was. The reading of the file is never rewritten, also when our reader learns to read more: then it is read again from the original and the old reading stays until the new one is whole.

## The reader (`meta.ts`), one for the whole app

JPEG (EXIF, XMP) and HEIC (its boxes) from the first bytes, without decoding the picture. It takes the place of the three partial ones (`ski/photo-peaks.ts`, `ski/equirect-pose.ts`, `addmedia/dji-track.ts`), which end up calling it with the same answers as today (their tests stay).

| Said by the file | What we do |
|---|---|
| Date without a zone | It is local time of the camera, kept as such, `zone: null`. Never turned into UTC. The day of a visit is the day on that clock. |
| GPS date | Only to find out by how much the clock is off, and it is said as deduced. |
| Position | With `GPSHPositioningError` as margin; without it, margin null and drawn as "about here". 0,0 and out of range: not known. |
| Direction | `GPSImgDirectionRef` M or T. Magnetic is turned to true with the declination of the place and the date if we have it, and if not it is said to be magnetic and its margin grows. Compass margin of a phone: 20 degrees, always a hint. |
| Focal length in 35 mm | Horizontal and vertical field, turned with the orientation. Without it: null, and a cone of 65 degrees drawn as a guess. |
| Drone (XMP) | Yaw, pitch and roll. **All zero is "not known"**, not "looks north". Relative height is over the take-off, never over the ground of the model. |
| Name `IMG-20261224-WA0001` | Day only, deduced, "probable". |

Broken, cut or enormous metadata: what could be read, and never an exception that stops the other 199.

## Where a photo is in the model

- With a model placed in the world (`lib/geo/crs.ts` and its georeference): from latitude and longitude to the metres of the model, margin included. True north against the north of the model is applied to the direction.
- Without it: the photo has a place in the world and none in the model. It is said once ("This model has no place on the map: put the photos on the plan by hand") and the plan is still there to do it.
- **The storey is never decided by GPS.** One storey: that one. Several: the person chooses for the whole visit; meanwhile "storey not known". What is deduced reads "It looks like storey 2".
- Put by hand on the plan: drag from the place to where it looked. Margin 0.5 m and 10 degrees, from: person.

## Visits (`visits.ts`, pure)

Same day of the camera clock, gap under 90 minutes, same place (over 300 m apart is another one). Without a date: none, they go to the tray. Deterministic, and dropping more photos later only joins or adds visits, never shuffles what has a name. A visit has no record of its own until somebody names it or gives it a storey. A visit of the night is called by its two days ("Night from Tuesday to Wednesday, 15–16 December", `nightOf`), so its name does not hang on whether one photo was before midnight; `Visit.day` is still the day of its first photo.

## The plan of a storey (`plan.ts` + worker)

Cut of the model at 1.2 m over the storey with `drawing/plan-cut.ts`, from the file kept in the project, once per version and storey, kept in the browser. Each line knows the element (GlobalId) it comes from. A storey that cannot be cut (nothing at that height) says so and shows its outline.

## Beside the model

The photo on one side, the 3D on the other from the same place: position, eye height 1.6 m over the storey unless known, direction and field of the photo. The camera is moved once; after that it is of the person. "As the phone said" and "placed by hand" are said under the picture. Nobody says that they match.

## Which photos of a wall (`sees.ts`, pure)

For each photo with place, storey and direction: rays over the plan inside its field, each stops at the first line it meets. An element that stops enough of them, closer than 30 m, is in sight.
- **"It is seen"**: only when placed by hand, or better, and with some of it inside the field also after moving it by its margins.
- **"Taken near, looking at it"**: everything else that passes with its own values.
- **"Taken near"**: no direction, and the place within 8 m.
- What hid it depends on the version: the plan used is the one of the version that was current on the day of the photo, and the screen names it. No version from then: the oldest one there is, and it is said.
- Order: by date, the oldest first. "Before it was closed" is not said: nobody has told us when it was closed.

## Storage

`ifc-workspace-evidence` (stores `proofs`, `files`, `visits`, `plans`). The record is written first with its reading, then the working copy (long side 2,048), then the original while it fits. A full disk in the middle: what was kept stays, and the number of the ones that have only their data is said. Plans can be made again: they are not in the backup. Records and working copies are; originals by choice, with the size said. Deleting a project deletes its proofs.

What leaves the browser (share, export) goes without place and device unless somebody chooses it.

## Order and owners of the first path

1. `lib/evidence/` meta, facts, visits, sees, plan, store: logic with known truth, no screen.
2. Fabricated photos: pictures taken from the viewer with cameras we know, and metadata written by hand, by somebody who does not write 1.
3. `sections/site/`: the drop, the visits, the plan with its cones, the photo beside the model, the photos of a wall.
4. Apart, for everybody, from `main`: `site/photo.ts` drops date, place and direction of every photo of a snag, a daily report and an inspection. Its own branch and draft PR.

## How the first path was built (24 Dec), where it differs from the above
- The plan and what is behind it use **only the current version** of each discipline, joined. A photo from before a wall changed is still compared with the wall of today. The version of the day comes with OBRA-3, and until then the screen does not say otherwise.
- A photo whose storey nobody has said is not drawn on any plan: it is counted as still to be put.
- Two photos within one metre are "from the same spot": pressing them brings them out in order, as a wall does.
- Beside the model there is a light of its own, only while the lens of a photo is on: inside a building the lights of the scene leave ceilings black.
- Photos go in the full copy, records first, then working pictures, then originals while they fit (the small ones first); how many go without their original is said. The weekly copy does not have them, and says so.

## One contract for the four (OBRA-1 to OBRA-4)

One rule: **a thing that came from outside is a proof and never changes; what somebody or something says of it goes on top, signed, dated and with its undo.** Nothing below makes a second list of the same facts.

| Need | Where it lives | Notes |
|---|---|---|
| Photo, video, panorama, scan, document | `Proof`, by its SHA-256 | The file once, however many links it has |
| When, where, storey, direction | `said` over `read` | Done |
| What it is about: version, element, issue, zone, day | `said: { what: 'link' }`, with `at` for a page, a second or a row | Replaces the old `links`: a link can be undone and says who put it. `deduced` is a proposal and is drawn as such |
| A photo placed by pairs of points (OBRA-3 A) | `said: { what: 'camera' }`: eye, direction, roll, field, the pairs, the error in pixels, version | Its place, direction and storey come from it and win over "by hand" said before. Not saved when it is not reliable: it is said why |
| Versions of a document (OBRA-4 A) | `said: { what: 'link', to: 'proof' }` from the new one to the one it takes the place of | What was linked goes on pointing to the one that was used; the screen says that there is a newer one |
| Maps, layers and plans put on them (OBRA-2) | store `maps`, one record for each project: base, what goes over it, places. A plan or image is a proof; its record there has the pairs, the transform and the error | A key of a provider never leaves the browser: not in copies, links, pictures or logs |
| Storeys of several buildings (OBRA-2 D) | key of the storey: `building / storey` when the project has more than one `IfcBuilding`, as now when it has one | A storey said with a key that is no longer there is shown as said and "not in this version" |
| Zones | drawn ones in `zones` of the project's record in `maps`; the rooms are read from the spaces of each version (`rooms.ts`) and are not saved as said by anybody | A photo is in one by its place, not by a link: moved, it changes by itself. Link `to: 'zone'` stays for documents and issues |
| How far each element is (OBRA-3 E) | store `works`, one row for each thing said: element, state, day, who, with which proof. Never written over | Photos and scans propose; "done" is only of a person |
| The timeline (OBRA-3 C) | none: it is read from versions, decisions, rounds, issues, proofs and works | One timeline: `sections/round/history/timeline.ts`. Each kind adds a reader there, not another screen |
| BCF and IDS (OBRA-4 B, C) | the file is a proof; the issues are the ones of `issues/`, with what was last sent and last received, field by field | An IDS used in a delivery is fixed by its hash |

New stores go in **another database** (since OBRA-7: with a higher number, the code of before cannot open it and hides every photo); each one goes in the full copy, in "delete everything" and in deleting a project **in the same commit that makes it**.

Final exam of the site: the whole of Schependomlaan against `comparison_all weeks.xlsx` of its authors, every difference explained.

## Drawing the walk (24 Dec)

`Said.walk` holds the way (corners, in metres of the project) and the floor, the same for all the photos told in one go; the place is worked out when it is read (`src/lib/evidence/walk.ts`) and never stored, so moving one photo by hand moves the ones beside it. Order of trust for the place: by hand, walk, phone.

- Time spreads them; a gap over two minutes counts as two minutes.
- The margin it says is measured, not guessed: 40 made walkers who stop and hurry, over 90 % of the photos inside what it says (`walk.test.ts`).
- With the 52 made photos of the house: 1.5 m off on average for the ones taken inside. Two taken from the street before going in spoil it (7.5 m): those have to be moved by hand, or placed first.
- Only photos with an hour, and not said to be on another floor.

## Clock, room and what is far (24 Dec, afternoon)

- **A clock that was wrong** is put right in all the photos of that device at once, by the same time. What somebody dated by hand is not touched. It can be undone.
- **Leaving room**: the originals can be taken out and the copy of 2,048 px stays. It says how much is freed before, and it cannot be undone.
- **Far from the building**: more than 50 m beyond its plans, plus what the phone says it may be off, a photo is not on the plan. It is said how far, never moved. If all of them are far, the model may be in another place on the map.
- **"It may be in the photo"**, and not "looking at it", for the photos the phone placed: with 3 m and 5° of error it was right 67 % of the times, and 48 % with 3 to 10 m and 18°. "It is seen" is only for the ones put by hand: 1,711 of 1,711 and 564 of 564.
- **Compass**: 40° and 60° (magnetic, or it does not say). The 20° and 35° of before were too good: 28 of 60 outside, with the 18° on average of the only study found.
- **Known limit**: a photo cropped by an editor that writes the new size keeps the field of the whole one, and nothing in the file tells. A direction turned by an off-centre crop is not told either.
- **Many at once**: the copies are made in workers, up to four; the page is told every 2.5 s. The whole time with 500 of 12 megapixels is still to be measured with the computer calm.

The measures are in `fotos-prueba/verdad/RESULTADOS.md` (outside the repository). The errors of position were made by us: they say if our margins hold, not how much a phone is off.

## Photos made here, repeated, and given away (24 Dec, afternoon)

- **Taking one** (`Camera.tsx`, phones and tablets): the picture of the video, with hour, zone, place and compass written in the file (`write.ts`), so it goes in by the same door as the others and any program reads it. The place counts if it is of the last 20 s and within 200 m. The compass only where the browser gives an absolute one (Android); on iPhone no direction is said. **Not tried on a real phone.**
- **Repeating one**: the one before is seen through on top. The new one is linked to it, and takes its place and direction only if a person had put them, with 0.5 m and 5° more of margin. What the phone said of the first is not passed on.
- **Giving one away** (`share.ts`): it is drawn again, so nothing of the place nor the phone goes; what is covered is painted, not blurred. The original with its data is a second choice, and only with nothing covered.

## The older site work of the viewer

Seven databases `ifc-site-*` (incidents and their photos, daily reports, inspections, progress, handovers, units, site report) go by the name of the file. With the switch on, the full copy takes them and "delete everything" offers to delete them too, with their count (`lib/site/site-copy.ts`). Tying them to the project instead of to the file name is for OBRA-2.

A link `to: 'proof'` between two photos means "the same frame at another time"; between two documents, "takes the place of".

**Decided (24 Dec): the QR sign waits for OBRA-2.** It is a sign for each zone, and zones are made there; without them it would need a list of its own.

# OBRA-2 · The map (contract, 24 Dec)

One map: the plan of the site page, that also knows where it is in the world. **Not another screen and not another map**: `PlanView` stays, and gets a ground under its lines.

## What is drawn, from below
1. **Ground** (one, or none): tiles. The plan is the ruler and the tiles are the ones that turn: the plan stays straight, as a drawing, and the ground is laid turned by the north. (INV-2 of the map mode: the map aligns to the model.)
2. **On top** (many, with order, opacity and eye): images, SVG, PDF, DXF, WFS or GeoJSON.
3. The plan of the storey, the zones, the photos.

A project whose model has no place in the world has no ground: that is a normal case, and it is said once with how to place it (two pairs of points).

## How the ground is laid
A tile is placed by its four corners, taken from the world to the metres of the project with the same `Frame` the photos use, so a photo and the street under it cannot disagree. In a tile of zoom 15 or more the affine of three corners is off by millimetres. Tiles are `<image>` of a layer of their own under the lines, moved by the same matrix.
Far from zero: everything is around the origin of the plan; no number of tens of kilometres is written in a path.

Only raster tiles from `providers.ts`, `national-providers.ts` and the ones of the person (`saveCustomProvider`). `src/lib/geo` is read and not touched.
- No ground is asked for until the person turns it on, in that project: whoever gives the map sees which area is looked at, and it is said there.
- The credit of the source is always seen, also in what is exported.
- OSM: only the tiles on the screen, never an area ahead of time.

## The records (store `maps` in `ifc-workspace-evidence`, version 2 of the database)

```ts
interface SiteMap { v: 1; projectId: string
  base: { id: string; opacity: number } | null            // id of a provider; null, none
  own: Array<{ id: string; name: string; url: string; attribution: string }>  // of this project
  over: Over[]                                             // the first one is the lowest
  place: Placed | null                                     // said by a person, when the model has none
}
interface Over { id: string; proof: string | null; url: string | null; kind: 'image' | 'svg' | 'pdf' | 'dxf' | 'features'; page?: number; name: string
  storey: string | null; opacity: number; on: boolean
  pairs: Pair[]; fit: Fit | null; since: string; before?: string }          // `before`: the version of the same plan it takes the place of
interface Pair { from: PlanPoint; to: PlanPoint }          // of the sheet, and of the project
interface Fit { a: number; b: number; c: number; d: number; x: number; y: number; how: 'two' | 'many' | 'four'; /** Metres each pair is off; null with two: nothing to check with. */ off: number[] | null }
```
- `Over.loose`: nobody knows how long anything in it is. It has no pairs and no metres: it is looked at on its level (`Unmeasured.tsx`), and no photo, stair or zone goes on it, because those are kept in metres. Saying a length later lays it like any other.
- `Over.was`: its points when there was no model. Without one the metres of a level are the ones of its drawing. When the model comes the page asks to lay the drawing again on it, and then whether what was put on it before (photos, zones, stairs, walks: `d` empty, or said before the first model) goes along (`carry.ts`). It never goes by itself, it is all or nothing, and it can be undone. A photo that is put by hand always says its level, also when it is the only one: the day there are more, nobody would know.
- A plan or an image that is laid is a **proof** (kind `document`): the file once, by its SHA-256, in the copy like the others.
- `own` may hold the key of a provider in its address. It is saved apart, in the browser (`ifc-ws-map-keys`), and the record keeps the address with the key taken out. It goes in no copy, link, picture or log; whoever opens the copy is told that the ground needs its key again.
- An SVG is only ever an `<img>` from a blob: no scripts, no links outside. It is tried with a bad one.

## Placing (`place.ts`, pure, over `fitSimilarity`)
Two pairs: moves, turns and scales, and says that with two there is nothing to check with. Three or more: least squares, and for **each** pair the centimetres it is off. Four pairs in a crooked picture: perspective, and it says that it is worse. A pair that spoils the rest (without it the others fit five times better) is pointed at.

## Storeys, buildings, long works
The storey list says how many photos each one has. "All" pulls the storeys apart upwards. Two buildings: `building / storey`. A height between two floors is said. A long work has no storeys: its plan is what there is at ground level, and the metres are kept around a near origin.

## Order
1. Ground under the plan, with its choice, credit, notice and failure said by its reason. 2. An image or PDF laid with pairs. 3. Zones, with their QR sign. 4. Placing a project with no place. 5. SVG, DXF, WFS. 6. Several buildings and long works. 7. Export with scale, north, date and credit. 8. PMTiles of the computer: `pmtiles` comes in with another package and is not ours in `package.json`; weight and licence first.

## Rooms and zones (24 Dec)
- `rooms.ts`: the spaces of each file, cut at 1.2 m over their own floor, the largest closed line, without the points that turn nothing. A space without a shape, a storey or a name is left out. Two disciplines with the same room bring it once.
- **What is said of a photo depends on how well its place is known.** Up to 2 m: "Kitchen", or "Kitchen, or just beside it" when the wall is nearer than the margin. Looser than that (a phone): no room is said; the room says how many may be in it.
- A zone is drawn corner by corner, goes to the corners of the model, and cannot be saved with sides that cross. A copy brings back the zones and sheets that are not here, and does not change the ones that are.

## A project with no place (24 Dec)
- `world.ts`: the same corners pressed on the plan and on the map, saved as they were pressed (`place` of the record in `maps`). **The building is never stretched**: it moves and turns, so two points already have a check, their distance, and it is said when it does not match. The margin is 2 m or the worst point, whichever is more.
- What somebody pressed wins over what the file says, for all the versions of the project; it can be taken off and undone. Offered when the model has no place, or gives only the one of its site.
- The map opens where most photos were taken; without them, on the world. Coordinates and links of maps are read here: no search of addresses, because it would send them outside.
- The QR sign goes after the export: it needs a reader of codes, and `package.json` has none.

## A ground of one's own

*Use a map of your own*, in the list of grounds. The address is read
(`own-ground.ts`: tiles with `{z}/{x}/{y}`, WMTS, WMS or ArcGIS), tried on the place
of the project and shown before anything is kept.

- When it fails it says why (`NoGround`). A server that refuses a key often forbids
  reading its answer too, and to a web page that looks the same as a wrong address or
  a server closed to web pages. Then it says all three (`unclear`) and does not pick one.
- The level of a WMTS is known by its size and its corner, not by its name: the Catalan
  one calls the first `01`. Levels it has not got are not asked for.
- Only web Mercator. Another grid is refused by name, not stretched.
- **Keys** go to `localStorage` (`ifc-ws-map-keys`) and nowhere else. The project, its
  copies and the list shared between projects keep `{key}` in the address. In another
  browser the ground asks for its key again.
- Tried on real servers on 24 Dec 2026: ICGC (WMTS), the Spanish cadastre and IGN (WMS,
  their list of layers), Thunderforest with a bad key.

## The plan on paper (24 Dec)

*Share the plan* makes a page, A4 or A3, as PDF or as a picture (`page.ts` pure,
`print.ts`, `PrintPlan.tsx`). It has what is on the screen, and never less.

- The scale is one of the usual ones and true: measured on the PDF, a house of 17.8 m is
  177.8 mm at 1:100. The page says that it is so only when it is printed at its real size.
- It carries the north (or says that it is not known), the date, the days of the photos,
  the files the plan comes from and whose map it is.
- Pieces of the ground that did not come are counted on the page too, because whoever
  receives it does not see the screen. If none came, nobody is credited for it.
- `draw.ts` holds what the screen and the page draw the same way.

## Data of the land (24 Dec)

Plots, pipes, limits (`land.ts`, `Lands.tsx`): GeoJSON, GeoPackage, Shapefile in a
zip, KML, GPX, or a WFS. The readers are the ones of the viewer (`lib/layers`).

- It says by itself where it is, so nobody lays it. It needs a project with a place.
- What a WFS answers is kept as a file with its day and its host, and the server is not
  asked again. Its address is not kept: it may carry a key. "The server had more than it
  gave" is said when it is so.
- Metres with no system are refused, and never guessed.
- Farther than 3 km from the building it is not drawn: it is counted, and it says how far
  the nearest is.
- Tried with the Spanish cadastre on 24 Dec 2026: its plots and the ICGC map, two sources,
  fall on each other around the Sagrada Família.

## A plan photographed at an angle (24 Dec)

`tilt.ts` (pure) and `straight.ts`. Only for photos and pictures, and only when somebody
asks for it: with four points or more the sheet can be seen as from above.

- With four it always fits, and it says that this proves nothing. From five on, each point
  is told against what the others say **without it**. What is left over after fitting them
  all would say less than the truth, because a bad point pulls the rest. With six it says
  which one is wrong.
- Tried on 24 Dec 2026: a plan bent on purpose, one point pressed 40 cm away. It said 46 cm
  with five (points pressed on whole pixels), and with six it named that point.
- It says that it is worse than a scan: what a lens bends is not undone.
- The picture stops at half the size of the points around them: farther it is a guess.

## The versions of a plan (24 Dec)

`revisions.ts` (pure). `Over.doc` joins the versions of a sheet and `Over.since` is the
day from which each one counts: the one of its name, or what somebody writes in the list.
The day it was brought only orders them. It is not told as the day it counts from, and
while that is all that is known, the plan of an earlier day is a doubt and says so.

- A new one is known by its name without its revision ("rev B", "v3", a date). A number on
  its own is not a revision: "planta 1" is not "planta 2". With two sheets of the same name
  it does not choose.
- It takes the place of the one before **only if its lines agree** (half of its corners
  within 2 cm of the floor). When the floor does not know them (pipes), the sheet before
  is asked, and only what is on the building: a frame and a title are always the same.
  If they do not agree, or it is a photo, the laying screen opens and asks.
- A visit shows the version that counted that day, and so does the page of a photo. Before
  the first one that is here, it says that nobody knows with which one they worked.
- Two of them are compared with a line that moves; the lines of the model fade meanwhile.

## A place that may not be its place (24 Dec)

`doubt.ts` (pure). Of 48 real files that say a place, 21 say the middle of Boston or its
suburb, which is what Revit writes when nobody puts one. So a place of a file is a doubt
within 400 m of those points, or more than 80 km out of the coast of the
outline that the page of tracking already had (Natural Earth, public domain, no small
islands: the notice says so). What a person pressed on the map is never judged. Zero degrees was already read as "no place"
by `geo/georef-ladder.ts`.

# Places, models together and walks (OBRA-7, 5 and 6)

The contract of `encargos/CONTRATO-5-6-7.md`, checked against the code of `986f75a42` on 24 Dec.
Its five rules hold as they are written there:

1. The metres of the project never change: they are the ones of the IFC. Moving a model moves the model, and no photo, zone, plan or walk.
2. No saved record is written again. What is old is understood when it is read.
3. Height and name only propose. Between files, two floors are one when somebody says so; two of one file, never by themselves. What is joined today stays joined.
4. A new version proposes the correction of the one before. It counts when it is checked that it fits, or when somebody says yes.
5. A result of clashes keeps the positions it was made with. If they change, it is no longer good.

## Where it lives

A new database, `ifc-workspace-places` (version 1), one store `rows`, key `<projectId>|<id>`,
index by project. `ifc-workspace-evidence` stays at version 2: a browser that goes back to the
code of before must still open its photos. This changes the older rule of this document ("a new
store in the same database"). The same commit puts it in the full copy (`site/<project>.gz`,
field `places`), in `DATABASES` of `local-data.ts` and in the deletion of a project.

```ts
interface Row<K, T> { v: 1; id: string; projectId: string; kind: K
  said: Array<{ id: string; at: string; by: string; from: 'person' | 'deduced'; set: Partial<T>; undone?: string }> }
```
The value of a row is its `said` that nobody undid, one over the other, oldest first; what a
person said wins over what was deduced, whatever its hour. Two copies of a row are joined by
the ids of what was said, and what is undone in either stays undone: this holds for every kind,
so **a new kind is never lost in a copy**, which is what happened with a new field of `SiteMap`.
A row of an unknown kind or version is kept, copied and not read.

Kinds: `level`, `connector`, `axis`, `position`, `set`, `route`, with the shapes of the brief.
Each one enters with the step that uses it.

## Three changes to the sketch, and why

1. **A photo keeps saying its floor with `what: 'storey'`, and its level goes beside it**
   (`{ what: 'storey', value: 'Level 1', level: 'lv…' }`), and the same in `walk`, `over` and
   `zones`. The sketch had a new `what: 'level'` that wins. With that one, the code of today
   shows a photo said tomorrow without a floor. Like this, the old code reads the name and the
   new one reads the level, and nothing is said twice.
2. **Two floors with the same name and less than 0.4 m apart are drawn together while it is
   asked** if they are the same; with other names, or farther, they are apart until somebody
   says so. Without this, dropping four files would give four lists of the same floors before
   the first answer. What is written on them hangs from the level of the file with most in it,
   so neither answer moves a photo.
   With the same name and less than 2 cm apart there is nothing to decide, and it is not asked.
3. **The plan of a version that is gone is looked for in the versions before it.** A floor that
   the new version does not have is still a level, with its photos, the last plan that is kept
   and the words "it is not in this version".

## Levels

```ts
interface Level { use: 'level' | 'piece'; name: string; order: number | null
  z: number | null                       // null: nobody knows it, drawn apart and said
  in: string | null                      // the building or piece that has it
  into: string | null                    // joined to another: followed when it is read
  not?: string[]                         // levels that somebody said are not this one
  keys: Array<{ stream: string | null; key: string; z: number | null }> }   // every name it had
```
- **The id is worked out** from the project and the old text (`levelId`), so two tabs, or two
  computers, make the same one.
- **Which level is an old text?** The one that has it with `stream: null` (written before levels),
  or else the only one that has it. None: the level is there with that name, and says that it is
  not in this version. Two: it is asked, and the photo is shown as "it may be on two floors".
- **A new version of a file:** the same name in the same discipline is the same floor. A name that
  is new where another one is gone, at the same height (5 cm), is proposed as its new name.
- **The first time a project has levels**, what is joined on that day stays joined, if anything
  was already said of its floors.
- A level goes to the row the first time its height is known, because later the file may be gone.

## Position and verdict (step 2, built)

One row `position` for each discipline: `{ stream, from, dx, dy, dz, turnDeg, pivot, why }`, in
metres of the project, said of one delivery. `seatsOf` (`evidence/seats.ts`) is the one function
that reads it, for the plan, the photos, the rooms, the clashes, the review and the 3D. `signOf`
writes a move as a short text that is the same whatever point it turns about; empty means that
the model is where its file says, which is nearly always.

- **Fits** needs two proofs that do not depend on each other, and one of them has to be of what is
  drawn: posts, pieces that both files have, lines of the walls, axes, the place that both write,
  heights of the floors. With one, it is "not known", and it says which one agrees.
- **What is proposed may be a little off** (`slack`), and it is said: lines agree nearly as well some
  centimetres away. If a better one is found later it is offered, and never applied alone.
- **Who is out of place**: every two files are compared, and the one that contradicts the rest is
  told. One that somebody moved is never the measure of the others.
- **A new version**: comes mended → it is not moved twice. Same mistake → keeps the correction.
  Anything else → it is asked. Nothing moves in silence.
- **One question at a time**: where a model goes is asked first, and whether its floors are the
  same only afterwards.

**Clashes.** Each side is put in its place before crossing (`round-clash/place.ts`), and the run
keeps where each one was. If somebody moves a model afterwards, or takes that back, the result says
that it is of another place, and what came or went between the two is `model-moved`: neither new nor
solved. A pair of models that nobody knows to be together is said under the number, also when the
number is zero. Pieces that only touch may come out as clashes in a moved model: measured with the
façade of the Buildwise campus turned 12° and put back, 100 of the 101 clashes of the original file
come out the same, none more than 4 mm deeper or less deep, and there are 9 more, all of pieces that touch.

**Limits.** An issue sent as BCF carries coordinates of the project, not of the file that was moved:
whoever opens it over the original file sees the camera beside it. A model in the wrong unit is not
mended by moving it: its author is asked. The free viewer keeps its own way of moving models.

Broken on purpose, from the real façade against the real structure. What it had to say was written
before looking, and it is what it says:

| File | What it says |
|---|---|
| as it is · with other names of floors · both in seven figures | fits |
| 1.2 km away · one in seven figures and the other around zero | so far away, and no move is offered |
| 3 m aside | moved 3.00 m (2 mm of error) |
| turned 12° | turned 12.00° |
| 120.5 m higher | another height, 120.50 m |
| 12 cm lower | its floors are asked: "12 cm lower" |
| in millimetres, says metres · says feet | about 1,000 times bigger · about 305 times |
| one wall 5 km away | fits, and one element is told 4,960 m away |

And the small test: a house with 50 photos kept from before, and a structure 12 cm lower whose
floors have other names. Before and after: 43 photos on the ground floor and 4 on the first.

## From the viewer to a project, and back (step 3, built)

Three ways in and out, only with the workspace, the round and the site on
(`hasProjects()` in `lib/workspace/together-url.ts`). With any of them off there
is no button, `/?together=` opens nothing, and the file of a set is written as
always.

- **Save as a project.** The files are taken from the memory of the viewer, not
  asked again (`lib/workspace/from-viewer.ts`, `SaveAsProject.tsx`). A set stays
  one set: `guessSet` never shares it out between projects. All of them go to a
  project that exists only when all are of it; two buildings of one discipline
  are two parts, never one the next version of the other.
- **Open all together** (`/?together=<project>`, `open-together.ts`). The last
  version of each discipline, from the files kept here, each where it goes.
  The limit is on the sum, not on each file: 400 MB of IFC, or 150 MB when the
  browser says that it has less than 8 GB. Over it, it is chosen which ones.
  These two figures are a decision, not a measure: see "Not measured".
- **The file of a set** (`.ifcfed.json`) dropped in the workspace. Alone, it says
  which models are missing. It carries two things more now: `sha256` of each
  model and `coordination`, what the loader had added to draw it.

What is kept, and where: `position` rows (why `viewer`) and a new row `look`
(`lk:<set>`): the views with their camera and cuts, colours, hidden ones and
opacity, by discipline and not by file, so that it is still good for the next
version. Older code ignores a kind that it does not know.

**The metres.** The project is measured like the biggest of the models that
nobody moved; if somebody moved them all, like the biggest one. What is kept of
the others is where they were against that one (`placingIn`). If the project had
the measuring one moved already, both moves count.

**What is not kept is said**, on the page of the project: a model that was
stretched or leaning; one that was moved according to an old file, that does not
say from where; one that is another version of the file that was moved. None of
them is guessed: they are where their file says.

**The positions are written before the clashes are looked for**, or the first
search would use the old ones.

Two faults of step 2 that came out here, corrected: the turn is kept with nine
decimals (a thousandth of a degree is 80 m at the coordinates of a map), and a
model in local metres placed beside one of the map was drawn hundreds of
kilometres away (`shiftFor`, `placeAll` in `lib/place-model.ts`). The kept data
was right in both cases.

Not measured: the limit in megabytes against a real computer with little memory.
Tried in the app: three models, one of them in the coordinates of a map.

## The set that counted, and who is affected (step 4, built)

### The set

`Row<'set'>` in the rows of the project (`st:<id>`), the one that `OBRA-3` and
`OBRA-6` read; they do not make another.

```ts
interface FrozenSet { name: string; day: string   // YYYY-MM-DD, local
  sides: Array<{ stream: string; delivery: Id | null          // null: this discipline had nothing that day
    position: [x0: number, y0: number, dz: number, turnDeg: number] | null }> }  // null: where its file says
```

- Two things, not to be mixed. **What was together on a day** is worked out from
  the dates of the versions (`setAt(project, day)`) and nobody has to save it.
  **A set with a name** ("March delivery") is what somebody says that counted:
  it is frozen, with its positions, and a new version does not change it.
- Of each side: up to date, or how many versions behind the last one; and what
  is missing: a discipline that the project has and the set does not.
- A version that was deleted stays in the set and it is said. A set is never
  repaired by itself.
- `/?together=<project>&set=<id>` opens it. Without `set`, the last versions.

As built (`evidence/sets.ts`, `SetsLine.tsx`, `SaveSet.tsx`):

- One field more than above, `out?: true`: taking a set off the list is one more
  thing said of it, and undoing that brings it back. Undoing the first thing said
  would lose the set for good, because what is undone stays undone.
- `position` is what `signOf` writes, as four numbers; `movesOf` reads it back.
- The day is the one of the calendar of who looks. The set of a past day has its
  versions of then and the corrections that are known today; one that is not known
  to be good for that version is not used, and it is told before saving.
- **Known limit:** `setAt` only sees the versions that the project still has. If
  the last one of a day was deleted before saving, the one before it is shown.
- A set that is not here opens nothing, never the last versions instead. A file
  that is missing is told by its name, with a set and without one.

### Who is affected

A version of one discipline arrives. For each element of the **others**: what it
had with what changed, before and now. Measured with the shapes and in the
metres of the project (positions applied), never from names.

| Before | Now | It is told as |
|---|---|---|
| went through it without touching (its hole) | crosses it | does not go through its hole any more |
| nothing, or it touched | crosses it | crosses it now |
| rested on it, hung from it or was against it | that one is more than 2 cm away, and nothing else of that discipline is where they touched | came apart, with how much, and how many it still touches |
| any of the three | the element is gone and nothing took its place | what it was with is gone |
| crossed it | does not | solved (a number, not a list) |
| anything | the same | the same (a number) |

- **Contact is 2 cm**, crossing is the tolerance of the clashes (1 cm), and
  crossings by design are left out with the same rules (`design.ts`).
- It is asked to **all** of the new version, not only to the element with the
  same identifier: a wall that was deleted and drawn again in its place has not
  left anybody without support.
- A beam rests on two walls. If one goes away it is told, although it still rests
  on the other: that is the case that matters most.
- Moved as a whole: when most of the elements moved the same, it is one sentence
  and not nine hundred.
- **Not said:** that something falls, that it is unsafe, or whose fault it is.
  "It rested on the beam and now there are 20 cm between them" is a measure.
- What could not be measured is said (no file, too big, not in place), and then
  "nobody is affected" is never written.
- "Mechanical fits better with Architecture v2 than with v4" is a clue: it needs
  at least three new crossings and four times as many as the solved ones, and it
  is worded as a clue with both figures.
- Holes that nobody uses any more need the shape of the hole, which is not read
  yet: step 7.

The result keeps the versions and the positions it was measured with, as the
clashes do; if either changes it is of another moment.

**What each one takes away:** a sheet for each discipline with what affects it,
the most important first, and its issues. With what exists already: the issues
made from clashes, the message for each one and the BCF.

### Where it lives

`round-affected/` (`pairs` who is who, `hole` whether it goes through, `affected`
the measure, `types`), inside the search of clashes: the same files read once, and
the version before on top. The result is `ClashRun.affected`, so it is kept,
deleted, copied and out of date with its run. The clashes are kept before it
starts: if it fails, nobody loses them. Versions that arrive less than an hour
apart are looked at in the same search. On screen: the tab "Affected" and one
sentence on the page of the version (`round/clash/Affected*.tsx`), with the 3D,
the pictures and the issues of the clashes. What is gone is drawn from the version
before.

Changes to the contract, and why:
- **No figure for a pipe that lost its hole.** The depth is measured against the
  whole wall, as if the hole were not there: it said 12 cm where they were 8.
- **Finishes that only lost contact are a number.** In a real change of version
  five of the six notices were a floor finish 5 cm away from a wall.
- **The same element in both models** (a column) that is not in the same place any
  more is said apart: "is no longer in the same place as".
- Only what crosses becomes an issue of a clash. That a beam does not cross the
  wall it lost must not close anything by itself.

### Known truth

`round-affected/house/`: a made-up house in three files and a new version where
one wall and its holes slide 20 cm. Its truth (`esperado.json`) was worked out by
hand by somebody who did not see the code: 39 elements, 12 affected, 2 solved, 25
with nothing to say. All 39 agree.

With real files (campus of Buildwise, interior, phase 3 to 4, against façade,
landscape and the structure of phase 2): 72 elements changed, one new crossing (a
door that moved 53 cm, now 19 cm into a concrete wall) and two solved, the same
as counting every crossing of both versions apart. 6.5 s in Node on a busy
computer.

Not done: holes that nobody uses (step 7); that the pipes went through their
holes is itself a proof that two models fit, and it is not used yet; a building
with real pipes and holes; the dark mode looked at; an exam by somebody new.

## The small station (step 5, built)

Two IFC, two plans, three levels (one with no height), an escalator, ten photos and a
walk of panoramas with their hour. It ends in the report of the night. Test material:
`ronda-avances/modelos/estacion-pequena/`, invented, with its truth.

### Levels are of the person

What `Level` has already is enough, with two additions and one change to the sketch:

```ts
next?: { to: string; side: 'over' | 'under' }   // for one with no height: beside which one it goes
off?: true                                       // not in the list any more; its photos still have it
```
- **`next` and not `order`.** A number said once is wrong as soon as another file brings a floor
  in between. "Under the lobby" stays true. A list of numbers from outside (-0.5, -1.5) is read
  as a chain of `next`. `order` is kept if it is there, and not written.
- A level that a person makes has a random id, and its name is also its key with `stream: null`:
  the code of before reads the name in the photo and shows it.
- `LevelFloor.unknown: true` when nobody knows its height. **`z` is then only for the order, and
  nobody may cut, measure or place a camera with it**: no model beside its photos, no line in
  metres between it and another. The screen says "without a height".
- Two levels of one project may have the same name: the id wins, and the screen adds the height
  or "under …".

### No model at all

A project may have no version. A plan dropped on a level gets its scale from **two points and the
distance between them**. It is kept as the pairs of always (`Over.pairs`): the first point goes to
(0, 0) or to where the screen says, and the page is not turned. So nothing new is stored, and when a
model comes the sheet is laid again on it like any other. `d` is `''`: metres of nobody's version.

**A second sheet of the same drawing** (same size of page and same scale) is *offered* the place of
the first. It is only kept after looking at one thing that is on both: a column or the stair.

### What joins the levels

```ts
type ConnectorType = 'stair' | 'escalator' | 'lift' | 'ramp' | 'access'
interface Connector { code: string; type: ConnectorType
  stops: Array<{ level: string; x: number; y: number }>          // from top to bottom, one for each level
  runs: 'up' | 'down' | 'both' | null
  out: { since: string; why: string } | null                     // out of service. null: it works
  off?: true
  from?: { stream: string; g: string } }                         // the element it came from
```
- Row kind `connector`, id `cn…`: worked out from the GUID when the file has it, random when not.
- The file proposes (`IfcTransportElement`, `IfcStair`, `IfcRamp`): its name and where it is. A
  person says which levels it joins. What is only proposed is drawn dotted and is not in a report.
- **A photo hangs from it with the link of always**, `{ to: 'connector', id }`. The code of before
  keeps a link that it does not know, and does not show it (checked in `facts.ts`).
- "Out of service" is said, like the rest, with who and when, so the history is there already.

### Where are you?

Below ground the place of a phone is the last one of the street. **On a level under another one
whose height is lower than the street, or with no height, the place that the file has is not used**
unless somebody says so. It is asked: level, then what is near (connector, zone, room), the last
one used first. Pressing a connector puts the photo at its stop with a margin of 5 m, how
`'at-connector'`. The next photo of the same visit takes the same place with one touch.

### The walk

```ts
interface Route { name: string; day: string; set: string | null
  shots: Array<{ proof: string; t: number }>                     // seconds from the first one
  legs: Array<{ level: string | null; via: string | null         // via: a connector, and no level
    path: Array<[x: number, y: number]> }>
  pins: Array<{ t: number; leg: number; s: number }>             // at this second it was at this metre of this leg
  still: Array<[from: number, to: number]>                       // stopped, seen in the pictures or said
  north: number | null                                           // what is added to the direction of the camera
  looks?: Record<string, number>                                 // of one picture, by hand
  off?: true }
```
- Row kind `route`, id `rt…`. **Panoramas are proofs like any other** (24 of them). The 1,600
  pictures of a video are not: they go in a store of their own, in step 6.
- **First the way is drawn, then the hour is said at a few points.** The feet of the stairs are
  always asked. Between two pins the time that it moved is spread over the metres; the time that
  it was still is taken out.
- On a connector it goes from one stop to the other, also when a level has no height: it is a
  piece of way with no metres of its own.
- **Margin**: what is left to the nearest pin, plus what one misses when drawing. It is measured
  against the truth of the station and not taken from the simulation of the brief.
- **Still**: two pictures one after the other that are nearly the same. In a lift the picture does
  not change and it moves; on an escalator it moves without walking. So inside a leg with `via`
  nothing is taken as stopped.
- Looking at a panorama: our own small WebGL sphere, without loading the viewer. The plan says
  where you are and which way you look. Beside it, the model that counted that day (`set`), only
  where the level has a height.
- A panorama is to look, not to measure.

### All the levels at once

The plans one over the other, drawn slanted, with the connectors between them. It is a drawing: a
level with no height goes at an even distance, and it is said. Pressing a level opens it flat.
To work, one level at a time, with the one below faint.

### The report of the night

What Salma takes away. It is made from what is there, and nothing in it is written by us: the visit
(from, to, who), what was done (notes of the photos), **out of service**, photos by place (level,
then connector, zone or room; the ones with no place at the end, counted), and what is left open.
It is the page and the PDF that are made already (`print.ts`, `minutes.ts`), not a new generator.
Faces: it says that the photos have to be looked at before sending them.

### What changed while building it

- **`still` may be null**: nobody has looked for the stops. Measured with the two walks of the
  station (48 pictures, corners drawn up to 1.5 m off, the hours of the feet of the stairs said):
  with the stops known half are within 1.5 m, and 9 of 10 within 4 m; when they are not known, 9 of
  10 only within some 8 m. So the margin grows faster when nobody has looked (`DRIFT_BLIND`).
- **Each corner is kept as it is pressed.** There is no "save" that a cut can lose.
- An hour said now takes off the ones that go against it, and it says how many.
- **The direction** of the camera is what the file says plus the north of the map. With no map, what
  the camera says is set against where it walked, and it counts only when 7 of 10 agree; with neither,
  "it is taken that it looked where it went", and it is said. One correction turns all of the walk.
- A visit that goes past midnight is one visit, with the day it began: a night shift was two.
- **A photo carries a note** (`said: note`), and a visit its text (row `visit`, that hangs from its
  first photo). They are what "what was done" is made of. The code of before keeps both unseen.
- A plan dropped anywhere in the project goes to the level that is seen. It said "it is not an IFC".
- With an unknown height the page of a photo does not show the model either, and "taken higher than
  the rest" does not look at that level.
- **A walk done again** is offered the way of the nearest one in time (`sameWay`), when every level and
  stair of it is still there. One press, and it can be changed after. The hours of the feet of the
  stairs are asked again: they are of that night. The direction of the camera is not copied.
- **Some photos of a visit get their level at once** ("Choose some of them"): one night goes through
  several levels, and before it was all of them or one by one.
- What was said out of service after the visit is in its report, and the report says that it was said after.
- A project with no version asks for "your IFC files" and has the way to photos and plans on its page.
- What is opened (photo, walk, report) begins at its top; going back finds the place where one was.

### Down there with no connection

Read in the code on 24 Dec. **Not tried yet with the network cut.**

- **The app does not keep its own pages.** `coi-serviceworker.js` only adds headers and
  `share-target-sw.js` only takes shared files: neither stores the app. So opening it down there
  should fail, and only a tab that was already open could go on, without the screens that it had not
  loaded. Until it is tried, nothing says that it works underground.
- **The trip there and back is already in the full copy** (`full-backup.ts`, `copy.ts`): photos,
  levels, stairs, walks and what was said of them go out in one ZIP, and coming back it only adds.
- **What is missing:** (1) keeping the files of the app in the phone, which touches the free viewer
  too, so it is proposed to Joel and not built here; (2) a copy of *one* project, because today it
  takes the whole workspace; (3) a sign, before going down, that says what is ready and what is not.

### Order

1. Levels, no height, no model, connectors: rules with tests, then the screen.
2. The walk: rules measured against the station, then the panorama and the plan.
3. All the levels at once, and the report.
4. Taken down there and back without a server: what opens with no connection is *checked* first.

**Not here:** video (step 6), long works (step 8), layers of an SVG with groups when there is time.

## A 360 video, two dates and a file for the client (step 6, built)

### The video (`video.ts`, `VideoAsk.tsx`)
- **The video is not kept.** Pictures are taken out of it in the browser, a few first and then the
  rest, and each one is written as the panorama it is, with its hour inside. So nothing new is
  stored, and whatever works with a panorama works with them.
- The hour of the file is UTC by the standard, but many cameras write their own hour there: the
  screen proposes one, says where it comes from (the name, or the file) and lets it be changed
  before anything is taken out. Not a sphere, one picture for each eye, or two round pictures that nobody
  joined: it says which, and how to export it.
- We say "exported 360 video" and no make of camera: none was tried with a real file of its own.
- The sharpest picture between two moments is **not** chosen yet.
- "Before you record in 360" (`Advice.tsx`): seven things, sent to the phone as a message.

### Two dates (`again.ts`, `&with=<walk>`)
Two walks are never made by the same steps. For a picture of one, the nearest of the other on the
plan is looked for: same level or same stair, at most `NEAR_M` = 5 m. When there is none, that is
said, and no other place is shown as if it were the same. Both turn together. The screen says when
the plan has them in two rooms.

### The wall and the walk (`sees.ts`, `perWalk`, `notEntered`)
- A 360 has a field of 360 and is not asked for a direction, but it does not see through walls. A
  wall lists the best one of each walk, oldest first, and opens it looking at the wall (`&to=`).
- "The way that is drawn does not go into…" speaks of the drawn way, not of where a person was.

### The file for the client (`covers.ts`, `walk-file.ts`, `walk-html.ts`)
- One HTML with the chosen places (20 at most), the plan and small pictures. It asks nothing of the
  network. Where scripts do not run, the plain pictures stay.
- **A cover goes into the pixels before the picture is written**: one flat colour, so what was under
  it is not in the file. A cover in all the pictures is for whoever carries the camera.
- The file is not made until somebody says that they have looked around. We do not look for faces.
- What was chosen and covered lives in `Route.show`; the photos that are kept are not changed.

## What the screen says that does not fit here

A model in millimetres is not mended by moving it. Two buildings 300 km apart share no metres.
A level without a height cannot be cut from an IFC: it only has a sheet.

## Steps, each one to be shown on its own

1. This contract, the old names, and the false message of the bridge. 2. Position and verdict.
3. From the viewer to the project. 4. The set that counted, and who is affected. 5. The small
station. 6. 360 video, then two dates. 7. Does it have its hole? 8. Axis, bridges, GPX, drone.
9. LiDAR of the phone. 10. Studies.

## Does it have its hole, and what is in this wall or this room (step 7: walls and rooms built)

**Built (25 Dec 2026).** The core (`src/lib/workspace/round-holes/`): `read-holes.ts` reads openings,
provisions and insulation; `passing.ts` cuts each wall at five depths; `of-wall.ts` gathers what is said of
one wall. It runs in the worker after the clashes, only with the site on, and is kept in `ClashRun.holes`.
The screen (`sections/site/WallHoles.tsx`): pressing a wall on the plan.

Decided while building it:
- A search that is stopped after the clashes keeps the clashes and says that the holes were not looked at.
- With models that nobody knows to be together, neither what goes through nor "a hole nobody uses" is said.
- What sticks out is told up to the next centimetre: a round pipe of flat faces is 2 to 4 mm thinner.
- What ends inside or runs along inside is listed, and not counted as going through.
- A wall with no two flat faces is "cannot be said". On the hospital: 4 curved walls.
- "Model with hardly a hole": under 1 in 50 of at least 5. Then "no hole" is grey and the reason is beside it.

Checked: the house with holes, 35 pairs and 26 openings in each version, worked out by hand by somebody who had not
seen the code. The hospital (arc, str, sprinkler): 1,024 crossings in 8.4 s; **ten chosen at random agree
with a second method** (rays along the axis of the pipe, and the openings counted in the text of the file).
Sixty5 not tried: its pipes (222 MB) did not finish reading.

**What is in a room (25 Dec 2026).** `evidence/contents.ts` and `sections/site/RoomHolds.tsx`. Decided while building it:
- No search is needed: the box of each element is already kept with its version (`round/store` snapshots).
- Walls, slabs, roofs, doors, windows and the layers of a wall are not things in a room. It is said.
- What has its middle somewhere else and crosses the room "only goes through": pipes of a thin box, and risers.
  A pipe laid at an angle has a wide box, and nothing is said of it.
- Zones drawn by a person work the same way. The list goes to Excel with the company, the class, the GlobalId and where.
- Checked with the duplex: its file says the room of 61 pieces of furniture, and the 61 come out in that room, none in
  another. We have no real building with rooms and several disciplines: **that is not tried**.

**The same column in two models (25 Dec 2026).** `evidence/twins.ts` and `sections/site/Posts.tsx`. From the marks kept
with each model, so no search. Said only when the models are known to be together. Decided while building it:
- Only what the file calls a column: the 204 "columns" of the campus façade were mullions.
- "Not in the same place" only when both have the same section. On the hospital 81 of 282 pairs are linings cut by
  their wall: the first rule said that they had moved, and it was false. Now: 201 agree, 0 moved, 81 "cannot be said".
- With 1,200 columns in a model some were not kept, and none is said to be missing.
- **Changed from the contract:** which model rules is not asked. It says that they differ, and that who is right is not known.
- Models kept before today have no names of columns: nothing is said until their next version.

Not built (cut, they are the small part): what rests on a wall, "was used before", and slabs cannot be pressed on the plan (their clashes can be seen in the list).

The question: a pipe of one company meets a wall of another. **Is the hole made, is it
asked for, or is there nothing?** And the other way round: which holes serve nobody any more.

### What real files bring (counted 25 Dec 2026)

| Set | Openings | Filled by a door or a window | Provisions for a void | Pipes, ducts, trays |
|---|---|---|---|---|
| Buildwise campus, phase 4 | STR 467, INT 151, FAC 71, LAN 2 | 63 | 0 | 0 |
| West Riverside hospital | ARC 665, STR 70 | 506 | 0 | over 19,000 |
| Sixty5 | STR 1,284 | not counted | 0 | over 12,000 (one file of 222 MB not read) |

So: a door is a hole that is nobody's; **nobody of ours has a provision**, and it can only be
tried with a made-up file; and where a model has no holes for services, that is **one
sentence**, never a list of nine hundred pipes.

### What is answered, for one element that goes through a wall or a slab

| Answer | When |
|---|---|
| `made` | It goes through an opening of that wall, all of its thickness, and what it needs around it fits |
| `tight` | There is an opening and it does not fit whole: by how much |
| `asked` | No opening, and a provision (`ProvisionForVoid`) of any model holds the crossing |
| `none` | Neither |
| `unseen` | It could not be looked at: no shape, too big, the models are not known to be in place |

- One hole may serve several. The same wall may be in two models: the hole of either counts,
  and it is said which one has it and which one does not.
- Insulation counts only if the file says it. Without it: "without counting insulation".
- A provision is a question and not a thing: it never clashes, with the wall or with the pipe.
  **That changes what is a clash today**, so saved runs keep what they said (rule 5).
- A hole **that nobody uses**: through, with no door nor window, and nothing of any other model in
  it. It is said only when the services are there and in place. If something used it in the
  version before, that goes first: "2 holes were left without use".
- It is not a structural check nor a fire one, and it is said beside the answer.

### Where it is asked

Pressing the element, and nowhere else: no panel of its own.
- **A wall or a slab** (`&wall=`, there already with its photos): what goes through it, with the
  answer of the table, by company; what rests on it or touches it; its open issues.
- **A room** (`&room=`, there already): what there is inside of each discipline, counted by class;
  photos; issues. An element is of the room if its middle is in the outline and between its floor
  and the next one; at less than 10 cm of the edge, "at the edge". The storey written in the
  file is not trusted alone: it is the usual mistake.
- **The same column in two models**: a pair, once, and how much they differ. Which one rules is
  asked once and remembered.
- What each company takes away: the same sheet, message and BCF as with the clashes.

### Data

```ts
type HoleAnswer = 'made' | 'tight' | 'asked' | 'none' | 'unseen'
interface Hole { host: number; g: string; box: number[]; filled: boolean; kind: 'opening' | 'provision' }   // read with its file
interface Passing { x: ClashElement; host: ClashElement; says: HoleAnswer; short?: number; by?: ClashElement }
ClashRun.holes?: { list: Passing[]; idle: Array<{ d: number; g: string; host: ClashElement; was: ClashElement[] }>; mute: number[] }
```
Inside the search of clashes, like `affected`: the same files read once, kept, copied, deleted
and out of date with its run. Older runs have none, and then it says "not looked at yet".
`mute`: models with no hole for services at all: the one sentence.

### Known truth before code

A house made by somebody who does not write the code: a hole, a tight one, a provision, none, one
hole for three pipes, a hole nobody uses, a door, a slab, the same wall in two models with one hole
only, and the version in which the wall slides 20 cm. Then the hospital and Sixty5: counts by hand
of ten crossings chosen at random. No figure is shown before those ten agree.

### Order, each one can be shown alone

1. Pressing a wall: what goes through it, `made` / `none` / `unseen`, from the shape that is there.
2. Openings read from the file: `tight` and the ones nobody uses.
3. Provisions. 4. Pressing a room. 5. The same column in two models.

## Step 8: roads, bridges and what has no floors (contract, 25 Dec 2026)

**The question:** "Where on the road is this, and what was there the last time?" An inspector writes "3+240, right side" and goes there; presses the plan and it is said.

**What is there today:** a bridge of 1,470 pieces and no storeys has no plan, no photos and no walk (`site-model.ts` reads storeys). Its file has all that is needed: an axis with its heights, 24 stations, and 13 supports with a name.

**The axis** (`evidence/axis.ts`, pure). A line in metres of the project, never stretched. How far along is measured on the plan, as roads are.
- **What the ground says is declared, not calculated:** where it starts, its jumps, where it begins again and where it goes backwards are entries of `stations`. A number inside a jump does not exist, and it is said. A number that is twice there asks which stretch.
- Left and right are said looking where `facing` says. Without `facing`, no side is said.
- Two stretches about as near (a road over itself, two carriageways): both come out, and the person chooses.
- Past an end the metres go on, and it is said.
- "3240" alone is not read as a station: nobody knows if it is metres or a number of something.

**Read here and not with `GetAllAlignments`** (`axis-read.ts`). Tried on 25 Dec with web-ifc 0.0.77: an axis whose placement is turned a quarter comes out somewhere else and at 8,000 m of height. Each segment says where it starts, so the end of the one before is known twice; one that does not close within 5 cm is not given (`broken`), nor one with a curve not calculated here (`curve`: Viennese bend, cubic). The segments of the real bridge close to 1e-12 m.

**Its plan** (`plan.ts` `wholeOf`): one level with the name of the work, with the outline of each thing seen from above. At one height there would be the supports or the deck and never both, and cut by its own middle a deck that slopes is a splinter (seen on 25 Dec with the real bridge). Its height is where nine of each ten things are below: the deck. Of a photo on it, what it sees is not said.

**It is kept** as a row of kind `axis` in the database of places: `{ name, path, facing, stations, from? }`. `from` is the file and the GlobalId it came out of; a new version proposes its axis, and does not change the one that somebody declared. The metres of the project do not change: a model that is moved moves its axis only if it is still the one of the file.

**Drawn by a person** (built, `evidence/axis-hand.ts`, `site/AxisForm.tsx`), because most files bring no axis: `{ name, facing, path, first, last, level }`. The points are pressed where they are, without going to the lines of the plan. `first` is what the ground says at point 1; without it, it is counted from zero and that is said. `last` is only to compare: it says which way the numbers go, and when it does not agree with the length of the line (more than 1 m and more than 1 %) both are said, in the form and always under the plan. The line is not stretched. It is offered where there are no floors: a model without them, or a plan on paper without a model. If a model that comes later moves what was drawn on the level, the axis goes with it (`carry.ts`).

**Where it comes from,** in this order: the IFC (`GetAllAlignments`, with the start and the jumps of its `IfcReferent`), a line of a GeoJSON or DXF, or drawn on the plan.

**Pieces that are not floors:** supports, spans and decks are levels with `use: 'piece'`, made at once from the parts of the IFC. Their plan is a cut at a height of the piece, not of a floor.

**What an inspector takes** (built, `evidence/inspection.ts` and `site/Inspection.tsx`): a table by piece and by distance, with its photos, on paper, as a file for the phone and in Excel, over the report of a visit that there already was. It goes in it by itself when a model has an axis.
- Which piece a photo shows is **said by a person** (`link` to an `element`, `stream|GlobalId`; the last word counts and an empty one takes it off). It is never deduced: on a bridge the nearest thing is often not the one that is seen. It is said by pressing the piece and then its photos, also those that are not on the plan, or on the page of the photo among the pieces that are near.
- Each piece has beside it the last visit in which somebody said that a photo was of it.
- A piece that had photos in the last visit and has none now keeps its row: "No photo of it this time". It is not said that nobody looked at it, because that is not known.
- A photo of which nobody said what it shows goes by its place, and the ones without a place go last.
- Which side is which is said once, over the table. In Excel the metres are numbers, more than 0 on the right.

**Checked:** on the bridge of `bridge-bim`, the middle of each pier, measured in the shapes, against the stations of the file: P01 to P11 fall on 10+380 to 10+680 with less than 1 cm, and less than 2 cm to the side. The abutments are 0.45 m off, because they are not centred on their station.

**Not said:** that we follow any national rule of numbering or inspection. The Spanish guide has not been read.

**Order, each one can be shown alone:** 1. the axis of a file, seen on the plan, with its stations (done). 2. "3+240" goes there, and pressing says it (done). 3. photos with GPS thrown on the axis (done: a photo that is on the plan has its number in the table and in its row). 4. two inspections and the table (done). 5. the strip for the phone. A drone and a GPX come in as photos and points with a time; cut first if it gets long.

## Step 9: the scan of a phone (contract, 25 Dec 2026)

**The question:** "What is built, and where?" Somebody walks a room with a phone that has LiDAR, or gets a file from who scans, and wants to see it on the plan of its level, with its date.

**The idea: a cut of a scan is a sheet.** Looked at from above, what there is between the knee and the head draws the walls. It is a plan that comes with its metres. So a scan is laid, kept, dated, compared with the one before, seen through and taken off with what sheets have already (`Over`, `Lay`, `straight`, the versions of a plan). No new kind of row, no new page, no second reader: the ones of `lib/pointcloud` are used as they are.

`Paper` gains only `scan?: { ... }`: what was done to draw it, to be said beside it.

**How it is drawn** (`evidence/scan-cut.ts`, pure; read in a worker).
- **What is up.** LAS, LAZ and E57 say it. PLY, PCD and text do not: of the two that are possible, the one along which more points lie on a few flat heights (the floor and the ceiling). It is said that it was supposed.
- **Its floors** are flat heights with a lot of points and with walls over them. Each one is a page of the sheet, from the lowest. A table is not a floor: less than 2.2 m over another there is none.
- **The cut** goes from 0.9 to 1.7 m over the floor, in slabs of 10 cm. How dark a point of the plan is says in how many slabs there is something: a wall is in all of them, a chair in one. Nothing is erased: what is faint is there.
- Far points alone (a window, a mirror) do not make the sheet bigger: it ends where 999 of each 1,000 are.

**Its metres.** Those of the file. With two points pressed, how much its length differs from the plan is said, as with a DXF. A scan is never stretched to fit without saying it. A long scan bends: pressing a point where it begins and one where it ends shows it, and those metres are said point by point.

**What it is not.** It is not said that a phone measures to the millimetre, nor that the file is of one brand of phone. It is said "a scan" and what the file says of itself. Depth of a portrait photo, and depth calculated by a computer from one picture, are not measures: they are not read.

**It does not leave the computer.** A scan of a home shows how people live: the file for a client takes the picture of the cut only when somebody ticks it, as with the other sheets.

**Limits:** 300 MB each file. A bigger one is told to be cut, and the free viewer opens it.

**Known truth before code:** the CRAS laboratory (`public/models/cras`), a real building with its IFC and its scan in the same metres: laid with two points, the walls have to fall where the model has them. And rooms made by a program, with the axis changed, two floors, a table, points far away and a scale of 1,000.

**Order:** 1. the cut, seen and laid. 2. two dates one over the other. 3. how far what is built is from the wall of the model, wall by wall, with how sure it is. Only if 1 is right.

# Photos of an iPhone (25 Dec 2026, built)

An iPhone writes its photos as HEIC, and Chrome, Edge and Firefox mostly do not open them. Before, they were kept and there was nothing to look at. Now they are seen and used like a JPEG, here and in every other place of the app where photos are chosen.

**One reader, `src/lib/photos/heic.ts`.** By its first bytes, not by its name. The browser first (`needsReader`); only when it cannot, `workers/heic.worker.ts` brings libheif from `/decoders/heif/` (1.5 MB, once, never in our bundles). `heicTo` gives the sizes that are asked for; `drawable` gives back the same file where the browser opens it, or a JPEG of it. Used by the site, plans photographed with a phone (`paper.ts`), snags, daily reports and inspections (`site/photo.ts`), the sketch, the clip studio, the documents of a scene and the peaks of the ski module.

**How it draws (`heif-decode.ts`, pure).** Over the C functions of libheif, a square of 512 at a time, added up into a picture of 2,048: the memory of the library stays in 16 MB with 12 or 16 megapixels, instead of 48 to 147 MB for the whole. libheif turns the photo as the file says (`irot`), so nobody turns it again by its EXIF. Display P3 is changed to sRGB: a canvas would say it is sRGB without changing it. The main picture is the one that is read: depth, gain map and bursts are not.

**The original does not change**: its bytes, SHA-256 and data are kept as they came. What is seen is a copy made here.

**The intake (`take.ts`, `taking.ts`).**
- Where the reader is needed, first come the originals and the little picture that each file carries: there is something to look at in a second or two, and a page that is closed in the middle goes on by itself the next time (`startMending`, once for each photo and page).
- `TakingBar` shows them coming in, each with how much is done. "Stop" keeps the ones that have their picture and takes the rest away as if they had not come; one that was here before stays.
- One on a phone, two with 8 processors and 8 GB or on a computer. The reader is let go after 15 s with nothing to do.
- One that fails is named with what to do: `damaged`, `cannot` (a kind that nothing opens) or `later` (no network to bring the reader: kept, and made when it is back).

**Choosing (`useChoose.tsx`, `acceptFor`).** Read in the code of WebKit and Chromium, December 2026:
- Safari gives the HEIC as it is only with `image/*`. With `.heic` beside it, from 17 to 26.2 it turned the JPEG and PNG into HEIC (webkit.org/b/303803): so it is not named there.
- Chrome on Android opens the gallery (Google Photos among it) when only pictures and videos are asked for, and Android takes the place out of what the gallery gives. With any other kind it opens the files. So on Android there are two doors, and each one says what it does.
- Dropping and pasting work too.

**Sharing from another app.** On Android, with the app installed: photos shared to it arrive at the workspace, that asks which project they are from (`Stray`); without projects, they go to the viewer as before. `coi-serviceworker.js` takes them: there were two workers for the same scope and each one took the place of the other. An iPhone does not let a web page receive from "Share" (Safari has no Web Share Target): it is said where the photos are chosen.

**Licence.** libheif and libde265 are LGPL-3.0: two files as they come in `libheif-js` 1.23.7, served apart with `LICENSE.txt` and `NOTICE.txt`, and named in the terms and the readme. The LGPL is about copyright; the patents of HEVC are another matter and nobody has looked at them here.

**Measured** (this computer, busy; Chrome 1440×900): one photo of 12 megapixels, from 1.1 to 3.9 s by what else it is doing; one of 16, 6.3 s; the little picture, under 0.4 s; 30 photos, 30 s with two at a time and some 80 s with one. The page takes some 330 MB more with two and 170 MB with one, and it does not grow with the number of photos.

A made-up one of 48 megapixels takes 7 to 21 s, by how much detail it has, in the same 16 MB.

**Not tried:** a real iPhone or Android phone, Safari, Firefox, the gallery of Android, sharing from a real app (only the same POST, in Chrome), a real photo of 48 megapixels, bursts and photos with depth.

**Tests:** `heif-decode.test.ts` over a picture of ours (`scripts/photos/make-heic-sample.mjs`: turned, in squares, Display P3, with its little one and its data) and over real photos when they are in the computer; `heic.test.ts`, `take.test.ts`, `taking.test.ts`, `share-target.test.ts`.
