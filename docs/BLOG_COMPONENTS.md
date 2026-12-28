# Blog component system

> The blog index and topic hubs are documented in [BLOG_LANDING.md](BLOG_LANDING.md).

Posts are **data**, not MDX: each post is an array of `ContentBlock` objects in
`src/lib/blog-posts.ts`, rendered by `RenderBlock` in `src/components/Blog.tsx`.
That is the authoring API. Every block is also serialised twice, and a new block
type must be added to all three places:

| Where | Why |
|---|---|
| `src/components/Blog.tsx` → `RenderBlock` | the interactive page |
| `src/lib/blog-markdown.ts` → `blockMarkdown` | the article as Markdown: the "Copy as Markdown" button and `/blog/<slug>.md` |
| `scripts/seo/generate-blog-pages.ts` → `renderFallbackBlock` | `<noscript>` HTML for crawlers |

TypeScript makes the last one exhaustive, so a missing case fails the build.

## Rule zero: every block answers a reader problem

If a post doesn't have the problem, it doesn't use the block. A block that is only
decorative is a bug in the post.

## Tables — `type: 'table'`

```ts
{ type: 'table', headers: [...], rows: [[...]], caption?: '...', rowHeaders?: true, layout?: 'auto' }
```

Tables are the one block that adapts itself, because they break on phones for
different reasons depending on their shape. `src/lib/blog-table.ts` classifies
each one (pure, tested in `blog-table.test.ts`), and `SmartTable.tsx` picks a
presentation from that **and the width of its own column** (ResizeObserver, not
media queries):

| Shape | Detected as | Fits | Doesn't fit, ≥ 600 px | < 600 px (phone) |
|---|---|---|---|---|
| ≤ 3 columns of prose | `stack` | table | scroll | one card per row, all fields |
| ≥ 4 columns of prose | `records` | table | scroll | cards: 2 fields + "N more details" disclosure |
| ≥ 4 columns, ≥ 40 % short verdicts (✓ ✗ Partial…) | `matrix` | table | scroll | **Compare by** chips: row names next to one chosen column; "All" falls back to scroll |

- **scroll** = sticky first column, edge shadows on whichever side hides content,
  a "scroll sideways" hint, and the scroller becomes a focusable, labelled region
  (keyboard users can scroll it) only when it actually overflows.
- **≥ 6 rows** → header sorting (`aria-sort`; verdicts sort yes › partial › no,
  prices/numbers numerically). **≥ 8 rows** → a filter box with a live row
  count and an empty state. **> 10 rows** → the table scrolls inside itself with
  a pinned header.
- **Verdict cells** (`✅`, `✓`, `❌`, `✗`, `⚠️`, and the words Yes/No/Partial/Limited
  in en/es/de/fr) render as an icon + text. The glyph becomes an icon; the word
  is always kept or added, so colour never carries meaning alone. "None"/"Full"
  are deliberately *not* verdicts ("Install: None" is good news).
- `layout: 'scroll'` forces the grid when reading across rows is the point;
  `layout: 'cards'` forces cards when rows are independent records.

## Callout — `type: 'callout'`

```ts
{ type: 'callout', variant: 'tip' | 'warning' | 'info', text: RichText, title?: 'TL;DR' }
```
An aside the reader must not miss. `role="note"`, SVG icon, tinted from the
theme tokens (`--ok`, `--warn`, `--accent-2`). `text` now accepts links and
terms. One or two per section at most — a page of callouts has no emphasis.

## Takeaways — `type: 'takeaways'`
```ts
{ type: 'takeaways', title?: 'What to remember', items: RichText[] }
```
**Problem:** a 20-minute read with no statement of what the reader leaves with.
3–5 items, near the top or at the end. Static, no JS.

## Steps — `type: 'steps'`
```ts
{ type: 'steps', items: [{ title, body?: RichText, detail?: RichText, detailLabel?: 'Why?' }] }
```
**Problem:** a procedure written as an `ol` of long sentences can't be scanned.
Bold action + short body; the "why" goes in `detail`, folded in a native
`<details>` (keyboard/AT support for free). Used in `how-to-validate-ifc-file`.
Prefer a plain `ol` for lists that aren't sequences.

## Decision — `type: 'decision'`
```ts
{ type: 'decision', question: '…?', options: [{ label, verdict, body: RichText, to?: 'slug', linkText? }] }
```
**Problem:** an article whose honest answer is "it depends". The reader picks
the situation closest to theirs and gets one verdict. Native radio inputs in a
`fieldset` (arrow keys, announced state), result in an `aria-live` region.
2–6 options; on phones they stack as 48 px targets. Used as the interactive
TL;DR of `best-free-ifc-viewer`. Keep the full comparison table in the post —
the decision is the entry point, not a replacement.

## Bars — `type: 'bars'`
```ts
{ type: 'bars', title?, unit?: ' min', max?, caption?, items: [{ label, value, note?, highlight? }] }
```
**Problem:** magnitudes the reader would otherwise compare in their head from a
table (33 min vs 0.7 min). An HTML list, not a canvas: every value is text, the
bars are `aria-hidden`. Numbers are formatted in the article's locale. The
bars grow once on first view (off with reduced motion). One highlighted item
at most. Used in `browser-vs-cloud-ifc-validation`. Use `stat-row` for
independent headline numbers, `bars` only when they share a unit and scale.

## Flood hazard — `type: 'flood-hazard'`
```ts
{ type: 'flood-hazard', title?, caption?, depth?: 0.2, velocity?: 0.5,
  labels: { depth, velocity, debris, debrisModes: { precautionary, urban, woodland, pasture },
            rating, classes: [4], notes: [4], dry } }
```
**Problem:** a flood map says how deep the water is, and readers take depth for
danger. Two sliders (depth 0–2.5 m, speed 0–4 m/s) and a debris-factor choice
give the hazard rating of Defra / EA research FD2320 (`HR = d × (v + 0.5) + DF`)
and its class, in an `aria-live` region, over a depth × speed chart of the four
zones (decoration, `aria-hidden`). The maths is `src/lib/flood-hazard.ts`,
tested against the published table; the labels travel with the post, so the
translation pipeline translates them (`segments.ts`). Used in
`flood-hazard-depth-velocity-explained`. A first parametric calculator — the
"Considered and not built" entry below was waiting for one.

## Inline term — `{ text, def }` inside any `RichText`
```ts
{ type: 'p', text: ['Never straight to the ', { text: 'CDE', def: 'Common Data Environment — …' }, '.'] }
```
**Problem:** jargon a newcomer doesn't know and an expert doesn't want spelled
out. A toggletip (tap/click, Escape or outside tap closes) — not a hover
tooltip, because touch has no hover. Stays inside the viewport on phones.
Crawler fallback: `<dfn title>`. Define a term once per post, at first use.

## Images — `type: 'image'` (+ `annotations`)

```ts
{ type: 'image', src, alt, width, height, caption?,
  annotations?: [{ x: 61, y: 23, label: 'Video surface', text: '…' }] }   // x/y in % of the image
```
**Problem:** screenshots and diagrams drawn for 720 px are unreadable on a
phone, and "look at the panel on the right" makes the reader hunt.
- **Every image** opens full-screen on tap (`ImageViewer.tsx`, on top of the
  shared `Modal`, so focus/Escape/scroll-lock come from Radix): zoom with
  +/− buttons, wheel (anchored at the cursor), pinch, double-tap; drag to pan;
  keyboard `+ − 0` and arrows. Up to 6×.
- **`annotations`** put numbered hotspots on the image and a legend below it.
  Desktop: a hotspot opens its note in place. Phone: hotspots shrink and tapping
  one highlights its legend entry right below instead of covering the image.
  The legend is the accessible version; hotspots are a shortcut into it.
  Measure x/y on the real image — 3–5 points, only for what the text discusses.

**What Google Images gets** (`scripts/seo/generate-blog-pages.ts`):
- **Structured data:** every hero, hero crop, in-body image, demo poster and
  cover becomes an ImageObject in the post's JSON-LD and an `<image:loc>` in
  the sitemap.
  - The hero is `representativeOfPage`.
  - `creator` and `copyrightNotice` are read from the credit line. Our map
    captures keep the OpenStreetMap notice.
- **Inside the files:** at build time the same credit, copyright, terms URL,
  description and how the image was made (IPTC Digital Source Type:
  `screenCapture`, `digitalCreation`, or `trainedAlgorithmicMedia` for
  generated pictures) are written as XMP into the files in `dist/`. This is
  `image-metadata.ts`. The files in `public/` stay as rendered.
- **Every image a post names must exist, and its extension must match its
  bytes** (`blog-images.test.ts`). A missing image is a real 404
  (`vercel.json`), not the app's HTML.
- **Never rename a published image without a 301** in `vercel.json`. Image
  rankings follow the URL.

**Images drawn per language — `localized`** (`src/lib/blog-image-lang.ts`):
- **Why:** a diagram with English labels on the Spanish page doesn't serve the
  Spanish reader. And to image search, one file shared by ten pages is credited
  to only one of them.
- **How:** the signature diagrams and the scene-explorer cards are drawn in
  every blog language:
  - `blog/images/<name>.png` is the English one, and it is the `src` that every
    pack keeps, so the structure test still holds;
  - `<name>-<lang>.png` and `<name>-<lang>-800.png` sit next to it;
  - `localized: true` on the block, or a list of languages, makes the SPA, the
    static page, the ImageObject, the sitemap and the rights metadata use the
    language's file.
- **Making them:**
  - diagrams: `node scripts/og/build-twin-figures.mjs [figure…] [lang…]`, with
    the copy for each language in the script;
  - cards: captured from the running scene, switching the language through
    the SDK.
- `blog-images.test.ts` checks that every language has its file.

## References — `post.references` + `{ cite: id }`

```ts
references: [{ id: 'iso19650', title: 'ISO 19650-2…', source: 'ISO', year: '2018',
               url: 'https://…', note: 'Why it matters here.' },
             { id: 'ids', title: 'IFC model checker…', to: 'ifc-model-checker-guide' }],
// in any RichText:
['…upload to the CDE', { cite: 'iso19650' }, '.']
```
**Problem:** niche posts lean on standards and earlier guides; a bare link
makes the reader leave to find out whether it's worth leaving. Like a study
Bible's cross-references, a numbered marker opens a **context card** — what
the source is, the `note` on why it matters here (for `to` references the
target post's excerpt is used when there is no note), and links to open it,
read the related guide, or jump to the list. A **References** section closes
the post; each entry links back to where it was cited (focus moves and the
spot briefly highlights). Crawler fallback: `<sup>` links + an `<ol>`;
"Copy for AI": Markdown footnotes.

**Internal links** (`{ text, to }`) also preview their target post (category,
read time, title, excerpt) after a short hover or on keyboard focus. Touch
devices skip the preview and just navigate.

## Recommendations — `Recommendations.tsx`, `lib/blog-related.ts`, `lib/blog-tools.ts`

**Problem:** "More articles" used to be the first three posts of the language,
unrelated to what was just read, and tools were never offered at all.

### Point of interest — `type: 'related'` (author-placed)
```ts
{ type: 'related', to: 'revit-ifc-export-breaks', section: 'The Diagnostic Workflow',
  why: 'If the issues trace back to a Revit export, this is the order to check…' }
```
Place it where the paragraph raises a question another post answers. It names
the SECTION (deep-links to it; quotes its opening line if there's no `why`),
with **Go to section** and **Quick look**. `section` must be the target h2's
exact text — a test fails the build otherwise. One or two per post.

### Tool — `type: 'tool'` (author-placed)
```ts
{ type: 'tool', id: 'guid-fixer', why: 'Finds duplicate GlobalIds…' }
```
Where the text explains a problem a tool on this site solves. Tools are a
curated catalogue of pages that exist (`BLOG_TOOLS`: validator, GUID fixer, fix
guides, viewer, embed builder, SDK, the two handbooks), with per-language
hrefs and copy.

### Quick look (article peek)
A dialog (the shared `Modal`) with another post's summary and its sections,
each with its opening line; picking a section opens that post AT that
section. Lets the reader consult a post and come back without losing their place.

### Continue reading (end of every post, automatic)
- **Ranking** (`relatedPosts`): linked from this post (6) › links to this post
  (4) › shared specific keywords (2 each; generic ones like "ifc" ignored) ›
  same category (1.5). Each pick shows its reason: "Referenced in this
  article", "Builds on this article", "Also about: duplicate guid"…
- **Next up**: the top pick, large, with Quick look. **Keep exploring**: the
  next four, each with Quick look. **Tools for this topic**: up to 3 catalogue
  tools matched from the post's title, category and keywords.
- **Read history** (localStorage, per browser): a post counts as read when its
  end section is reached; read posts sink (×0.35) and are marked "Read".

## Arriving at a post

Opening a post lands at the top; a URL with `#section-id` (shared section
links, references) lands on that heading below the sticky header, and re-aims
for ~1.5 s while images above it load and shift the layout — until the reader
scrolls themselves. Text-fragment links (`#:~:text=`) are left to the browser.

## Bimo, the mascot — `src/components/mascot/`

Bimo is the vector twin of the 3D mascot (`public/mascot/`, `scripts/blender/build-mascot.py`):
same 11 emotions (`idle happy excited curious thinking sad surprised love sleepy wave angry`),
drawn as an SVG so it costs a few KB instead of the 2.3 MB GLB. `Bimo.tsx` springs the face
between emotions, blinks, follows the pointer and reacts to a click ("boop") when `interactive`.
All motion stops under `prefers-reduced-motion`. Labels live in `mascot/bimo-copy.ts` (10 languages,
keyed by the article's language).

Bimo is a voice, not decoration: at most one tip per post, and only blocks that make the reader
*do* something (answer, tick, vote).

### Bimo tip — `type: 'bimo-tip'`

```ts
{ type: 'bimo-tip', text: RichText, title?: string, emotion?: 'happy' | 'curious' | 'thinking' | 'surprised' | 'excited' | 'sad' }
```

The one practical trick a reader would otherwise miss ("save this as a named export setup").
Use a `callout` for warnings; Bimo is for the friendly, "you'll thank me later" aside.

### Quiz — `type: 'bimo-quiz'`

```ts
{ type: 'bimo-quiz', title?: string, questions: [{ q, options: string[], answer: number, why?: RichText }] }
```

Check-your-understanding at the end of a teaching post. 3–5 questions, every answer in the
article above, `why` on every question (shown right or wrong). Bimo thinks, cheers or droops per
answer; a good final score fires confetti. Serialised as a Q&A list for "Copy for AI" and crawlers.

### Checklist — `type: 'bimo-checklist'`

```ts
{ type: 'bimo-checklist', id: 'slug:what', title?: string, items: [{ label: RichText, hint?: RichText }] }
```

A procedure the reader performs on *their own* model with the post open (export settings,
pre-delivery checks). Progress ring + Bimo's mood follow the ticks; ticks persist in
`localStorage` under `bimo:checklist:<id>` (per browser, never required). Prefer `steps` when
the reader only needs to understand the order, not track it.

### Feedback — automatic

Every post ends with `BimoFeedback` ("Was this article useful?"). The vote is remembered per
browser and sent as the `blog_feedback` analytics event (`slug`, `lang`, `vote`) behind the same
opt-out gate as every other event. No authoring needed.

### In the app

`Bimo` also appears where an emotion helps a state land: the upload drop zone (curious → excited
while a file is dragged over), the validation "Fix this first" summary (mood follows the Health
Score via `emotionForScore`) and the blog's empty search. New uses: pass `interactive` only where a
click can't be mistaken for an action.

## Share kit (automatic, no authoring needed) — `ShareKit.tsx`

The community-blog patterns worth keeping, because each one carries what the
reader already wants to do. No counters, claps or third-party scripts.

- **Select to share** (Medium's highlight menu): select 12–320 characters of
  the article body → *Copy quote* (quote + title + link) and LinkedIn / X, or the
  native share sheet where it exists. The link is a **text fragment**
  (`#:~:text=start,end`) so the recipient lands on the exact sentence,
  highlighted. Desktop: floating bar above the selection. Touch: a docked
  bottom bar, because phones draw their own menu at the selection. Ignores
  code, inputs and buttons.
- **Share a pull-quote**: every `pull-quote` gets a quiet "Share this quote".
- **Link to a section**: every h2/h3 gets a copy-link button — revealed on
  hover/focus with a mouse, always visible on touch (no hover there).

## Visual language

All editorial blocks share one vocabulary, drawn from the landing/blog tokens so
`.lp-light` re-themes them without extra CSS:

- **Surfaces:** `--surface` card on `--bg`; `--surface-2` for inset/secondary.
- **Borders:** 1 px `--border`; state colours via `color-mix()` with the token.
- **Radii:** 12 px (`rounded-xl`) for blocks inside the text column, 16 px
  (`rounded-2xl`) for standalone modules (takeaways, decision, bars).
- **Type:** body 14–15.5 px / 1.6–1.8; labels 10.5–12 px uppercase, tracked.
- **Semantics by colour** only with a redundant icon or word: `--ok`, `--warn`,
  `--danger`, accent for "selected / recommended".
- **Touch targets:** chips 36 px (44 px on coarse pointers), options 48 px.
- **Motion:** only for state change (disclosure caret, decision result, bars
  growing). All of it is disabled by `prefers-reduced-motion`.

Shared CSS lives in `src/components/blog/editorial.css`; control copy in
`src/lib/blog-editorial-copy.ts`, keyed by the **article** language (en/es/de/fr).

## Before and after

`{ type: 'image', …, before: { src, alt, labels: ['Before', 'After'] } }` puts a second picture under the
first and lets the reader drag the edge between them (`BeforeAfter.tsx`). It is a real `<input type="range">`,
so arrow keys, touch and screen readers work. Both pictures must share camera, light and size, and the one in
`src` is the state the article is about: it is the one feeds, image search and the markdown copy show last.

## Considered and not built

| Idea | Why not (yet) |
|---|---|
| Interactive charts library | `bars` covers the only chartable data in the corpus; no dependency needed. |
| Accordion / tabs block | Hiding article prose behind tabs hurts scanning and in-page search; `<details>` in steps/records covers the real need. |
| Calculator | The obvious one (upload time) is answered by a static `bars`. Built for the first genuinely parametric question: `flood-hazard` (depth × speed → hazard). |
| New TOC / reading progress | Already exist (`TableOfContents`, `ReadingProgress`). |
| Claps / likes / view counters | Vanity signals with no reader benefit and they need a backend. |
| Callout `key` variant | Overlapped with `info`; dropped during review. |

## The article page: reading, sharing, citing, printing, AIs

- **Type** lives in `src/components/blog/article.css`: 17 px on a phone, 18 px from 640 px, a 660 px column
  (about 75 characters). Do not set body sizes on blocks; labels are 13 px or more, in sentence case.
- **Tools** (`ArticleTools.tsx`, words in `src/lib/article-tools-copy.ts`): share, cite (ISO 690, APA 7, BibTeX in
  `src/lib/blog-cite.ts`), PDF (the browser's print) and AI. Event: `blog_article_tool` (`tool`, `place`, `slug`, `lang`).
- **`<aside>` means "not part of the article"**: reader modes delete it and paper hides it. A warning or a tip is
  `<div role="note">`; a call to action or a related link is an `<aside>`.
- **Paper**: the `@media print` block in `article.css`. `data-noprint` hides anything else. Tables print as tables.
- **Before the app**: `generate-blog-pages.ts` serves the whole article in `<div id="article-static">`, outside
  `<noscript>`, so reader modes and AI assistants find it. `src/lib/static-article.ts` removes it when `PostView` has
  mounted, keeping the reader at the same paragraph. It reads `article.css` at build time: keep its section comments.
- **Markdown**: every article is also `/[lang/]blog/<slug>.md`, announced with `<link rel="alternate" type="text/markdown">`,
  in the structured data and in `llms.txt`. `cf-pages/prepare.mjs` gives those files their type and canonical header.

## The blog's own bundle

A `/blog/` page does not run the application. Its entry is `src/reader-main.tsx`: the same
`Blog` component, header, footer, theme, analytics and session, without `App.tsx`,
three.js or web-ifc. Vite builds it from `reader.html`; `scripts/seo/generate-blog-pages.ts`
puts those files in every blog page and deletes `reader.html`. The dev server swaps the
entry too (`readerInDev` in `vite.config.ts`).

- **Anything heavy in an article is fetched with `import()`** when the reader gets near
  it, as `EmbedViewer` does with `src/lib/embed-engine.ts`.
- `scripts/reader-entry.test.ts` fails, with the chain of imports, when something in the
  blog reaches the app or the 3D engine, or brings a package that is not in
  `scripts/seo/reader-vendor.ts`. The build fails if the finished files do, or if they
  pass `READER_MAX_BYTES`.
- Texts: `src/i18n/reader.ts` bundles five English namespaces. Another one works, but is
  downloaded when first used; add it there if every article shows it.
- Leaving the blog is a normal page load. An address under `/blog/` that asks for the
  viewer (`?model=`, `?scene=`, `#report=`) is sent to the app (`reader-handoff.ts`).
- What is left is mostly the English articles, all in one file (`blog-posts.ts`): related
  guides and topics read the text of every post.

### Lists before the scripts

`/blog/` and the topic hubs are served with their content visible (`listPage` in `scripts/seo/generate-blog-pages.ts`), like the articles: same `#article-static`, same hand-over (`src/lib/static-article.ts`). The markup repeats the classes of `LeadCard`, `PostRow` and `PostCard` in `Blog.tsx`; when those change, change both, or the page jumps when the app takes over.
