# La Ronda: working state

## NEWEST ORDERS (Joel, 25 Dec, 22:05 to 22:25). They go first, then the promises of the price below
1. **Rule templates much better.** Joel: "que puedas integrar reglas que realmente sean útiles o que consuman de reglas subidas por páginas del gobierno o instituciones, que puedan pillar las reglas de licitaciones o tener plantillas muy cercanas a las que piden en licitaciones… también aplica para BCF e IDS". Two agents look for what is published, with its licence: `ronda-avances/reglas-oficiales/{sur,norte}`. Then: a catalogue of official rules (each with its source, version and licence), templates close to real tenders, bring your own from an address or an Excel, and rules for BCF. Only an open licence is copied; the rest is linked. Never say that a template makes somebody win or comply.
2. **Comparing much easier.** Whoever is looking at their IFC compares it with one version, or with several, without losing their settings: they drop the other file, choose one that is already in their workspace, or ask a colleague of the team to upload a version.
3. **Previews and covers, made by themselves.** Of projects, files, versions, elements and of what each feature does: cinematic pictures and short clips, with a good camera, and with the person's own model where it can be. A clip first, a picture where a clip is not possible.
4. **Orders of 25 Dec, about 23:15** (the words and the split: `ronda-avances/encargos/ENCARGO-25-DIC-NOCHE.md`), after closing 1 to 3 and before the rest of the queue: F the "Open IFC" button of the site also offers, to who has signed in, the models of the workspace, their version and their scenes; G scenes kept as templates (map, layers, what is seen, camera, inside another place such as a station platform, moving assets), one press away; I clean pages, one main thing on each, less text, better written; H help in its place (what it is, how to set it, what value is expected); J the person fields propose who usually takes that kind of task, and say why.
   Also, about 23:20: K team work with what GitHub already solved, in the words of a building site (a version that arrives has a description, a kind, draft / ready / accepted / returned / closed, a reviewer, threads that are resolved, the issues it fixes; issues in a list, a board or a Gantt); L a manager who knows nothing of BIM understands it in two minutes (new examiner: Carmen). Order: I with L, then K, J inside K, H; F and G in parallel.

**Done on 25 Dec, 22:30: the nine fixes are in main** (`7c29e15b6`, PR #1059). Not published: that is asked apart. Next in the branches: bring that main in, from the lowest up, and use `defaultUnresolvedAxes` in `round-clash.worker.ts` and `evidence-plan.worker.ts`.

**Where the new work is**
| Branch | Worktree | State |
|---|---|---|
| `feat/promises` (on `-9`, not pushed) | `-promesas`, 3497 and 3499 (second person) | P1 upload link, P2 people and shared projects, P5 client page: done and seen on screen. Types clean |
| `feat/promises` of ifc-cloud-api (private, not pushed) | `ifc-cloud-api-promesas`, 8791; Postgres 54330, storage 8334 | Its server |
| `feat/iphone-photos` (on `-9`, not pushed) | `-iphone` | HEIC photos. Read by me, types clean; its tests are being repeated in parts |

## ORDER OF 25 DEC, ABOUT 20:00
Joel's words: "haz todas estas cosas subir por un enlace, invitar a 5 personas, historial en línea, 150 archivos pesados al mes, páginas de cliente…) quiero cumplir con estas cosas hazlas tambien anotalas en la lista de cosas para hacer".

**Build what the price page promises for the 149 euros.** It is a yes to build them. It is not a yes to publish, migrate the real database, deploy the server, take payments, send mail or spend: each of those still waits for Joel.

| # | Promise | State |
|---|---|---|
| P1 | One link per project where subcontractors upload, and each file is checked before it arrives | Works from end to end on this computer. Left: big files, cut network, other languages on screen |
| P2 | Five people of the company, invited with a role, on the same projects | Works. Left to see: taking somebody out, the role of only looking |
| P3 | The history of each delivery kept online, with the fingerprint of the file | Comes with P1 and P2. The list of deliveries stops at 500 |
| P4 | 150 heavy files a month (the server says 100 today, and `cf-jobs` does not know the plan) | Next: `cf-jobs` has to know the company and count the month |
| P5 | A page for each client, with the company's logo and colours, that the client can open | Works: publish, link, password, how many times it was opened, withdraw |
| P6 | The rest that is promised and is not there: requirements checked on every file that arrives, storage online, the reason and the fix going back with a rejection, a password on the client's link | Next |

**What was found (25 Dec, 20:12, read from the code; the full report is `ronda-avances/examenes/promesas-que-falta.md`)** and the order: P1 (the chain works on this computer; missing: the project's IDS is never checked, the reason of a rejection does not go back, one link per project and not per supplier, the company cannot download the file, a sentence that promises a mail nobody sends) -> P3 for what arrives by the link -> P5 (publish a snapshot of the page and open it) -> P2 invitations, then shared projects (table of rows with a revision, `join3` field by field, never the IFC) -> P4 (`cf-jobs` asks the API for the company's plan and counts 150 a month; `PRO_IFC_MAX_MB` stays at 150; `DAILY_JOB_CAP` 30 is for everybody together and must go up; the chat "Menu y login" gave all of this to us).
**Roles stay in our own database, not in Clerk**: its own roles cost 100 dollars a month; with admin and member only it is free up to 100 companies of 20 people.

Joel's decisions about price, trials and servers are kept out of this public file: `ronda-avances/ESTADO-COMPLETO.md`, on Joel's computer.

## TONIGHT (Joel, 24 Dec, about 22:20, before going to sleep). It rules over what is below
Joel's words, in short: go on alone all night, as last night; keep improving the workspace until its features are mature and polished; close the ones that can be closed; the goal is that companies pay the 149 euros (per company, all its projects).

What it changes (decided by me, with the reason): **closing and polishing goes before starting**. A company pays for what works every week, not for ten things half done.
1. Faults of the exams of steps 2 to 4 on `feat/site-evidence-3`, then a new exam by somebody new.
2. Close step 5 (small station, night report) on `feat/site-evidence-4`.
3. **"Would I pay?" round**: somebody new, with a real job, goes from the first drop to the second week with the whole workspace, and says what stops them from paying. What stops them is fixed, most serious first. Repeat until nothing important is left.
4. Only then steps 6 to 10, and the rest of the queue in its order.

The limits are the same: no merge to main, publishing, migration, spending, payments or mail.

## WHERE IT IS (25 Dec, 19:15)
main `91bde2c94` (PR #1052, Niseko, Shanghai and the map freeze) was brought into every branch from the lowest up. **The top is `feat/site-evidence-9`, and this file is newest there.** **Look for a later main before anything is merged.** One type check or build at a time on the whole computer, through `/tmp/ifc-tsc.lock`.

| Branch (draft PR) | Worktree | State |
|---|---|---|
| `feat/version-round` (#999) | `-ronda` | Batch 2, closed |
| `feat/site-evidence` (#1021), `-2` (#1029) | none | OBRA-1 and OBRA-2, closed without passing |
| `feat/site-evidence-3` (#1030) | `-ronda-obra` | Steps 1 to 4. Seventh exam (`walk7`): **2**,4,3,3,3,3,3. All its faults fixed (`ronda-avances/examenes/pasos-2-a-4-septimo.md`). **The eighth is being done** (`walk8`) |
| `feat/site-evidence-4` (#1034) | `-ronda-lugares` | Step 5, the station. Ninth exam (`salma9`): **2,4**,3,3,4,2,3. Its faults fixed in `-8` (`paso-5-estacion-noveno.md`). **The tenth is due** |
| `feat/site-evidence-5` (#1036) | `-ronda-mapa` | Pass a project whole, Team, account pages |
| `feat/workspace-door` (#1039) | `-ronda-puerta` | The door of who pays, the value report |
| `feat/site-evidence-6` (#1041) | `-ronda-pasos` | Step 6: 360 video, two dates, a file for the client |
| `feat/site-evidence-7` (#1048) | `-ronda-huecos` | Step 7: holes in walls, what a room holds, columns of two models |
| `feat/site-evidence-8` (#1050) | `-ronda-eje`, 3493 (mine) | Step 8, points 1 to 4 and an axis drawn by hand. First exam (`berta8`, a bridge inspector): **2,2**,2,1,3,3,2. Its serious faults fixed (`paso-8-puente.md`). **The second is due** |
| **`feat/site-evidence-9`** | `-ronda-escaneo`, 3495 (mine) | **The top.** Step 9, begun: a scan is a sheet that places itself, and its list of what is built where the plan says. Left: two scans of two dates, keep the cut, E57 and a big LAZ, no model, phone |
| `fix/pricing-says-what-works` (#1035), `fix/support-really-sends` (#1037) | `-precios`, none | Wait for Joel |

- **After the first exam of the bridge, and the reason of each** (`feat/site-evidence-8`):
  - What was written of a piece stays in every report until somebody marks it as solved (`inspection.ts`; `Said` `settled`, kept on its photos): a crack does not close because nobody went, nor because of a photo without a word.
  - Seen from above, the smallest thing under the finger wins and the rest can be chosen (`under.ts` `allUnder`); things are found by name, kind and part (`Find.tsx`).
  - The link of a photo to a piece keeps its name and its place along the axis (`Link.name`, `Link.along`): the model may move it or lose it.
  - While the models are read the report waits, and says it. A half-written note survives a reload; one written over another's is said.
- **After the ninth exam of the station:** on rows of columns that repeat, one row of difference is enough to say that a plan is one bay aside, and if two places are as good it says so (`place.ts` `betterPlace`: with the real files 96 corners against 72, and the old rule asked for half as many again); of three points the drawing says which is wrong (`oddOfThree`); PNG plans open (`latin1` is Windows-1252 in a browser); who writes after the signature is named (`report.ts` `wroteAfter`); a night is not compared with itself (`again.ts` `sameRound`).
- **After the eighth exam of the station, and the reason of each:**
  - A report is signed by who wrote it (`report.ts` `signedBy`: a name somebody gave, or the authors of the text), never by who is at the computer.
  - Where a picture looks is not taken from a place that is only supposed (`route.ts` `aimError`, `WalkPage` `placeFirst`): the place first. When the place changes afterwards, the direction is asked again.
  - No network: `index.html` does not reload when a file of the app does not arrive, and no part of the workspace uses the plain `lazy` (a test looks for it).
  - An SVG gives its lines too (`svg-lines.ts`, read as text, never put in the page), so a plan one bay to the side is said. With a scan nothing can be compared, and that is said.
  - The second night: `same-walk.ts` lays both walks side by side and takes one to the picture of each stair; a person says yes. One picture alone is mistaken (5 of 24); in order, none.
  - Left on purpose: a site person still sees clashes and the score first.
- **After the seventh exam of several models:** an issue made in the review says its cause (`review/say.ts` `behindIt`); walls forget what was measured with other places; notices are one line while deciding; holes are told layer by layer.

- Marks: truth, loses nothing, understood, few steps, fast, care, sober. Exams in `ronda-avances/examenes/`, each with what was done about every fault.
- **"Would I pay?"**: Ivan 2,3,3,3,2,3,2; Elena 2,2,3,4,3,3,2; Tomas 3,3,3,2,3,3,3. All of them, and Salma, stop at the same: five people at once on one project. It needs a server and Joel's yes.
- **Fixed after the sixth exam of several models, and the reason of each:**
  - Who moved is told by the majority (`evidence/seats.ts` `Seat.left`): when two of three move together, the one that stayed is the one out of its place. The word of who looked does not outlive a move.
  - Clashes since a version are the same whoever arrived first (`decide/itself.ts`), and are not told of a model that is out of its place (`round-clash/place.ts` `outWith`).
  - A model that turned whole is one sentence (`round/turn.ts`): 928 changes were 2. Known limit: open meshes, whose volume cannot be measured, still show a change.
  - Taking a placement back says again what is out of place; a move by hand in the viewer is not somebody's word.
  - A model put in its place, or taken back, is searched again by itself (`clash/alone.ts` `searchPlaced`), only where somebody had looked before.
  - Directions are said on the plan in both pages (`useRoundText.ts`): "east" was the axis of the file.
  - No hours saved are told where nobody counted them.
- **Noted and not done:** a project saved from the viewer with the camera inside the building opens black; a hole redrawn in place counts +1/-1; "in line" with a model moved 5 m; the full copy does not say how much belongs to deleted projects; walk ends (believed to 4.5 m); the sharpest frame between keys; the score does not see clashes; one renamed storey counts as 11 changes; decisions come before photos for somebody who only looks after photos.
- With `node_modules` as a link to another folder, one of `menu-home` falls with "Denied ID … pdf.worker": it is of the folder, not of the code.
- The speed test of `decide/review` (under 200 ms) falls with the computer loaded, and passes alone. Repeat it alone before believing it.
- **Test browsers go on the graphics card**: `bash $S/gb.sh <port> <profile>` (Vulkan, RTX). The examiners of 11:20 still use the processor.
- Tests that fall only by their five seconds with the computer loaded are of `main`: repeat them alone with `--testTimeout=60000`.
- Drafts for selling, for Joel, out of the repository: `ronda-avances/venta/`.
- **Seen on screen on 25 Dec, 15:20:** a model placed from the page of the project was not searched again and the page heard nothing of it (only the page of the photos did it). Fixed in `feat/site-evidence-3` (`AskedLines.tsx`, `reads.ts` `ANY_PLACE`, `alone.ts`: a first search under way is looked at when it ends). Not pushed yet.
- Tests of 25 Dec, 17:55: workspace 2,529 in `-ronda-pasos`, all; long ones 642 (one falls only by its 200 ms with the computer loaded, and passes alone). Not run since main #1052 came in.
- **Copies:** 3478 (Joel) and 3481 (examiners) serve `$S/paso16` (17:45).
- **Examiners of paso16** (rules `REVIEWER8.md`, reports `$S/rev-final/<name>.md`): `berta8` (bridges, browser 3486), `salma9` (station, 3484), `walk8` (several models, 3485). Look with ListAgents before starting them.
- **After the seventh exam of the station, and the reason of each** (branches `-3`, `-4`, `-6`, brought up):
  - Three points of a plan: each one is measured with the others left alone (`place.ts` `layPairs`), so a wrong one says its metres instead of hiding in the fit.
  - What is put right on one level does not move another; a stair with no picture marked takes metres and adds margin (`route.ts`).
  - A picture put to look as one that was only supposed is supposed too (`Route.alike`).
  - "I do not know" and "Leave it so" are kept (`Route.left`), and begin anew only when the way is drawn again.
  - Today says the last visit and what is out of service (`site/SiteToday.tsx`), before the rest when the last thing that came in was from the site.
  - Two days side by side on a wide screen, with the plan under them.
- **Parameters of the address:** a new one goes in `APP_PARAMS` (`cf-pages/not-found.mjs`) or in `ELSEWHERE` (`scripts/seo/pages-routes.test.ts`). `$S/params.py` lists what is missing. `levels`, `openness` and `mapshare` are of the city chat, which fixes them in its branch: a conflict in that list keeps both sides.
- **A hole redrawn in the same place counts one more and one less: kept on purpose.** Joining them by place would hide a real change of a hole.
- The whole web was half run on 25 Dec, 15:50: parts 1 and 2 had nothing of ours. It is being run again, whole, in `-ronda-pasos` (`$S/web1..4.txt`).
- **Next, in order:** the faults of `walk8`; a new copy (paso17) on 3478 and 3481; new people for the bridge, the station and "would I pay?"; the rest of step 9; then the sheet and BCF for each company, steps 8 to 10, OBRA-3, OBRA-4, batches 3 to 7.

## THE ORDER NOW (Joel, 24 Dec, about 17:25). It rules over every older one
1. **Close OBRA-2.** Finish the versions of a plan. Long works, starting without a model and stacked floors are **no longer there** (they went to OBRA-5). One new person walks the photos and the map once; what is false or loses data is fixed.
2. **OBRA-7, OBRA-5 and OBRA-6, mixed as `encargos/CONTRATO-5-6-7.md` says** (it rules over the three briefs). Its ten steps, each one can be shown on its own. The first two are the foundations: no saved photo loses its place, and several IFC fit together or it is said that they do not. The contract goes to `docs/SITE_EVIDENCE.md` before any code.
3. OBRA-3. 4. OBRA-4. 5. Batches 3 to 7. ("Obra 5" is not "batch 5".)

`HOY-24-DIC.md` no longer rules. Read in `/home/joel/joel/ronda-avances/encargos/`: LEEME-PRIMERO, CONTRATO-5-6-7, OBRA-7-varios-ifc, OBRA-5-lugares, OBRA-6-recorridos, CALIDAD; INVESTIGACION-24-DIC has the sources.

- What the briefs say of the code was read on `6d8c44911`: check it before trusting it. The contract can be made better with a reason, for the same problems.
- Nothing is edited in `src/lib/geo`: if something is missing there, write to the chat "Mapa 3D IFC Viewer Online".
- Never "compatible with" a device without a real file of it tried. Nothing with a non-commercial or unclear licence.
- New local databases may be added behind the switch, without rewriting what is saved.
- "Para mirar en 10 minutos" is kept up to date.
- No merge to main, publishing, migration of the server's databases, spending, payments or mail without Joel's yes.

Read after every compaction, in this order: this file, the briefs, `docs/VERSION_ROUND.md` (contract), `git log`.

## Briefs (Joel, 24 Dec 2026)
- Order and rules: `/home/joel/joel/ronda-avances/encargos/LEEME-PRIMERO.md`
- Quality exam: `/home/joel/joel/ronda-avances/encargos/CALIDAD.md`
- Test material: `/home/joel/joel/ronda-avances/encargos/FUENTES-DE-FOTOS.md`. Everything in `ronda-avances/fotos-prueba/`, outside the repository, 8 GB at most, each thing in `FUENTES.csv`. Nothing with a non-commercial, academic-only or unclear licence.

Never without Joel's clear yes: merge to main, publish, migrate, spend, turn on payments or mail, deploy cf-worker.
"Muy bien, continúa" means: go on with the queue. It is not that yes.

## What stays from the morning
- Batch 2 is closed without a fifth round. The first whole path of the site is done.
- **Final exam of the site: the whole of Schependomlaan**, our result against the table its authors made (`comparison_all weeks.xlsx`), every difference explained: it may be ours or theirs.

Joel has no photos or site files: use the list and look for more without asking. Decide, write why, go on.

## Now
(Older than the table at the top, which rules.) 20:45, 24 Dec. Stacked branches:

| Branch | Worktree, dev server | State |
|---|---|---|
| `feat/version-round` (#999) | `-ronda`, 3470 (Joel's) | Batch 2, closed. Do not leave it half done |
| `feat/site-evidence` (#1021) | none | OBRA-1 with the faults of its exam fixed |
| `feat/site-evidence-2` (#1029) | `-ronda-mapa`, no server | OBRA-2 closed without passing |
| `feat/site-evidence-3` (#1030), `36393d72b` | `-ronda-obra` (detached, only for builds) | Steps 1 to 4 of CONTRATO-5-6-7. Types clean, built. **In exam** |
| `feat/site-evidence-4`, not pushed | `-ronda-lugares`, 3492 (mine) | **Step 5, the small station.** Written: levels, plans with no model, stairs, walk of panoramas, all levels at once, notes, report of the night |

**Running:**
- The fixed copy at **3477** stays on for Joel (scratchpad `paso4`, pid in `paso4.pid`). The exam on it is done; what each case has on purpose: `rev-junto-truth.txt`.
- The invented station (`ronda-avances/modelos/estacion-pequena`) is being drawn again by a background command of mine (`hacer.py`, then `comprobar.py --detalle`; logs `hacer.log` and `comprobar.log` in the scratchpad). If it is cut, run it again: it skips what is drawn. Its agent has finished.
- The chat "Menú y login" has its build done and gave the computer back. **main is `b32d6118b`** (price per company, PR #1027), and it says that it is in production. My branches start from `e5293b7c1`: bring main before asking for any merge; 18 files changed in both. That chat works on `feat/heavy-ifc-500` (browser converter, `cf-jobs`, `hp-server`): tell it before touching those.

**EXAM OF STEPS 2 TO 4, one new person, 24 Dec 21:50. It does not pass:** truth 2, loses nothing 2, understood 2, few steps 3, fast 3, care 3, sober 2. Whole text: `/home/joel/joel/ronda-avances/examenes/pasos-2-a-4.md`. To fix in `feat/site-evidence-3`, then merge upwards, worst first:
1. The free viewer's "Save as a project" moves a model of a real project without asking (it held P01, the project was at v2).
2. Case f: 12 cm in height missed, and the reason given is false ("no walls nor columns").
3. Clashes known as not valid (models not together) are offered to give to somebody in "Revisar".
4. The same pipes go to the same person twice ("Afectados", then "Revisar").
5. An issue whose wall went back to its place stays "Abierto" and nobody says it is solved.
6. The file of another building comes in with no notice. 7. Two tabs, one clash: the second name vanishes and it is not said. 8. Reloading at "Haciendo las fotos…" loses the issues. 9. Campus phase 4 opens on 912 repeated names. 10. Deleting a version that a set uses gives no notice. 11. An older file is offered as the current one. 12. Small ones, in the text.

**Step 5, left:** types of `-4` since `85df170ce`; walk the station in the browser (the walk, the stack and the report have not been seen on screen yet); measure `SAME` in `stops.ts` with its pictures (it is a guess now); write `station-walks.fixture.ts` again if `esperado.json` changes; dark and phone; a project with no version at all; offline trip *checked*; then push `-4` and its draft PR over `-3`.

**OBRA-2, real marks of one new person (24 Dec, 18:20):** truth 2, loses nothing 3, understood 2, few steps 3, fast 4, care 3, sober 3. What was false or lost data is fixed and walked again by me, not by anybody new. Known and left: at 200 % zoom the keyboard goes behind the panel of the ground; the loaded plots are not drawn while the project is put on the map; the box of the scale hides a corner; the bottom tab "Proyectos" on that page.
**Step 2, checked:** rules, limits and the table of files broken on purpose are in `docs/SITE_EVIDENCE.md` of `-ronda-lugares`. Not done: dark mode of the fit card looked at, an exam by somebody new.
Broken files and how to make them again: scratchpad `fit/break.py`, `broken/`; walks `close/*.js`.

**3477 is the fixed copy that Joel looks at tonight** (steps 1 to 4). 3471 is the older one, left on in case Joel has something in it (scratchpad `noche`, build of `7d8237077`, server pid in `noche.pid`). Do not stop it or change it under Joel. The progress page has "Para mirar en 10 minutos": three walks, tried there on 24 Dec, the folder `ronda-avances/para-probar-esta-noche` and a video of 64 s (`obra/night.mjs` records it again). Placing a project on the map came after that copy.

**OBRA-2 done:** ground; sheets laid with points (PDF, picture, SVG, DXF); rooms of the model and drawn zones; a project with no place put on the map; a ground of one's own with why it fails and its key apart; the plan on a page (PDF or picture) with a true scale; data of the land (GeoJSON, GeoPackage, Shapefile, KML, GPX, WFS); a crooked photo of a plan straightened. **Left, in this order:** a new version of a plan inherits its place, and which one was valid each day; doubtful coordinates said; a project with no model (only a PDF or a picture); several buildings, long works, all the floors at once; a slider to compare; the QR sign with a code reader; PMTiles (weight and licence first); simplify the panel of the layers, which has grown long; measure 2,000 photos and 20 layers. Then its exam with new people (with a second look at the photos) and its draft PR on `feat/site-evidence`.

**Exam of OBRA-1, real marks, the lower of two people:** truth 1, loses nothing 2, understood 2, few steps 2, fast 3, care 2, sober 3. It does not pass. What they found of truth and loss is fixed and tried; nobody new has marked it since. Left of it: HEIC needs Joel's yes to a decoder, a real phone.

## At 15:45: batch 2 closed
15:45, 24 Dec. **Batch 2 is closed without passing, as Joel said to do.** Mark of one new person who walked it once: truth 2, loses nothing 3, understood 3, few steps 3, fast 2, care 3, sober 2 (scratchpad `rev5/walk.md`). Nobody new has marked it since, so the marks stay.

Fixed after it, each with a test:
- A clash asked of somebody, that the next search calls "normal", still crosses: it is not told as one less (`follow.ts`, `ClashStill.unsure`). Walked again in the app with the same files.
- What one tab gives to somebody and another accepts right after is closed, and taking it back opens it again (`review/act.ts`).
- A message, its mail and its file name the models of its issues, not the one of the page (`round-send/about.ts`).
- An edited message and a half-written reply survive a reload (`send/written.ts`).
- The deepest clash in Today says when the ground goes deeper; an element without a shape is not said to be missing; the story says the new shape also when the type changed.
- The supplier's page says that it does not look for clashes with the other models.
- The notice of a failed file stands over the buttons of the review, not on them. Texts in English: the test did not look in the inner folders; now it does.

Left, known: after a decision the next picture takes 5 to 7 s with the computer loaded (batch 3); too many tools around the round (batch 6, "Equipo" and the menu); an issue window with eight fields where a name is enough; one client record for each model and not for the project (batch 4).

Checks on `8b60c9131`, with `origin/main` of today: types clean, build fine, 5,967 and 6,613 tests of the rest of the app. Two fail, and they fail in `main` too: `revision-tour.test.ts` waits for the old title "nothing uploaded".

Draft PRs waiting for Joel: #997, #998, #1007 to #1011, #1014, #1018 (old BCF), #999 (this).

## At 14:45

| What | Where | State |
|---|---|---|
| Batch 2, built (`2b02a9c1c`), served on 3476 | `wip/ronda-cruce`, `-ronda-b` | With the switch off: seven pages, viewer, validate, clashes (335) and compare, without errors. The supplier's page works in a real build |
| **One new person walks it, once** | scratchpad `rev5/walk.md` | **running** (one agent; do not launch another) |
| Site, OBRA-1 | `-ronda-obra`, `feat/site-evidence`, `5f3e9c769`, dev 3492, not pushed | Done: first path, walk, clock, room, far photos, 500 photos in workers, share without data and with zones covered, take and repeat a photo, the older `ifc-site-*` in the full copy. Left: types of the last two commits, camera walk as a phone (script `obra/cam.mjs`), campus with four models on one plan, QR sign (last), HEIC decoder (ask Joel) |
| Old BCF files lost the elements of their issues (in production too) | `-bcf`, `fix/bcf-old-files-elements`, already in the site branch | commit made; types in the queue, then push and draft PR |
| Test material | `ronda-avances/fotos-prueba/`: `para-soltar/`, `verdad/RESULTADOS.md`, `schependomlaan/EXAMEN.md` | ready |

Measured with 500 photos of 12 megapixels, load of the computer 43: 30 s to read, 4 min 11 s to keep them all (some 24 min at the pace of before). To be repeated when calm.
The computer had no memory left at 14:20 (three builds of the "Mapa 3D" chat). They now take turns with `/tmp/ifc-tsc.lock`, so the type checks wait in a long queue.
Schependomlaan: `LICENSE.MD` says CC BY 4.0 and its old README "for scientific and academic purposes": used here only for testing, nothing of it in public until Joel decides.

## At 13:45

| What | Where | State |
|---|---|---|
| Batch 2 with E and F joined, and `origin/main` of today | `wip/ronda-cruce`, `-ronda-b` | 660 of 661 tests of the screens, 1,048 of 1,049 of the engine, types clean. The two that fail: the known one of the clock, and a time limit with the computer at a load of 30 to 45 (to be run alone) |
| One new person walks the whole path once, and the mark | brief `scratchpad/rev5/walk.brief.md`, build served on 3476 | next, on this build |
| Site: first path, drawing the walk, correcting a clock for all, leaving room | `-ronda-obra`, `feat/site-evidence`, dev 3492, `?site=1` | 78 tests; see `docs/SITE_EVIDENCE.md` there |
| Photos that lost when and where | draft PR #1014 | waits for Joel |
| Test photos with known truth | `ronda-avances/fotos-prueba/para-soltar/` (52, three visits) | made; an agent is dropping them in the real page and measuring, then Schependomlaan |

Found and fixed while joining (24 Dec, 13:00 to 13:30), all with a test that fails without the fix:
- A file dropped before the page had finished loading was lost without a word (`early.ts`).
- The story said "it is not known if it still clashes" about a clash that the last search had found, and had no name for the element.
- The story opens from the review, each element in the version of its own model (one of the two of a clash is of another one).
- A file in feet was read as if in metres: Revit writes the metre first, as the base of the foot (`ifc-length-unit.ts`). It changes the heights of the storeys in clashes and in the plan. The viewer keeps its own reader (`ifc-far-coordinates.ts`) as it was, so nothing changes with the switch off; there it only moves a threshold. A version in feet read before today keeps its old unit in this browser: it was never published.

Decided by me: no minimum score where the supplier's link is copied, until somebody asks for it. Worktrees `-ronda-a`, `-ronda-c` and `-fotos` are gone (joined or pushed, and clean).

## Before 12:15
12:15, 24 Dec. **Round 4, the last, is over: truth 2, loses nothing 3, understood 3, few steps 2, fast 3, care 3, sober 3. Batch 2 does not pass.** What it found about truth and losing work is fixed with tests (`d50387b19`, `67597093e`, `21a388445`); nobody new has marked it again, so the marks stay.

Joel's plan for today, and where each thing is:

| What | Where | State |
|---|---|---|
| Taking away, one pass | `5be256218` | Done: Today (one line for each project), page of a version, Send. Numbers in the progress page |
| E. History, as the one timeline the site will use too | `-ronda-a`, `wip/ronda-historia`, brief `scratchpad/historia.md` | an agent is building it |
| F. Before the delivery | `-ronda-c`, `wip/ronda-entregar`, brief `scratchpad/entregar.md` | an agent is building it |
| One new person walks the whole path once | on the build of `-ronda-b` | after the switch-off checks |
| OBRA-1, first path (40 photos) | contract in `scratchpad/SITE_EVIDENCE.md`, goes to `docs/` in `feat/site-evidence` | next |
| "Para mirar en 10 minutos" at the top of the page, tonight: three walks, photos to drop, a video of 60-90 s, what does not work and five questions | `ronda-avances/` | to do |

`feat/version-round` = `wip/ronda-cruce` = `d086df0e4`, pushed (#999, draft), with `origin/main` of today. Tests: 1,610 of 1,611 (the other is the known one of the clock), types clean. The rest of the app: last run this morning, to be repeated.

Left on purpose: "Equipo" is a mock-up (batch 6); minutes of the whole project (batch 4); the red of a deep clash inside a wall is hard to see.

### Before (rounds 1 to 4)
Batch 2, wave 4 (05:40, 24 Dec). Round 1 of the reviewers is over: understood 2/4, few steps 3/4 (first time); truth 2/4, loses nothing 2/4 (breaker). Not approved.

07:25: the faults of round 1 are closed, texts and storage merged, built (`-ronda-a/dist` of `88166c7c4`, served on 3475). Switch-off checks on that build passed: 8 pages without errors, open three IFC, validate (98), clashes (335), compare. Round 2 of the reviewers is running:

| Agent | Where | What | State |
|---|---|---|---|
| "Round 2: first time" | scratchpad `rev2/first-time.md` | understood 2.5, few steps 3 | done |
| "Round 2: design eye" | scratchpad `rev2/design-eye.md` | understood 2.5, care 2, sober 2 | done |
| "Round 2: breaker" | its report, in the summary of `VERSION_ROUND.md` "What the breaker found" | truth 1, loses nothing 2 | done; its 7 serious ones fixed in `wip/ronda-junta` (`97eccf86b` and the next one) with tests, and seen in the browser |
| "Send, message, link and minutes" | was `-ronda-b`, `wip/ronda-enviar` | The part of the two reports about Send | done, merged and seen (`d7b5c58b4`); types clean, 295 tests |

What is accepted of the reports, who does it and what is left out: `VERSION_ROUND.md` "Batch 2, round 2 of the reviewers", in `wip/ronda-junta` (`-ronda-a`). My part (review, version page, project, Today, clash tab) is done there: `8745252ff` (two false sentences: a clash with a model apart said "solved"; one decision hid the clashes of the other disciplines), `b9b7687e4` and the next ones. Seen with the campus on desktop, phone and dark. Dev server of that worktree: 3473 (`scratchpad/me/dev-a.pid`); my test browser 3483 opens the address of 3475 and gets 3473 (`drive-map.mjs`). `-ronda-a/dist` is an old build (served on 3475): the next one is made when Send is in. A restore that deletes comments (`mergeIssues`) and the order of versions after a restore (`mergeProjects`) are also in the published app: separate branch from main and draft PR, to do when `-ronda-b` is free. So are, for the compare tool with La Ronda off: a hole that moves (`RevisionOptions.inside`).

08:25: all of round 2 is joined in `wip/ronda-junta`. Building it to serve on 3475. Then: switch-off checks, speed, texts test, `feat/version-round`, and **round 3** with three new reviewers. Their briefs are in the scratchpad, `rev3/` (`REVIEWER.md`, `first|break|eye.brief.md`, ports 3484, 3485, 3486); reports go to `rev3/<who>.md`.

09:12: **round 3**. First time: understood 2, few steps 3. Design eye: understood 2, care 2, sober 2, fast 3. Breaker: truth 2, loses nothing 3. Not approved. Round 4 is the last one allowed.

10:12: everything of round 3 is in `wip/ronda-junta` (`8d3b5df27`): the 3D picture, the review without traps and mine. No agent is alive. The rest-of-app suite: 12,469 passed; the only failure (a fixed colour in `workspace/ui.tsx`) is fixed. Now: types, build, tests of La Ronda in two halves. Then 3475, switch-off checks, speed, texts, `feat/version-round`, push, and **round 4, the last**: briefs ready in the scratchpad, `rev4/` (`WHO=first|break|eye`, ports 3484-3486).

Done after joining, seen in the browser with the school: Send says first how many decisions are left and goes to the review, handing out without reviewing waits closed; what was put off is counted apart in Today and in the version; the word "round" is gone from the screen (the version, what was compared); two walls that cross say whose each one is.

10:28: `feat/version-round` = `e701e1974`, pushed (#999, draft). Built from `491db1ec9` and served on 3475. Passed: types, 1,596 tests of La Ronda, 12,469 of the rest (and the colour one, fixed), and with the switch off 8 pages without errors, open, validate (98), clashes (335), compare (5 changes). Speed on the build, four models of the school, computer at load 15 of 16: text of the next decision 0.02 s, its picture under 1 s in 9 of 10 (one 1.8 s), four models read in 7 s. Texts in ten languages: running (`tx-a`, `tx-b` in the scratchpad, task `bsapkuf40`).

**Round 4, the last**: "Round 4: first time" and "Round 4: breaker" are running (reports `rev4/first.md`, `rev4/break.md`; browsers 3484-3486 in task `bdzekr9gs`). The design eye starts when the texts end: `rev4/eye.brief.md`, its browser is ready on 3486.

11:10: "first time" handed back: **understood 3, few steps 2**. Its findings, checked one by one, are fixed in `wip/ronda-cruce` (`-ronda-b`, `3a18f21ea`, `0ab9e01a9`), ahead of `wip/ronda-junta`: what was copied is remembered per person; Today says what was given and not sent; an issue of a clash shows its two elements before and now; the end of a review says only what is true and goes on to the next discipline; what crosses in the building goes before what goes into the ground; clashes first in the minutes; an old version finds the search it was part of. Left for batch 4: the minutes of a whole project. To repeat with the computer quiet: `decide/review.test.ts` "20,000 problems" (222 ms of 200 at load 30).

11:20: `wip/ronda-cruce` `da220efd0` built (`-ronda-b/dist`, served on **3476**: do not rebuild it until the design eye ends). "Round 4: design eye" is running on it (report `rev4/eye.md`). The breaker is still on 3475 (`491db1ec9`), so part of what it finds may be fixed already.

Common rules given to them: scratchpad `COMUN.md`. The top of the progress page is written in `ronda-avances/ahora.json`; `node add.mjs` makes the page again.

| Kept for later | Where | What |
|---|---|---|
| batch 3 | branch `wip/ronda-opciones` (no worktree) (`76c2b8278`) | Version tree, compare and choose an option. Goes to `feat/version-round-3`. It touches RealProjects, RoundPage, strings, prepare and model: conflicts expected |

`-ronda-c` holds `fix/restore-keeps-comments` (draft PR #1008: a restored copy lost comments and the order of the versions, for everybody). Draft PRs that wait for Joel: #997, #998, #1007, #1008, #1010 (false clash of triangles without surface), #1011 (empty data counted twice), #1009 (client page without invented dates; the same change is already in `wip/ronda-junta`, so expect an easy conflict when main has it), and #999 (La Ronda). Dev server 3470 is the one Joel uses (`feat/version-round`): it must always work.

## Done in batch 2 before it started
- The score chart has one line per discipline, with version, number and file (`315997b94`).
- A file named option, variant, another building or zone is asked, not taken for the next version (`3ac223a7d`).

- Viewer opened from the workspace: the file is named once (Joel, 24 Dec), tree and language right, and it checks with the project's own rules, so its score and count are the project's (83 and 148 on the house; it said 75 and 172).

- Contract of batch 2 written: `VERSION_ROUND.md` "Batch 2" and `src/lib/workspace/decide/types.ts`. `Issue.said` is stored, read back and joined.

- Names of an office (Buildwise campus, DigitalHub): PHASE is the next delivery; FAC, INT, LFT are models of their own, told by the word that changes. 12 real files, 4 models, 1 yes, 24 s (`round/model-name.ts`).
- What the app placed by itself and is another building moves by itself, with undo. Not when its ISO code says it is that very model.
- Project, discipline and version always together, in the queue, the plan and the table.

- Memory of decisions, clashes between versions and both backups (`decide/`), proved in two tabs and against 8 models with a known truth: 25 of 25. They found seven faults, all fixed.

- Today, Project and the review count the same list (`sections/round/asks.ts`, over `openReview()` and `lookOver()`); a first version asks about what it has. What was accepted asks no more.
- The person's sheet, the answer code and Send with one button per person (`round-send/`, `round-link/`). Numbers for Revit only when the file comes from Revit and no two different things share one; pasting them into Revit itself is untried.
- Two faults found by joining them: Today read for ever (reading the issues announced a change; fixed in `issues/store.ts`), and several disciplines dropped together put the front of the building on top of the structure when that one was exported first (`round/plan.ts`, `ownFirst`).

- The review, one decision at a time (`sections/round/review/`), walked with the whole campus. Found by using it and fixed: every discipline was asked about all 35 groups of clashes (now its own, `decide/scope.ts`); the small element of a clash was hidden; "nobody looked for clashes" showed just after looking.
- The circle by hand, v2 to v3 with Marta in the middle. Found and fixed: Send offered an issue for what had just been accepted (`decide/undecided.ts`); her sheet said "nobody has decided about it yet"; her question did not reach Today when her clock was behind (`Said.kept`); what a version brings now goes before what was there.

Whole test suite at 02:02: 13,338 passed, 2 failed. One was real (the same file in two tabs could make two projects, fixed), the other (`ifc-source`, 5 s limit) passes alone: the computer was loaded. The later changes were tested in `src/lib/workspace`, `src/lib/ids` and `src/components`, not with the whole suite again.

Switch-off checks on the production build of `784f0b4cb`+docs (02:35, 24 Dec): home, home in Spanish, blog, pricing, workspace and round link open without errors and load no file of La Ronda (only the "not available" page of the link). Ordinary viewer: opens two models, validates, searches for clashes and compares two versions, without errors. Not checked: real sign-in (no key here). To repeat before asking to merge.

## Next
1. Checks of the build (switch off, speed, texts in 10 languages by parts), then bring it to `feat/version-round` and push.
2. Round 3 of the reviewers; check each finding, fix, round 4 at most.
3. Then E, F and the exam.
4. Seen by hand on 24 Dec: review on a phone and in dark, two tabs at once with a half-written reason, a version that arrives while another is reviewed.

## Left from round 3
- A reason half written is lost if the browser dies. The issue dialog is crowded. At 200 % an open form covers half of the picture.
- The link of a person does not say how many are left when some could not be checked (`Left` `part`, `round-send/person.ts`): it is silent, not false.
- `accepted.ts` repeats code of `textOf` (`review/decided.ts`). The type and classification rules skip classes and do not say so.
- With La Ronda on, the pages of Projects still say "delivery" and "Health Score" where La Ronda says "version" and "score". Those texts are also the ones of the switch off: they need a word of their own for each.
- Separate branch: Compare of the published app reads shapes with `StreamAllMeshes`, which puts some of real files up to 226 m out of place. Think first of the snapshots already stored.

## Small, seen and not done
- Italian: "Attività" for Tasks and for Activity. It is in the locale of the whole app, not of La Ronda: for a PR of its own.
- The texts test ran whole at 305ac32ce; since then only the changed screens were looked at again. Whole again before the exam.

## Decisions taken without asking (easy to change)
- **The copy on the disk also works with the switch off** (24 Dec): today the workspace loses the last half minute when the browser dies (24 of 24), and the round stands on the same lists. Two ways of saving the same list would be worse. To say it to Joel before any merge: with the switch off this does change, for the better. Not covered: `ifc-ws-*` lists and client pages; an older app that writes right after a kill wins.
- Clashes are looked for by themselves when a version arrives (`clash/alone.ts`): up to 150 MB all together, 4 GB of memory or more, files here, not an option nor the example. With its progress and "Stop". Before, the main button led to sending a round nobody had searched.
- That search goes on after a reload, once only (`ifc:workspace-clash-due:v1`), in one tab at a time. It is one for the whole project: every discipline sees it going on and sees its result (`runOfNow`), and Today reads again when it ends.
- The clash tab shows the crossings of its own discipline, as its review does, and how many more there are between the others.
- "The round is reviewed" is not said while nobody has looked for clashes: "What was checked is decided".
- The page of a round has one main button; sending is next to it, and pasting an answer is in Send and in Today.
- An option or a part is a chain of its own (`Delivery.stream` `S~oB`, `S~p2`): nothing that counts versions can take it for the current one.
- Asked only when the name gives a sign or an option is open; otherwise it goes in as the next version.

## Open problems
- Ordinary viewer, comparing versions: a removed element says "no longer in" and names the OLD file. It was so before La Ronda; fixed apart, draft PR #1007.
- `HOSP…P01.ifc` places 30 of 89 railings some 106 m from the building; it is so in the file. Idea: say it.
- Two buildings of the same discipline without a sign in the name go to one chain, unless the round finds it is another model.

## Waiting for Joel
Merge La Ronda (#999), #997, #998, #1007; phase 4 (links with answers, mail); `pk_test_` key for local sign-in; native review of translations.

24 Dec, after round 4: two tabs that decide the same are both told (`review-twice`, and an issue is not decided twice: `settle` says `taken`); a name or a value such as "-" is `says-nothing`, not fixed; the 3D of a clash issue uses the shared `Modal`, and Escape works with the 3D in focus.
