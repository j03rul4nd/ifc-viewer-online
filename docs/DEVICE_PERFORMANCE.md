# Device performance

How the viewer uses the GPU, CPU and memory of the device it runs on, and why.
Loading itself (queue, conversion, cache) is in [MODEL_LOADING.md](MODEL_LOADING.md).

## What the devices are like

**iPhone and iPad.** The GPU is [tile-based and deferred](https://developer.apple.com/documentation/metal/tailor-your-apps-for-apple-gpus-and-tile-based-deferred-rendering):
it splits the screen in tiles and finds the visible surface before shading.
Hidden opaque geometry costs no shading, so a depth pre-pass is wasted work.
What costs is the number of pixels, transparency and memory traffic.
Safari always reports "Apple GPU" and [4 or 8 cores](https://raw.githubusercontent.com/WebKit/WebKit/main/Source/WebCore/page/NavigatorBase.cpp),
and has no `deviceMemory`: the exact model cannot be known, only the behaviour measured.

**Memory is the hard limit there, not speed.** Reports put the tab's soft limit at
[about 1.5 GB](https://bugs.webkit.org/show_bug.cgi?id=277848), with
[a kill at 2 GB](https://developer.apple.com/forums/thread/823061) on an iPhone 17 Pro.
The tab can go [without a `webglcontextlost`](https://bugs.webkit.org/show_bug.cgi?id=300782),
and WebAssembly may get [less memory after a reload](https://bugs.webkit.org/show_bug.cgi?id=269777).

**Frame rate.** Safari normally runs `requestAnimationFrame` at 60 fps, and at
[30 in Low Power Mode](https://raw.githubusercontent.com/WebKit/WebKit/main/Source/WebCore/platform/graphics/AnimationFrameRate.cpp).
A slow frame is therefore not always a slow GPU: lowering the resolution must prove it helps.

**Android** GPUs are tile-based too ([Arm](https://documentation-service.arm.com/static/67a62b17091bfc3e0a947695),
[Qualcomm](https://docs.qualcomm.com/bundle/publicresource/80-78185-2/topics/mobile_best_practices.md)).
**Desktop** has more memory, but an integrated GPU on a 4K screen is limited by pixels as well.

## What we do

| Problem | Answer | Where |
| --- | --- | --- |
| The renderer drew every frame, even with nothing moving | Draw when the camera, the engine or the page changes something. A slow heartbeat catches changes nobody announced. Objects we do not know (scans, animations) keep drawing | `FrameGate`, `render-governor.ts` |
| The map was drawn 60 times a second with nothing but distant water moving, also under a passing pointer | A group at the root of the scene can say how often it needs drawing (`userData.redrawEveryMs`). The map asks for every frame while tiles, names or buildings arrive or fade, and near the ground (under 60 m) where moving water and trees are close; for 30 a second from higher up; for about 20 when nothing on it moves. A change nobody announced shows within that time | `redrawInterval`, `redrawEveryMs` in `geo-system.ts` |
| One tile, up to 39 drawing orders: the engine shows part of it as a list of ranges | The ranges of one colour are written together in the tile's index: one order. Line tiles with nothing to show are skipped. Of two real models of 454 and 309 MB: 781 orders per frame became 172 and 388 became 189, up close; 936 to 435 and 1241 to 578 coloured by type. Compared pixel by pixel, the picture is the same. `?tiles=0` turns it off | `tile-ranges.ts` |
| Deleting a tile disposed of materials the other tiles share, prepared again mid-turn | They are kept until the model goes | `viewer.ts` |
| The instant replay encoded two videos all the time: 2.3 cores while turning | With fewer than 8 cores, or 100 MB of models (a `.frag` counts 15 times), it starts when the Capture menu is opened | `replay-buffer-core.ts` |
| Fixed resolution | If frames are slow while moving, fewer pixels; full resolution again half a second after stopping. A step that wins less than 8 % is undone. An ordinary 1x screen (up to about 1080p, no ambient occlusion) keeps all its pixels: they are not what is slow there | `ResolutionGovernor`, `fewerPixelsCanHelp` |
| Resizing the canvas stopped the page, 50 ms to 1.5 s with the map on | At most one resize per gesture, at its start. What a gesture teaches is for the next one, except after 6 s of movement. The map plans its names and tiles for the resolution at rest | `GestureScale`, `getRestPixelRatio` |
| A still picture was one drawing with 4 samples a pixel: railings, lane marks and window grids stayed staircases | At rest, 16 drawings moved by part of a pixel are averaged, one a tick (8 on a phone; 4 with 100 MB or more of IFC open, because each one draws the model again; none over 5.2 megapixels or after a load that ended the tab). What is averaged is the finished canvas, so no colour changes, with or without postproduction. The finished picture is then held: water and anything else that changes shows through it pixel by pixel, and it is made again when a change ends. Any camera move goes back to a plain frame at once. Off in split view, captures and XR | `StillSampler`, `StillImage`, `still-image.ts` |
| The map's shadow map was drawn on every frame, about 0.9 million triangles in a dense district | Two maps, each drawn again only when its ground, the sun or the casters change, and at most 8 and 4 times a second | `SunCascade`, `src/lib/geo/sun-cascade.ts` |
| The city around the model went to the card as the builders wrote it: 40 to 88 bytes a corner, three corners a triangle, nothing shared between them | Equal corners welded, normals and colours in 8 bits, one piece a mesh as before. A layer over the budget goes in cells of 400 m, or 200 where one is full, so its far ones can be left out: positions in 16 bits on one lattice for the whole mesh (3 to 12 mm, so neighbours still meet), and what is laid in order without depth (asphalt, paint, kerbs) cut at the border, not shared out, so the paint stays on top. Done in a worker; if it fails, or there is none, the mesh is packed in slices or stays as built | `geometry-pack.ts`, `city-batches.ts` |
| Every tree, lamp and signal of the district was drawn at full shape when one of them was in view, and again in the shadow maps | Squares of about three hundred copies. Each is culled alone, and takes a plainer crown only when the outlines differ by less than a pixel, by projected size | `city-levels.ts` |
| The engine sized its GPU budget from screen pixels: ~590 MB on an iPhone, ~415 MB on a 1080p PC | A budget per device (table below) | `engine-budget.ts` |
| The engine polled its workers about every 100 ms for ever | Slowed down while nothing moves | `viewer.ts` |
| After a lost WebGL context the engine built a second renderer, and its tiles had no data left to upload | One renderer; each model is built again in place from the engine's worker, with the same id, camera, hidden elements and colours. If that fails it loads from the cache. A second loss within 5 minutes asks for less memory and pixels, a third stops with a message | `context-loss.ts`, `model-rebuild.ts`, `viewer.ts` |
| One exception while drawing stopped the engine's loop for good: a frozen view | The frame is skipped and the loop goes on | `viewer.ts` |
| A tab killed with a model open reopened it the same way, for ever | See "When the tab dies" | `load-crash-guard.ts` |
| A file the device cannot hold took the page with it | Asked before converting; "Try anyway" goes ahead. A model already in the cache is not converted and opens at any size | `device-profile.ts`, `ifc-source.ts` |
| Automatic validation parses the file again right after the load, as costly as the conversion | A heavy file on a constrained device waits for the Validate button | `App.tsx` |

| Device | GPU | Geometry cache per worker | Engine workers |
| --- | --- | --- | --- |
| After a load that ended the tab | 160 MB | 64 MB | 2 |
| iPhone, iPad | 256 MB | 96 MB | 2 |
| Other constrained device | 256–384 MB | 128 MB | 2 |
| Desktop, memory unknown (Safari, Firefox) | 700 MB | 300 MB | cores − 3, 2 to 8 |
| Desktop under 16 GB | 1000 MB | 600 MB | same |
| Desktop with 16 GB or more | 1500 MB | 800 MB | same |

The budgets are our choice from the limits above, not values measured on each device.

Captures and recordings do not use the reduced resolution, and a recording keeps one size.

## When the tab dies

iOS ends a tab that uses too much memory without telling the page, and Safari loads it
again. The page leaves a note in `sessionStorage` while a model is open and removes it when
it is left, hidden or emptied, so finding the note at the start means the tab died:

1. **Once:** light mode for the rest of the tab's life. Smallest budget, density up to 1.25,
   size limits halved, no spatial tree for a heavy file. A message says so.
2. **Again, before a load has lasted 15 s:** links and demos no longer open by themselves.
   The model waits for "Try anyway", and an embedding page gets `model-error`. A file the
   user picks is always tried.

On other devices the note goes after 15 s on screen; on constrained ones it stays while a
model is open, because moving around can also be the last straw.

Size limits when a file must be converted on a constrained device (halved in light mode):
warning from 60 MB, question from 120 MB.

## A heavy model and the map

One card, two tenants. The model has the first call on it; the map takes what is left
(`src/lib/geo/map-with-model*.ts`, run by `ModelAndMap`).

**One budget.** Every 1.5 s the map looks at the device, at what the open models hold on the
card (or will, from the size of their files) and at the signs of short memory, and takes one
of four levels. It gets lighter at once and richer only after 6 s with room to spare and the
camera still, so a figure that wavers does not build the city twice.

| Level | District | Extra blocks | Triangles | Far city | Tile cache | Far shadow map | Told in the panel |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | 1400 m | 2 | 100 % | 100 % | 100 % | full | no |
| 1 | 1400 m | 1 | 80 % | 70 % | 60 % | half the side | no: nobody sees it |
| 2 | 900 m | 0 | 55 % | 45 % | 45 % | half | yes |
| 3 | 600 m | 0 | 30 % | 25 % | 30 % | half | yes |

The map is never switched off for the model. "Load anyway" in the panel lifts the limits.
Several files share one engine budget: the engine counts it in each worker and there is a
worker per model, so three files of a federation could each take the whole (`engineShare`).

**One queue.** The first build of the district waits for the model's tiles to stop arriving
(6 s at most). After that, while tiles arrive, a file is converted or a heavy model turns, the
city rests between its 12 ms slices. It never stops. The shadow maps draw the model again too:
beside a heavy one they wait up to 340 ms while the camera moves.

**What is not seen.** Inside a model's box and while moving, the model's opaque tiles are drawn
alone in a 128×72 picture that sees a third wider than the screen. If every sample of it is
covered twice running, the city is left out until something opens. Glass, sections and hidden
elements count as openings. At rest everything is drawn.

**The plan of a long model.** The plan of a model several kilometres long has thousands of
corners. Every tree and every corner of the city was tested against all of them, on the main
thread. `ringTester` (pond-carve.ts) files the edges by height and reads only those at the
point's own; the answer is the same. One 181 MB file with the profiler on, one run each, on a
busy machine: longest block while the map came up 19.0 s before (load 17 at the start) and
4.4 s after (load 20), blocked in all 65.7 s and 15.3 s. The polygon test was 14 to 16 s of each of the
three longest blocks before and is in none of the five longest after. `--cpu` in the bench names
the functions that hold the thread.

**When it goes wrong.** After a lost context the models are built again first and then the city,
one level lighter each time. An allocation refused by the page or by the card, or a heap over
70 %, costs a level or two. With a heavy model open the note that the map was on stays (not in
a hidden tab), so a page that died comes back with the model alone and a button to show the map.

`?mapshare=0` turns all of this off; `?mapshare=no-budget`, `no-pace`, `no-seen` and `no-strip`
(joined with commas) turn off one part each. `__geoSystem.getShareStats()` shows the state.
`scripts/geo/heavy-map-bench.mjs` measures a file with the map on and off.

## Measured

Memory of the page's process, built site, WebKit engine (Playwright 27.2, Linux) with an
iPhone profile. This build draws in software, so the iPhone's own figures will differ:

| File, not in the cache | Before | Peak while converting | Peak while validating | At rest |
| --- | --- | --- | --- | --- |
| Hotel Vela, 5 MB | 436–485 MB | 0.9–1.2 GB | 1.04 GB | about 0.8 GB |
| Cras, 66 MB | 418 MB | 1.31 GB | 1.26–1.35 GB | 0.8 GB |


22 December 2026, Linux, Intel integrated GPU, headless Chrome, on a machine busy with
other work (load 26 to 57 on 16 threads). Before = `?governor=0`. 1440×900 at density 2,
two runs in opposite order.

| | Hotel Vela (5 MB) | Cras (66 MB) |
| --- | --- | --- |
| Draws per second, nothing moving | 34 and 15 → 1.8 and 1 | 14 and 10 → 3 and 2.5 |
| fps while turning, second half | 35 → 59, and 12 → 33 | 15 → 28, but 17 → 13 in the other order |

The large model's frame rate is **not settled**: the two runs disagree. The GPU time per
frame is steadier (timer query, 1920×1080):

| Density | Cras | Hotel Vela |
| --- | --- | --- |
| 2 | 19.4 ms | 11.4 ms |
| 1.4 | 7.3 ms | 3.3 ms |
| 1 | 5.5 ms | 1.8 ms |

With a large model the CPU also limits the frame, and fewer pixels do not help there.

These figures are quoted in the article `fast-ifc-viewer-browser-performance`
(`src/lib/blog-performance-en.ts` and nine translations): update both together.

The city around the model, 25 December 2026, counted offline from saved OpenStreetMap
data with `scripts/geo/scene-weight.mjs` (made-up relief; without the basemap, the relief's
own mesh, the parked cars or the far city). Buffers, and what is inside the view from 95 m:

| District | Buffers | Triangles | Draws |
| --- | --- | --- | --- |
| Barcelona, Gràcia | 98 → 35 MB | 1.09 → 0.86 M | 36 → 40 |
| Barcelona, Trinitat | 107 → 52 MB | 1.40 → 1.26 M | 46 → 47 |
| Bangkok, Siam | 96 → 45 MB | 1.06 → 1.01 M | 36 → 37 |
| Tokyo, Shibuya | 121 → 56 MB | 1.27 → 1.26 M | 46 → 49 |
| Tokyo, Shinjuku | 176 → 80 MB | 1.64 → 1.31 M | 47 → 50 |
| Soldeu | 32 → 21 MB | 1.34 → 1.15 M | 19 → 30 |

In the browser, everything counted (far city, relief, basemap): 145 → 77 MB over the Eixample
and 128 → 72 MB over Siam.

**Fewer triangles was not faster.** Cut in cells of 100 to 400 m, the same districts drew a
third to two thirds of the triangles, and a turn over Shinjuku was slower (RTX 5060, headed,
no frame limit, 1280x720, two turns of 8 s a run, load of the machine in brackets):

| | As built | In cells | One piece |
| --- | --- | --- | --- |
| Cells of 100 to 400 m (27-37) | 41, 44 fps | 23, 22 and 28, 33 fps | |
| Cells of 200 to 400 m (15-21) | 64, 75 fps | 50, 48 fps | |
| One piece, busy machine (36-37) | 21, 19 fps | | 19, 24 fps |
| One piece, quieter (12-13) | 64, 52 fps | | 66, 58 fps |

Every cell is a draw, and the page runs out of those first. So a mesh stays in one piece, and
only a layer that does not fit the budget is cut in cells, to leave out its far ones.

## Checking it

- `?governor=0` turns off the frame gate and the changing resolution, to compare.
- `?pack=0` sends the city's layers to the card as they were built, `?pack=cells` cuts them all, and `?levels=0` keeps
  trees and street furniture in one piece at full shape, to compare.
- `node scripts/geo/scene-weight.mjs --osm <dir> --boxes gracia [--pack] [--cells]` weighs a saved
  district offline, mesh by mesh: triangles, bytes and what each corner carries.
- `?lite=1` / `?lite=0` force the constrained profile on or off.
- In development, `__ifcGovernor()` in the console shows the current state.
- `engine-budget.test.ts` fails if a fragments update moves the internals we wrap.

## Limits

- Tested in the WebKit and Firefox engines on Linux, not on a real iPhone: there is no Apple
  GPU and no iOS memory limit here. The crash loop was tested by killing the page's process
  in Chrome and starting a new one with the same `sessionStorage`.
- After a lost context, if a model cannot be rebuilt in place it loads from the cache instead, and then elements hidden or coloured by hand do not come back.
- The original IFC stays in memory while its model is open (`modelRegistry`), because
  validation, export and comparison read it synchronously. Keeping it as a `Blob` would
  free that memory; it is the next step with most to gain on phones.
- Converting an IFC needs far more memory than showing it. On phones, a file already in
  the cache or converted beforehand is much safer.
- WebGPU: not yet. In three.js r184 its renderer is
  [experimental](https://raw.githubusercontent.com/mrdoob/three.js/r184/manual/en/webgpurenderer.html)
  and does not run our custom shaders or post-processing.
