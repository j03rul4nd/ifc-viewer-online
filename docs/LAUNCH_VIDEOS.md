# Launch videos

Short product clips of the paid workspace, recorded from the real app and
stitched automatically. They are re-recordable: when a screen changes, run the
command again and the clips, posters and manifest follow.

Nothing here posts anything anywhere. The post texts at the end are drafts to
copy by hand.

## Re-record

```powershell
npm run video
```

That records every clip in every language (`scripts/video/copy/*.json`), in
landscape (1920×1080) and vertical (1080×1920), then stitches the launch film.
It starts Vite on port 5221 and stops it at the end. A full run takes about
40 minutes and uses one headless Chrome at a time.

```powershell
npm run video -- files
```

```powershell
npm run video -- files,search --lang es --orient v
```

```powershell
npm run video -- film
```

`film` alone re-stitches the film from segments already recorded (they stay in
`%TEMP%\ifc-launch-video`), without opening a browser. Add
`--base http://localhost:5221` to use a dev server that is already running, and
set `VIDEO_DEBUG=1` to print how long each step takes.

Needs the local Chrome (`CHROME_PATH`, default
`C:/Program Files/Google/Chrome/Application/chrome.exe`), as the landing
captures do. ffmpeg comes from the `ffmpeg-static` devDependency.

## Output

- `public/media/launch/<lang>/<clip>.mp4` and `.jpg` (poster), landscape
- `public/media/launch/<lang>/<clip>-vertical.mp4` and `.jpg`, for Reels, Shorts and TikTok
- `public/media/launch/<lang>/launch.mp4` (and `-vertical`), the film
- `public/media/launch/manifest.json`: id, title, lang, orientation, size, duration, bytes, src, poster

A file over budget (4 MB for a clip, 20 MB for the film; Cloudflare Pages
allows 25 MB a file) is not published and the run says so. H.264 High, CRF 25,
30 fps, no audio track, `faststart` for streaming.

## Product films

Four one-take films of about 15 seconds, `film-tour`, which joins them in 51, and two longer ones in Shanghai, with music, made in Blender instead of
recorded from the screen. They use real public files, and every number in them
comes from the product or from the data.

| Film | What it shows | Source | Where it plays |
|---|---|---|---|
| `film-shanghai` (42 s) | Three files dropped on the city at sunset, one fixed, one compared in three versions, one opened by floors, then night | Our reference towers, OpenStreetMap | home cover, article `view-ifc-on-3d-map-online` |
| `film-wukang` (30 s) | The Wukang Mansion opens into eight floors and is counted: 720 walls, 472 windows, 174 doors | Our reference model, OpenStreetMap | article `ifc-quantity-takeoff-online`; its silent loop on the home |
| `film-repair` | 507 repeated names fixed in one press | Vienna apartment building, TU Wien | `/ifc-validator/`, home |
| `film-compare` | 111 elements removed, 108 added between two versions | The same building, two versions | `/for-contractors/`, home |
| `film-scan` | Golden Gate, 1,280 m from tower to tower | USGS 3DEP lidar | `/digital-twin-examples/`, home |
| `film-trades` | Heating, ventilation and plumbing switched on one by one | DigitalHub, RWTH Aachen | `/for-engineering/`, home |

The scenes live outside this repo, in `launch-film/scripts` (`f1_fix.py`,
`f2_compare.py`, `f3_scan.py`, `f4_trades.py`, `f7_shanghai.py`, `f8_wukang.py`, with `_words` and `_sound` beside
them). Blender renders frames without words; the words, figures and pointer are
set per language afterwards, so a change of copy does not need a new render.

```bash
node scripts/video/product-films.mjs
```

That fits the exported films to the web, cuts the silent loops of the home page
and updates the manifest. `npm run video` keeps these entries. Run
`npm run seo:videos`, `seo:core` and `seo:solutions` afterwards.

Sources and licences: `public/media/film/CREDITS.txt`.

## CDE explainers

Three films that explain the paid workspace in chapters, with music, for the blog
articles that lead to the plans. Each one is an opening card (the problem), a few
chapters recorded whole from the workspace preview on the Project plan (the hook of
each chapter is its title) and the end card.

| Film | Chapters | Articles |
|---|---|---|
| `cde-how-it-works` (~57 s) | upload, quality gate, tasks, client page | `iso-19650-cde-small-studio`, `ifc-delivery-control-walkthrough`, `iso19650-ifc-checklist` |
| `cde-supplier-reception` (~40 s) | supplier link and inbox, quality gate | `supplier-ifc-upload-page-no-account`, `cde-supplier-data-isolation`, `ifc-reception-pilot-step-by-step`, `review-subcontractor-ifc-models` |
| `cde-client-updates` (~40 s) | projects, client page, client updates | `weekly-bim-client-update`, `bim-project-email-templates`, `branded-client-portal-bim-delivery` |

```bash
npm run video -- --set cde --orient h     # record, ten languages (landscape only)
npm run video:music                       # score each film to its cuts and add the sound
```

The chapters live in `scripts/video/cde.ts`, their words in `copy/<lang>.json`
(`clips.cde-*`, `cde.<film>`). The music is synthesised by `scripts/video/cde_music.py`
with the films' kit (`launch-film/scripts/sonido.py`, `PYTHON` needs numpy and scipy):
the motif returns at each chapter, which starts on a soft hit, and the end card has
its own figure. Placement and blog captions: `CDE_PLAN` in `src/lib/blog-scenes.ts`
and `src/lib/blog-cde-films.ts`.

## How it works

| File | Role |
|---|---|
| `scripts/video/clips.ts` | The clips as data: start URL, seed, steps, which beats go into the film |
| `scripts/video/copy/<lang>.json` | Every on-screen word: hooks, captions, typed inputs, end card |
| `scripts/video/record.ts` | Drives Chrome with Playwright; frames from Chrome's screencast to disk |
| `scripts/video/overlay.js` | In-page cursor, click ripple, captions, key badge, spotlight, end card |
| `scripts/video/encode.ts` | ffmpeg: trim head and tail, encode, concatenate, posters |
| `scripts/video/fixtures.ts` | The ZIP, IDS, CSV and logo the clips drop or upload, built on the fly |
| `scripts/video/run.ts` | The command: loops clips × languages × orientations, film, manifest |

- **Seeding.** Before the page loads: the pricing preview flag
  (`sessionStorage ifc:preview-pricing=1`), analytics opt-out, all workspace
  tours marked as seen, plus each clip's own localStorage (a clean Files tree,
  the Hospital Norte tender register, no client templates). The plan switch to
  Team goes through the preview menu, as a visitor would.
- **Capture.** Frames come from `Page.startScreencast` as JPEG with
  timestamps, so memory stays flat and small UI text stays sharp (Playwright's
  `recordVideo` encodes VP8 at 1 Mbit/s first). Landscape is 1152×648 CSS at
  5/3 pixel density, still the desktop layout. Vertical is a real phone
  viewport, 432×768 CSS at 2.5×, so the app lays itself out for phones (bottom
  nav, sheets, the tab dropdown). It is never a crop of the landscape take.
  A clip can ask for more room (`density`): the tender register and the role
  builder do.
- **Pacing.** The cursor glides on an eased path (0.4–0.85 s), a ripple marks
  each press, typing runs at about 24 characters a second. Every clip opens on
  its hook within the first second and ends on a 3 s end card (product, URL,
  one call to action). Captions are at most 7 words a line, on the app's own
  colours.
- **Trimming.** Only the frames between the start mark and the end mark are
  encoded: loading, seeding and setup never reach the file.
- **The film.** Each clip records when each caption starts. The film takes the
  beats listed in `film:` of each clip (cut on those boundaries, no hooks, no
  end cards) between its own title card and end card. The target is 60–90 s.

## Add a clip

1. Add an entry to `CLIPS` in `scripts/video/clips.ts`. Target elements by
   their English text, role and name, form label or CSS. In other languages
   the text is looked up in the app's own catalogues (`src/locales/<lang>/*`,
   the Team screens' `locales.ts`), so the same script drives the Spanish
   interface. A string the catalogues do not have goes in the copy file's `ui`.
2. Steps: `click`, `hover`, `type`, `press` (with an optional key badge),
   `select`, `fill`, `drop` (a fixture file glides in and is dropped as a real
   drop event), `upload`, `waitText`, `wait`, `scroll`, `spot` (dim the rest),
   `zoom`. `say` shows a caption as the step starts; `only: 'h' | 'v'` limits a
   step to one orientation, for screens that differ on phones.
3. Add `clips.<id>` (title, hook, beats) to every copy file.
4. `npm run video -- <id> --lang en --orient h` and look at the result. When a
   step fails, the run saves `frames-FAILED.png` next to the segments and tries
   once more.

## Add a language

Copy `scripts/video/copy/en.json` to `<lang>.json` and translate the values.
Translate the typed inputs too. Keep each caption line at 7 words or fewer and
use `\n` to break a line where it reads best; `*word*` marks the accent. The
interface follows on its own if the app has that language. The run picks up
every copy file, so `npm run video` then records it.

## What is in the first set

| Clip | What it shows | Screen |
|---|---|---|
| `files` | A little CDE: drop a ZIP and it unpacks into a folder; folder colour, pin, assign with a comment, quick look at an IFC | `/workspace/files` |
| `workflow` | A client template from the client's IDS and Excel list: Propose, then the proposed requirements, gate, checklist and steps | `/workspace/workflows/clients` |
| `tender` | The tender requirement register: clauses with source and status, evidence from the checked model, compliance matrix and BCF | `/delivery/` |
| `gate` | Quality gate: versions with scores, minimum score to publish, reviewer approval, audit log | `/workspace/quality` (Team plan) |
| `search` | Ctrl+K across files, people, sections and tools | `/workspace` |
| `brand` | Company name, logo and colour, with the live report header | `/workspace/settings` → Brand (Team plan) |
| `roles` | A custom role from a template, in plain words, and when it takes a paid seat | `/workspace/team` → Roles (Team plan) |
| `launch` | The film: beats of all seven, title card and end card | stitched |

Durations and sizes of the current files are in `public/media/launch/manifest.json`.

### Honesty notes for anyone posting these

- The workspace is a **preview on sample data**. The header says so on screen
  ("Design preview · sample data"). Billing opens in January 2027.
- Files in the preview stay on the device; the delivery check runs in the browser.
- The quality gate screen is marked **coming soon** (Team plan) in the preview.
  Say "coming with the Team plan", not "available now".
- Brand on reports and team roles are Team plan features.
- The free viewer stays free. Do not promise "free forever" or similar.
- No mention of how the product was built or of any assistant.

## Post texts

One caption per clip and platform. Links point to the site; on Instagram and
TikTok the link goes in the bio. Hashtags are a suggestion; keep at most three
on LinkedIn.

### A little CDE (`files`)

- **X:** Drop a ZIP and it unpacks into a folder. Colour the folders, pin what matters, assign a file with a note, take a quick look without downloading. A small CDE for small BIM studios, in preview: ifcvieweronline.eu
- **LinkedIn:** Most small studios don't need a heavy CDE. They need one tidy place for project files: drop the ZIP a consultant sent and it unpacks into folders, pin the current model, assign it to a colleague with a note, and look inside an IFC without downloading it. That is the Files screen of our workspace, now in preview on sample data. #BIM #ISO19650 #IFC
- **Instagram:** Drop the ZIP. It unpacks itself. 📁 Colours, pins, assignments with a note, and a quick look inside your IFC. A little CDE for small BIM studios, in preview now. Link in bio. #BIM #IFC #architecture
- **TikTok:** POV: the consultant sends a ZIP again. Drop it, done. #BIM #IFC #architecturetok

### Client workflow from their IDS or Excel (`workflow`)

- **X:** New client, new requirements. Add their IDS and their Excel list, press Propose, and get requirements, quality gate checks, a checklist and workflow steps you can reuse on the next project. ifcvieweronline.eu
- **LinkedIn:** Every client asks for the same things in a different format: an IDS here, an Excel list there. In our workspace preview, a client template reads what they gave you (in the browser, nothing is uploaded) and proposes the requirements, the quality gate checks, a checklist and the workflow steps. Save it once, start the next project from it. #BIM #IDS #openBIM
- **Instagram:** Their IDS or Excel → your workflow, in one click. Requirements, gate checks, checklist and steps, saved per client. Link in bio. #BIM #openBIM #IDS
- **TikTok:** The client sent an Excel of requirements. Watch it become a workflow. #BIM #openBIM

### Tender requirement register (`tender`)

- **X:** Every tender clause in a register: where it comes from, how it is verified, its status and the evidence from the checked model. Export the compliance matrix to Excel, send what is not met as BCF. Runs in your browser: ifcvieweronline.eu/delivery/
- **LinkedIn:** Tender compliance usually lives in a spreadsheet that nobody updates. The requirement register keeps each EIR clause with its source page, how it is checked (IDS rule, file name, sign-off, document) and the evidence from the last checked model. The compliance matrix exports to Excel or PDF, and unmet requirements go out as BCF. Models and contracts stay in the browser. #BIM #EIR #tender
- **Instagram:** Every tender clause, tracked to the model. ✅ Met, ❌ not met, and the evidence for each. Compliance matrix in Excel, BCF for what is missing. Link in bio. #BIM #construction #tender
- **TikTok:** "Is the model compliant?" Here is the matrix. #BIM #construction

### Quality gate on every upload (`gate`)

- **X:** Coming with the Team plan: a quality gate on every upload. Each version scored against your house standard, a minimum score to publish, a reviewer who approves, and every decision in the audit log. Preview on sample data: ifcvieweronline.eu
- **LinkedIn:** What if a model below your standard could not reach the client by accident? The quality gate (Team plan, shown here in preview on sample data) scores each uploaded version against your house standard. Below the minimum it stays in Shared; a reviewer approves before publishing; every decision lands in an audit log you can export. #BIM #QualityControl #ISO19650
- **Instagram:** A quality gate on every upload. Score, minimum, reviewer, audit log. Coming with the Team plan; preview in the link in bio. #BIM #quality
- **TikTok:** The model scored 71. The minimum is 80. It waits. #BIM #qualitycontrol

### Ctrl+K finds anything (`search`)

- **X:** Ctrl+K in the workspace: files by any part of the name, people on your team, sections and tools. Enter, and you are there. ifcvieweronline.eu
- **LinkedIn:** Small thing, big difference: one shortcut from any screen of the workspace finds files by any part of the name, the people on your team, sections and tools. On a phone it is the search button. #BIM #productivity
- **Instagram:** Ctrl+K finds anything ⌨️ Files, people, tools. Link in bio. #BIM #productivity
- **TikTok:** One shortcut. Every file. #BIM #productivity

### Your brand on every report (`brand`)

- **X:** Set your company name, logo and colour once. Reports, the certificate, the gate report, the compliance matrix, BCF issues and shared viewer links carry them (Team plan). ifcvieweronline.eu
- **LinkedIn:** Your client should see your studio, not our logo. With the Team plan you set your name, logo and accent colour once, and the reports, certificates, gate report, compliance matrix, BCF issues and shared viewer links carry them. The preview shows the header as you change it. #BIM #branding
- **Instagram:** Your brand on every report. Logo, colour, name: set once. Team plan. Link in bio. #BIM #architecture
- **TikTok:** Your logo, on every report you send. #BIM #architecture

### Team roles in plain words (`roles`)

- **X:** Team roles in plain words: start from a template, switch on what a person may do, and read what they can and cannot do. Reviewers and clients take a free seat; upload rights make it a paid one. ifcvieweronline.eu
- **LinkedIn:** Permission screens are usually a grid of cryptic checkboxes. The role builder (Team plan) says it in plain words: "this person will be able to… but not…". Reviewers, clients and subcontractors take free seats; a role becomes a paid seat only when it uploads, publishes, changes the standard or manages people. #BIM #teams
- **Instagram:** Team roles in plain words 👥 Reviewers and clients: free seats. Link in bio. #BIM #teamwork
- **TikTok:** Who can upload? Who can only look? Said in plain words. #BIM #teamwork

### Launch film (`launch`)

- **X:** Our workspace for small BIM studios, in preview: a little CDE, client workflows from their IDS or Excel, a tender register, a quality gate, Ctrl+K, your brand on reports and team roles in plain words. Billing opens in January 2027. ifcvieweronline.eu
- **LinkedIn:** We built the free IFC viewer for anyone who needs to open a model. Now there is a workspace for the studios that deliver them: project files with ZIP unpacking and assignments, client templates from the client's IDS or Excel, a tender requirement register with compliance matrix and BCF, a quality gate (Team plan), search across everything, your brand on reports and roles in plain words. It is in preview on sample data; billing opens in January 2027. The viewer stays free. #BIM #openBIM #IFC
- **Instagram:** Your BIM studio, in one tidy workspace. Files, client workflows, tender register, quality gate, search, brand and roles. In preview now; link in bio. #BIM #IFC #architecture
- **TikTok:** Everything a small BIM studio juggles, in one place. In preview. #BIM #architecturetok

Spanish versions of the on-screen captions are in `scripts/video/copy/es.json`; the post texts above are English only for now.

## Ads and persona stories (`--set ads`)

```
npm run video -- --set ads --lang en,es          # 11 ads + 5 persona stories, both orientations
npm run video -- ad-clash --set ads --lang en --orient h
```

Ads are one feature each, aimed at 15 s (hook 2.3 s + feature + 3 s end card). Persona
stories stitch three ads' beats between a problem card and a payoff card, 20–30 s.
The manifest marks them with `kind: "ad"` or `kind: "persona"`, and personas carry the
landing page they point to:

| Persona | Page | Built from |
|---|---|---|
| bim-coordinator | /ifc-validator/ | ad-health, ad-ids, ad-clash |
| studio-owner | /lightweight-cde-bim-studio/ | ad-files, ad-brand, ad-roles |
| contractor | /for-contractors/ | ad-tender, ad-clash, ad-bcf |
| mep-engineer | /for-engineering/ | ad-mep, ad-clash, ad-bcf |
| asset-owner | /digital-twin-examples/ | ad-bridge, ad-mep, ad-search |

`ad-health`, `ad-clash`, `ad-bcf` and `ad-ids` (and the three personas that use them) are
landscape only: the phone layout of the viewer has no clash tool and a shorter validation
sheet, and we do not fake one (`orients: ['h']` in `ads.ts`).

### Third-party models

The viewer ads load public IFC models, never committed. `scripts/video/models.ts`
downloads them to `%TEMP%/ifc-models` and serves them on `localhost:5222`; clip URLs use
`{models}`. Every model's credit is burned into the bottom-right corner of its clip.

| File | Source | Licence |
|---|---|---|
| chesapeake.ifc | buildingSMART Community Projects, Chesapeake Bay Bridge-Tunnel (synthetic) | MIT |
| clinic_arch.ifc, clinic_hvac.ifc | buildingSMART International, Medical-Dental Test Files (2020) | CC BY 4.0 |
| duplex_mep.ifc | buildingSMART International, Duplex Apartment Test Files (2020) | CC BY 4.0 |
| riverside_*.ifc | West Riverside Hospital, W. Solihin, OpenIFC Model Repository (Univ. of Auckland), via IFC-Bench | CC BY 3.0 |
| digitalhub_*.ifc | Digital Hub, © 2020 RWTH Aachen University – E3D, via IFC-Bench | MIT |
| cityhouse_munich.ifc | City House Munich, © 2025 Sylvain Hellin, via IFC-Bench | CC BY 4.0 |

Riverside, Digital Hub and City House are registered for the next clips (comparison, film);
the hospital sprinkler model was tried for `ad-mep` and framed poorly, so that ad stays on
the Duplex MEP model. Before adding a model, read its licence file; skip anything unclear.
