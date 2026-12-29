# Covers and clips

> Status: being built on `feat/living-covers`, **off** (`?round=1`, like La Ronda). With the switch off nothing here runs.

**Promise.** Before opening something, you see what it is. Before pressing something, you see what it does, with your own model when there is one.

## Rules that decide every doubt

1. A cover shows what is in the file. Nothing is drawn that is not there, and what was cut or left out is said in the text of the picture (`alt`).
2. What a function shows with your data comes from your data. No clashes worked out: no picture of a clash. Then the example is shown and it says "Example".
3. The name is always next to the cover. The cover helps; it does not replace.
4. The page never waits for a cover, and nothing leaves the browser.
5. A cover is derived data: it can be made again. It is not in any copy.

## Pieces

| File | What |
|---|---|
| `src/lib/covers/camera.ts` | Pure. What to frame, the directions worth trying, where the camera goes |
| `src/lib/covers/measure.ts` | Pure. How good a small trial picture is; which one wins |
| `src/lib/covers/motion.ts` | Pure. The arc of a clip |
| `src/lib/covers/keys.ts`, `plan.ts` | Pure. The key of each picture; who gets a clip, a photo or nothing |
| `src/lib/covers/read.ts` | One IFC → triangles with colours, by element (web-ifc) |
| `src/lib/covers/studio.ts` | The set: light, shadow, paper, edges (three.js) |
| `src/lib/covers/pin.ts` | The point of a photo on a plan |
| `src/lib/covers/stage.ts` | The models of a picture, each one in its place, and who is who in them. Worked out once for all the pictures of the same files |
| `src/lib/covers/shoot.ts` | From a job to a photo and a clip of a whole: frames, tries, cuts, lights |
| `src/lib/covers/detail.ts` | The picture of one thing (`job.close`): an element, an issue, a clash |
| `src/workers/cover-read.worker.ts` | Reads one IFC and is closed after it: its memory goes with it |
| `src/workers/cover.worker.ts` | Holds the triangles and draws, out of the page's thread |
| `src/lib/covers/recipes.ts` | From "the changes of this version" to files, elements and colours. Nothing worked out, no recipe |
| `src/lib/covers/store.ts`, `queue.ts` | What is kept, and the order |
| `src/lib/covers/covers.ts` | The service: a screen watches a cover and is told when there is one |
| `src/lib/covers/one.ts` | **The door.** `pictureOf(of, { theme, signal })` → its picture and what is seen in it, or why there is none |
| `src/components/covers/say.ts` | `altOf`, `whyOf`: either answer, in one sentence, in ten languages |
| `scripts/covers/exam.mjs`, `exam-models.mjs` | The exam: some sixty hard cases, their pictures and their marks |
| `src/components/covers/Cover.tsx` | `<Cover of={{ kind: 'project', project }} size="sm|md|lg" turns otherwise={…} />`. Put `data-cover-card` on the row and its clip plays with all of it |
| `src/components/covers/ViewPicker.tsx` | The view that a person chooses |
| `src/components/covers/WhatItDoes.tsx`, `Hint.tsx`, `ToolRow.tsx` | What a function does: a card, a card next to a button, a line of the menu of a phone |
| `src/components/covers/functions.ts` | Which sentence, which example, and what can be shown of a project |

**Why not the hidden viewer.** A hidden frame of the same site shares the thread of the page: opening a model in it stops the page. A worker with its own canvas does not, needs a third of the memory, and draws with the tab hidden. The hidden viewer (`cde/render-frame.ts`) stays for the Files of browsers without a canvas in a worker, and for everybody with the switch off.

## What is kept, and under which key

IndexedDB `ifc-covers`, apart from everything else. Three stores:

- `pictures`: `key → { image, row?, clip?, w, h, about, owners, at }`
- `views`: `subject → { azimuth, up, near }`: the view a person chose. Directions and not a place, so it also serves for the next version, bigger or somewhere else. It is the person's: only they, or deleting the thing, take it away.
- `prints`: `file id → SHA-256`, for files of Files that do not say theirs.

`key = version | kind | SHA-256 of each file, in order | focus | theme | view`

- The same file twice is one picture. A new version of the file is another key.
- `focus`: the elements painted (a short hash of their ids and colours). `view`: the one a person chose, if any.
- `owners`: the projects and files that use it. Deleting a project or a file takes its name off; without owners the picture goes.
- Over 200 MB, the ones used longest ago go. `COVER_LOOK` goes up when the drawing changes, and the old ones are made again.

## How the camera is chosen

1. **What to frame.** Boxes of the elements, weighted by their surface. What is far from the rest (a lost object a kilometre away) is left out of the frame, and so is terrain when there is a building on it.
2. **What it is.** Tower, block, long and low, line (road, bridge), services, ground, buried. Each one has its heights and its margins.
3. **Where from.** Twelve directions, three quarters, never straight at a wall, at the height of its kind. Each one is drawn at 128 px with one colour per element and measured: how much it fills, how many elements are seen, how many edges, whether something covers what is asked for. The light goes with the camera: always from one side.
4. **How far.** 40 mm lens (33° of height), level horizon. The corners themselves, projected, are put in the middle with air around: not the sphere, which leaves half the picture empty.
5. **Buried.** Ground or slab over the most of it: it is cut with an upright plane along its longest side, and the cut is filled.
6. **One thing.** See below.
7. **On its street.** When a storey says it is at the height of the street and there is a basement under it, the paper is the street, and what is under it is under it. Not when something that was asked for is down there, nor in a cut or a storey.
8. **The light of its project.** Four hours of the day, one for each project by its id (`hourOf`), always the same: the paper and the height of the sun change, and the colours of the file hardly at all. What is painted never changes. Without a project (`kind: 'file'`), the light of always.
9. **At the size of a stamp** the building is framed nearer and its lines are firmer.
10. **A project without a model**: its last photo; without any, the first page of its last document; without anything, its letters on a quiet tone that comes from its name (`Sign.tsx`).

## The picture of one thing

It answers three questions in one look: which piece it is, where it is, what is wrong with it. `detail.ts`.

**One that stands in front of another** (`job.front`): a column and a door, a beam and a window, a pipe and a stair. What is looked at is the one that cannot be used, whole, from the side of who wants to use it and at the height of the eyes. Where the two solids touch says nothing to anybody. Two people who are not technical read the first ones, and three things were changed by what they said:
- **Beside it now** (the version where it is solved): from its front, so that the room between them is seen.
- **A stair**: from the foot of the flight that is left without headroom, which may be the one under the one that is crossed; that flight is painted with it, because it is the same stair to anybody.
- **The little building** looks from the side of the street on which the thing is, and not from the side of the camera: through the building, what is at street level looked like the floor above. Its floor has a tone of its own.

**Three ways to show it.** Each one is tried small, from many sides, and measured:

| | What is seen | When |
|---|---|---|
| `outside` | Nothing taken away | At least 55 % of it is seen from there |
| `cut` | Its floor, open at the height that suits it: low things with the walls at the height of a table, tall ones just over their top, a slab at its own face | Outside it is not seen well |
| `through` | The building whole, and the piece seen through it | The other two fail, or the pieces are scattered |

**The second look.** The finished picture is marked from 0 to 10 (`judge`): how big it is in a row of a list, whether something covers it, whether it leaves the frame, whether its colour is told from what is around it (also by who does not tell red from green), whether the place is known. Under 3.5 the next way is tried, and the best one stays. If nothing of it can be seen there is no picture, and a reason.

- **What stands in the way** and is still there is taken out, 14 elements at the most, and never what holds the piece: the wall of a door, the floor of a drain. It is said in the text of the picture.
- **The little building.** In the corner that covers least: the whole building from the same side, with a circle where it is. It is part of the image, without words. Not in the picture of a row (`row`, 216 × 135), that is nearer and has a thicker line.
- **Its line.** Dark on light and white on dark, around all that is asked for: the colour is never the only thing that tells it.
- **A clash.** The frame is the point where they meet, with a circle on it, one side in amber and one in blue. A slab that would paint the whole picture is a paler blue.
- **Moved, or gone** (`before` in `kind: 'element'`). Blue where it is, and in pale translucent blue where it was; gone, in translucent red. An element that is not in this version is looked for in the one before by itself.
- **Many.** The whole building, each one in its place and seen through what covers it. A circle around the ones that would not be found, up to twelve.
- **Rooms** are air: drawn only when they are asked for, translucent, with their walls low. An assembly is its parts. A floor with almost nothing on it is shown from a side, in blue.
- **Under the floor**: the floor stays, and it is seen through it. The text says so.

**Why there is none**: `no-shape` (the file has it, without a shape), `gone` (this version does not have it), `heavy`, `unseen`, `failed`, `no-file`. `whyOf` says it in one line, in the tile and in the label of the small ones.

**The exam.** `node scripts/covers/exam.mjs --base <dev server> --out <folder> --tag <name> [--models models.json] [--only a,b]`, and `--sheet before,after` puts two runs side by side. The fabricated models are in `exam-models.mjs`; the real ones are given by path and never go into the repository. **Run it before and after touching the drawing, and look at the pictures**: a high mark is not a good picture, it is one without a known fault.

## One colour for each thing that happened

The same in the 3D of the comparison, in the page of a version, in the pictures, in the PDF and in the BCF. It is written once, in `src/lib/compare/revision-view.ts` (`GROUP_COLOUR`, `GROUP_ICON`); the pictures take it from there (`CHANGED` in `recipes.ts`) and the 3D of a version too (`changeInk` in `round/viewer/scene.ts`, a little lighter over the dark).

| What happened | Colour | Sign | How it is drawn |
|---|---|---|---|
| Added | green `#2E9E5B` | + | solid |
| Removed | red `#D64545` | − | always seen through: it is not there any more |
| Moved | blue `#2F6FDE` | → | solid where it is, pale where it was |
| Another shape or type | orange `#E08A1E` | ◇ | solid |
| Its data | violet `#8B5CF6` | ≡ | solid |

- **The colour is never alone.** Who does not tell red from green sees Added and Removed as almost the same, and Moved close to Its data. So every list has the sign and the word, the 3D of a version says them over it, and a cover with several colours says which is which, in words under it (`says`) or in its text.
- **Versions side by side** (`side`): all are seen from the same place, chosen with all of them. With `marks`, what each one has different from the first of the list is painted with these colours, and the picture says how many of each are in it (`about.marks`). Rooms and what only changes its data are not painted.
- **What is not a change has other colours.** What fails a rule or has a problem: red-orange, solid (`INK.bad`, `FAILS_COLOUR`); it is never drawn next to a change. The two sides of a clash: amber and blue (`INK.a`, `INK.b`). A photo: orange (`INK.pin`).
- An element that is looked at in a version that changed it has the colour of that change.
- Another colour means a higher `COVER_LOOK`, and the example clip of `compare` made again (`node scripts/covers/examples.mjs <dev server> compare`).

## The clip

4.8 s, no sound, 640 × 400, 25 frames a second. An arc of 36° and back, on a cosine: it starts still, ends still, and the last frame is the first. The photo is its first frame, so nothing jumps when it starts. Under 300 KB for the examples, 700 KB at most for the rest; bigger, it is encoded again with less and, if not, there is only the photo.

It plays with the pointer over it or the keyboard on it, one at a time in the whole page; on a phone, the one in the middle. With "reduce motion", never.

## When and in which order

One at a time, with the page at rest. A clip that nobody asked for gives its place to a photo and is made after it. First what a person points at, then the big cover of the page if it is under 20 MB, then what is on the screen, the smallest files first, then the clips. A file stays read (420 MB of triangles at the most, 120 on a small machine), so its version, its elements and its project are one reading. While files are being checked or compared, nothing over 20 MB is read. What leaves the screen before its turn is taken out. With a viewer open, nothing is made: the graphics card is the person's.

| | Photo | Clip |
|---|---|---|
| Up to 60 MB, 8 GB of memory or more | yes | yes |
| Up to 150 MB | yes | yes, after all the photos |
| Device with 4 GB or less | yes, up to 40 MB | no |
| Bigger | the one of the viewer, when the person opens it from Files | no |
| No hardware canvas in the worker | yes, up to 40 MB | no |

Of a project, its files are read one by one and the worker keeps only triangles: 6 million corners each one, 900 MB in all. Of a project that is over 150 MB, some files stay out: services first, the biggest first. Their names are said in the text of the picture.

**When something breaks.** If the worker dies or the graphics card is taken away, it is tried once more with everything new. A file that cannot be read is not tried again in this visit. Without an answer it is left: a reading after 45 s and 1.5 s for each MB (4 minutes at the most), a photo after one minute. The others go on.

Without a cover there is a tile: type, discipline and what is known. Never an empty box.

## The functions, and their clip

Real = with your data. If not, the example, made with this same program by `scripts/covers/examples.mjs` from the corner building of the example (`scripts/example/building.mjs`): one of its own for each function.

| Function | Real, when | What is seen |
|---|---|---|
| Compare versions | there is a round | your model with what is new, gone and changed in colour |
| Check rules | a version has problems of elements | the elements that fail one rule: the one with the fewest, because everything in red shows nothing |
| Clashes | a search found some | the two pieces that cross |
| Issues | an issue points to an element | that element |
| Photos on the plan | there is a model | your storey cut from above, with a pin where each photo was taken. With no photo yet, one pin in a clear place: it says what the function does, and the text does not say that there is a photo |
| Client page | there is a project | your cover on a page |
| Projects, Files, Scenes, Tasks, Value report… | there is a model | the project |

A tool that is not finished is not announced here either (`NOT_YET`, `SAMPLE_ONLY`).
