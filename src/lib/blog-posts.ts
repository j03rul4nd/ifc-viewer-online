import { isRetiredToLanding, RETIRED_TO_LANDING } from './retired-landings'
import { productFilm } from './blog-films'
import './blog-scenes-en'
import { withScenes } from './blog-scenes'
import { SHANGHAI_POSTS_ES } from './blog-shanghai-es.ts'
import { resolvePriceTokensDeep } from './pricing/plans.ts'
import { SHANGHAI_POSTS_EN } from './blog-shanghai-en.ts'
import { TWIN_POSTS_EN } from './blog-twins-en.ts'
import { TWIN_CLUSTER_POSTS_EN } from './blog-twin-cluster-en.ts'
import { TWIN_CLUSTER2_POSTS_EN } from './blog-twin-cluster2-en.ts'
import { HAZARD_POSTS_EN } from './blog-hazard-en.ts'
import { FLOOD_POSTS_EN } from './blog-flood-en.ts'
import { MEASURE_POSTS_EN } from './blog-measure-en.ts'
import { FOLDABLE_POSTS_EN } from './blog-foldable-en.ts'
import { TRACKING_POSTS_EN } from './blog-tracking-en.ts'
import { SKETCH_POSTS_EN } from './blog-sketch-en.ts'
import { DRAWINGS_POSTS_EN } from './blog-drawings-en.ts'
import { MCP_POSTS_EN } from './blog-mcp-en.ts'
import { COMPARISON_POSTS_EN } from './blog-comparisons-en.ts'
import { PREVIEW_FEATURE_POSTS_EN } from './blog-preview-features-en.ts'
import { PREVIEW_FEATURE_POSTS2_EN } from './blog-preview-features2-en.ts'
import { PREVIEW_FEATURE_POSTS3_EN } from './blog-preview-features3-en.ts'
import { PREVIEW_FEATURE_POSTS4_EN } from './blog-preview-features4-en.ts'
import { PAID_GUIDE_POSTS_EN } from './blog-paid-guides-en.ts'
import { SKI_TWIN_POSTS_EN } from './blog-ski-twin-en.ts'
import { ASBUILT_POSTS_EN } from './blog-asbuilt-en.ts'
import { WORDPRESS_POSTS_EN } from './blog-wordpress-en.ts'
import { INTEGRATION_POSTS_EN } from './blog-integrations-en.ts'
import { LEAD_POSTS_EN } from './blog-leads-en.ts'
import { MCP_TOOLS_POSTS_EN } from './blog-mcp-tools-en.ts'
import { FALSE_POSITIVES_POSTS_EN } from './blog-validation-false-positives-en.ts'
import { DELIVERY_CONTROL_POSTS_EN } from './blog-delivery-control-en.ts'
import { WORKSPACE_POSTS_EN } from './blog-workspace-en.ts'
import { GIS_SEARCH_POSTS_EN } from './blog-gis-search-en.ts'
import { REALITY_POSTS_EN } from './blog-reality-capture-en.ts'
import { PERFORMANCE_POSTS_EN } from './blog-performance-en.ts'
import { REAL_PLACE_POSTS_EN } from './blog-real-places-en.ts'
import { LIVING_MODEL_POSTS_EN } from './blog-living-models-en.ts'
import { BUILT_MODEL_POSTS_EN } from './blog-built-models-en.ts'
import { SNOW_GONDOLA_POST_EN } from './blog-snow-gondola-en.ts'
import { WIND_TURBINE_POST_EN } from './blog-wind-turbine-en.ts'
import { CANAL_HOUSE_POST_EN } from './blog-canal-house-en.ts'
import { EXPORT_SYMPTOM_POSTS_EN } from './blog-export-symptoms-en.ts'

// ─── Blog posts ───────────────────────────────────────────────────────────────
// Content data — no JSX, no static imports (the translated packs at the
// bottom are loaded with dynamic import()). All visual rendering lives in Blog.tsx.

/**
 * Inline rich-text segment, used inside `p` blocks.
 * - a plain string renders as text
 * - `{ text, to }`   renders an internal link to another blog post (by slug), navigated in-SPA
 * - `{ text, href }` renders an external link (opens in a new tab)
 * - `{ text, def }`  renders a term with an inline definition (tap/click toggletip)
 * - `{ cite }`       renders a numbered citation of `post.references`
 */
export type InlineSegment =
  | string
  | { text: string; to: string }
  | { text: string; href: string }
  | { text: string; def: string }
  /**
   * Citation of an entry in the post's `references`. Renders a numbered
   * marker that opens the source's context card; `text`, if given, is shown
   * before the marker ("ISO 19650-2[1]").
   */
  | { cite: string; text?: string }

/** A paragraph's text: either a plain string (most common) or rich-text segments for inline links. */
export type RichText = string | InlineSegment[]

export type ContentBlock =
  | { type: 'p'; text: RichText }
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'code'; text: string; lang?: string }
  /** `title` overrides the variant label ("Tip", "Warning", "Note"). */
  | { type: 'callout'; variant: 'tip' | 'warning' | 'info'; text: RichText; title?: string }
  /** An aside in the mascot's voice. Use sparingly: one per post, for the tip a reader would otherwise miss. */
  | { type: 'bimo-tip'; text: RichText; title?: string; emotion?: 'happy' | 'curious' | 'thinking' | 'surprised' | 'excited' | 'sad' }
  /** Check-your-understanding at the end of a teaching post. 3–5 questions; `why` explains every answer. */
  | { type: 'bimo-quiz'; title?: string; questions: Array<{ q: string; options: string[]; answer: number; why?: RichText }> }
  /** A procedure the reader performs on their own model and ticks off; progress persists per browser. `id` must be unique within the post. */
  | { type: 'bimo-checklist'; id: string; title?: string; items: Array<{ label: RichText; hint?: RichText }> }
  /** "What do I leave with?" — 3–5 bullets, near the top of a long post. See docs/BLOG_COMPONENTS.md. */
  | { type: 'takeaways'; title?: string; items: RichText[] }
  /** A procedure. `detail` folds away so the sequence stays scannable. */
  | { type: 'steps'; items: Array<{ title: string; body?: RichText; detail?: RichText; detailLabel?: string }> }
  /**
   * "Which of these applies to me?" The reader picks a situation and gets a
   * verdict. `to` links the verdict to a post (by slug). 2–6 options.
   */
  | {
      type: 'decision'
      question: string
      options: Array<{ label: string; verdict: string; body: RichText; to?: string; linkText?: string }>
    }
  /**
   * A point of interest in ANOTHER post, placed where the reader needs it.
   * `section` = the target h2's exact text (deep-links to it and quotes its
   * opening line); `why` = one sentence on why it's worth the detour.
   */
  /** `target` is written by the build (blog-card.ts): the section's words, for a page that does not have the other article. */
  | { type: 'related'; to: string; section?: string; why?: string; target?: { id: string; title: string; lead: string } }
  /** A tool on this site that does what the paragraph describes (see lib/blog-tools.ts). */
  | { type: 'tool'; id: 'viewer' | 'validator' | 'guid-fixer' | 'fix-guides' | 'embed' | 'sdk' | 'handbook' | 'bim-handbook' | 'sketch'; why?: string }
  /**
   * "Is this water dangerous?" Depth and speed sliders → the FD2320 hazard
   * rating and its class, on a depth × speed chart (FloodHazard.tsx). The
   * labels travel with the post so they are translated with it.
   */
  /** A drawing from lib/sketch/showcase replaying in the real engine (SketchDemoBlock.tsx). */
  | {
      type: 'sketch-demo'
      scene: 'pavilion' | 'tower' | 'bridge' | 'city' | 'markup'
      title: string
      description: string
      poster: string
      posterAlt: string
      launchLabel: string
      labels: {
        orbit: string; draw: string; replay: string; undo: string; open: string
        plane: string; ground: string; front: string; side: string
        filter: string; original: string; blueprint: string; wash: string; chalk: string; neon: string; faded: string
        hintOrbit: string; hintDraw: string; noGpu: string
      }
    }
  /**
   * "What will the viewer do on my phone?" Live read of the display segments,
   * the link that opens the sample split, and a report (FoldableCheck.tsx).
   */
  | {
      type: 'foldable-check'
      title?: string
      caption?: string
      labels: {
        live: string
        segments: string
        viewport: string
        pointer: string
        touch: string
        mouse: string
        verdicts: { 'two-screens': string; manual: string; phone: string; desktop: string }
        open: string
        openHint: string
        shapes: string
        book: string
        tabletop: string
        flat: string
        viewer: string
        pane: string
        report: string
        reportYes: string
        reportNo: string
        reportThanks: string
      }
    }
  | {
      type: 'flood-hazard'
      title?: string
      caption?: string
      depth?: number
      velocity?: number
      labels: {
        depth: string
        velocity: string
        debris: string
        debrisModes: { precautionary: string; urban: string; woodland: string; pasture: string }
        rating: string
        classes: [string, string, string, string]
        notes: [string, string, string, string]
        dry: string
      }
    }
  /** Horizontal bars for magnitudes that need comparing side by side. */
  | {
      type: 'bars'
      title?: string
      unit?: string
      /** Scale maximum. Defaults to the largest value. */
      max?: number
      caption?: string
      items: Array<{ label: string; value: number; note?: string; highlight?: boolean }>
    }
  | {
      type: 'image'
      src: string
      alt: string
      caption?: string
      width?: number
      height?: number
      /** Responsive alternatives of the same composition. */
      srcSet?: Array<{ src: string; width: number }>
      sizes?: string
      credit?: string
      license?: string
      /**
       * The picture is drawn in each language, as `<name>-<lang>.<ext>` next
       * to the English `src` (blog-image-lang.ts). `true` for every language,
       * or the list of those that have their own file.
       */
      localized?: boolean | string[]
      /**
       * Numbered hotspots over the image (x/y in % from top-left). Each opens
       * its note in place and is listed in a legend below — use them to point
       * at the part of a screenshot or diagram the paragraph is talking about.
       */
      annotations?: Array<{ x: number; y: number; label: string; text?: string }>
      /**
       * The same view before: the reader drags the edge between the two. Same
       * camera, same light, same size, or the comparison says something false.
       * `labels` are the words for each side, before first.
       */
      before?: { src: string; alt: string; srcSet?: Array<{ src: string; width: number }>; labels: [string, string] }
    }
  | {
      type: 'spatial-demo'
      demo:
        | 'poblenou-scan-ifc'
        | 'pavilion-lidar-replay'
        | 'warehouse-lidar-replay'
         | 'construction-lidar-replay'
         | 'tunnel-lidar-replay'
         | 'pavilion-video-terrain'
         | 'ciutadella-map-3d'
      title: string
      description: string
      poster: string
      posterAlt: string
      launchLabel?: string
      readyLabel?: string
      height?: number
    }
  /**
   * The real viewer in an iframe, doing what the post describes: it loads the
   * demo's models and runs the tool (compare, video, cover, walk, measure…)
   * through the SDK commands. Models and commands live in ToolDemo.tsx.
   */
  | {
      type: 'tool-demo'
      demo:
        | 'compare-versions'
        | 'drawings-scene'
        | 'video-generator'
        | 'cover-generator'
        | 'sun-study'
        | 'walk-mode'
        | 'measure'
        | 'federated-disciplines'
        | 'ifc43-bridge'
        | 'twin-barcelona'
        | 'twin-helsinki'
        | 'twin-tochomae'
        | 'twin-waseda'
        | 'flood-rain'
      title: string
      description: string
      poster: string
      posterAlt: string
      launchLabel?: string
      actionLabel?: string
      hint?: string
      height?: number
    }
  | {
      type: 'video'
      /** Empty while the video is still being recorded: the poster is shown alone. */
      src: string
      /** Id of the shot in a video manifest (blog-ski-video-shots.ts), for media still to record. */
      shotId?: string
      poster: string
      title: string
      description: string
      caption?: string
      width?: number
      height?: number
      /** Languages with their own cut under media/launch/<lang>/ (the src names the English one). */
      localized?: readonly string[]
      /** 'none' for clips below the fold: nothing is fetched until the reader presses play. */
      preload?: 'none' | 'metadata'
      /** The same clip reframed for a phone held upright, with larger words. */
      tall?: { src: string; poster: string; width: number; height: number }
      /**
       * A silent loop that reads like a moving figure (reality-capture clips):
       * autoplays muted while on screen, no sound button; with reduced motion
       * or data saving it stays on the poster with a play button.
       */
      ambient?: boolean
      /** An ambient clip with a music bed: still autoplays muted, but shows the sound button. */
      music?: boolean
      /** Source credit shown under the caption (footage licence, author). */
      credit?: string
    }
  | {
      type: 'ifc-demo'
      modelId: string
      title: string
      description: string
      schema: string
      size: string
      /** Show click-to-inspect panel. Default true. */
      showProperties?: boolean
      /** Show fullscreen button. Default true. */
      allowFullscreen?: boolean
      /** Viewer height in pixels. Default 440. */
      height?: number
      /** 'inline' (default) or 'hero' (taller, 580 px). */
      variant?: 'inline' | 'hero'
    }
  | {
      type: 'embed-configurator'
      title?: string
      description?: string
      /** Pre-filled IFC URL for the preview + snippet. Defaults to a public sample. */
      defaultModelUrl?: string
      defaultFileName?: string
      defaultHeight?: number
    }
  /**
   * The guided paid-workspace demo inside a preview post (FeatureDemo.tsx),
   * opened at `step`, with the free → demo → waitlist/talk ladder. Its labels
   * live in blog-feature-demo-copy.ts (×10), so the block has no text.
   */
  | {
      type: 'feature-demo'
      step: 'drop' | 'naming' | 'rules' | 'clashes' | 'issues' | 'resolve' | 'mail' | 'value'
      free: 'validator' | 'viewer'
      role: 'solo' | 'team' | 'receive' | 'build'
      talk: 'contractors' | 'engineering'
    }
  /**
   * Isometric explainer drawing (scripts/iso): the figure, its title and notes
   * come pre-rendered per language from public/images/explainers/fig/, so the
   * translation packs only repeat the scene id.
   */
  | { type: 'explainer'; scene: string }
  | { type: 'stat-row'; stats: Array<{ value: number; suffix?: string; prefix?: string; label: string }> }
  | { type: 'feature-grid'; items: Array<{ icon: string; title: string; body: string }> }
  | { type: 'comparison'; left: { label: string; color: string; items: string[] }; right: { label: string; color: string; items: string[] } }
  | { type: 'health-score'; items: Array<{ score: number; label: string }> }
  | { type: 'pull-quote'; text: string; cite?: string }
  /**
   * Inline lead-magnet card linking to a free handbook (see src/lib/ebook.ts).
   * `book` is a book id — omit it for the primary one, The IFC Delivery
   * Handbook. Rendered as a real <a href="/ebook/…"> so it is a crawlable
   * internal link, not just a conversion surface. Drop ONE per post,
   * mid-article: a post carrying two reads as an advert, not as a guide.
   */
  | { type: 'ebook-cta'; headline?: string; body?: string; cta?: string; book?: string }
  | {
      type: 'table'
      headers: string[]
      rows: string[][]
      /** Optional note displayed below the table (e.g. data source, caveat). */
      caption?: string
      /** Style the first column as row headers. Default true. */
      rowHeaders?: boolean
      /**
       * Responsive strategy. 'auto' (default) picks one from the table's shape:
       * cards for prose tables, a column picker for verdict matrices, sideways
       * scroll with a sticky first column in between. Force 'scroll' when the
       * grid itself is the point, 'cards' when rows are independent records.
       */
      layout?: 'auto' | 'scroll' | 'cards'
    }

export interface BlogReference {
  id: string
  title: string
  /** Publisher, standard body or author, e.g. "buildingSMART International". */
  source?: string
  year?: string
  url?: string
  to?: string
  note?: string
}

export interface BlogPost {
  slug: string
  title: string
  excerpt: string
  date: string
  readTimeMin: number
  category: string
  categorySlug: string
  author: string
  featured?: boolean
  /**
   * Published at its URL but kept out of every list: noindex, not in the blog
   * index, topic hubs, recommendations, the sitemap or llms.txt. For posts
   * waiting on media (the ski-twin posts wait for their videos).
   */
  unlisted?: boolean
  heroImage?: string
  heroAlt?: string
  /** Attribution used for the primary article image in structured data. */
  heroCredit?: string
  /** High-resolution 16:9, 4:3 and 1:1 variants used by Article structured data. */
  heroImageVariants?: Array<{ src: string; width: number; height: number }>
  /** Connects translated versions for hreflang generation. */
  translationKey?: string
  dateModified?: string
  /** BCP-47 language code. Default 'en'. */
  lang?: string
  /**
   * The title a SEARCH RESULT shows, when the article's own title is too long
   * for one.
   *
   * Google renders about 60 characters. 25 of these posts have editorial
   * titles past that — "Solibri Alternative in 2026: When Browser-Based IFC
   * Validation Is Enough (And When It Is Not)" is 93 — so the listing showed a
   * headline chopped before its payoff.
   *
   * Shortening `title` would shorten the H1 and the index card with it, which
   * is a worse trade: on the page there is room for the nuance, in a listing
   * there is not. So the two are allowed to differ, and the article keeps its
   * writing. Optional — omit it and `title` is used.
   */
  seoTitle?: string
  /**
   * The description a search result shows, when the excerpt is too long.
   *
   * `excerpt` is on-page copy: it is also the blog index card. Reusing it as a
   * meta description is the same mistake the home pages made with their hero
   * copy — 43 of these run past the ~160 Google renders, median 216. Optional;
   * omit it and `excerpt` is used.
   */
  seoDescription?: string
  /** SEO keywords for JSON-LD structured data. */
  keywords?: string[]
  /** FAQ entries — rendered as FAQPage schema in the static HTML shell. */
  faqs?: { q: string; a: string }[]
  /**
   * Sources cited with `{ cite: id }` segments. Listed, numbered in this
   * order, in a References section at the end of the post. `to` = another
   * post (by slug), `url` = external source; `note` = why it matters here —
   * the context the reader sees without leaving the sentence.
   */
  references?: BlogReference[]
  videos?: Array<{
    name: string
    description: string
    thumbnailUrl: string
    contentUrl: string
    uploadDate: string
    duration: string
  }>
  content: ContentBlock[]
}

// ─── Posts ────────────────────────────────────────────────────────────────────

const EN_POSTS_SOURCE: BlogPost[] = [
  ...EXPORT_SYMPTOM_POSTS_EN,
  ...GIS_SEARCH_POSTS_EN,
  ...SKI_TWIN_POSTS_EN,
  ...DELIVERY_CONTROL_POSTS_EN,
  ...WORKSPACE_POSTS_EN,
  ...REALITY_POSTS_EN,
  ...PERFORMANCE_POSTS_EN,
  ...REAL_PLACE_POSTS_EN,
  ...LIVING_MODEL_POSTS_EN,
  ...BUILT_MODEL_POSTS_EN,
  SNOW_GONDOLA_POST_EN,
  WIND_TURBINE_POST_EN,
  CANAL_HOUSE_POST_EN,
  ...FALSE_POSITIVES_POSTS_EN,
  ...MCP_TOOLS_POSTS_EN,
  ...LEAD_POSTS_EN,
  ...INTEGRATION_POSTS_EN,
  ...WORDPRESS_POSTS_EN,
  ...ASBUILT_POSTS_EN,
  ...PAID_GUIDE_POSTS_EN,
  ...PREVIEW_FEATURE_POSTS4_EN,
  ...PREVIEW_FEATURE_POSTS_EN,
  ...PREVIEW_FEATURE_POSTS3_EN,
  ...PREVIEW_FEATURE_POSTS2_EN,
  ...COMPARISON_POSTS_EN,
  ...MCP_POSTS_EN,
  ...TWIN_CLUSTER2_POSTS_EN,
  ...HAZARD_POSTS_EN,
  ...TWIN_CLUSTER_POSTS_EN,
  ...TWIN_POSTS_EN,
  ...MEASURE_POSTS_EN,
  ...TRACKING_POSTS_EN,
  ...SKETCH_POSTS_EN,
  ...DRAWINGS_POSTS_EN,
  ...FOLDABLE_POSTS_EN,
  ...FLOOD_POSTS_EN,
  ...SHANGHAI_POSTS_EN,
  {
    slug: 'iso-19650-file-naming-convention',
    title: 'ISO 19650 File Naming Convention Explained (With Examples)',
    excerpt: "Seven fields and six hyphens decide whether a model can be found, sorted, checked and federated without anybody opening it. What each field means, the role codes, where status and revision belong instead — and the naming mistakes that quietly break a CDE.",
    seoTitle: 'ISO 19650 Naming Convention: Fields, Codes, Examples',
    seoDescription: 'The seven fields of an ISO 19650 file name, with codes and examples, what the 2021 UK annex changed, and a free checker to test your own names.',
    date: '2026-10-03',
    dateModified: '2026-12-24',
    readTimeMin: 9,
    category: 'Delivery & ISO 19650',
    categorySlug: 'delivery',
    author: 'IFC Viewer Team',
    keywords: ['ISO 19650 naming convention', 'ISO 19650 file naming', 'BIM file naming convention', 'ISO 19650 role codes', 'information container naming', 'ISO 19650 suitability codes', 'BIM naming standard example'],
    faqs: [
      { q: 'What is the ISO 19650 file naming convention?', a: 'A structured name for every file, made of seven fields separated by hyphens: project, originator, volume or system, level or location, type, role and number. For example, TWR-ARQ-Z1-03-M3-A-0001 with the 2018 UK annex, or TWR-ARQ-Z1-03-M-A-0001 with the 2021 revision. ISO 19650 asks for an agreed convention; the seven fields come from the UK National Annex.' },
      { q: 'Do status and revision codes go in the ISO 19650 file name?', a: 'No. Suitability (S0–S4, A1…) and revision (P01, C01…) are metadata held by the CDE alongside the file. Putting them in the name creates a new file name for every issue and breaks every link to the previous one.' },
      { q: 'What are the ISO 19650 role codes?', a: 'It depends on the edition of the UK annex. In 2018: A architect, B building surveyor, C civil engineer, E electrical engineer, F facilities manager, K client, L landscape architect, M mechanical engineer, P public health engineer, S structural engineer, W contractor and X subcontractor, among others. The 2021 revision calls the field discipline, drops the codes for client and contractor, and uses X when there is no specific discipline.' },
    ],
    references: [
      {
        id: 'uk-guidance-2',
        title: 'ISO 19650 Guidance Part 2, Edition 6 (February 2021)',
        source: 'UK BIM Framework',
        url: 'https://www.ukbimframework.org/wp-content/uploads/2021/02/Guidance-Part-2_Parties-teams-and-processes-for-the-delivery-phase-of-assets_Edition-6.pdf',
        note: 'Section 3.1 explains the naming fields and what changed in the 2021 annex.',
      },
    ],
    content: [
      { type: 'p', text: 'A file name that follows the ISO 19650 convention has seven fields separated by hyphens: project, originator, volume or system, level or location, type, role and number. This is the same model named in the two editions of the UK annex. Copy the one your project uses and change the codes.' },
      { type: 'code', lang: 'text', text: "TWR-ARQ-Z1-03-M3-A-0001.ifc\nTWR-ARQ-Z1-03-M-A-0001.ifc" },
      { type: 'p', text: 'The first line follows the 2018 annex and the second the 2021 revision. If you do not know which one applies, look at the type codes in the project’s information standard: M3 and DR belong to 2018, M and D to 2021.' },
      {
        type: 'image',
        src: 'blog/images/iso-19650-file-name-2018-2021.jpg',
        localized: true,
        alt: 'The file name TWR-ARQ-Z1-03-M3-A-0001 in the 2018 annex and TWR-ARQ-Z1-03-M-A-0001 in the 2021 revision, with the name of each of the seven fields',
        caption: 'In this name only the type code changes. Four of the fields also have a new name in the 2021 revision.',
        width: 1600,
        height: 900,
        srcSet: [
          { src: 'blog/images/iso-19650-file-name-2018-2021-800.webp', width: 800 },
          { src: 'blog/images/iso-19650-file-name-2018-2021.webp', width: 1600 },
        ],
        sizes: '(max-width: 860px) 100vw, 820px',
        credit: 'IFC Viewer Online',
      },
      { type: "p", text: ["Have names to check now? Paste them into the ", { text: "ISO 19650 file name checker", href: "https://www.ifcvieweronline.eu/iso-19650-file-name-checker/" }, ": it tells you which field is wrong in each one, and builds a correct name for you. To check the inside of the model too, open it in the ", { text: "free IFC validator", href: "https://www.ifcvieweronline.eu/ifc-validator/" }, "."] },
      {
        type: 'tool-demo',
        demo: 'federated-disciplines',
        title: 'Try it: a federated set named by ISO 19650',
        description: 'Three files named BCN-IVO-ZZ-XX-M3-A-0001, -S-0001 and -M-0001: architecture, structure and MEP. The role letter is all the viewer needs to tell the disciplines apart.',
        poster: 'blog/images/iso-19650-file-name-anatomy.png',
        posterAlt: 'Three ISO 19650 named IFC files federated in IFC Viewer Online, one per discipline',
        launchLabel: 'Load the three disciplines',
        hint: 'Open the file list at the bottom of the viewer to see each discipline by its ISO 19650 name.',
      },
      {
        type: 'takeaways',
        items: [
          'A file name is seven fields separated by hyphens: project, originator, volume/system, level/location, type, role, number.',
          'ISO 19650 asks for an agreed convention. The seven fields come from the UK annex, and each project agrees its own codes.',
          'Status and revision are metadata in the CDE, never part of the file name.',
        ],
      },
      { type: 'h2', text: 'The seven fields, one by one' },
      {
        type: 'table',
        headers: ['Field', 'Example', 'Answers'],
        rows: [
          ['Project', 'TWR', 'Which project is this?'],
          ['Originator', 'ARQ', 'Which organisation produced it?'],
          ['Volume / system', 'Z1', 'Which zone, building or system does it cover?'],
          ['Level / location', '03', 'Which floor or location? (ZZ for multiple, XX for none)'],
          ['Type', 'M3 / M', 'What kind of container? M3 = 3D model, DR = drawing, SP = specification…'],
          ['Role', 'A', 'Which discipline? A = architect, S = structural, M = mechanical…'],
          ['Number', '0001', 'Which one of several with the same fields?'],
        ],
        caption: 'Field lengths, separators and the code lists are fixed for each project in its information protocol.',
      },
      { type: 'callout', variant: 'tip', text: "ZZ and XX are the two codes everyone forgets: ZZ means \"multiple\" (a model that covers every level), XX means \"not applicable\". A federated model of the whole building is typically ZZ for both volume and level." },
      { type: 'h2', text: 'The 2021 UK annex: same seven fields, new names and codes' },
      { type: 'p', text: "The structure comes from the UK National Annex to ISO 19650-2, and that annex was revised in February 2021. There are still seven fields separated by hyphens. Four of them have a new name, and the type code went from two characters to one. Both versions are in use, so ask which one your project follows before you name anything." },
      {
        type: 'table',
        headers: ['2018 annex', '2021 revision', 'What changes in the name'],
        rows: [
          ['Volume / system', 'Functional breakdown', 'The name of the field; the codes are agreed per project'],
          ['Level / location', 'Spatial breakdown', 'The name of the field; the codes are agreed per project'],
          ['Type (M3, DR, SP…)', 'Form', 'One character instead of two, for example D for a drawing'],
          ['Role', 'Discipline', 'Still a letter, but some letters changed meaning'],
        ],
        caption: 'Project, originator and number keep their names. The full code lists are in the annex, published by BSI.',
      },
      {
        type: 'p',
        text: [
          'The 2018 annex also recommended a length for each field: project 2 to 6 characters, originator 3 to 6, volume 1 or 2, level 2, type 2, role 1 or 2 and number 4 to 6. The 2021 revision removed all of them ',
          { cite: 'uk-guidance-2' },
          '. These are some of its codes:',
        ],
      },
      {
        type: 'table',
        headers: ['Field', 'Codes in the 2021 revision'],
        rows: [
          ['Form', 'M model · D drawing · L list · T text · I image'],
          [
            'Discipline',
            'A architecture · B building surveying · C civil engineering · E electrical engineering · G ground engineering · O other · X no specific discipline or not applicable',
          ],
        ],
        caption: 'A summary in our own words, not the full list. In 2018, X meant subcontractor. A project can add codes in its information standard.',
      },
      { type: 'callout', variant: 'tip', text: "A name that is right in one version is wrong in the other. TWR-ARQ-Z1-03-M3-A-0001 follows the 2018 codes: M3 is a two-character type. Write the version into the project's information standard and nobody has to guess." },
      { type: 'h2', text: 'Status and revision: not in the name' },
      { type: 'p', text: "The most common mistake is adding the suitability or the revision to the name — TWR-ARQ-Z1-03-M3-A-0001-S2-P03.ifc. It looks thorough. It means every issue of the same container has a different name, every link and reference to the previous issue breaks, and the CDE can no longer show the history of one container." },
      {
        type: 'table',
        headers: ['Metadata', 'Codes (2018 annex)', 'Where it lives'],
        rows: [
          ['Suitability', 'S0 work in progress · S1 coordination · S2 information · S3 review and comment · S4 stage approval · A1… authorised', 'CDE metadata'],
          ['Revision', 'P01, P02… preliminary · C01, C02… contractual', 'CDE metadata'],
          ['Classification', 'Uniclass, OmniClass, CCI…', 'Metadata and inside the model'],
        ],
      },
      {
        type: 'p',
        text: [
          'The 2021 revision changed the status codes too. S4 is now the review before the lead appointed party authorises the model, and the new S5 is the review by the client side, the appointing party. S6, S7 and CR are gone, the B codes are deprecated, and each project defines its own A codes ',
          { cite: 'uk-guidance-2' },
          '.',
        ],
      },
      { type: 'h2', text: 'Why naming matters to tools, not just to people' },
      { type: 'p', text: "A good name is data a machine can read without opening the file. That matters more every year, as more of the checking and federating is done by software:" },
      { type: 'ul', items: [
        "Federation: a viewer can group models by role and colour them by discipline — architecture translucent, structure in one colour, MEP in another — from the name alone.",
        "Delivery checks: the file name is the first row of most acceptance tables, because a misnamed container cannot be found, sorted or traced.",
        "Revision tracking: when the same name always means the same container, comparing this week's drop with last week's is a matter of matching names, then GlobalIds.",
      ] },
      {
        type: 'p',
        text: ['In our viewer, the role field is what drives the discipline colours in coordination images — see ', { text: 'presentation images from an IFC', to: 'ifc-presentation-images-boards' }, '. The acceptance side is in ', { text: 'IFC acceptance criteria', to: 'ifc-acceptance-criteria' }, '.'],
      },
      { type: 'h2', text: 'Five naming mistakes that cost real time' },
      { type: 'ol', items: [
        "Status or revision in the name — every issue becomes a new file.",
        "Free-text fields — \"Arch\" in one file, \"ARC\" in the next, \"A\" in a third. Agree a code list and nothing else.",
        "Different level codes per discipline — 03 for the architect, L3 for the engineer. Federation by level stops working.",
        "Spaces and special characters — they break scripts, URLs and some CDEs. Letters, digits and hyphens only.",
        "Renaming on export — the authoring tool writes one name, someone renames it for the CDE, and the two drift apart.",
      ] },
      {
        type: 'p',
        text: ['Naming is one row of a wider delivery checklist; the rest is in ', { text: 'the ISO 19650 IFC checklist', to: 'iso19650-ifc-checklist' }, '.'],
      },
    ],
  },

  {
    slug: 'las-point-cloud-classification-codes',
    title: 'LAS Point Cloud Classification Codes Explained (ASPRS 0–18)',
    excerpt: "Every point in a LAS or LAZ file can carry a class: ground, building, vegetation, water, noise. Those numbers decide what you can do with a scan — terrain models, scan-vs-BIM, clearance checks. Here is the full ASPRS table, what each code is for, and how to use them without desktop software.",
    seoTitle: 'LAS Classification Codes Explained (ASPRS 0–18)',
    seoDescription: 'The ASPRS LAS classification codes 0 to 18 explained: ground, vegetation, building, water, noise and more, what each is used for, and how to filter them online.',
    date: '2026-10-03',
    readTimeMin: 9,
    category: 'Digital twins',
    categorySlug: 'digital-twins',
    author: 'IFC Viewer Team',
    keywords: ['LAS classification codes', 'ASPRS classification', 'point cloud classification', 'LAS class 2 ground', 'LiDAR classification codes', 'LAZ classification', 'point cloud ground filter'],
    faqs: [
      { q: 'What are LAS classification codes?', a: 'Numbers stored with each point in a LAS or LAZ file that say what the point is: 2 ground, 3–5 low, medium and high vegetation, 6 building, 7 low noise, 9 water, 17 bridge deck, 18 high noise and so on. They are defined by the ASPRS LAS specification; LAS 1.4 standardises codes 0 to 18.' },
      { q: 'What is the difference between class 0 and class 1?', a: 'Class 0 means the point was never run through a classifier. Class 1 means a classifier looked at it and could not place it in any other class. A scan that has never been processed usually has every point in class 0 or 1, so class filters have nothing to work with.' },
      { q: 'Can I filter a point cloud by class without desktop software?', a: 'Yes. IFC Viewer Online reads LAS, LAZ and COPC files in the browser and lets you show or hide classes 0 to 15, colour by class, and apply one-click recipes such as terrain (ground only, with contours) or removing vegetation and noise.' },
    ],
    content: [
      { type: 'p', text: "A raw point cloud is millions of points with a position and maybe a colour. A classified point cloud is millions of points that also know what they are. That one extra number per point is the difference between a pretty picture and something you can measure, model and check against." },
      { type: 'p', text: "The numbers are standardised by ASPRS in the LAS specification, and they are the same whether the file came from an airborne survey, a mobile mapping car or a terrestrial scanner that was later processed." },
      {
        type: 'image',
        src: 'blog/images/las-classification-codes-asprs.png',
        localized: true,
        alt: 'Table of ASPRS LAS 1.4 point cloud classification codes 0 to 18 with colour swatches: ground, low, medium and high vegetation, building, noise, water, rail, road, wires, tower, bridge deck',
        caption: 'The ASPRS LAS 1.4 standard classes. Codes 19–63 are reserved; 64–255 are free for project-specific use.',
        width: 1600, height: 900,
        srcSet: [{ src: 'blog/images/las-classification-codes-asprs-800.png', width: 800 }, { src: 'blog/images/las-classification-codes-asprs.png', width: 1600 }],
        sizes: '(max-width: 860px) 100vw, 820px',
        credit: 'IFC Viewer Online',
      },
      {
        type: 'spatial-demo',
        demo: 'poblenou-scan-ifc',
        title: 'Try it: a LAS scan next to its IFC',
        description: 'A LAS site scan of the Poblenou plot loaded with the pavilion model. Open the point cloud panel to colour it by class and toggle classes on and off.',
        poster: 'blog/images/las-classification-codes-asprs.png',
        posterAlt: 'LAS point cloud of a site loaded next to an IFC model in IFC Viewer Online',
        launchLabel: 'Load the scan',
        readyLabel: 'Scan and model ready',
      },
      { type: 'takeaways', items: [
        "Classification is one number per point, standardised by ASPRS: 2 is ground, 6 is building, 3–5 are vegetation, 7 and 18 are noise.",
        "Class 0 means never classified; class 1 means classified as \"none of the above\". An unprocessed scan is all 0s and 1s.",
        "Most useful operations on a scan — terrain, scan-vs-BIM, clearance — start by keeping some classes and hiding the rest.",
      ] },

      { type: 'h2', text: 'The classes that matter most' },
      {
        type: 'table',
        headers: ['Code', 'Class', 'Typical use'],
        rows: [
          ['2', 'Ground', 'Terrain models, contours, cut-and-fill'],
          ['3 / 4 / 5', 'Low / medium / high vegetation', 'Tree surveys; usually hidden for everything else'],
          ['6', 'Building', 'Scan-vs-BIM, façade checks, massing'],
          ['7 / 18', 'Low / high noise', 'Thrown away — reflections, birds, multipath'],
          ['9', 'Water', 'Shorelines, drainage'],
          ['10 / 11', 'Rail / road surface', 'Infrastructure surveys'],
          ['13–16', 'Wires, towers, connectors', 'Power-line corridors and clearance'],
          ['17', 'Bridge deck', 'Bridge inspection'],
        ],
      },
      { type: 'callout', variant: 'info', title: 'LAS 1.4 vs older versions', text: "Codes 13 to 18 were added in LAS 1.4; in LAS 1.0–1.3, 8 meant \"model key-point\" and 12 meant \"overlap\". Both are reserved in 1.4. Old files can use them with the old meaning." },

      { type: 'h2', text: 'Unclassified scans: the 0 and 1 problem' },
      { type: 'p', text: "Terrestrial laser scans of buildings are very often not classified at all. Every point sits in class 0 or 1, and any filter by class either shows everything or nothing. That is not a fault of the viewer; the information is simply not in the file." },
      { type: 'p', text: "For building work you can often do without classes: a horizontal slice gives you a plan, a band over a slab gives you flatness, a section gives you a profile. Those operations use height, not class — and they work on any scan." },
      {
        type: 'p',
        text: ['How those height-based analyses work is in ', { text: 'floor plans, slab flatness and contours from a point cloud', to: 'point-cloud-floor-plan-slab-flatness' }, '.'],
      },

      { type: 'h2', text: 'Using classes in the browser' },
      { type: 'steps', items: [
        { title: 'Open the scan', body: "LAS, LAZ or COPC — together with the IFC, if you want to compare. Large clouds are streamed by level of detail, so you can start working before the whole file is loaded." },
        { title: 'Colour by class', body: "The fastest way to see whether a file is classified at all: one colour everywhere means it is not." },
        { title: 'Show or hide classes', body: "Classes 0 to 15 are individual toggles. Hide vegetation and noise, and the building and ground are left." },
        { title: 'Or use a recipe', body: "Terrain keeps ground and draws contours at a sensible interval. Vegetation removes classes 3, 4, 5 and 7 in one click." },
      ] },
      {
        type: 'p',
        text: ['Putting the classified scan next to the model is covered in ', { text: 'IFC and point clouds in the browser', to: 'ifc-point-cloud-browser-scan-to-bim' }, '.'],
      },
      { type: 'p', text: ['To open your own file, use the ', { text: 'LAS and LAZ viewer', href: 'https://www.ifcvieweronline.eu/las-laz-viewer/' }, '; it reads COPC too.'] },
    ],
  },

  {
    slug: 'point-cloud-floor-plan-slab-flatness',
    title: 'Floor Plans, Slab Flatness and Contours From a Point Cloud, in the Browser',
    excerpt: "Most of what a site team needs from a scan is not a 3D view. It is a plan of what was built, a flatness check before the screed, a terrain with contours, and a clearance that can be quoted. All of them are filters on the same cloud — slices, bands and classes — and none needs desktop software.",
    seoTitle: 'Floor Plans and Slab Flatness From a Point Cloud',
    seoDescription: 'Turn a laser scan into a floor plan, a slab flatness map, a terrain with contours or a scan-vs-BIM check, in the browser — with slices, bands and class filters.',
    date: '2026-10-03',
    readTimeMin: 9,
    category: 'Digital twins',
    categorySlug: 'digital-twins',
    author: 'IFC Viewer Team',
    keywords: ['floor plan from point cloud', 'slab flatness point cloud', 'point cloud contours', 'scan to plan', 'floor flatness survey', 'point cloud slice', 'scan vs BIM browser'],
    faqs: [
      { q: 'How do I get a floor plan from a point cloud?', a: 'Keep only the points in a thin horizontal band about 1.2 m above the floor and look at it from above. Walls, doors and windows appear as lines; most furniture is below the band. IFC Viewer Online does this in one click with its floor-plan recipe.' },
      { q: 'Can I check slab flatness from a laser scan?', a: 'Yes, as a visual first pass: keep a narrow band around the slab level and draw contours at 1 cm. High and low spots show up as rings. For a formal tolerance report, use the scan in a dedicated surveying tool — but the browser check tells you where to look.' },
      { q: 'Do these analyses need a classified scan?', a: 'Slices, bands and contours use height, so they work on any scan. Terrain and vegetation filtering use the ASPRS classes, so they need a classified file.' },
    ],
    content: [
      { type: 'p', text: "A point cloud of a building site is impressive in 3D and almost useless as it is. Nobody on site needs to orbit forty million points. They need answers to ordinary questions: where were the walls actually built, is this slab flat enough for the screed, how far does the ground fall across the plot, does the duct clear the beam." },
      { type: 'p', text: "Every one of those answers is a filter on the same cloud — a slice, a band, a class — plus a camera in the right place. Applied in the browser, they take seconds." },
      {
        type: 'image',
        src: 'blog/images/point-cloud-floor-plan-slice.png',
        localized: true,
        alt: 'Diagram of a point cloud floor plan: a horizontal slice 1.2 m above the floor keeps walls and openings, removes furniture, and seen from above becomes a plan',
        caption: 'A horizontal slice about 1.2 m above the floor, seen from above, is a plan of what was built.',
        width: 1600, height: 900,
        srcSet: [{ src: 'blog/images/point-cloud-floor-plan-slice-800.png', width: 800 }, { src: 'blog/images/point-cloud-floor-plan-slice.png', width: 1600 }],
        sizes: '(max-width: 860px) 100vw, 820px',
        credit: 'IFC Viewer Online',
      },
      {
        type: 'spatial-demo',
        demo: 'poblenou-scan-ifc',
        title: 'Try it: analyse a real scan',
        description: 'A LAS site scan loaded with the pavilion model. In the point cloud panel, the Analyze tab has the floor plan, slab, terrain and vegetation recipes.',
        poster: 'blog/images/point-cloud-floor-plan-slice.png',
        posterAlt: 'LAS point cloud of a site loaded next to an IFC model in IFC Viewer Online',
        launchLabel: 'Load the scan',
        readyLabel: 'Scan and model ready',
      },

      { type: 'h2', text: 'Six analyses, one cloud' },
      {
        type: 'table',
        headers: ['Analysis', 'What it does', 'Needs'],
        rows: [
          ['Floor plan', 'Slice 1.2 m above the floor (±0.3 m), top view', 'Any scan'],
          ['Slab flatness', 'Band ±8 cm around a picked slab, 1 cm contours', 'Any scan'],
          ['Terrain', 'Ground class only, coloured by elevation, contours', 'Classified scan'],
          ['Remove vegetation', 'Hide vegetation and low noise', 'Classified scan'],
          ['Scan vs BIM', 'Scan in one flat colour over the model', 'Scan + IFC'],
          ['Clearance', 'Measure point-to-point on the cloud', 'Any scan'],
        ],
      },

      { type: 'h2', text: 'A floor plan from a slice' },
      { type: 'p', text: "Drawing convention cuts a plan about 1.2 metres above the floor: high enough to catch walls, door and window openings, low enough to pass under most furniture and over skirting. A point cloud cut the same way and seen from above is a plan of the building as built — which is exactly what you need to compare against the design, or to start a survey drawing." },
      { type: 'callout', variant: 'tip', text: "If the plan looks noisy, the slice is probably catching a worktop or a radiator. Move it up 20 cm. If walls look broken, there are openings or the scanner did not see behind furniture — the band cannot show what was never scanned." },

      { type: 'h2', text: 'Slab flatness before the screed' },
      { type: 'p', text: "Pick a point on the slab, keep only a narrow band around that height, and draw contours every centimetre. A flat slab shows few, widely spaced rings; a slab with a dip or a hump shows tight rings exactly where the problem is. It is a fast visual first pass that tells you where to send the level — not a substitute for a formal tolerance survey, but it often saves one." },

      { type: 'h2', text: 'Terrain and vegetation: where classes come in' },
      { type: 'p', text: "Terrain uses the ASPRS ground class: keep class 2, colour by elevation, draw contours at an interval chosen from the height range. Removing vegetation hides classes 3, 4 and 5 and the low-noise class 7. Both only work on scans that were classified — an unprocessed terrestrial scan has everything in class 0 or 1." },
      {
        type: 'p',
        text: ['The full class table, and how to tell whether your file is classified at all, is in ', { text: 'LAS classification codes explained', to: 'las-point-cloud-classification-codes' }, '.'],
      },

      { type: 'h2', text: 'Scan vs BIM and clearance' },
      { type: 'p', text: "With the IFC loaded, painting the scan a single strong colour makes deviations obvious: wherever the colour shows through or stands proud of the model, the building differs from the design. When something looks wrong, measure it on the cloud — snap to points, take the distance, and keep the dimension in the screenshot you send." },
      {
        type: 'p',
        text: ['Aligning a scan with a model in the first place is covered in ', { text: 'IFC and point clouds in the browser', to: 'ifc-point-cloud-browser-scan-to-bim' }, '; tracking progress over time with repeated scans in ', { text: '4D construction progress from temporal point clouds', to: '4d-construction-progress-ifc-temporal-point-cloud' }, '.'],
      },
      { type: 'p', text: ['If your scan is an E57, the ', { text: 'E57 viewer', href: 'https://www.ifcvieweronline.eu/e57-viewer/' }, ' page says what is read from the file and what is not.'] },
    ],
  },

  {
    slug: 'ifc-4-3-infrastructure-explained',
    title: 'IFC 4.3 Explained: Bridges, Roads, Railways and Alignments',
    excerpt: "IFC 4.3 is the release that took IFC out of buildings. Bridges, roads, railways and ports are now first-class facilities, positioned along alignments instead of on storeys. What changed, what it means for the models you receive, and what to check when the first IFC4X3 file lands on your desk.",
    seoTitle: 'IFC 4.3 (IFC4x3) Explained: What Changed Since IFC4',
    seoDescription: 'What IFC 4.3 adds to IFC4: bridges, roads, railways, alignments and renamed classes. With a real IFC4x3 bridge you can open, and what to check in yours.',
    date: '2026-10-03',
    dateModified: "2026-12-24",
    readTimeMin: 11,
    category: 'Tools & comparisons',
    categorySlug: 'tools',
    author: 'IFC Viewer Team',
    keywords: ['IFC 4.3', 'IFC4X3', 'IFC infrastructure', 'IfcAlignment', 'IfcBridge', 'IfcRoad', 'IfcRailway', 'ISO 16739-1:2024', 'IFC for civil engineering'],
    faqs: [
      { q: 'What is IFC 4.3?', a: 'The version of IFC published as ISO 16739-1:2024. It extends IFC from buildings to infrastructure: bridges, roads, railways and marine facilities become facilities in their own right, alongside IfcBuilding, and alignments let elements be positioned by distance along a route.' },
      { q: 'What is the difference between IFC4 and IFC 4.3?', a: 'IFC 4.3 keeps IFC4 and adds infrastructure: the IfcFacility family (IfcBridge, IfcRoad, IfcRailway, IfcMarineFacility) with their parts, IfcAlignment and linear placement, new element types for civil work, and some renames — IfcBuildingElement became IfcBuiltElement. Files declare FILE_SCHEMA IFC4X3.' },
      { q: 'Can I open an IFC 4.3 file in the browser?', a: "Yes. IFC Viewer Online opens IFC4X3 files, draws pavement, track, earthworks, signals and bridge elements, and runs the checks and IDS specifications against them. The alignment appears in the tree but is not drawn as a line." },
    ],
    content: [
      { type: 'p', text: "For most of its life, IFC was a building format. Roads, bridges and railways were modelled in other tools, exchanged in other formats, or forced into IFC as buildings with very long storeys. IFC 4.3 — published as ISO 16739-1:2024 — ends that." },
      { type: 'p', text: "If you work on infrastructure, it is the version that finally describes your projects. If you work on buildings, it still matters: it is the current version, and some names you rely on changed." },
      { type: "h2", text: "Open an IFC 4.3 file" },
      { type: "p", text: ["Drop the .ifc file on ", { text: "IFC Viewer Online", href: "https://www.ifcvieweronline.eu/" }, ". It opens in the browser and is not uploaded unless you choose to. You get the 3D model, the tree with its bridges, roads and parts, and the list of checks."] },
      { type: "p", text: "Not every IFC 4.3 class has a shape on screen. We ran buildingSMART's own sample files through the viewer's converter to see which ones do. \"Listed\" means that the tree shows the name and class, but nothing is drawn." },
      {
        type: "table",
        headers: ["In the file", "In the viewer", "What we tested"],
        rows: [
          ["Pavement, earthworks and road markings: IfcCourse, IfcEarthworksFill, IfcSurfaceFeature", "Drawn", "Sample road: 52 of 52"],
          ["Track and ballast: IfcRail, IfcTrackElement, IfcCourse", "Drawn", "Sample railway: 72 of 72"],
          ["Bridge elements: IfcBeam, IfcColumn, IfcSlab, IfcFooting and others", "Drawn", "Sample bridges: 48 of 48"],
          ["Facilities and parts: IfcBridge, IfcRoad, IfcRailwayPart and others", "Listed. They group elements; the elements are drawn", "3 bridges, 5 roads and 2 railways"],
          ["Alignment: IfcAlignment", "Listed only", "Test bridge: 1 in the tree, no line in 3D"],
          ["Stations along the alignment: IfcReferent", "In the tree. Drawn if the file gives them a shape", "Test bridge: 3 of 3 in the tree, none has a shape"],
          ["Signals, bearings and kerbs: IfcSignal, IfcBearing, IfcKerb", "Drawn when their position can be read", "A bearing and a kerb in a file of our own. 2 signals in a railway test were left out: their height along the vertical curve came out wrong"],
          ["Shapes swept along the alignment: IfcSectionedSolidHorizontal", "Some drawn, some empty", "Test bridge: 8 of 8. Implementers Forum solids: 0 of 6"],
          ["Elements placed by distance: IfcLinearPlacement", "Drawn, or left out and listed after loading if the position cannot be read", "Right on a plan curve. Two sleepers on a track curve with cant are left out"],
        ],
        caption: "Tested on 24 December 2026.",
      },
      {
        type: "image",
        src: "blog/images/ifc-4-3-drawn-and-listed.jpg",
        alt: "Girder bridge with its deck raised: five beams, a slab and two railings are drawn, and a label says the alignment is only listed",
        caption: "A test bridge from buildingSMART's validation rules, with the deck raised for the picture. The viewer draws its five beams, the slab and both railings. The alignment that shapes them is only a name in the tree.",
        width: 1600, height: 900,
        localized: true,
        srcSet: [{ src: "blog/images/ifc-4-3-drawn-and-listed-800.webp", width: 800 }, { src: "blog/images/ifc-4-3-drawn-and-listed.webp", width: 1600 }],
        sizes: "(max-width: 860px) 100vw, 820px",
        credit: "IFC: © buildingSMART International Ltd., github.com/buildingSMART/ifc-gherkin-rules (MIT)",
      },
      { type: "p", text: "If something is missing, look for it in the tree first. If it is there, the element is in the file and the viewer does not draw it. Ask the sender for a second export with mesh geometry: the mesh version of those same sleepers opened in the right place. To work on the axis, the profile or the cant, use the program that made the alignment." },
      { type: "p", text: ["The road, railway and bridges are in ", { text: "buildingSMART's sample files", href: "https://github.com/buildingSMART/Certification-datasets" }, " (CC BY 4.0), and the test bridge and signals in its ", { text: "validation rule tests", href: "https://github.com/buildingSMART/ifc-gherkin-rules" }, " (MIT). The sleepers and the six solids come from the ", { text: "Implementers Forum", href: "https://github.com/buildingSMART/IFC4.x-IF" }, "."] },
      {
        type: 'image',
        src: 'blog/images/ifc-4-3-facility-hierarchy.png',
        localized: true,
        alt: 'IFC 4.3 facility hierarchy: IfcSite aggregates IfcBuilding, IfcBridge, IfcRoad, IfcRailway and IfcMarineFacility, each with its parts, plus IfcAlignment and IfcLinearPlacement',
        caption: 'In IFC 4.3, a building is one kind of facility. Bridges, roads, railways and marine facilities sit beside it, each with its own parts.',
        width: 1600, height: 900,
        srcSet: [{ src: 'blog/images/ifc-4-3-facility-hierarchy-800.png', width: 800 }, { src: 'blog/images/ifc-4-3-facility-hierarchy.png', width: 1600 }],
        sizes: '(max-width: 860px) 100vw, 820px',
        credit: 'IFC Viewer Online',
      },
      {
        type: 'tool-demo',
        demo: 'ifc43-bridge',
        title: 'Try it: an IFC 4.3 bridge',
        description: 'The buildingSMART IFC 4.3 sample bridge: a deck on piers, modelled as IfcBridge with its parts instead of storeys.',
        poster: 'blog/images/ifc-4-3-facility-hierarchy.png',
        posterAlt: 'IFC 4.3 bridge sample model from buildingSMART open in IFC Viewer Online',
        launchLabel: 'Open the bridge',
        hint: "Click the deck, a pier or a sign to see its IFC 4.3 class and properties.",
      },
      { type: 'takeaways', items: [
        "IFC 4.3 adds infrastructure facilities — bridge, road, railway, marine — beside the building.",
        "Alignments describe a route; linear placement positions elements by distance along it.",
        "Files declare FILE_SCHEMA IFC4X3. Some names changed: IfcBuildingElement is now IfcBuiltElement.",
      ] },

      { type: 'h2', text: 'From storeys to facility parts' },
      { type: 'p', text: "Buildings are organised by storeys. A road is not — it is organised by sections along its length, and a bridge by its structural parts. IFC 4.3 generalises the spatial structure so each facility has the kind of part that makes sense for it:" },
      {
        type: 'table',
        headers: ['Facility', 'Parts', 'Typical elements'],
        rows: [
          ['IfcBuilding', 'IfcBuildingStorey', 'Walls, slabs, doors, spaces'],
          ['IfcBridge', 'IfcBridgePart (deck, pier, abutment…)', 'Beams, bearings, piers'],
          ['IfcRoad', 'IfcRoadPart (carriageway, shoulder…)', 'Pavement layers, kerbs, signs'],
          ['IfcRailway', 'IfcRailwayPart (track structure…)', 'Rails, sleepers, ballast'],
          ['IfcMarineFacility', 'IfcMarinePart', 'Quay walls, fenders, mooring'],
        ],
      },
      {
        type: 'image',
        src: 'blog/images/ifc-bridge-parts-not-storeys.jpg',
        alt: "Road bridge pulled apart into its IfcBridgePart pieces: deck, superstructure, approaches and piers",
        caption: "The road bridge in buildingSMART’s IFC4X3 sample has 10 IfcBridgePart: a deck, a superstructure, a substructure with three piers, and two approaches with an abutment each. Every element hangs from a part, not from a storey. Parts are pulled apart for the picture.",
        width: 1600, height: 900,
        localized: true,
        srcSet: [{ src: 'blog/images/ifc-bridge-parts-not-storeys-800.webp', width: 800 }, { src: 'blog/images/ifc-bridge-parts-not-storeys.webp', width: 1600 }],
        sizes: '(max-width: 860px) 100vw, 820px',
        credit: "IFC: Infra-Bridge.ifc, © buildingSMART International Ltd., github.com/buildingSMART/Sample-Test-Files (CC BY 4.0)",
      },
      {
        type: 'p',
        text: ['The general idea — aggregation for the spatial tree, containment for the elements — is the same as for buildings; it is explained with diagrams in ', { text: 'the IFC spatial structure explained', to: 'ifc-spatial-structure-explained' }, '.'],
      },

      { type: 'h2', text: 'Alignments and linear placement' },
      { type: 'p', text: "Infrastructure is described along a route. IfcAlignment carries the horizontal geometry (lines, arcs, transition curves), the vertical profile and, for railways, the cant. Elements can then be positioned with IfcLinearPlacement — \"at chainage 1+250, 3.5 m left of the centreline\" — rather than only by x, y and z. That is how engineers think about a road, and it survives the alignment being redesigned." },

      { type: 'h2', text: 'What changed for building models too' },
      { type: 'ul', items: [
        "IfcBuildingElement is now IfcBuiltElement. Tools and IDS specifications that hard-code the old name miss elements in IFC4X3 files.",
        "Georeferencing matters more. Infrastructure is large and long; a model without proper IfcMapConversion is unusable at that scale.",
        "The schema declared in the header is IFC4X3. Check it before you check anything else — the same rule set can behave differently across versions.",
      ] },
      {
        type: 'p',
        text: ['How the header, the schema and the entity names fit together in a file is shown in ', { text: "what's inside an IFC file", to: 'ifc-file-format-explained' }, '.'],
      },

      { type: 'h2', text: 'Checking the first IFC4X3 file you receive' },
      { type: 'steps', items: [
        { title: 'Confirm the schema', body: "FILE_SCHEMA should say IFC4X3_ADD2, the identifier of the published version (4.3.2.0). IFC4X3_RC followed by a number is a draft from before publication. Some exporters still write IFC4 with infrastructure squeezed into building entities." },
        { title: 'Read the spatial tree', body: "Facilities and their parts should be there — not one IfcBuilding with storeys named \"km 1\", \"km 2\"." },
        { title: "Compare the tree with the 3D view", body: "Look for the alignment, its stations and the signals in the tree, then on screen. What is listed but not drawn is in the table above." },
        { title: 'Check the georeferencing', body: "Place the model on a map. A road that lands in the sea has a coordinate problem, not a modelling one." },
        { title: 'Run your checks against the right names', body: "IDS specifications and rule sets written for IFC4 may need IfcBuiltElement instead of IfcBuildingElement." },
      ] },
      { type: "p", text: ["Our checks gave no errors on the ten IFC 4.3 files of the buildingSMART sample scene. They do warn when an IfcAlignment is contained in the site, because IFC 4.3 wants it under the project. To check that a file follows the schema itself, use the ", { text: "buildingSMART Validation Service", href: "https://validate.buildingsmart.org/" }, "."] },
      {
        type: 'p',
        text: ['Placing a georeferenced model on a 3D map is covered in ', { text: 'viewing an IFC on a 3D map', to: 'view-ifc-on-3d-map-online' }, '; writing checks that work across versions in ', { text: 'IDS explained', to: 'ids-information-delivery-specification-guide' }, '.'],
      },
    ],
  },

  {
    slug: 'ifc-classification-uniclass-omniclass',
    title: 'IFC Classification Explained: Uniclass, OmniClass and How Codes Live in the Model',
    excerpt: "A classification code is the bridge between a model and everything that happens after it — cost plans, specifications, asset registers. In IFC it is not a property but a relationship, which is why so many exports lose it. How it works, which system to use, and how to check it.",
    seoTitle: 'IFC Classification: Uniclass, OmniClass and IFC Codes',
    seoDescription: 'How classification works in IFC: IfcClassificationReference, Uniclass vs OmniClass vs CCI, why codes go missing on export, and how to check them with IDS.',
    date: '2026-10-03',
    readTimeMin: 9,
    category: 'Validation',
    categorySlug: 'validation',
    author: 'IFC Viewer Team',
    keywords: ['IFC classification', 'Uniclass IFC', 'OmniClass IFC', 'IfcClassificationReference', 'Uniclass vs OmniClass', 'BIM classification system', 'classification codes IFC export'],
    faqs: [
      { q: 'How is classification stored in an IFC file?', a: 'Through a relationship: IfcRelAssociatesClassification links one or more elements to an IfcClassificationReference, which holds the code (for example Ss_25_10_30) and points to an IfcClassification that names the system and edition (for example Uniclass 2015). It is not a property in a property set, although some exporters also write the code as one.' },
      { q: 'Which classification system should I use, Uniclass or OmniClass?', a: 'The one your client and contract require. Uniclass 2015 is standard in the UK and on many ISO 19650 projects; OmniClass is common in North America; CCI is spreading in the Nordics and Central Europe; NL-SfB is used in the Netherlands and Belgium. Mixing systems on one project is what causes trouble.' },
      { q: 'How can I check that every element has a classification code?', a: 'Write an IDS specification with a classification facet in its requirements — for example every IfcWall must have a Uniclass code starting with Ss_25 — and run it against the model. IFC Viewer Online evaluates the classification facet, including hierarchical codes, in the browser.' },
    ],
    content: [
      { type: 'p', text: "Ask a quantity surveyor, a specification writer and a facilities manager what they need from a model, and the first answer from all three is the same: tell me what each thing is, in my terms. That is what classification does. A wall is not just an IfcWall; it is Ss_25_10_30 in Uniclass, a specific system with a cost line, a specification clause and a maintenance regime." },
      { type: 'p', text: "IFC carries that code — but not where most people look for it, which is why so many exports arrive without it." },
      {
        type: 'image',
        src: 'blog/images/ifc-classification-reference-chain.png',
        localized: true,
        alt: 'Diagram of IFC classification: IfcWall linked by IfcRelAssociatesClassification to IfcClassificationReference Ss_25_10_30 and IfcClassification Uniclass 2015, with a table comparing Uniclass, OmniClass, CCI and NL-SfB',
        caption: 'A classification code reaches an element through a relationship, not a property. The reference holds the code; the classification names the system.',
        width: 1600, height: 900,
        srcSet: [{ src: 'blog/images/ifc-classification-reference-chain-800.png', width: 800 }, { src: 'blog/images/ifc-classification-reference-chain.png', width: 1600 }],
        sizes: '(max-width: 860px) 100vw, 820px',
        credit: 'IFC Viewer Online',
      },
      { type: 'takeaways', items: [
        "In IFC, classification is a relationship to a classification reference, not a property.",
        "A code means nothing without its system: Ss_25_10_30 is Uniclass; 21-02 10 10 is OmniClass.",
        "Check codes with an IDS classification facet — system and code together — on every delivery.",
      ] },

      { type: 'h2', text: 'How the code is stored' },
      { type: 'ol', items: [
        "IfcClassification names the system and edition — Uniclass 2015, OmniClass, CCI.",
        "IfcClassificationReference holds one code (Identification) and its name, and points to the system — directly, or through parent references for hierarchical codes.",
        "IfcRelAssociatesClassification links that reference to one or many elements, or to element types.",
      ] },
      { type: 'callout', variant: 'warning', title: 'Why codes go missing on export', text: "Many authoring tools keep the classification in a parameter. Unless the export is set to map that parameter to IfcClassificationReference, the code either disappears or arrives as a plain text property — readable by people, invisible to tools that look for real classification." },

      { type: 'h2', text: 'Which system?' },
      {
        type: 'table',
        headers: ['System', 'Where it is common', 'Structure'],
        rows: [
          ['Uniclass 2015', 'UK; many ISO 19650 projects', 'Tables by prefix (Ss systems, Pr products, EF elements…) with hierarchical codes'],
          ['OmniClass', 'North America', 'Numbered tables (21 elements, 23 products…)'],
          ['CCI', 'Denmark, Estonia, Czechia and others', 'Classes by component and construction'],
          ['NL-SfB', 'Netherlands and Belgium', 'Numeric element codes'],
        ],
        caption: 'The right answer is the one in the contract. The wrong answer is two systems on the same project.',
      },

      { type: 'h2', text: 'Hierarchy: why Ss_25 matches Ss_25_10_30' },
      { type: 'p', text: "Codes in Uniclass and similar systems are hierarchical: Ss_25_10_30 sits under Ss_25_10, which sits under Ss_25. A requirement such as \"every wall is classified under Ss_25\" should accept the deeper code. Good checkers follow the chain of references; naive ones compare strings and fail elements that are perfectly classified." },

      { type: 'h2', text: 'Checking classification on a delivery' },
      { type: 'steps', items: [
        { title: 'Agree system and depth in the BEP', body: "\"Uniclass 2015, Systems table, to at least level 3, on all physical elements.\"" },
        { title: 'Write it as an IDS specification', body: "Applicability: the element classes that must be classified. Requirement: a classification facet with the system and the code pattern." },
        { title: 'Run it on every revision', body: "Failures come back per element, with the reason — missing code, wrong system, code outside the allowed range." },
        { title: 'Watch it across versions', body: "A comparison between revisions shows classification changes as their own category — useful when cost or FM teams depend on the codes." },
      ] },
      {
        type: 'p',
        text: ['Writing the specification is covered in ', { text: 'IDS explained', to: 'ids-information-delivery-specification-guide' }, '; comparing revisions in ', { text: 'how to compare two IFC versions', to: 'compare-ifc-versions-what-changed' }, '; and why classification matters at handover in ', { text: 'COBie from IFC', to: 'cobie-from-ifc-fm-handover' }, '.'],
      },
    ],
  },

  {
    slug: 'ifc-spatial-structure-explained',
    title: 'IFC Spatial Structure Explained: Project, Site, Building, Storey and Space (With Diagrams)',
    excerpt: "Every IFC model hangs from the same tree: Project, Site, Building, Storey, Space. Most of the problems people blame on viewers — elements in no storey, plans that cut through slabs, models two kilometres away — are problems in that tree. Here it is, drawn out, with the mistakes that break it.",
    seoTitle: 'IFC Spatial Structure Explained, With Diagrams',
    seoDescription: 'The IFC spatial hierarchy drawn out: Project, Site, Building, Storey, Space; aggregation vs containment; placements; and the errors that break the tree.',
    date: '2026-10-02',
    readTimeMin: 10,
    category: 'Export fixes',
    categorySlug: 'export-fixes',
    author: 'IFC Viewer Team',
    keywords: ['IFC spatial structure', 'IFC hierarchy', 'IfcBuildingStorey', 'IfcSpace', 'IFC spatial tree diagram', 'IfcRelContainedInSpatialStructure', 'IfcRelAggregates', 'IFC project site building storey'],
    faqs: [
      { q: 'What is the IFC spatial structure?', a: 'The tree every IFC model is organised in: one IfcProject, which aggregates one or more IfcSite, which aggregate IfcBuilding (or, in IFC4.3, other facilities such as bridges and roads), which aggregate IfcBuildingStorey, which aggregate IfcSpace. Physical elements such as walls and doors are then contained in one of those spatial elements, usually a storey.' },
      { q: 'What is the difference between aggregation and containment in IFC?', a: 'Aggregation (IfcRelAggregates) builds the spatial tree itself: a building is made of storeys, a storey of spaces. Containment (IfcRelContainedInSpatialStructure) places a physical element in that tree, and each element can be contained in only one spatial element. An element can additionally be referenced in others with IfcRelReferencedInSpatialStructure — a column spanning two storeys, for example.' },
      { q: 'Why does my IFC show elements outside every storey?', a: 'Because they were exported without a containment relationship, or contained directly in the building or site. Plan cuts, schedules, COBie and most checkers work storey by storey, so those elements silently drop out. The fix is usually the level assignment in the authoring tool, not the viewer.' },
    ],
    content: [
      { type: 'p', text: "Open any IFC model in any viewer and the first thing you see, before a single wall, is a tree: the project at the top, a site, a building, a list of storeys. It looks like a navigation aid. It is actually the backbone of the file, and a surprising number of problems that get blamed on viewers, exports or checkers are problems in that tree." },
      { type: 'p', text: "This guide draws the tree out, explains the two different relationships that build it, and lists the mistakes that break it — with what each one does downstream." },
      { type: "p", text: ["To see whether the tree in your own model holds, open it in the ", { text: "free IFC validator", href: "https://www.ifcvieweronline.eu/ifc-validator/" }, ": it flags elements in no storey, missing buildings or storeys and storeys out of order, and shows each one in 3D."] },
      {
        type: 'image',
        src: 'blog/images/ifc-spatial-structure-hierarchy.png',
        localized: true,
        alt: 'Diagram of the IFC spatial structure: IfcProject aggregates IfcSite, IfcBuilding, IfcBuildingStorey and IfcSpace, with walls, doors, slabs and columns contained in a storey',
        caption: 'The IFC spatial structure. Blue lines are aggregation (the spatial tree); dashed green lines are containment (each element in exactly one storey).',
        width: 1600,
        height: 900,
        srcSet: [{ src: 'blog/images/ifc-spatial-structure-hierarchy-800.png', width: 800 }, { src: 'blog/images/ifc-spatial-structure-hierarchy.png', width: 1600 }],
        sizes: '(max-width: 860px) 100vw, 820px',
        credit: 'IFC Viewer Online',
      },
      {
        type: 'tool-demo',
        demo: 'federated-disciplines',
        title: 'Try it: explore a spatial tree',
        description: 'Three discipline files of the same building in one scene, each with its own spatial tree from project to elements.',
        poster: 'blog/images/ifc-spatial-structure-hierarchy.png',
        posterAlt: 'Spatial tree of a federated IFC model in IFC Viewer Online',
        launchLabel: 'Open the model',
        hint: 'Click any element to see its IFC class and properties.',
      },
      { type: 'takeaways', items: [
        "The spatial tree is built by aggregation: Project → Site → Building → Storey → Space.",
        "Physical elements are not part of the tree. They are contained in one spatial element — usually a storey — by a separate relationship.",
        "An element with no containment is not \"somewhere in the building\". For plan cuts, schedules, COBie and most checks, it does not exist.",
      ] },

      { type: 'h2', text: 'The five levels, and what each one is for' },
      {
        type: 'table',
        headers: ['Entity', 'What it represents', 'What it carries'],
        rows: [
          ['IfcProject', 'The whole project — exactly one per file', 'Units, representation contexts, the root of everything'],
          ['IfcSite', 'The plot of land', 'Reference latitude/longitude and elevation; the georeferencing starts here'],
          ['IfcBuilding', 'A building on the site', 'Name, address, elevation of the ground floor'],
          ['IfcBuildingStorey', 'A level', 'Elevation — what plan cuts and level-based schedules rely on'],
          ['IfcSpace', 'A room or zone of air', 'Name, long name, area, volume — the room programme'],
        ],
        caption: 'In IFC4.3 the building level generalises to facilities: IfcBridge, IfcRoad, IfcRailway and IfcMarineFacility sit where IfcBuilding sits, with facility parts below them.',
      },

      { type: 'h2', text: 'Two relationships, not one' },
      { type: 'p', text: "The single most useful thing to understand about the spatial structure is that two different relationships are at work, and they mean different things." },
      { type: 'ul', items: [
        "IfcRelAggregates builds the spatial tree. A building is decomposed into storeys; a storey into spaces. This is whole–part.",
        "IfcRelContainedInSpatialStructure puts a physical element — a wall, a door, a pump — in that tree. Each element can be contained in exactly one spatial element.",
        "IfcRelReferencedInSpatialStructure adds secondary references: a column that spans two storeys is contained in one and referenced in the other.",
      ] },
      { type: 'callout', variant: 'tip', text: "If you remember one rule: spaces are aggregated into a storey; walls are contained in a storey. A wall is never \"part of\" a storey in IFC terms, and a space is never \"contained\" in one." },

      { type: 'h2', text: 'Where the model is: placements down the tree' },
      { type: 'p', text: "The spatial tree also carries the coordinate system. Each element's position is an IfcLocalPlacement relative to its parent's placement — wall relative to storey, storey relative to building, building relative to site. The model's position on Earth is decided once, at the top." },
      {
        type: 'image',
        src: 'blog/images/ifc-local-placement-chain.png',
        localized: true,
        alt: 'Diagram of the IFC local placement chain: IfcMapConversion, IfcSite, IfcBuilding, IfcBuildingStorey and IfcWall, each placed relative to its parent',
        caption: 'Placements are relative to their parent. Real-world coordinates belong at the top, in the georeferencing — not in every element.',
        width: 1600,
        height: 900,
        srcSet: [{ src: 'blog/images/ifc-local-placement-chain-800.png', width: 800 }, { src: 'blog/images/ifc-local-placement-chain.png', width: 1600 }],
        sizes: '(max-width: 860px) 100vw, 820px',
        credit: 'IFC Viewer Online',
      },
      {
        type: 'p',
        text: ['When real-world coordinates are pushed down into every element instead, models jitter on screen and federated files land kilometres apart. The full story is in ', { text: 'IFC coordinates and georeferencing', to: 'ifc-coordinates-georeferencing' }, '.'],
      },

      { type: 'h2', text: 'Six mistakes that break the tree' },
      {
        type: 'table',
        headers: ['Mistake', 'Usual cause', 'What breaks downstream'],
        rows: [
          ['Elements contained in no storey', 'Elements hosted on a reference level, or created in a group', 'Plan cuts, level schedules, COBie locations'],
          ['Elements contained directly in IfcBuilding or IfcSite', 'Export setting, or site elements modelled without a level', 'Storey-based checks skip them'],
          ['Storeys with wrong elevations', 'Unit or base-point mismatch on export', 'Plan cuts through slabs, wrong levels in schedules'],
          ['No IfcSpace at all', 'Rooms not exported, or exported as plain geometry', 'Room programme, areas, COBie Space sheet'],
          ['Two IfcBuilding where one was meant', 'Linked files exported separately', 'Duplicate storeys, confused federation'],
          ['Storeys named differently per discipline', 'No agreed level naming', 'Federated models that do not line up by level'],
        ],
      },
      {
        type: 'p',
        text: ['Most of these are export settings rather than modelling, and most of them are visible in the first ten seconds of opening a file — if you look at the tree before the geometry. The checks behind them are part of ', { text: 'how to validate an IFC file', to: 'how-to-validate-ifc-file' }, ', and the per-tool export settings are in ', { text: 'why Revit IFC exports break', to: 'revit-ifc-export-breaks' }, '.'],
      },

      { type: 'h2', text: 'Checking the spatial structure in a minute' },
      { type: 'steps', items: [
        { title: 'Open the file and read the tree first', body: "One project, one site, the buildings you expect, the storeys you expect — in order, with sensible names." },
        { title: 'Check storey elevations', body: "They should increase, and match the drawings within the tolerance you agreed. Units are the usual suspect when they are out by a factor of 1000." },
        { title: 'Look for elements outside every storey', body: "Validation flags them. An element in the building but not in a storey is the common case." },
        { title: 'Cut a plan per storey', body: "If the cut slices through a slab or misses the walls, the elevation or the containment is wrong. See how per-storey cuts are placed in the guide to measuring." },
        { title: 'Check spaces', body: "If the project needs a room programme or COBie, every room should be an IfcSpace with a name — not a coloured volume." },
      ] },
      { type: 'related', to: 'ifc-elements-wrong-storey' },
      {
        type: 'p',
        text: ['The plan-cut step is described in ', { text: 'how to measure an IFC model online', to: 'measure-ifc-model-online' }, '; why spaces matter for handover is in ', { text: 'COBie from IFC', to: 'cobie-from-ifc-fm-handover' }, '.'],
      },
    ],
  },

  {
    slug: 'ifc-file-format-explained',
    title: "What's Inside an IFC File? The Format Explained With Diagrams",
    excerpt: "An IFC file is a text file that describes a building, one numbered line at a time. Follow one wall of a real file you can download: its name, its shape, its storey and its properties.",
    seoTitle: "What's Inside an IFC File? Format Explained With Diagrams",
    seoDescription: 'How an IFC file is structured: the STEP header and schema, numbered instances, GlobalIds, entity inheritance and how property sets attach to elements.',
    date: '2026-10-02',
    dateModified: '2026-12-24',
    readTimeMin: 11,
    category: 'Tools & comparisons',
    categorySlug: 'tools',
    author: 'IFC Viewer Team',
    keywords: ['IFC file format', 'IFC file structure', 'STEP file IFC', 'ISO 10303-21', 'IFC schema explained', 'IFC GlobalId', 'IFC entity hierarchy', 'IFC property set structure'],
    faqs: [
      { q: 'What format is an .ifc file?', a: 'Usually a STEP physical file (ISO 10303-21): plain text with a header that names the schema (IFC2X3, IFC4 or IFC4X3) and a data section where each line is one numbered instance such as #73=IFCWALL(...). The same data can also be stored as ifcXML, or compressed as ifcZIP.' },
      { q: 'What is the difference between an express ID and a GlobalId?', a: 'The express ID is the line number (#73): it is local to one file and can change with every export. The GlobalId is a 22-character compressed GUID stored as the first attribute of every rooted entity; it is meant to stay the same for the life of the element and is what comparisons, BCF and FM systems rely on.' },
      { q: 'Where are properties stored in an IFC file?', a: 'Not on the element itself. Properties live in property sets (IfcPropertySet), which are attached to elements through IfcRelDefinesByProperties, or to element types — and every occurrence of a type inherits the type\'s property sets.' },
    ],
    references: [
      { id: 'formats', title: 'IFC formats', source: 'buildingSMART International', url: 'https://technical.buildingsmart.org/standards/ifc/ifc-formats/' },
    ],
    content: [
      { type: 'p', text: "An IFC file is a text file that describes a building. Each wall, door or space is a numbered line with its class, its name and links to other lines. The format is an open standard, ISO 16739, so programs from different makers can read the same model." },
      { type: 'p', text: ['The quickest way to understand it is to follow one wall in a real file. ', { text: 'Download hello-world.ifc', href: 'https://www.ifcvieweronline.eu/samples/ifc/hello-world.ifc' }, ', our sample with three walls and a floor: it is under 10 KB, so any text editor opens it. You can also ', { text: 'see it in 3D', href: 'https://www.ifcvieweronline.eu/?model=https%3A%2F%2Fwww.ifcvieweronline.eu%2Fsamples%2Fifc%2Fhello-world.ifc&name=hello-world.ifc' }, '.'] },
      {
        type: 'image', localized: true,
        src: 'blog/images/ifc-file-one-wall-line-by-line.jpg',
        alt: 'Five lines of an IFC file beside the wall they describe, in red: the wall, its shape, its storey, the link to its property set and one property',
        caption: 'The lines come from hello-world.ifc. Search for #73 in the file to find them; the symbol … marks what is left out.',
        width: 1600, height: 900,
        srcSet: [{ src: 'blog/images/ifc-file-one-wall-line-by-line-800.webp', width: 800 }, { src: 'blog/images/ifc-file-one-wall-line-by-line.webp', width: 1600 }],
        sizes: '(max-width: 860px) 100vw, 820px',
        credit: 'IFC Viewer Online',
      },
      { type: 'h2', text: 'The three file types: .ifc, .ifczip and .ifcxml' },
      {
        type: 'table',
        headers: ['File', 'What it is', 'Size compared with .ifc', 'Opens in our viewer'],
        rows: [
          ['.ifc', 'STEP text (ISO 10303-21). The usual one', '100 %', 'Yes'],
          ['.ifczip', 'The same file, compressed', '17 %', 'Yes'],
          ['.ifcxml', 'The same data written as XML', '113 %', 'No. Export it as .ifc'],
        ],
        caption: 'Sizes are the approximate values that buildingSMART gives. Your file will differ.',
        layout: 'cards',
      },
      { type: 'p', text: [{ text: 'buildingSMART recommends the STEP text file', cite: 'formats' }, ' when you want the widest compatibility.'] },
      { type: 'takeaways', items: [
        "An IFC file is a list of numbered instances. The numbers are local to the file and can change with every export.",
        "The GlobalId — the 22-character string inside each instance — is the identity that is meant to last.",
        "Almost everything interesting, including properties and spatial containment, is attached through relationship entities rather than stored on the element.",
      ] },

      { type: 'h2', text: 'The header: which schema, which view' },
      { type: 'p', text: "The file opens with ISO-10303-21; and a short HEADER section. Three lines in it matter:" },
      { type: 'ul', items: [
        "FILE_DESCRIPTION names the model view definition — Coordination View, Reference View, Design Transfer View — which defines the subset of IFC the exporter intended to use.",
        "FILE_NAME records the file name, timestamp, author and the authoring application.",
        "FILE_SCHEMA names the schema: IFC2X3, IFC4 or IFC4X3. In hello-world.ifc it is IFC4. Every line below it is read against that schema; the same entity can have different attributes in different versions.",
      ] },
      {
        type: 'p',
        text: ['Choosing between schema versions is its own topic: ', { text: 'IFC2x3 vs IFC4', to: 'ifc2x3-vs-ifc4' }, '.'],
      },

      { type: 'h2', text: 'The data: one instance per line' },
      { type: 'p', text: "After DATA; every line has the same shape: a number, an entity name, and a list of attributes in the order the schema defines them." },
      { type: 'code', lang: 'text', text: "#73=IFCWALL('3t7Pg_ywPTCu6Azc4o5RIj',$,'Hello World Wall 01',\n  'North wall - spans the full width of the room',$,#82,#86,$,$);" },
      {
        type: 'table',
        headers: ['Token', 'Meaning'],
        rows: [
          ['#73', 'Instance number (express ID) — local to this file'],
          ["'3t7Pg_ywP…'", 'GlobalId — a 22-character compressed GUID'],
          ['$', 'Attribute not set (the first one is the owner history)'],
          ["'Hello World Wall 01'", 'Name, followed by the description'],
          ['#82', 'Placement: where the wall stands, defined on another line'],
          ['#86', 'Shape, also defined on another line'],
        ],
      },
      { type: 'p', text: "Now look for the lines that mention #73. They give the wall its storey and its properties:" },
      { type: 'code', lang: 'text', text: "#74=IFCRELCONTAINEDINSPATIALSTRUCTURE('1mN3lGAH5Vx8aQmzNDlkUH',$,$,$,(#73,#97,#119,#141),#39);\n#158=IFCRELDEFINESBYPROPERTIES('3jN5oqm5jOHP_$PzecHs4i',$,$,$,(#73),#157);\n#157=IFCPROPERTYSET('3JDIIKn6zVn9XiVpFGMBOq',$,'Pset_WallCommon',$,(#159,#160,#161));\n#159=IFCPROPERTYSINGLEVALUE('IsExternal',$,IFCBOOLEAN(.T.),$);" },
      { type: 'p', text: "Line #74 puts four elements in #39, the ground floor. Line #158 joins the wall to property set #157, and that set lists #159, which says that the wall is external (.T. means true)." },
      { type: 'callout', variant: 'warning', title: 'Never rely on # numbers across files', text: "The same wall can be #73 in one export and have another number in the next. Anything that has to identify an element across versions — a comparison, a BCF issue, an FM asset register — must use the GlobalId." },
      {
        type: 'p',
        text: ['When the GlobalId itself changes on every export, every downstream process breaks at once. The cause and the fix per authoring tool are in ', { text: 'why IFC GUIDs change on every export', to: 'ifc-guids-changing-every-export' }, '.'],
      },

      { type: 'h2', text: 'Entities inherit from each other' },
      { type: 'p', text: "IFC is an object model. An IfcWall is an IfcBuiltElement, which is an IfcElement, an IfcProduct, an IfcObject, and ultimately an IfcRoot — and it carries the attributes of every one of them. That is why every wall, door and space has a GlobalId and a Name: they come from IfcRoot." },
      {
        type: 'image',
        src: 'blog/images/ifc-entity-inheritance-ifcwall.png',
        localized: true,
        alt: 'IFC entity inheritance diagram for IfcWall: IfcRoot, IfcObjectDefinition, IfcObject, IfcProduct, IfcElement, IfcBuiltElement, IfcWall',
        caption: 'Every entity inherits the attributes of its supertypes. A check written for IfcElement applies to every wall, door and column below it.',
        width: 1600,
        height: 900,
        srcSet: [{ src: 'blog/images/ifc-entity-inheritance-ifcwall-800.png', width: 800 }, { src: 'blog/images/ifc-entity-inheritance-ifcwall.png', width: 1600 }],
        sizes: '(max-width: 860px) 100vw, 820px',
        credit: 'IFC Viewer Online',
      },
      { type: 'p', text: "Names change between versions: what IFC4.3 calls IfcBuiltElement was IfcBuildingElement in IFC2x3 and IFC4. A tool that hard-codes one name misses the other — which is one reason the same model can pass a check in one tool and fail it in another." },

      { type: 'h2', text: 'Relationships are entities too' },
      { type: 'p', text: "The design decision that makes IFC hard to read at first is also what makes it powerful: relationships are objects in their own right. A wall does not have a list of its properties. Instead, an IfcRelDefinesByProperties instance points at the wall and at a property set. Spatial containment, materials, types, openings and groups all work the same way." },
      {
        type: 'image',
        src: 'blog/images/ifc-property-set-relationship.png',
        localized: true,
        alt: 'Diagram of how an IFC property reaches an element: IfcWall linked by IfcRelDefinesByProperties to IfcPropertySet Pset_WallCommon with FireRating and IsExternal, and inherited from IfcWallType',
        caption: 'Properties live in property sets, attached to the element or to its type. A property set on the type applies to every occurrence.',
        width: 1600,
        height: 900,
        srcSet: [{ src: 'blog/images/ifc-property-set-relationship-800.png', width: 800 }, { src: 'blog/images/ifc-property-set-relationship.png', width: 1600 }],
        sizes: '(max-width: 860px) 100vw, 820px',
        credit: 'IFC Viewer Online',
      },
      {
        type: 'p',
        text: ['This is the root of the most common false alarm in IFC quality checks: a property that is defined on the type looks missing to a tool that only reads the occurrence. ', { text: 'IFC properties missing after export', to: 'ifc-properties-missing-after-export' }, ' covers the real causes; ', { text: 'reading property sets in Python', to: 'read-ifc-property-sets-python' }, ' shows how to follow these relationships in code.'],
      },

      { type: 'h2', text: 'Why IFC files get so large' },
      { type: 'ul', items: [
        "Geometry dominates. A triangulated façade or a detailed MEP fitting can take thousands of lines; extrusions and mapped (instanced) geometry are far smaller.",
        "Repeated data is repeated. Exporters that do not share property sets or representations write the same lines once per element.",
        "Nothing is compressed in plain STEP. Zipped, the architectural IFC of our Hotel Vela sample goes from 5.2 MB to 1.0 MB. Use .ifczip when the recipient's program accepts it.",
      ] },
      {
        type: 'p',
        text: ['The safe ways to make files smaller are in ', { text: 'how to reduce IFC file size', to: 'reduce-ifc-file-size' }, '. And when a file is large enough to crash a browser, see ', { text: 'large IFC files and browser crashes', to: 'large-ifc-file-browser-crash' }, '.'],
      },

      { type: 'h2', text: 'Reading a file yourself' },
      { type: 'steps', items: [
        { title: 'Open it in a text editor', body: "Notepad or TextEdit is enough for hello-world.ifc. For a file of many megabytes, use an editor such as Notepad++ or Visual Studio Code. Look at the header first: schema and model view tell you what to expect." },
        { title: 'Search for the entity you care about', body: "IFCWALL(, IFCSPACE(, IFCBUILDINGSTOREY(. The count alone is a quick sanity check." },
        { title: 'Follow one element\'s references', body: "From a wall, search for its # number to find the relationships that point at it — containment, properties, type." },
        { title: 'Then switch to a viewer', body: "The same information, navigable: the spatial tree, the property panel, and validation that checks these relationships for you." },
      ] },
      {
        type: 'p',
        text: ['How the elements are organised into storeys and spaces is the subject of ', { text: 'the IFC spatial structure explained', to: 'ifc-spatial-structure-explained' }, '.'],
      },
    ],
  },

  {
    slug: 'ifc-sun-shadow-study-online',
    title: 'Sun and Shadow Study From an IFC Model, in the Browser',
    excerpt: "A shadow study usually means exporting to a render tool and guessing the north angle. A georeferenced IFC already knows where it is and which way is north — so the sun can be placed correctly at any date and time, in seconds, without leaving the browser.",
    seoTitle: 'Sun and Shadow Study From an IFC Model, Online',
    seoDescription: 'Run a sun and shadow study on a georeferenced IFC in the browser: correct location, true north and local time, sunrise and sunset, moon, shareable links.',
    date: '2026-10-02',
    readTimeMin: 9,
    category: 'Tools & comparisons',
    categorySlug: 'tools',
    author: 'IFC Viewer Team',
    keywords: ['sun study IFC', 'shadow study BIM', 'shadow analysis online', 'solar study IFC model', 'true north IFC', 'sun path BIM model', 'daylight shadow study browser'],
    faqs: [
      { q: 'Can I do a shadow study from an IFC file without a render tool?', a: 'Yes. If the IFC is georeferenced, its location and true north are in the file. IFC Viewer Online reads them, places the sun for any date and site-local time, and casts shadows on the model in the browser — no export, no plugin.' },
      { q: 'Why is my shadow study pointing the wrong way?', a: 'Almost always true north. Many models are drawn with project north up and the rotation to true north is stored separately, or not at all. A study that ignores it rotates every shadow by the same error. Check where the tool got north from before trusting the result.' },
      { q: 'What if my IFC has no georeferencing?', a: 'A good tool says so instead of silently assuming a location. You can then set the location manually, by coordinates or by city — but treat the result as indicative until the model is georeferenced properly.' },
    ],
    content: [
      { type: 'p', text: "\"Will the new block shade the playground in December?\" is a question that arrives at every planning meeting, usually the day before. The traditional answer is an export to a rendering tool, an hour of setting up the sun, and a slightly nervous guess about which way north is." },
      { type: 'p', text: "A georeferenced IFC already contains the two facts that guess is about: where on Earth the building is, and how the model is rotated relative to true north. With both, the sun's position at any moment is a calculation, not a setting." },
      { type: 'takeaways', items: [
        "A correct shadow study needs three inputs: latitude and longitude, true north, and the site's local time zone. A georeferenced IFC carries the first two.",
        "The most common error is north. A study that uses project north instead of true north is wrong by the same angle at every hour.",
        "A tool that silently falls back to a default location produces convincing, wrong shadows. Look for one that tells you where the location came from.",
      ] },

      { type: 'h2', text: 'What the sun needs from your model' },
      {
        type: "image",
        src: "blog/images/sun-study-true-north-vs-project-north.png",
        localized: true,
        alt: "Diagram of project north versus true north rotated 28 degrees, with the inputs a correct sun and shadow study needs: latitude, longitude, true north and time zone",
        caption: "Project north is not true north. A sun study that ignores the rotation turns every shadow by the same angle.",
        width: 1600,
        height: 900,
        srcSet: [
          { src: "blog/images/sun-study-true-north-vs-project-north-800.png", width: 800 },
          { src: "blog/images/sun-study-true-north-vs-project-north.png", width: 1600 },
        ],
        sizes: "(max-width: 860px) 100vw, 820px",
        credit: "IFC Viewer Online",
      },
      {
        type: 'tool-demo',
        demo: 'sun-study',
        title: 'Try it: shadows on a real Barcelona plot',
        description: 'The Poblenou pavilion, georeferenced in Barcelona, at 19:30 on the summer solstice. Step through the day to watch the shadows sweep across the plot.',
        poster: 'blog/images/sun-study-true-north-vs-project-north.png',
        posterAlt: 'Sun and shadow study of a georeferenced IFC model on a summer evening in IFC Viewer Online',
        launchLabel: 'Open the sun study',
        actionLabel: 'Next time of day',
        hint: 'Step through 9:00, 13:00 and a winter noon, or open the full viewer for the time slider.',
      },
      {
        type: 'table',
        headers: ['Input', 'Where it comes from', 'If it is wrong'],
        rows: [
          ['Latitude / longitude', 'IfcSite reference coordinates, or IfcMapConversion with a known CRS', 'Sun height is wrong — shadows too long or too short'],
          ['True north', 'The rotation stored in the georeferencing', 'Every shadow is rotated by the error'],
          ['Time zone', 'Derived from the location', 'The study is shifted by an hour or more'],
          ['Date and time', 'You choose it', '—'],
        ],
      },
      {
        type: 'p',
        text: ['If you are not sure whether your model is georeferenced — or why it sits two kilometres from where it should — start with ', { text: 'IFC coordinates and georeferencing', to: 'ifc-coordinates-georeferencing' }, '. Everything below depends on it.'],
      },

      { type: 'h2', text: 'Where the location came from matters as much as the location' },
      { type: 'p', text: "A sun study that looks right and is wrong is worse than none, because it gets put in a planning report. The single most useful thing a tool can do is say where it got its inputs from." },
      { type: 'ul', items: [
        "From the model: the georeferencing was found and used. This is the result you can defend.",
        "Set by you: coordinates or a city were entered by hand. Fine for an early check; note it in anything you publish.",
        "Default: nothing was found and the tool assumed a location. This should never be silent — ours shows a blocking notice rather than casting shadows for a city you are not in.",
      ] },
      { type: 'callout', variant: 'warning', title: 'Check north before you check shadows', text: "Rotate to a plan view at noon. In the northern hemisphere, shadows should point roughly north; in the southern, roughly south. If they point at a façade instead, the study is using the wrong north and every image you export from it will be wrong by the same angle." },

      { type: 'h2', text: 'Running the study' },
      { type: 'steps', items: [
        { title: 'Open the IFC', body: "It loads in your browser; opening it does not upload the model." },
        { title: 'Turn on the Sun & Moon study', body: "The location and north are read from the model, with a badge showing their source." },
        { title: 'Pick the dates that matter', body: "The solstices and equinoxes are the usual set: 21 June for the longest day, 21 December for the lowest sun." },
        { title: 'Scrub through the day', body: "Drag the time; sunrise and sunset are marked on the timeline so you never study a sun below the horizon." },
        { title: 'Save presets per file', body: "\"Winter, 10:00\" and \"Summer, 18:30\" become one click on the next revision of the same model." },
      ] },
      { type: 'p', text: "The moon is there too, with its phase — less important for planning, surprisingly useful for night renders and for explaining to a client why the courtyard is dark at 22:00 in winter." },

      { type: 'h2', text: 'Sharing a sun study without sending a model' },
      { type: 'p', text: "A study is only useful if the people who decide can see it. The same moment can be opened by a link: the date and site-local time travel in the URL, and the time zone is resolved from the model's own location, so \"21 June, 18:30\" means 18:30 on site, not in the viewer's office." },
      { type: 'code', lang: 'text', text: "?model=https://your-host/model.ifc&solar=06-21T18:30\n?model=https://your-host/model.ifc&solar=12-21T10:00&moon=1" },
      {
        type: 'p',
        text: ['The form without a year always means the current year, so a link in a planning document stays valid. The full set of parameters, and how to put the study on a web page or a CDE panel, is in ', { text: 'how to embed an IFC viewer', to: 'embed-ifc-viewer-website' }, '.'],
      },

      { type: 'h2', text: 'Adding the neighbours' },
      {
        type: 'p',
        text: ['A building does not cast shadows in a vacuum, and neither does it receive them in one. Placing the model on a 3D map with the surrounding buildings and terrain turns \"does our block shade the playground\" into \"do the existing towers already shade it\". That workflow is covered in ', { text: 'viewing an IFC on a 3D map', to: 'view-ifc-on-3d-map-online' }, '.'],
      },
      { type: 'callout', variant: 'info', text: "A browser sun study is a fast, honest visual check. It is not a certified daylight or right-to-light calculation; when one is required, use it to decide which hours and façades deserve the formal analysis." },
    ],
  },

  {
    slug: 'measure-ifc-model-online',
    title: 'How to Measure an IFC Model Online: Distances, Areas, Angles and Sections',
    excerpt: "Measuring in a free viewer usually means clicking near a corner and hoping. Snapping to real vertices and edges, measuring through a section, and keeping the dimensions in the screenshot you send is what makes a browser measurement worth quoting.",
    seoTitle: 'Measure an IFC Model Online: Distance, Area, Sections',
    seoDescription: 'Measure IFC models in the browser with vertex and edge snapping: distances, areas, angles, section boxes and per-storey plan cuts, with dimensions in exports.',
    date: '2026-10-02',
    readTimeMin: 9,
    category: 'Tools & comparisons',
    categorySlug: 'tools',
    author: 'IFC Viewer Team',
    keywords: ['measure IFC online', 'IFC measurement tool', 'measure BIM model browser', 'IFC section box', 'IFC area measurement', 'IFC plan cut', 'IFC viewer measure distance'],
    faqs: [
      { q: 'Can I measure an IFC model without Revit or Navisworks?', a: 'Yes. IFC Viewer Online measures distances, paths, areas, angles and point coordinates directly on the IFC in your browser, with snapping to vertices, edge midpoints and edges, and nothing is uploaded.' },
      { q: 'Why does my measurement snap to the wrong element?', a: 'Usually because the picker ignores section planes and hits the façade in front of the cut, or because the snap radius is in metres and becomes huge when zoomed out. Snapping that is calibrated in screen pixels and respects active cuts solves both.' },
      { q: 'How do I cut a plan view of one storey?', a: 'Use a per-storey plan cut. The storey levels are read from the IFC (IfcBuildingStorey elevations, corrected for units and datum), and the cut is placed at a working height above the floor, like a drawn plan.' },
    ],
    content: [
      { type: 'p', text: "Most \"measure\" buttons in free IFC viewers do something slightly different from what the name suggests. You click somewhere near a corner, the tool picks the nearest point on whatever triangle happened to be under the cursor, and you get a number with four decimals of false precision." },
      { type: 'p', text: "That is fine for a rough check. It is not fine for a number you are going to put in an email to a contractor. The difference between the two is three things: what the tool snaps to, whether it respects sections, and whether the measurement survives into the image you send." },

      { type: 'h2', text: 'Snapping: the part that decides whether a number is real' },
      {
        type: "image",
        src: "blog/images/measure-snap-targets-vertex-edge-face.png",
        localized: true,
        alt: "Four snap targets for measuring an IFC model: vertex, edge midpoint, edge and face, each shown on a wall corner",
        caption: "The four snap targets. Knowing which one the tool found, before you click, is what makes the number trustworthy.",
        width: 1600,
        height: 900,
        srcSet: [
          { src: "blog/images/measure-snap-targets-vertex-edge-face-800.png", width: 800 },
          { src: "blog/images/measure-snap-targets-vertex-edge-face.png", width: 1600 },
        ],
        sizes: "(max-width: 860px) 100vw, 820px",
        credit: "IFC Viewer Online",
      },
      {
        type: 'tool-demo',
        demo: 'measure',
        title: 'Try it: measure a real model',
        description: 'Opens the Poblenou pavilion with the distance tool armed. Click two points: the cursor snaps to vertices, edges and faces.',
        poster: 'blog/images/measure-snap-targets-vertex-edge-face.png',
        posterAlt: 'Distance measurement with vertex snapping on an IFC model in IFC Viewer Online',
        launchLabel: 'Start measuring',
        actionLabel: 'Measure again',
        hint: 'Switch to area, angle or path in the Measure panel.',
      },
      { type: 'p', text: "A measurement is only as good as its two endpoints. Good snapping finds the actual geometry you meant — a vertex, the midpoint of an edge, a point along an edge — and tells you which one it found before you click." },
      {
        type: 'table',
        headers: ['Snap target', 'Use it for', 'Trap'],
        rows: [
          ['Vertex', 'Corners, ends of beams, grid intersections', 'Tessellated curves have many vertices; zoom in to pick the right one'],
          ['Edge midpoint', 'Centre of a wall face, mid-span', 'Midpoint of the triangle edge, not of the wall, on badly tessellated models'],
          ['Edge', 'Clear widths, door openings', 'Without a perpendicular mode you measure diagonally'],
          ['Face', 'Areas, distance to a surface', 'Area of the picked face, not of the room'],
        ],
      },
      { type: 'p', text: "One detail matters more than it sounds: the snap radius should be measured in screen pixels, not metres. A radius of one metre is a sensible tolerance up close and absurd from fifty metres away, where it grabs points on the wrong element. Calibrating it to the pixel size at the cursor keeps the behaviour the same at every zoom." },

      { type: 'h2', text: 'The five measurements you actually need' },
      { type: 'ol', items: [
        "Distance — two points, with an optional perpendicular mode for clear widths and storey heights.",
        "Path — a chain of points, for a cable route or an escape distance.",
        "Area — a polygon, or the area of a picked face.",
        "Angle — three points, for roof pitches and ramp gradients.",
        "Point — the coordinates of a single point, useful when checking a model against a survey.",
      ] },

      { type: 'h2', text: 'Measuring inside: sections that the picker respects' },
      { type: 'p', text: "To measure a ceiling void or a riser you need to cut the building open. Here is a trap that catches many web viewers: the section hides the façade visually, but the picker still hits it. You click on the duct you can see and get the wall you cannot." },
      { type: 'callout', variant: 'warning', text: "Test any viewer with this: place a section through a building, then click an element that is only visible because of the cut. If the selection or measurement lands on the hidden façade, the tool's picking ignores clipping planes and every interior measurement is suspect." },
      { type: 'ul', items: [
        "Single planes along X, Y or Z, or aligned to a picked face.",
        "A section box, to isolate one room or one riser.",
        "Per-storey plan cuts: the storey levels are read from the IFC — elevations corrected for units and datum — and the cut sits at a working height above the floor, like a drawn plan.",
      ] },
      {
        type: 'p',
        text: ['When storey elevations come out wrong — a plan cut that slices through a slab — the cause is usually in the export, not in the viewer. ', { text: 'Common IFC model errors', to: 'common-ifc-model-errors' }, ' covers the storey and placement problems behind it.'],
      },

      { type: 'h2', text: 'Keeping the dimensions in what you send' },
      { type: 'p', text: "A measurement nobody else can see is a measurement you have to retype. Dimensions should be drawn into screenshots, into the snapshot attached to a BCF issue, and into recorded video and GIFs — so the number travels with the image." },
      {
        type: 'p',
        text: ['For issues, that means a BCF topic whose snapshot already shows the clearance that is too small. How to make those viewpoints open in the right place in other tools is in ', { text: 'BCF 2.1 vs 3.0', to: 'bcf-2-1-vs-3-0-viewpoints' }, '.'],
      },

      { type: 'h2', text: 'Keyboard, for people who measure all day' },
      { type: 'ul', items: [
        "M opens and closes the measure panel; the number keys on the top row switch tool.",
        "Right-click finishes or cancels the measurement in progress.",
        "Escape steps back one level at a time: cancel the drawing, leave the tool, close the panel.",
      ] },
      { type: 'callout', variant: 'info', text: "A browser measurement is only as accurate as the model. If the model was exported with the wrong units or a coarse tessellation, the number will be faithfully wrong. Validate the file before quoting dimensions from it." },
    ],
  },

  {
    slug: 'walk-through-ifc-model-first-person',
    title: 'Walk Through an IFC Model in First Person, in the Browser',
    excerpt: "Orbiting shows you a building as an object. Walking through it at eye height shows you the building as somebody will use it — and it is often the fastest way to find the door that opens into a column. How first-person navigation works on an IFC, and when it helps.",
    seoTitle: 'Walk Through an IFC Model in First Person, Online',
    seoDescription: 'Walk through an IFC model at eye height in the browser: WASD and mouse controls, click to go, speed, and why walking finds design problems orbiting misses.',
    date: '2026-10-02',
    readTimeMin: 7,
    category: 'Tools & comparisons',
    categorySlug: 'tools',
    author: 'IFC Viewer Team',
    keywords: ['walk through IFC model', 'first person BIM viewer', 'IFC walkthrough online', 'BIM walk mode browser', 'virtual walkthrough IFC', 'navigate IFC model'],
    faqs: [
      { q: 'Can I walk through an IFC model in a web browser?', a: 'Yes. In IFC Viewer Online press G to switch to walk mode: move with WASD or the arrow keys, look with the mouse, and double-click a floor to glide there at eye height. It runs on the IFC directly, with nothing uploaded.' },
      { q: 'Why can I walk through walls?', a: 'On purpose. When reviewing a model you usually want to step through a wall into the next room rather than find the door. Collision also needs constant geometry queries that would slow large models down.' },
      { q: 'Is a browser walkthrough good enough for a client presentation?', a: 'For a live review, yes. For a polished presentation, record the walk as a video and edit it, or use guided tours that move the camera between saved views.' },
    ],
    content: [
      { type: 'p', text: "Orbiting is how BIM tools teach us to look at buildings: from outside, slightly above, turning the model in our hands. It is excellent for coordination and useless for one question — what will this feel like to walk through?" },
      { type: 'p', text: "First-person navigation answers it, and it answers a few more practical ones along the way. The door that swings into a column. The corridor that is technically wide enough and feels like a tunnel. The ceiling that drops to 2.1 metres for no visible reason. All of these are obvious at eye height and nearly invisible from above." },

      { type: 'h2', text: 'How walking works' },
      {
        type: "image",
        src: "blog/images/ifc-walk-mode-keyboard-controls.png",
        localized: true,
        alt: "Keyboard controls for walking through an IFC model in first person: G to enter walk mode, W A S D to move, mouse to look, double-click to go",
        caption: "Walk mode controls: G to start, WASD to move, the mouse to look around, double-click a floor to go there at eye height.",
        width: 1600,
        height: 900,
        srcSet: [
          { src: "blog/images/ifc-walk-mode-keyboard-controls-800.png", width: 800 },
          { src: "blog/images/ifc-walk-mode-keyboard-controls.png", width: 1600 },
        ],
        sizes: "(max-width: 860px) 100vw, 820px",
        credit: "IFC Viewer Online",
      },
      {
        type: 'tool-demo',
        demo: 'walk-mode',
        title: 'Try it: walk through a model at eye height',
        description: 'Opens the Poblenou pavilion in walk mode. Click into the view, then use W A S D to walk and the mouse to look around.',
        poster: 'blog/images/ifc-walk-mode-keyboard-controls.png',
        posterAlt: 'First-person walk mode inside an IFC building model in IFC Viewer Online',
        launchLabel: 'Start walking',
        actionLabel: 'Walk again',
        hint: 'Press G to leave walk mode, Esc to release the mouse.',
      },
      {
        type: 'table',
        headers: ['Action', 'Control'],
        rows: [
          ['Enter or leave walk mode', 'G'],
          ['Move', 'W A S D or the arrow keys'],
          ['Look around', 'Mouse (click the view to capture the cursor)'],
          ['Change speed', 'Mouse wheel while walking'],
          ['Go to a spot', 'Double-click a floor — the camera glides there at 1.65 m above the surface'],
        ],
      },
      { type: 'p', text: "With the cursor captured, a crosshair marks the centre of the view, and that is where clicks land: selecting an element while walking picks what you are looking at, not where the mouse was when you started." },

      { type: 'h2', text: 'Why there is no collision' },
      { type: 'p', text: "Games stop you at walls. A model review should not. When you are checking a building you usually want to step into the next room to look at the other side of a partition, not search for the door. And collision on a large IFC means querying geometry on every frame, which costs exactly the smoothness that makes walking useful." },
      { type: 'callout', variant: 'tip', text: "Combine walking with a section box. Cut away the floor above, walk the storey, and you get both the eye-height view and the context of the plan." },

      { type: 'h2', text: 'What walking finds that orbiting misses' },
      { type: 'ul', items: [
        "Door swings that clash with furniture, columns or each other.",
        "Headroom under stairs, beams and ductwork.",
        "Sightlines — whether the reception desk can see the entrance.",
        "Wayfinding — whether the route to the stair is obvious from the lift lobby.",
        "Proportion — rooms that meet the area requirement and still feel wrong.",
      ] },
      {
        type: 'p',
        text: ['When you find something, measure it on the spot — ', { text: 'how to measure an IFC model online', to: 'measure-ifc-model-online' }, ' — and raise it as a BCF issue with the viewpoint you are standing in.'],
      },

      { type: 'h2', text: 'From a walk to something you can send' },
      {
        type: 'p',
        text: ['A live walk is a review. For a client, the same path recorded as a short video is usually more persuasive than any rendering. Turning a recording into an edited MP4 with titles, sized for the platform it will be watched on, is covered in ', { text: 'turning an IFC model into a video', to: 'ifc-model-video-social-media' }, '.'],
      },
      { type: 'callout', variant: 'info', text: "In a plan or elevation view (orthographic camera) there is no depth to walk into, so forward moves the view up the screen instead. Switch back to a perspective view for a true walkthrough." },
    ],
  },

  {
    slug: 'ifc-model-video-social-media',
    title: 'Turn an IFC Model Into a Video for LinkedIn, Instagram or a Client',
    excerpt: "A thirty-second clip of a model does more for a project than a slide of screenshots — if it arrives in the right format. Why the platforms reject WebM, why a vertical crop cuts the building in half, and how to produce an edited MP4 from an IFC without leaving the browser.",
    seoTitle: 'Turn an IFC Model Into a Video for LinkedIn or Instagram',
    seoDescription: 'Record an IFC model and export an edited MP4 for LinkedIn, Instagram or a client: aspect ratios, fit vs crop, titles, music, and why WebM gets rejected.',
    date: '2026-10-02',
    readTimeMin: 9,
    category: 'Tools & comparisons',
    categorySlug: 'tools',
    author: 'IFC Viewer Team',
    keywords: ['IFC to video', 'BIM model video', 'architecture video LinkedIn', 'BIM animation online', 'export 3D model MP4', 'Instagram architecture reel', 'BIM presentation video'],
    faqs: [
      { q: 'How do I make a video of an IFC model?', a: 'Open the model in IFC Viewer Online, record the view with the capture toolbar, then edit the clip — trim, titles, transitions, music — and export it as MP4 in the aspect ratio of the platform. Everything runs in the browser.' },
      { q: 'Why does Instagram or LinkedIn reject my screen recording?', a: 'Usually because it is WebM, the default format of many browser recorders. The platforms expect MP4 with H.264 video. Export MP4 directly; converting a WebM afterwards often loses the audio track.' },
      { q: 'How do I make a vertical video of a wide building?', a: 'Fit the frame rather than cropping it. A centre crop of a landscape view to 9:16 keeps a narrow strip and cuts the building off on both sides; fitting it, with blurred bars above and below, keeps the whole building and leaves room for a title.' },
    ],
    content: [
      { type: 'p', text: "Architects and engineers produce some of the most visual work in any industry and then share it as a PDF of screenshots. A model turning slowly in the light, a cut opening to reveal the structure, a walk from the street to the atrium — thirty seconds of that does more on LinkedIn than a page of renders." },
      { type: 'p', text: "The obstacle is rarely the recording. It is everything after: the file the platform refuses, the vertical crop that cuts off the building, the title that nobody can read on a phone." },

      { type: 'h2', text: 'Formats: the part that silently fails' },
      {
        type: 'table',
        headers: ['Platform', 'Shape that works', 'Notes'],
        rows: [
          ['LinkedIn feed', '1:1 or 4:5', 'Square and portrait take more of the feed than landscape'],
          ['Instagram Reels / TikTok', '9:16', 'Keep text away from the top and bottom, where the interface sits'],
          ['YouTube, client presentation', '16:9', 'The recording\'s native shape'],
          ['Email to a client', '16:9, short', 'Under a minute; many mail systems cap attachment size'],
        ],
      },
      { type: 'callout', variant: 'warning', title: 'Export MP4, not WebM', text: "Most browser recorders produce WebM. Instagram, TikTok and LinkedIn reject it or re-encode it badly. Export MP4 (H.264) directly. Converting afterwards works, but a careless conversion drops the audio without telling you." },

      { type: 'h2', text: 'Fit, don\'t crop' },
      {
        type: "image",
        src: "blog/images/vertical-video-fit-vs-crop-building.png",
        localized: true,
        alt: "Comparison of a 9:16 vertical video of a wide building: a centre crop cuts the building off, fitting with blurred bands keeps it whole and leaves room for a title",
        caption: "A centre crop keeps about a third of a landscape frame. Fitting keeps the whole building, and the bands hold the title.",
        width: 1600,
        height: 900,
        srcSet: [
          { src: "blog/images/vertical-video-fit-vs-crop-building-800.png", width: 800 },
          { src: "blog/images/vertical-video-fit-vs-crop-building.png", width: 1600 },
        ],
        sizes: "(max-width: 860px) 100vw, 820px",
        credit: "IFC Viewer Online",
      },
      {
        type: 'tool-demo',
        demo: 'video-generator',
        title: 'Try it: generate a vertical video from an IFC',
        description: 'Loads a tower model and runs the Reel recipe: camera moves, captions and a 9:16 cut, ready to export as MP4 from your browser.',
        poster: 'blog/images/vertical-video-fit-vs-crop-building.png',
        posterAlt: 'Clip Studio in IFC Viewer Online with a generated vertical video of a tower model',
        launchLabel: 'Generate a video',
        actionLabel: 'Generate it again',
        hint: 'Play it, change the recipe, or export the MP4.',
      },
      { type: 'p', text: "Buildings are wide. A centre crop of a landscape recording to 9:16 keeps a strip roughly a third of the width, and the building leaves the frame on both sides. Fitting the whole frame into the vertical format keeps the building intact and leaves bands above and below — which, filled with a blurred copy of the same frame, look intentional and give you exactly the space you need for a title." },
      { type: 'pull-quote', text: "The bands are not wasted space. They are where the title goes." },

      { type: 'h2', text: 'From model to MP4, step by step' },
      { type: 'steps', items: [
        { title: 'Set up the shot', body: "Background, light, and a section or isolated discipline if that is the story. A sun study at golden hour does a lot of the work." },
        { title: 'Record', body: "Orbit slowly, walk a route, or let the replay buffer keep the last moments so you never miss the good take." },
        { title: 'Trim', body: "Cut the start and end. The first two seconds decide whether anybody watches the rest." },
        { title: 'Add titles and a transition', body: "One line of text, large, on screen long enough to read twice. A fade at the end." },
        { title: 'Add music if the platform plays it', body: "Optional; many feeds autoplay muted, so the video must work without sound." },
        { title: 'Export for the platform', body: "Pick the preset — square, portrait, vertical, landscape — and export MP4. A GIF is available for places that do not play video." },
      ] },

      { type: 'h2', text: 'What makes a model video worth watching' },
      { type: 'ul', items: [
        "One idea per clip: the structure, the façade, the route through the building. Not all three.",
        "Slow camera. What looks slow on a monitor looks right on a phone.",
        "Real context: the model on its site, in its city, with the sun where it really is.",
        "A readable title in the first second, and nothing important near the edges of a vertical frame.",
      ] },
      {
        type: 'p',
        text: ['The context shots — the model on a 3D map with terrain and neighbouring buildings — are covered in ', { text: 'viewing an IFC on a 3D map', to: 'view-ifc-on-3d-map-online' }, ', and the sun in ', { text: 'sun and shadow studies from an IFC', to: 'ifc-sun-shadow-study-online' }, '. For still images, see ', { text: 'presentation images from an IFC', to: 'ifc-presentation-images-boards' }, '.'],
      },
      { type: 'callout', variant: 'info', text: "Recording and editing happen in your browser; the model and the video stay on your machine until you choose to post them. That matters for projects still under NDA." },
    ],
  },

  {
    slug: 'ifc-presentation-images-boards',
    title: 'Presentation Images From an IFC Model: Boards, Covers and Coordination Views',
    excerpt: "Most project images are screenshots with the toolbar cropped out. A model already contains what a good presentation image needs — sections, disciplines, storeys, real north — and a template can turn it into a board, a cover or a coordination view in minutes.",
    seoTitle: 'Presentation Images From an IFC: Boards and Covers',
    seoDescription: 'Make presentation boards, covers and discipline-coloured coordination images from an IFC model in the browser: templates, sections with poché, light and export.',
    date: '2026-10-02',
    readTimeMin: 8,
    category: 'Tools & comparisons',
    categorySlug: 'tools',
    author: 'IFC Viewer Team',
    keywords: ['BIM presentation board', 'IFC model image', 'architecture presentation template', 'coordination view by discipline', 'section with poché', 'project cover image BIM', 'IFC render online'],
    faqs: [
      { q: 'Can I make presentation images from an IFC without a render engine?', a: 'Yes. IFC Viewer Online has a cover studio that captures views of the model, applies a look and lighting, and lays them out in templates — boards, covers, data sheets, coordination views — exported as images or a slide deck, in the browser.' },
      { q: 'How do I show architecture, structure and MEP in one image?', a: 'Colour each discipline consistently and make the architecture translucent so the structure and services read through it. Disciplines can be detected from ISO 19650 file naming or the model content, and corrected by hand.' },
      { q: 'What is poché in a section view?', a: 'The solid fill drawn where the section plane cuts through material. It is what makes a section read as a section rather than a model with a piece missing.' },
    ],
    content: [
      { type: 'p', text: "Every project needs images long before it needs renders: a cover for the stage report, a board for the design review, a picture for the bid, a post when the planning application goes in. They are usually screenshots with the toolbar cropped out, and they look like it." },
      { type: 'p', text: "The model already knows a great deal that a good presentation image needs. Where the storeys are. Which elements are structure and which are services. Where the site is and where the sun is. A template that uses that knowledge produces something in minutes that would take an afternoon in a layout tool." },

      { type: 'h2', text: 'Four image types every project uses' },
      {
        type: "image",
        src: "blog/images/ifc-presentation-image-types.png",
        localized: true,
        alt: "Four presentation image types made from an IFC model: cover, board, data sheet with QR code, and discipline-coloured coordination view",
        caption: "Cover, board, data sheet and coordination view — four images every project needs, all made from the model.",
        width: 1600,
        height: 900,
        srcSet: [
          { src: "blog/images/ifc-presentation-image-types-800.png", width: 800 },
          { src: "blog/images/ifc-presentation-image-types.png", width: 1600 },
        ],
        sizes: "(max-width: 860px) 100vw, 820px",
        credit: "IFC Viewer Online",
      },
      {
        type: 'tool-demo',
        demo: 'cover-generator',
        title: 'Try it: make a presentation board from an IFC',
        description: 'Loads a tower model and runs the Board recipe: it captures the views it needs and lays them out with a palette and texts you can edit.',
        poster: 'blog/images/ifc-presentation-image-types.png',
        posterAlt: 'Cover Studio in IFC Viewer Online with a presentation board generated from an IFC model',
        launchLabel: 'Make a board',
        actionLabel: 'Make it again',
        hint: 'Change the template, format or texts, then export PNG, PDF or PPTX.',
      },
      {
        type: 'table',
        headers: ['Image', 'For', 'What makes it work'],
        rows: [
          ['Cover', 'Reports, bids, the project page', 'One strong view, generous space, the project name'],
          ['Board', 'Design reviews', 'Several views — exterior, section, plan — in one consistent look'],
          ['Data sheet', 'Handover, client updates', 'A view with the key facts and a QR link to the live model'],
          ['Coordination view', 'Coordination meetings', 'Disciplines in consistent colours, architecture translucent'],
        ],
      },

      { type: 'h2', text: 'Sections that read as sections' },
      { type: 'p', text: "A cut model without poché looks broken: hollow walls, slabs with no thickness, a building with a slice missing. Filling the cut faces is what turns it into a section. The same fill should apply whether the cut comes from a presentation template or from the section tool — two different looks in the same report is the kind of inconsistency reviewers notice." },
      {
        type: 'p',
        text: ['Plan cuts per storey are placed from the storey levels in the IFC, at a working height above the floor; the details are in ', { text: 'how to measure an IFC model online', to: 'measure-ifc-model-online' }, '.'],
      },

      { type: 'h2', text: 'Coordination images by discipline' },
      { type: 'p', text: "For a coordination meeting the useful image is not the prettiest one. It is the one where everybody can find their own work: structure in one colour, mechanical in another, electrical in a third, and the architecture faded back so it gives context without hiding anything." },
      { type: 'ul', items: [
        "Disciplines are detected from ISO 19650 file naming (the role code), then from the file name, then from the content.",
        "Any detection can be overridden per model — naming conventions are not always followed.",
        "The architecture goes translucent automatically when structure or services are present.",
      ] },

      { type: 'h2', text: 'Light, finish and brand' },
      { type: 'p', text: "A few controls account for most of the difference between a screenshot and an image: soft light from the right direction, a background that is not the default grey, and a consistent colour palette. Brand colours can be set once — or taken from an existing image — and every template then uses them." },
      { type: 'callout', variant: 'tip', text: "Use the real sun. A cover lit at the actual site's golden hour, with the right north, is more convincing than any studio light — and it is the same study you would run for shadows." },

      { type: 'h2', text: 'From one image to a deck' },
      { type: 'p', text: "The same views can be assembled into a slide deck — project, statement, grid of views — and exported, so the design review presentation is built from the model rather than from screenshots pasted into slides. Undo covers every step, and the layout is saved with the file so the next revision starts where the last one ended." },
      {
        type: 'p',
        text: ['For moving images, the same shots become a video: ', { text: 'turning an IFC model into a video', to: 'ifc-model-video-social-media' }, '. For quality evidence to go with them, see ', { text: 'what to hand over with an IFC model', to: 'ifc-model-handover-documentation' }, '.'],
      },
    ],
  },

  {
    slug: 'ids-information-delivery-specification-guide',
    title: 'IDS Explained: How to Check an IFC Model Against an Information Delivery Specification',
    excerpt: "IDS turns \"the model must contain the fire rating\" from a sentence in a PDF into a file a machine can check. Here is what the six facets actually test, where most IDS files go wrong, and how to run one against your IFC in a browser.",
    seoTitle: 'IDS Explained: How to Check an IFC Against an IDS File',
    seoDescription: 'What buildingSMART IDS 1.0 is, what its six facets test, the mistakes that make IDS files useless, and how to run one against an IFC in your browser.',
    date: '2026-10-01',
    readTimeMin: 12,
    category: 'Validation',
    categorySlug: 'validation',
    author: 'IFC Viewer Team',
    featured: true,
    keywords: ['IDS', 'Information Delivery Specification', 'IDS checker', 'validate IFC against IDS', 'buildingSMART IDS 1.0', '.ids file', 'IDS facets', 'ifctester alternative', 'IDS online'],
    faqs: [
      { q: 'What is an IDS file?', a: 'An IDS (Information Delivery Specification) is a buildingSMART XML standard, published as IDS 1.0, that describes which information an IFC model must contain — for example "every IfcWall must have a FireRating property in Pset_WallCommon". Because it is machine-readable, any conforming tool can check a model against it and get the same answer.' },
      { q: 'What are the six IDS facets?', a: 'Entity (the IFC class and predefined type), Attribute (a direct IFC attribute such as Name), Classification (a classification reference such as Uniclass or OmniClass), Property (a property inside a property set, optionally with a data type and value), Material, and PartOf (a relationship to a parent such as a storey, assembly or group). Each facet can be used to select elements (applicability) or to demand something of them (requirements).' },
      { q: 'Can I check an IFC against an IDS without installing software?', a: 'Yes. IFC Viewer Online reads the .ids file and the IFC in your browser, evaluates all six facets of IDS 1.0 locally, and highlights or isolates the failing elements in 3D. Neither file is uploaded to a server.' },
      { q: 'What is the difference between IDS and a model checker rule set?', a: 'A model checker rule set is usually proprietary to one tool and often tests geometry (clashes, clearances). IDS is an open standard that tests information only — classes, properties, values, classifications, materials and relationships — so the client can write it once and every supplier can run it in any tool.' },
    ],
    content: [
      { type: 'p', text: "Every EIR ever written contains a sentence like \"all doors shall carry their fire rating\". And on every project, that sentence is checked the same way: somebody opens the model, clicks on a few doors, and decides it is probably fine. The requirement is precise. The check is a vibe." },
      { type: 'p', text: "IDS — the Information Delivery Specification — exists to close that gap. It is a small XML format, standardised by buildingSMART as IDS 1.0, that states information requirements in a form a machine can test. Write the requirement once, hand the .ids file to every supplier, and \"probably fine\" becomes \"412 of 418 doors pass; here are the six that do not\"." },
      { type: 'takeaways', items: [
        "IDS checks information, not geometry: classes, attributes, properties, classifications, materials and relationships.",
        "Every specification has two halves — which elements it applies to, and what those elements must have. Most broken IDS files get the first half wrong.",
        "An IDS is a contract artefact. It belongs next to the BEP, versioned, and it is sent to suppliers before modelling starts, not after the first rejection.",
      ] },

      { type: 'h2', text: 'The anatomy of a specification' },
      {
        type: "image",
        src: "blog/images/ids-specification-applicability-requirements.png",
        localized: true,
        alt: "Diagram of an IDS specification: applicability (entity, classification, partOf) selects elements, requirements (property, attribute, material) are tested on them",
        caption: "An IDS specification reads as one sentence: for every element matching the applicability, require the requirements.",
        width: 1600,
        height: 900,
        srcSet: [
          { src: "blog/images/ids-specification-applicability-requirements-800.png", width: 800 },
          { src: "blog/images/ids-specification-applicability-requirements.png", width: 1600 },
        ],
        sizes: "(max-width: 860px) 100vw, 820px",
        credit: "IFC Viewer Online",
      },
      { type: 'p', text: "An IDS file is a list of specifications. Each one reads like a sentence with a subject and a predicate: \"for every element matching this, require that\". The subject is the applicability; the predicate is the requirements." },
      { type: 'code', lang: 'xml', text: "<specification name=\"Doors carry a fire rating\" ifcVersion=\"IFC4\">\n  <applicability minOccurs=\"1\">\n    <entity><name><simpleValue>IFCDOOR</simpleValue></name></entity>\n  </applicability>\n  <requirements>\n    <property dataType=\"IFCLABEL\">\n      <propertySet><simpleValue>Pset_DoorCommon</simpleValue></propertySet>\n      <baseName><simpleValue>FireRating</simpleValue></baseName>\n    </property>\n  </requirements>\n</specification>" },
      { type: 'p', text: "Read it aloud and it is exactly the EIR sentence: every IfcDoor must have a FireRating in Pset_DoorCommon, stored as a label. The minOccurs=\"1\" on the applicability adds a second, easily-missed claim — the model must contain at least one door. Without it, a model with no doors at all passes, which is rarely what anybody meant." },

      { type: 'explainer', scene: 'ids-sieve' },
      { type: 'h2', text: 'The six facets, and what each one really tests' },
      {
        type: 'table',
        headers: ['Facet', 'Tests', 'Typical requirement', 'Common trap'],
        rows: [
          ['Entity', 'IFC class and predefined type', 'Walls are IfcWall, not IfcBuildingElementProxy', 'Forgetting subtypes: IfcWallStandardCase is an IfcWall in IFC2x3'],
          ['Attribute', 'Direct IFC attributes (Name, Description, Tag…)', 'Every space has a Name and a LongName', 'An empty string is present-but-invalid, not absent'],
          ['Property', 'A property in a property set, with data type and value', 'Pset_WallCommon.IsExternal is TRUE or FALSE', 'Right value, wrong data type (a label where a boolean was asked)'],
          ['Classification', 'A classification reference and its code', 'Every element has a Uniclass Ss code', 'Checking the code but not the system it belongs to'],
          ['Material', 'An associated material name or category', 'Structural columns declare a material', 'Materials on the type, not the occurrence'],
          ['PartOf', 'A relationship to a parent element', 'Every element is contained in a storey', 'Confusing aggregation with spatial containment'],
        ],
        caption: 'Each facet can appear in applicability (to select elements) or in requirements (to demand something of them).',
      },
      { type: 'p', text: "Two of those traps deserve a longer look, because they account for most of the false failures people report when they first run an IDS." },
      { type: 'h3', text: 'Type versus occurrence' },
      {
        type: "image",
        src: "blog/images/ifc-property-set-relationship.png",
        localized: true,
        alt: "Diagram showing an IFC property set attached to an IfcWall occurrence and to its IfcWallType, whose properties every occurrence inherits",
        caption: "Properties can sit on the type rather than the occurrence. An IDS checker must follow the type, or it fails elements that are fine.",
        width: 1600,
        height: 900,
        srcSet: [
          { src: "blog/images/ifc-property-set-relationship-800.png", width: 800 },
          { src: "blog/images/ifc-property-set-relationship.png", width: 1600 },
        ],
        sizes: "(max-width: 860px) 100vw, 820px",
        credit: "IFC Viewer Online",
      },
      { type: 'p', text: "Revit, ArchiCAD and Tekla routinely write properties and materials on the type object (IfcWallType) rather than on each wall. The IDS semantics are clear that information inherited from the type counts for the occurrence. A checker that only looks at the occurrence will fail every wall in a perfectly good model. If an IDS run tells you that 100% of your elements are missing a property you can see in the properties panel, this is almost always the reason — and the fault is the checker's, not yours." },
      { type: 'h3', text: 'USERDEFINED predefined types' },
      { type: 'p', text: "When a predefined type is USERDEFINED, the real type lives in ObjectType (on occurrences) or ElementType (on types). An entity facet asking for IFCWALL with predefined type PARAPET should match a wall whose PredefinedType is USERDEFINED and whose ObjectType is PARAPET. Checkers that compare the raw enum miss every one of them." },
      { type: 'callout', variant: 'warning', title: 'Test your checker before you trust it', text: "buildingSMART publishes an official set of IDS test cases — small .ids and .ifc pairs with the expected pass or fail. Ask any tool you rely on whether it runs them. Ours runs the curated set on every build; a checker that has never seen them will disagree with the standard in ways you only discover in a dispute." },

      { type: 'h2', text: 'Five mistakes that make an IDS useless' },
      { type: 'ol', items: [
        "Applicability that is too broad. \"All elements must have a Uniclass code\" sweeps in openings, annotations and spatial elements that nobody classifies. Scope specifications to the classes the requirement is really about.",
        "Values without a data type. A requirement of FireRating = \"EI 60\" says nothing about how it must be stored; the same text stored as a description in another pset still fails. Say what you mean, including the data type.",
        "Exact values where a pattern was meant. Real data has \"EI60\", \"EI 60\" and \"EI-60\". Use an xs:pattern or an enumeration, and agree the canonical form in the BEP.",
        "One giant specification. Forty requirements in one specification produce one pass or fail per element and a report nobody can act on. One requirement per specification, named in plain language, is what makes the result readable.",
        "Writing the IDS after the model. An IDS sent with the first rejection is a new requirement. An IDS sent with the appointment is a requirement. Only the second one is enforceable.",
      ] },
      {
        type: 'p',
        text: ['The contract side of that last point — which clauses make an IDS binding and what happens when a delivery fails it — is covered in ', { text: 'BEP clauses that actually prevent bad IFC deliveries', to: 'bim-execution-plan-ifc-quality-clauses' }, ' and ', { text: 'IFC acceptance criteria', to: 'ifc-acceptance-criteria' }, '.'],
      },

      { type: 'h2', text: 'Running an IDS against your model, step by step' },
      { type: 'steps', items: [
        { title: 'Open the IFC', body: "Drag the model into the viewer. It is parsed in your browser; nothing is uploaded." },
        { title: 'Load the .ids file', body: "Open the IDS panel and choose your file — or start from one of the bundled example specifications if you want to see the format first." },
        { title: 'Run the check', body: "Every specification is evaluated with all six facets. Large models show progress by phase and can be cancelled at any time." },
        { title: 'Read the result by specification, element or class', body: "Group failures the way you intend to fix them. Each failure carries the reason in plain words: missing property, wrong value, wrong data type, wrong class." },
        { title: 'See it in 3D', body: "Highlight colours failing elements in the model; Isolate hides everything else. Both are one click, and they are how a list of GlobalIds turns into a conversation with the modeller." },
      ] },
      { type: 'callout', variant: 'tip', text: "Run the IDS and the structural validation on the same file. The Health Score tells you whether the model is a sound IFC; the IDS tells you whether it contains what the client asked for. A delivery needs both, and they fail for different reasons." },

      { type: 'h2', text: 'IDS across revisions' },
      {
        type: 'p',
        text: ['A single IDS run is a snapshot. What a coordinator actually needs is the trend: did revision 7 fix the failures raised on revision 6, and did it introduce new ones? Because the result is keyed by GlobalId, the same specification can be compared across two versions of a model — which only works if your GlobalIds are stable between exports. If they are not, fix that first: ', { text: 'why IFC GUIDs change on every export', to: 'ifc-guids-changing-every-export' }, '. The comparison itself is covered in ', { text: 'how to compare two versions of an IFC model', to: 'compare-ifc-versions-what-changed' }, '.'],
      },

      { type: 'h2', text: 'Where IDS stops' },
      { type: 'p', text: "IDS does not check geometry. It will not tell you that two ducts clash, that a door is too narrow for a wheelchair, or that the model sits two kilometres from its survey point. It also does not check that an IFC is structurally sound — a file with duplicate GlobalIds or broken placements can pass an IDS perfectly." },
      {
        type: 'p',
        text: ['That is not a weakness; it is scope. Use IDS for information requirements, a model checker for structure and geometry, and keep the two reports side by side in the delivery. The broader workflow is in ', { text: 'how to validate an IFC file', to: 'how-to-validate-ifc-file' }, '.'],
      },
      { type: 'related', to: 'write-test-custom-bim-rules' },
    ],
  },

  {
    slug: 'compare-ifc-versions-what-changed',
    title: 'How to Compare Two IFC Versions and See Exactly What Changed',
    excerpt: "\"What changed since last week?\" is the question every coordinator asks and almost no IFC tool answers well. Comparing by GlobalId across a whole set of files — not one file against one file — is what turns a diff into a weekly review.",
    seoTitle: 'Compare Two IFC Versions: See Exactly What Changed',
    seoDescription: 'Compare IFC revisions by GlobalId across a whole set of files: added, removed and modified elements, IDS results across versions, and BCF follow-up.',
    date: '2026-10-01',
    readTimeMin: 11,
    category: 'Tools & comparisons',
    categorySlug: 'tools',
    author: 'IFC Viewer Team',
    keywords: ['compare IFC files', 'IFC diff', 'IFC version comparison', 'what changed IFC model', 'IFC revision compare', 'compare IFC models online', 'IFC change detection'],
    faqs: [
      { q: 'How do I compare two IFC files?', a: 'Load both versions and match elements by their IFC GlobalId. Elements present only in the new version are added, those present only in the old one are removed, and those present in both are compared attribute by attribute, property by property, and by classification, material and containment. IFC Viewer Online does this in the browser and colours the result in 3D.' },
      { q: 'Why does my IFC comparison show everything as changed?', a: 'Almost always because the GlobalIds are not stable between exports. If the authoring tool regenerates GUIDs, every element looks like it was deleted and re-added. Fix the export so GUIDs persist before trusting any comparison.' },
      { q: 'Can I compare a set of federated IFC files, not just one?', a: 'Yes, and it is the more useful comparison. Matching by GlobalId across the whole set means an element that moved from one discipline file to another is reported as modified — it changed file — rather than as one deletion plus one addition.' },
    ],
    content: [
      { type: 'p', text: "Every Monday, somewhere, a BIM coordinator receives a new drop of discipline models and asks the only question that matters: what changed? The honest answer on most projects is \"we open both and look\". That works for a house. It does not work for eleven files and forty thousand elements." },
      { type: 'p', text: "Comparing IFC versions properly is not hard, but it rests on one decision that most tools get subtly wrong: what counts as \"the same element\"." },

      productFilm('film-compare', 'en'),
      { type: 'h2', text: 'Identity is the whole problem' },
      {
        type: "image",
        src: "blog/images/ifc-version-compare-globalid.png",
        localized: true,
        alt: "Table comparing two IFC revisions by GlobalId: unchanged, modified property, element moved to another file, added and removed elements",
        caption: "Matching by GlobalId across the whole set: a changed property, an element that moved between discipline files, an addition and a removal.",
        width: 1600,
        height: 900,
        srcSet: [
          { src: "blog/images/ifc-version-compare-globalid-800.png", width: 800 },
          { src: "blog/images/ifc-version-compare-globalid.png", width: 1600 },
        ],
        sizes: "(max-width: 860px) 100vw, 820px",
        credit: "IFC Viewer Online",
      },
      {
        type: 'tool-demo',
        demo: 'compare-versions',
        title: 'Try it: compare two revisions of a real model',
        description: 'Two deliveries of the Poblenou pavilion architecture model, P01 and P02. The viewer pairs every element by GlobalId and lists what was added, removed, moved and edited.',
        poster: 'blog/images/ifc-version-compare-globalid.png',
        posterAlt: 'IFC Viewer Online comparison workspace listing the changes between two revisions of an IFC model',
        launchLabel: 'Compare P01 with P02',
        actionLabel: 'Run the comparison again',
        hint: 'Click a change in the list to frame that element in 3D.',
      },
      { type: 'p', text: "An IFC element has two identifiers. The express ID (the #1234 in the file) is a line number — it is renumbered on every export and means nothing across versions. The GlobalId is a 22-character GUID designed to persist for the life of the element. A comparison that matches by anything other than GlobalId is comparing line numbers." },
      { type: 'callout', variant: 'warning', title: 'Check this before anything else', text: "If your authoring tool regenerates GlobalIds on export, every comparison will report the entire model as deleted and re-added. No diff algorithm can recover from that. Look at the ratio of added to removed elements on the first comparison: if both are close to the total element count, your GUIDs are not stable." },
      {
        type: 'p',
        text: ['Stable GUIDs are an export setting, not a modelling task — ', { text: 'why IFC GUIDs change on every export', to: 'ifc-guids-changing-every-export' }, ' covers the fix for each authoring tool. And if you have the opposite problem, the same GUID used twice in one file, see ', { text: 'duplicate GUIDs in IFC', to: 'duplicate-guids-ifc' }, '.'],
      },

      { type: 'h2', text: 'Compare the set, not the file' },
      { type: 'p', text: "Real projects are federated: architecture, structure, MEP, sometimes split further by building or level. Comparing file against file misses the most interesting change there is — an element that moved between files. The structural engineer takes ownership of a wall the architect modelled; a file-by-file diff reports one deletion and one unrelated addition, and both of them are wrong." },
      { type: 'p', text: "Matching by GlobalId across the whole set fixes that. The element is found in both versions, its file differs, and it is reported once, as modified, with the reason \"moved to another file\". File-level matching still has a job — the per-file summary — but it is a presentation detail, not the identity rule." },

      { type: 'h2', text: 'What \"modified\" should mean' },
      { type: 'p', text: "A useful comparison says not just that an element changed but how. These are the categories worth separating, because each one goes to a different person:" },
      {
        type: 'table',
        headers: ['Change', 'Example', 'Who cares'],
        rows: [
          ['Added / removed', 'A new partition; a deleted column', 'Everyone — this is the headline'],
          ['Class changed', 'A proxy became an IfcWall', 'Coordinator, quantity surveyor'],
          ['Attributes', 'Name or tag edited', 'Whoever owns the schedules'],
          ['Properties', 'FireRating went from EI 60 to EI 30', 'Fire engineer, specifier'],
          ['Classification', 'Uniclass code changed', 'Cost and FM teams'],
          ['Material', 'Concrete grade changed', 'Structural engineer'],
          ['Containment', 'Moved to another storey', 'Coordinator'],
          ['File', 'Moved to another discipline model', 'Information manager'],
        ],
      },
      { type: 'pull-quote', text: "A diff that only says \"changed\" is a list of places to go and look. A diff that says what changed is a review you have already done." },

      { type: 'h2', text: 'The weekly review, in five steps' },
      { type: 'steps', items: [
        { title: 'Load the new drop', body: "All the files of the set, as one scene. Parsing happens in the browser, so confidential models stay on your machine." },
        { title: 'Compare against the previous version or a saved baseline', body: "A baseline is a snapshot you keep locally — last week's accepted state, or the one tied to a payment milestone — so you do not need the old files open to compare against them." },
        { title: 'Read the summary, then the 3D', body: "Added in one colour, modified in another, removed in a third. The per-file summary tells you which discipline moved; the colours tell you where." },
        { title: 'Re-run the IDS on both versions', body: "The same specification evaluated on the old and new model shows which requirements were fixed and which regressed — without parsing either file again." },
        { title: 'Update the BCF', body: "Changes that need action become topics labelled with the version they came from, so next week's comparison does not raise them twice." },
      ] },
      {
        type: 'p',
        text: ['Step 4 is where a comparison stops being a curiosity and becomes quality control. Setting up the specification in the first place is covered in ', { text: 'IDS explained', to: 'ids-information-delivery-specification-guide' }, '; step 5 in ', { text: 'BCF 2.1 vs 3.0', to: 'bcf-2-1-vs-3-0-viewpoints' }, '.'],
      },

      { type: 'h2', text: 'Reading a comparison without being misled' },
      { type: 'ul', items: [
        "A large number of property changes with no geometry changes usually means an export setting changed, not the design. Check the export template before you check the modeller.",
        "Removed plus added in similar counts on the same class is GUID churn, not redesign. Treat it as an export defect.",
        "Containment changes on a whole storey usually mean the storey was recreated. The elements did not move; their parent did.",
        "Zero changes is a result worth confirming. Compare the baseline against itself once — it should report exactly nothing — so you know an empty diff is real.",
      ] },
      {
        type: 'p',
        text: ['A comparison is also the fastest way to decide whether a new revision is even worth reviewing in full. If it is, ', { text: 'how to check an IFC model before delivery', to: 'how-to-check-ifc-model-before-delivery' }, ' is the full routine.'],
      },
    ],
  },

  {
    slug: 'bcf-2-1-vs-3-0-viewpoints',
    title: 'BCF 2.1 vs 3.0: Why Your Issue Viewpoints Open in the Wrong Place',
    excerpt: "BCF is supposed to make an issue survive the trip between tools. In practice the camera lands underground, the section box vanishes and the labels are gone. The reasons are few, specific, and fixable — and knowing them tells you which tools to trust.",
    seoTitle: 'BCF 2.1 vs 3.0: Why Viewpoints Open in the Wrong Place',
    seoDescription: 'The real differences between BCF 2.1 and 3.0, why viewpoints open rotated or underground, where section planes and labels get lost, and how to test a tool.',
    date: '2026-10-01',
    readTimeMin: 10,
    category: 'Delivery & ISO 19650',
    categorySlug: 'delivery',
    author: 'IFC Viewer Team',
    keywords: ['BCF 2.1 vs 3.0', 'BCF file', 'bcfzip', 'BCF viewpoint', 'open BCF file online', 'BIM Collaboration Format', 'BCF export', 'BCF viewer'],
    faqs: [
      { q: 'What is the difference between BCF 2.1 and BCF 3.0?', a: 'The content is largely the same — topics, comments, viewpoints with camera, selection, visibility and clipping planes. The structure differs: in 2.1 comments and viewpoint references are siblings of the Topic element in markup.bcf; in 3.0 they are nested inside the Topic, labels and other lists are wrapped in container elements, the perspective camera requires an AspectRatio, and project extensions describe the allowed values. Tools that parse one layout will often silently drop data from the other.' },
      { q: 'Why does a BCF viewpoint open in the wrong place?', a: 'Usually because the exporting tool wrote the camera in its own scene axes instead of IFC world coordinates. Web viewers built on three.js use a Y-up scene while IFC is Z-up; a camera exported without converting back arrives rotated by 90 degrees. The other common cause is a model offset applied for display that was not removed before export.' },
      { q: 'Which BCF version should I use?', a: 'Use the one every tool on the project reads correctly — test it, do not assume. BCF 2.1 remains the most widely supported; 3.0 is better specified. A tool that can write both lets you choose per recipient.' },
    ],
    content: [
      { type: 'p', text: "BCF — the BIM Collaboration Format — has one job: to let an issue leave one tool and arrive in another with its context intact. A comment, a camera position, a set of selected elements, maybe a section box. Open the issue anywhere and you are looking at exactly what its author was looking at." },
      { type: 'p', text: "Anyone who has exchanged BCF between three vendors knows how often that fails. The camera opens underground, or pointing at the sky. The section box is missing. The labels are gone. The comments are truncated at the first ampersand. None of these are mysteries, and all of them come from a handful of specific implementation mistakes." },

      { type: 'h2', text: 'What is actually in a .bcfzip' },
      { type: 'p', text: "A BCF file is a zip. Inside it, one folder per topic, each holding a markup.bcf (the topic, its comments and its viewpoint list), one or more .bcfv viewpoint files (camera, selection, visibility, clipping planes) and optional PNG snapshots. Everything is plain XML. You can unzip one and read it, and when a tool misbehaves, you should." },
      { type: 'code', lang: 'text', text: "issues.bcfzip\n├── bcf.version\n├── 1f2c…/\n│   ├── markup.bcf        ← topic, comments, viewpoint references\n│   ├── viewpoint.bcfv    ← camera, components, clipping planes\n│   └── snapshot.png\n└── 7a90…/\n    └── …" },

      { type: 'explainer', scene: 'bcf-viewpoints' },
      { type: 'h2', text: '2.1 versus 3.0: the differences that break imports' },
      {
        type: "image",
        src: "blog/images/bcf-2-1-vs-3-0-markup-structure.png",
        localized: true,
        alt: "Side-by-side XML of markup.bcf in BCF 2.1 and BCF 3.0 showing where Comments, Viewpoints and Labels are nested",
        caption: "The same issue in BCF 2.1 and 3.0. Comments, viewpoints and labels move inside the Topic and into containers.",
        width: 1600,
        height: 900,
        srcSet: [
          { src: "blog/images/bcf-2-1-vs-3-0-markup-structure-800.png", width: 800 },
          { src: "blog/images/bcf-2-1-vs-3-0-markup-structure.png", width: 1600 },
        ],
        sizes: "(max-width: 860px) 100vw, 820px",
        credit: "IFC Viewer Online",
      },
      {
        type: 'table',
        headers: ['Aspect', 'BCF 2.1', 'BCF 3.0'],
        rows: [
          ['Comments in markup.bcf', 'Siblings of <Topic>', 'Nested inside <Topic><Comments>'],
          ['Viewpoint list', 'Siblings of <Topic>', 'Nested inside <Topic><Viewpoints>'],
          ['Labels', 'Repeated <Labels> elements, one per label', 'One <Labels> container with <Label> children'],
          ['Perspective camera', 'Position, direction, up vector, field of view', 'Same, plus a required AspectRatio'],
          ['Allowed values', 'Implicit, agreed out of band', 'Declared in project extensions'],
          ['Support in the wild', 'Near universal', 'Growing, uneven'],
        ],
        caption: 'The data model barely changed; the XML layout did. A parser written against one layout reads the other as a topic with no comments.',
      },
      { type: 'p', text: "Read that table as a list of failure modes. A tool that looks for comments next to the Topic finds none in a 3.0 file. A tool that expects a Labels container reads a 2.1 file as having one label, or none. A 3.0 camera missing its AspectRatio is invalid against the schema and some importers reject the whole viewpoint." },
      { type: 'callout', variant: 'info', text: "The labels one is surprisingly common: it is easy to write 2.1 labels as a single comma-joined string, which every strict reader then treats as one long label. Repeated elements, one per label, is what the 2.1 schema asks for." },

      { type: 'h2', text: 'Why the camera lands in the wrong place' },
      {
        type: "image",
        src: "blog/images/ifc-z-up-vs-threejs-y-up-axes.png",
        localized: true,
        alt: "Axes diagram: IFC world coordinates are Z-up and right-handed, a three.js scene is Y-up; BCF cameras must be converted back before export",
        caption: "IFC is Z-up; three.js is Y-up. Skip the conversion and the camera arrives rotated 90°; skip the offset and it arrives in the wrong place.",
        width: 1600,
        height: 900,
        srcSet: [
          { src: "blog/images/ifc-z-up-vs-threejs-y-up-axes-800.png", width: 800 },
          { src: "blog/images/ifc-z-up-vs-threejs-y-up-axes.png", width: 1600 },
        ],
        sizes: "(max-width: 860px) 100vw, 820px",
        credit: "IFC Viewer Online",
      },
      { type: 'p', text: "BCF cameras are stored in the IFC project's world coordinates: metres, Z pointing up. Most web viewers render with three.js, whose scene is Y-up, and many shift the model towards the origin so that large georeferenced coordinates do not wobble on the GPU. Both are sensible rendering choices. Both must be undone before a viewpoint is written." },
      { type: 'ul', items: [
        "Forget the axis conversion and the camera arrives rotated 90° — looking at the sky or straight down through the floor.",
        "Forget the display offset and the camera arrives in the right orientation, hundreds of metres or kilometres away from the model.",
        "Convert the camera but not the clipping planes and the view is right while the section box cuts somewhere else entirely.",
      ] },
      {
        type: 'image',
        src: 'blog/images/bcf-viewpoint-axes-converted.jpg',
        alt: "The same viewpoint twice: with the axes converted the building stands upright; without the conversion it appears turned on its side",
        caption: "The right half simulates the export error: the same camera, written with Y up and read with Z up. Our exporter writes the camera in IFC axes.",
        width: 1600, height: 900,
        localized: true,
        srcSet: [{ src: 'blog/images/bcf-viewpoint-axes-converted-800.webp', width: 800 }, { src: 'blog/images/bcf-viewpoint-axes-converted.webp', width: 1600 }],
        sizes: '(max-width: 860px) 100vw, 820px',
      },
      {
        type: 'p',
        text: ['The offset problem gets worse the better your georeferencing is, because real-world coordinates are large numbers. The background is in ', { text: 'IFC coordinates and georeferencing', to: 'ifc-coordinates-georeferencing' }, '.'],
      },

      { type: 'h2', text: 'A ten-minute test for any BCF tool' },
      { type: 'steps', items: [
        { title: 'Create one issue with everything in it', body: "A perspective camera at an oblique angle, two selected elements, a section box, three labels, and a comment containing an ampersand, quotes and an accented character." },
        { title: 'Export as 2.1 and as 3.0', body: "If the tool only writes one version, note it — you will eventually meet a recipient who needs the other." },
        { title: 'Import into a second tool', body: "Check the camera orientation, the distance to the model, the selection, the section box, the label count and the comment text character by character." },
        { title: 'Round-trip it', body: "Export again from the second tool and import back into the first. Anything that survives one hop but not two will eventually cost you a meeting." },
      ] },
      { type: 'p', text: "Our own BCF exporter was rewritten after exactly this test: viewpoints are now written in IFC world axes with the display offset removed, section planes travel with the viewpoint, 2.1 labels are written as repeated elements, and imported comments are read whole with XML entities decoded. It writes both 2.1 and 3.0 so you can match the recipient." },

      { type: 'h2', text: 'Conventions that make BCF files get acted on' },
      { type: 'ul', items: [
        "One topic per cause, not per element. Four hundred walls missing a property set is one topic with a representative viewpoint.",
        "Put the rule or requirement in the title. \"Pset_WallCommon.FireRating missing — add to export template\" is actionable; \"missing data\" is not.",
        "Label by revision. A topic raised on revision 6 should say so, so a later comparison does not raise it twice.",
        "Always include the snapshot. It is what the recipient sees in their inbox before they open any tool, and it is often the only part they look at.",
      ] },
      {
        type: 'p',
        text: ['Where BCF fits in the full delivery package — next to the validation report and the transmittal — is covered in ', { text: 'what to hand over with an IFC model', to: 'ifc-model-handover-documentation' }, '. Raising topics automatically from a revision comparison is in ', { text: 'how to compare two IFC versions', to: 'compare-ifc-versions-what-changed' }, '.'],
      },
      { type: 'related', to: 'ifc-clash-detection-browser' },
      { type: 'related', to: 'shared-bcf-issues-small-teams' },
    ],
  },

  {
    slug: 'cobie-from-ifc-fm-handover',
    title: 'COBie From IFC: What Your FM Team Actually Needs (and How to Check It Before Handover)',
    excerpt: "COBie is where good BIM goes to die: a spreadsheet produced in the last week of the project, full of blank cells, that the facilities team never opens. Extracting it from the IFC early — and measuring how complete it is — changes that.",
    seoTitle: 'COBie From IFC: What FM Teams Need Before Handover',
    seoDescription: 'How COBie is derived from IFC, which sheets FM teams actually use, why most COBie deliverables are empty, and how to measure completeness before handover.',
    date: '2026-10-01',
    readTimeMin: 10,
    category: 'Delivery & ISO 19650',
    categorySlug: 'delivery',
    author: 'IFC Viewer Team',
    keywords: ['COBie', 'COBie from IFC', 'COBie export', 'COBie spreadsheet', 'FM handover BIM', 'asset information model', 'COBie validation', 'IFC to COBie'],
    faqs: [
      { q: 'What is COBie?', a: 'COBie (Construction Operations Building information exchange) is a structured way of handing over asset data — spaces, the products installed, their types, manufacturers, warranties and maintenance information — to the people who will operate a building. It is usually delivered as a spreadsheet, and it is a subset of what an IFC model can carry.' },
      { q: 'Can COBie be generated from an IFC file?', a: 'Yes. Facilities, floors, spaces, zones, types and components map directly from IFC entities and their property sets. The quality of the COBie depends entirely on whether the model carries that information — an export cannot invent a manufacturer or a serial number that was never modelled.' },
      { q: 'Which COBie sheets matter most to facilities management?', a: 'Component (the maintainable assets), Space (the room programme) and Type (the product types components resolve to). A COBie file with complete Component, Space and Type sheets is usable; one with perfect Contact and Document sheets but empty Components is not.' },
      { q: 'Is a COBie completeness score the same as COBie compliance?', a: 'No. A completeness score measures how much of the data an FM team relies on is present and identifiable. Formal compliance checks against a specific COBie specification and the project\'s own requirements. Treat completeness as an early warning, not a certificate.' },
    ],
    content: [
      { type: 'p', text: "Ask a facilities manager what they did with the COBie from their last new building and the most common answer is a pause. The spreadsheet exists. It was delivered, it satisfied the contract, it has eighteen tabs. And the Component sheet — the one listing the things that need maintaining — is half empty, because nobody looked at it until the week of handover." },
      { type: 'p', text: "The fix is not a better COBie tool at the end. It is extracting COBie from the IFC early and often, and measuring what is missing while there is still time to model it." },

      { type: 'h2', text: 'COBie is a view of the IFC, not a separate deliverable' },
      {
        type: "image",
        src: "blog/images/cobie-sheets-from-ifc-entities.png",
        localized: true,
        alt: "Diagram mapping COBie sheets to IFC entities: Facility, Floor, Space, Zone, Type, Component and System, with Space, Type and Component marked as FM core",
        caption: "Each COBie sheet is a view of IFC entities. Component, Space and Type carry most of what facilities management uses.",
        width: 1600,
        height: 900,
        srcSet: [
          { src: "blog/images/cobie-sheets-from-ifc-entities-800.png", width: 800 },
          { src: "blog/images/cobie-sheets-from-ifc-entities.png", width: 1600 },
        ],
        sizes: "(max-width: 860px) 100vw, 820px",
        credit: "IFC Viewer Online",
      },
      { type: 'p', text: "Every row that matters in COBie corresponds to something in the IFC. A Floor is an IfcBuildingStorey. A Space is an IfcSpace. A Type is an element type such as IfcDoorType. A Component is an element occurrence — a specific door, a specific pump. The attributes COBie asks for live in the IFC's attributes and property sets." },
      {
        type: 'table',
        headers: ['COBie sheet', 'Comes from', 'What FM uses it for'],
        rows: [
          ['Facility', 'IfcProject, IfcSite, IfcBuilding', 'Which building this is'],
          ['Floor', 'IfcBuildingStorey', 'Navigating the asset register'],
          ['Space', 'IfcSpace (name, long name, area)', 'Room programme, cleaning, space management'],
          ['Zone', 'IfcZone and space groupings', 'Fire, HVAC and security zones'],
          ['Type', 'Element types and their psets', 'Product data, warranty, spares'],
          ['Component', 'Element occurrences', 'The maintainable assets — the reason COBie exists'],
          ['System', 'IfcSystem and its assignments', 'Which components form a system'],
        ],
      },
      { type: 'p', text: "The consequence is uncomfortable and useful: if the COBie is poor, the model is poor. Fixing the spreadsheet by hand in the final week produces a document that disagrees with the model it was supposedly derived from — and the next handover repeats the exercise." },

      { type: 'h2', text: 'Why most COBie deliverables are empty' },
      { type: 'ul', items: [
        "Spaces were never modelled, or were modelled without names. No spaces, no Space sheet, and every Component loses its location.",
        "Components have no stable identifier. If GlobalIds change between exports, the asset register cannot be updated from a later model; it has to be rebuilt.",
        "Types are missing or generic. Two hundred doors pointing at one type called \"Door\" is technically a Type sheet and practically useless.",
        "Manufacturer, model and warranty data arrive after the model is frozen, and are typed into the spreadsheet instead of the model.",
      ] },
      {
        type: 'p',
        text: ['The second point is the one that quietly destroys the value of the whole exercise. ', { text: 'Why IFC GUIDs change on every export', to: 'ifc-guids-changing-every-export' }, ' explains the cause and the fix for each authoring tool.'],
      },

      { type: 'h2', text: 'Measuring completeness before handover' },
      { type: 'p', text: "You do not need a COBie specialist to know whether a model is on track. Three questions, asked at every stage from design freeze onwards, catch almost everything:" },
      { type: 'ol', items: [
        "Components: what fraction have both a name and a GlobalId? An asset needs a human label and a stable ID to be handed over.",
        "Spaces: what fraction are named? An unnamed space cannot be found by anybody operating the building.",
        "Types: do the components resolve to types at all?",
      ] },
      { type: 'p', text: "Our COBie extraction answers exactly those three and combines them into an FM-readiness indicator — Components weighted most heavily, then Spaces, then Types — with the per-sheet breakdown alongside. It is deliberately a completeness measure, not a compliance certificate: it tells you whether the data an FM team depends on is there, and says so in those words." },
      { type: 'callout', variant: 'tip', text: "Run the extraction at design freeze, not at handover. A 40% readiness score at freeze is a modelling task with months to run. The same score in the last week is a spreadsheet typed by hand." },

      { type: 'h2', text: 'Writing COBie requirements the model can meet' },
      { type: 'p', text: "COBie requirements belong in the EIR and, ideally, in an IDS file the supplier can run themselves. \"Every IfcSpace has a Name and a LongName\", \"every IfcDoorType carries Manufacturer and ModelReference\" — each is a single IDS specification, and each is checkable on every revision long before anyone opens a spreadsheet." },
      {
        type: 'p',
        text: ['How to write those specifications is covered in ', { text: 'IDS explained', to: 'ids-information-delivery-specification-guide' }, '. Where COBie sits among the other handover artefacts is in ', { text: 'what to hand over with an IFC model', to: 'ifc-model-handover-documentation' }, '.'],
      },
      { type: 'pull-quote', text: "COBie is not produced at handover. It is revealed at handover — and by then it is too late to change what it reveals." },
    ],
  },

  {
    slug: 'embed-ifc-viewer-website',
    title: 'How to Embed an IFC Viewer in a Website, CDE or Power BI Report',
    excerpt: "An interactive 3D model in a proposal, a project page, a CDE panel or a Power BI dashboard — with one iframe, no build step, and without uploading the model to anybody's server. What the URL parameters do, and when you need the SDK instead.",
    seoTitle: 'Embed an IFC Viewer in a Website, CDE or Power BI',
    seoDescription: 'Embed an interactive IFC model with one iframe: URL parameters, presets for clients, Power BI and Notion, CORS pitfalls, and when to use the SDK.',
    date: '2026-10-01',
    readTimeMin: 9,
    category: 'Tools & comparisons',
    categorySlug: 'tools',
    author: 'IFC Viewer Team',
    keywords: ['embed IFC viewer', 'IFC viewer iframe', 'IFC viewer website', 'IFC Power BI', 'embed BIM model website', 'IFC viewer SDK', 'IFC web component', 'show IFC model on website'],
    faqs: [
      { q: 'How do I embed an IFC model on a website?', a: 'Host the .ifc file at a public URL that allows cross-origin requests, then add an iframe pointing at the viewer with ?model=<your URL>&embed=1. The model is fetched and parsed by the visitor\'s browser. The free embed builder generates the snippet for you with a live preview.' },
      { q: 'Can I show an IFC model inside Power BI?', a: 'Yes. Add a web content or HTML viewer visual and paste the iframe snippet. The accent parameter matches the viewer to the report\'s colours.' },
      { q: 'Why does my embedded IFC not load?', a: 'Nine times in ten it is CORS: the server hosting the file does not send an Access-Control-Allow-Origin header, so the browser refuses to hand the file to the viewer. Private links that require a login, and sharing links that return an HTML page instead of the file, are the other common causes.' },
      { q: 'When should I use the SDK instead of an iframe?', a: 'When your page needs to talk to the model — select elements from your own UI, read the Health Score or issue list, run an IDS check, or react to clicks. The iframe shows a model; the SDK lets your application control and query it.' },
    ],
    content: [
      { type: 'p', text: "Screenshots of a BIM model are a strange thing to put in a proposal. The whole point of the model is that it is three-dimensional and full of data, and the screenshot throws away both. An embedded viewer keeps them: the reader can orbit, section, click an element and read its properties, on any device, without installing anything." },
      { type: 'p', text: "Doing it takes one iframe. Doing it well takes knowing about four parameters and one browser security rule." },
      { type: "p", text: ["To get the iframe without writing it by hand, the ", { text: "embed builder", href: "https://www.ifcvieweronline.eu/embed/" }, " makes the code for your model and settings."] },

      { type: 'h2', text: 'The minimum embed' },
      { type: 'code', lang: 'html', text: "<iframe\n  src=\"https://www.ifcvieweronline.eu/?model=https://your-host.com/model.ifc&embed=1\"\n  width=\"100%\" height=\"600\"\n  style=\"border:0;border-radius:12px;max-width:100%\"\n  loading=\"lazy\" allow=\"fullscreen\"\n  title=\"3D IFC model\">\n</iframe>" },
      { type: 'p', text: "The visitor's browser downloads the IFC directly from your host and parses it locally. The model is never uploaded to us, which is usually the first question from anyone who has signed an NDA — and a genuine difference from embeds that require you to upload the model to a vendor's cloud first." },
      {
        type: 'embed-configurator',
        title: 'Build your embed',
        description: 'Paste a public IFC URL, pick a preset, and copy the iframe. The preview updates live.',
      },

      { type: 'h2', text: 'The parameters worth knowing' },
      {
        type: 'table',
        headers: ['Parameter', 'Does', 'Use it for'],
        rows: [
          ['model', 'Loads one or more IFC URLs (comma-separated for a federated set)', 'Everything'],
          ['ui', 'Chrome preset: minimal, full, kiosk or client', 'Matching the audience'],
          ['validate', 'Runs validation on load and shows the Health Score', 'Showing quality, not just geometry'],
          ['isolate / select', 'Opens with one IFC class isolated, or one element selected', 'Pointing at the thing you are writing about'],
          ['accent', 'Tints the viewer to a hex colour', 'Dashboards and branded pages'],
          ['lang', 'Forces the interface language', 'Localised sites'],
          ['map', 'Places the model on the basemap from its georeferencing', 'Site context in proposals'],
        ],
        caption: 'The full reference, including solar studies and point clouds, is in the embed documentation.',
      },
      { type: 'p', text: "The ui preset matters most. minimal is right for blog posts and documentation. kiosk strips everything for screens in a lobby or a sales suite. client is designed for sending to a building owner: a clean view and a quality badge, without the tools a coordinator needs and a client does not." },

      { type: 'h2', text: 'Where it works' },
      { type: 'ul', items: [
        "Websites and blogs — any CMS that accepts HTML: WordPress, Webflow, Ghost, a static site.",
        "Power BI — a web content or HTML viewer visual, with accent set to the report theme. A model next to the cost and programme charts it explains.",
        "Notion, Confluence, SharePoint — paste the URL as an embed block.",
        "CDE panels and internal tools — an iframe, with lifecycle events posted to the parent window so the host can react when the model is ready or validated.",
        "Proposals and tenders — as a link if the format does not allow embeds. A live model link in a tender response is still rare enough to be noticed.",
      ] },

      { type: 'h2', text: 'Why it does not load: CORS, and two other causes' },
      {
        type: "image",
        src: "blog/images/ifc-embed-iframe-cors-flow.png",
        localized: true,
        alt: "Flow diagram of an embedded IFC viewer: the page loads the iframe, the viewer fetches the IFC from your storage, which must return an Access-Control-Allow-Origin header",
        caption: "The model travels from your storage to the visitor's browser. Without a CORS header on the host, the browser refuses to hand it over.",
        width: 1600,
        height: 900,
        srcSet: [
          { src: "blog/images/ifc-embed-iframe-cors-flow-800.png", width: 800 },
          { src: "blog/images/ifc-embed-iframe-cors-flow.png", width: 1600 },
        ],
        sizes: "(max-width: 860px) 100vw, 820px",
        credit: "IFC Viewer Online",
      },
      { type: 'callout', variant: 'warning', title: 'The browser, not the viewer, is refusing', text: "When a page asks for a file on another domain, the browser only hands it over if that domain answers with an Access-Control-Allow-Origin header. Most file hosts do not by default. Enable CORS on the bucket or server that hosts the IFC — on S3, Azure Blob and Google Cloud Storage it is a short configuration — and the embed works." },
      { type: 'ul', items: [
        "Sharing links that return a web page, not the file. Dropbox, OneDrive and Google Drive share links usually open a preview page; you need the direct-download form of the link.",
        "Links that require login. The visitor's browser has no session on your CDE, so a private link returns a sign-in page.",
        "Very large files on slow hosts. The model is downloaded in full before parsing; host big federated sets somewhere fast, and consider splitting them.",
      ] },
      {
        type: 'p',
        text: ['If the models are too large to embed comfortably, ', { text: 'how to reduce IFC file size', to: 'reduce-ifc-file-size' }, ' covers the safe reductions.'],
      },

      { type: 'h2', text: 'When an iframe is not enough: the SDK' },
      { type: 'p', text: "An iframe shows a model. As soon as your page needs to talk to it — highlight an element when a row in your table is clicked, read the Health Score into your dashboard, run an IDS specification and list the failures in your own UI, trigger a guided tour — you want the SDK. It wraps the same viewer with a typed, two-way API, available as a script or as an <ifc-viewer> web component." },
      {
        type: 'p',
        text: ['If instead you want to build your own viewer from the underlying libraries, ', { text: 'viewing IFC on the web with three.js and Fragments', to: 'view-ifc-web-threejs-fragments' }, ' covers what that involves — and why most teams that start there end up embedding.'],
      },
      {
        type: 'p',
        text: ['For confidential projects, the same client-side architecture that makes embeds work is what keeps the model off third-party servers; the details are in ', { text: 'IFC viewers for confidential and NDA projects', to: 'ifc-viewer-confidential-nda-projects' }, '.'],
      },
    ],
  },


  // ── Post 1 — FEATURED ──────────────────────────────────────────────────────

  {
    slug: 'view-ifc-online-free',
    title: 'View IFC Files in Your Browser — Free, No Installation',
    excerpt: "You're 20 minutes from a client call and just received a 200 MB IFC file. No Revit, no Navisworks, no BIM software. Here's how to open, inspect, and validate it before the call ends.",
    seoDescription: 'You are 20 minutes from a client call and just received a 200 MB IFC. No Revit, no Navisworks. How to open, inspect and validate it before the call ends.',
    date: '2026-06-02',
    readTimeMin: 6,
    category: 'Tools & comparisons',
    categorySlug: 'tools',
    author: 'IFC Viewer Team',
    featured: true,
    heroImage: 'view-ifc-online-free',
    content: [
      {
        type: 'stat-row',
        stats: [
          { value: 45, suffix: '', label: 'validation rules' },
          { value: 0,  suffix: ' bytes', label: 'uploaded to server' },
          { value: 100, suffix: '%', label: 'runs in browser' },
          { value: 13, suffix: '', label: 'demo IFC models' },
        ],
      },
      { type: 'p', text: "IFC files are the lingua franca of open BIM — but they're also notoriously hard to open without a dedicated workstation and £5,000 of software. Most online 'IFC viewers' either upload your file to a server (a non-starter for sensitive project data) or choke on anything larger than 10 MB." },
      { type: 'p', text: "This viewer parses IFC files entirely in your browser using WebAssembly. Your file is not uploaded unless you choose to. You can open a 200 MB file on an airplane with Wi-Fi off." },
      {
        type: 'feature-grid',
        items: [
          { icon: '🔒', title: 'Private by design', body: "Files are parsed client-side via web-ifc WASM. Opening a file uploads nothing. No account required." },
          { icon: '⚡', title: 'Parsed once, cached forever', body: "Geometry is stored in the browser's Origin Private File System. Repeat loads are ~10× faster." },
          { icon: '🌐', title: 'Works offline', body: "Once loaded, the app runs without a network connection. No CDN dependencies at runtime." },
          { icon: '📐', title: '45 validation rules', body: "From duplicate GUIDs to spatial hierarchy violations — every major IFC quality issue surfaced in under 30 seconds." },
        ],
      },
      { type: 'h2', text: 'How to Open an IFC File in 3 Steps' },
      { type: 'ol', items: [
        "Open IFC Viewer in any browser — Chrome, Firefox, Safari, Edge. No extension or plugin needed.",
        "Drag your .ifc file onto the viewer, or click \"Open a file\" and browse to it. Files up to 500 MB work reliably on modern hardware.",
        "The model renders in seconds. Validation runs automatically in a background thread — your Health Score appears in the top-left corner.",
      ]},
      {
        type: 'ifc-demo',
        modelId: 'duplex-architecture',
        title: 'Duplex Apartment — Architecture',
        description: "The classic buildingSMART duplex. A real IFC2x3 residential model with walls, doors, windows, and a complete spatial hierarchy. A good baseline to see what a healthy model looks like.",
        schema: 'IFC2x3',
        size: '2.4 MB',
      },
      { type: 'h2', text: 'What You Can Do Once It\'s Open' },
      { type: 'ul', items: [
        "Navigate the 3D model with orbit, pan, and zoom. Right-click any element for isolation, hiding, and spatial path.",
        "Click any element to see its IFC class, name, type, storey, and full property set.",
        "Switch to Blueprint or X-Ray render modes for detailed inspection.",
        "Open the Validation panel to see all quality issues grouped by rule, with severity levels and per-element details.",
        "Load a second (or third) IFC file to federate models — MEP + structural + architectural in one view.",
        "Export your corrected IFC, a BCF report, or a GLB for web viewing.",
      ]},
      { type: 'callout', variant: 'tip', text: "Keyboard shortcuts: F to frame the selected element, H to hide it, I to isolate it, Shift+H to restore full visibility. Ctrl+Shift+V to run validation." },
      { type: 'h2', text: 'The Health Score' },
      { type: 'p', text: "Every IFC file opened in this viewer receives a Health Score from 0 to 100. It's a single number that summarises the structural and data quality of your model. A score of 87 means 'minor issues, ready for coordination'. A score of 43 means 'serious problems, do not send to the CDE'." },
      { type: 'p', text: "The score is logarithmically weighted by issue severity — one schema error hurts more than 200 naming warnings. It runs entirely in a Web Worker, so it doesn't block your interaction with the 3D view." },
      { type: 'related', to: 'ifc-health-score-guide', section: 'What Each Threshold Means', why: 'What a given score means for a delivery, and which threshold to ask for at each stage.' },
      { type: 'tool', id: 'fix-guides', why: 'Every issue the check reports has its own page: what it means and how to fix it at the source.' },
    ],
  },

  // ── Post 2 ─────────────────────────────────────────────────────────────────

  {
    slug: 'ifc-health-score-guide',
    title: 'What Is a BIM Health Check? The IFC Health Score Explained',
    excerpt: "Your project BEP says 'deliver a quality IFC'. Nobody defines what that means until the model gets rejected. An IFC Health Score turns vague quality requirements into a number everyone can track.",
    seoDescription: 'Your BEP says “deliver a quality IFC”. Nobody defines what that means until the model is rejected. A Health Score turns it into a number you can track.',
    date: '2026-05-28',
    readTimeMin: 7,
    category: 'Validation',
    categorySlug: 'validation',
    author: 'IFC Viewer Team',
    content: [
      { type: 'p', text: "In every project I've been involved in, the phrase 'quality IFC delivery' appears in the BEP. In not one of those projects was it clearly defined. Validation would happen manually, inconsistently, or not at all — until a coordination model produced nonsense and someone started digging." },
      { type: 'p', text: "A Health Score changes that. It's a single 0–100 number calculated automatically against 45 validation rules. It's the same number every time, on every machine, on every version of the model. It belongs in your BEP as a hard deliverable requirement." },
      { type: 'h2', text: 'How the Score Is Calculated' },
      { type: 'p', text: "The score starts at 100. Each validation issue subtracts points using a logarithmic decay — the 1,000th duplicate GUID error takes away far fewer points than the 10th, because model quality degrades non-linearly. A model that's fundamentally broken (missing IfcProject, zero structural elements, circular spatial references) collapses to near zero; a model with a few naming inconsistencies stays above 85." },
      {
        type: 'stat-row',
        stats: [
          { value: 3,  suffix: '×', label: 'weight: schema errors' },
          { value: 1,  suffix: '×', label: 'weight: data warnings' },
          { value: 45, suffix: '',  label: 'rules checked' },
          { value: 80, suffix: '+', label: 'target for CDE delivery' },
        ],
      },
      {
        type: 'pull-quote',
        text: "A Health Score turns vague quality requirements into a measurable, contractable deliverable criterion.",
        cite: 'IFC Viewer Blog',
      },
      { type: 'tool', id: 'validator', why: 'Get the score for your own model — 45 rules, computed in the browser without uploading the file.' },
      { type: 'h2', text: 'What Each Threshold Means' },
      {
        type: 'health-score',
        items: [
          { score: 43, label: 'Critical — do not deliver' },
          { score: 73, label: 'Needs work' },
          { score: 87, label: 'CDE ready' },
          { score: 96, label: 'Excellence' },
        ],
      },
      {
        type: 'feature-grid',
        items: [
          { icon: '🔴', title: 'Score 0–59: Critical', body: "Structural problems that will break downstream tools. Missing IfcProject, orphan elements dominating the model, circular spatial references. Do not deliver." },
          { icon: '🟡', title: 'Score 60–79: Needs Work', body: "Significant data quality issues. Acceptable for internal review; not acceptable for CDE delivery or coordination sessions with other disciplines." },
          { icon: '🟢', title: 'Score 80–89: Delivery Ready', body: "Minor issues that don't affect structural validity. Suitable for standard CDE delivery and design coordination." },
          { icon: '✅', title: 'Score 90–100: Excellence', body: "Clean model. Suitable for LOD 300+ deliveries, ISO 19650 submissions, and procurement-stage BIM." },
        ],
      },
      { type: 'h2', text: "Adding a Health Score Threshold to Your BEP" },
      { type: 'p', text: "A BEP clause costs 50 words to write and prevents weeks of coordination delays. Here's a starting point:" },
      { type: 'code', lang: 'text', text: "IFC deliveries must achieve a minimum Health Score of 80 as validated by [agreed tool] before upload to the CDE. Models below this threshold will be rejected by the Information Manager and returned to the originator for remediation. The validated score must be attached to the transmittal as evidence." },
      { type: 'callout', variant: 'info', text: "Set the threshold in your AIR (Asset Information Requirements) or EIR (Employer Information Requirements), not just the BEP. The EIR is contractual; the BEP is the delivery plan. A threshold in the EIR creates a legally enforceable quality gate." },
      { type: 'related', to: 'bim-execution-plan-ifc-quality-clauses', section: 'Clause 2 — A minimum quality threshold', why: 'The contract wording that turns a threshold into an enforceable BEP clause.' },
      { type: 'h2', text: "Score vs. Issue Count: The Key Difference" },
      { type: 'p', text: "A model with 800 issues can score 81. A model with 12 issues can score 34. The difference is severity. Eight hundred empty name warnings (info level, tiny penalty each) vs twelve missing IfcProject + broken aggregates + circular spatial references (errors, 3× weight each, logarithmic but still severe)." },
      { type: 'p', text: "This is intentional. Optimising for issue count creates perverse incentives — you'd disable the naming rules and look clean. Optimising for a score forces you to fix the things that actually matter." },
      {
        type: 'p',
        text: ['One caveat on contractualising the number: a score is only meaningful alongside the rule set that produced it, so a threshold clause has to name both. The wording that does that — plus the three other clauses worth adding — is in ', { text: 'BEP clauses that actually prevent bad IFC deliveries', to: 'bim-execution-plan-ifc-quality-clauses' }, '.'],
      },
    ],
  },

  // ── Post 3 ─────────────────────────────────────────────────────────────────

  {
    slug: 'duplicate-guids-ifc',
    title: 'Duplicate GUIDs in IFC: The Silent Error That Breaks Everything',
    excerpt: "Three weeks into a BCF coordination issue, you realise the comments reference elements that have vanished from the model. The model looks fine. The error: two elements sharing the same GlobalId — and every tool downstream has been silently confused since day one.",
    seoTitle: "Duplicate GUIDs in IFC: How to Find and Fix Them",
    seoDescription: "Two elements in one IFC share a GlobalId, and BCF comments land on the wrong one. How to list the duplicates, repair the file and stop them at the source.",
    date: '2026-05-20',
    dateModified: "2026-12-24",
    readTimeMin: 8,
    category: 'Export fixes',
    categorySlug: 'export-fixes',
    author: 'IFC Viewer Team',
    references: [
      {
        id: "ac22-guid",
        title: "IFC translator settings: GlobalId",
        source: "Graphisoft, Archicad 22 help",
        year: "2018",
        url: "https://help.graphisoft.com/AC/22/INT/_AC22_Help/115_IFC/115_IFC-41.htm",
      },
    ],
    content: [
      {
        type: "p",
        text: [
          "A duplicate GUID means that two elements in the same IFC file have the same GlobalId. To fix it, run a check that lists the repeated values, give one of the two elements a new GlobalId, and correct the model so that the next export does not bring the error back. If the problem is that an element gets a different GUID each time you export, that is another fault: see ",
          { text: "why IFC GUIDs change on every export", to: "ifc-guids-changing-every-export" },
          ".",
        ],
      },
      { type: 'h2', text: 'What Is a GlobalId in IFC?' },
      { type: 'p', text: "Every entity in an IFC file that inherits from IfcRoot — which includes every physical element, space, storey, building, and site — has a GlobalId attribute. It's a 22-character string using a custom base-64 alphabet, and it's supposed to be globally unique, stable across revisions, and persistent across software round-trips." },
      {
        type: 'code',
        lang: 'ifc',
        text: `#100 = IFCWALL('3LYa_FRDj3zhLfyYoQv6Jr', $, 'Exterior Wall - 300mm', $, $, #88, #92, $, .NOTDEFINED.);
#101 = IFCDOOR('3LYa_FRDj3zhLfyYoQv6Jr', $, 'Door D001', $, $, #89, #93, $, .NOTDEFINED.);

// Both elements share the same GlobalId — IFC schema violation.`,
      },
      {
        type: "p",
        text: "IFC requires every GlobalId to be unique, but nothing stops a program from writing a file that breaks the rule. The file still opens, both elements are drawn, and the error stays hidden until another tool has to tell the two elements apart.",
      },
      { type: 'h2', text: 'Why Duplicates Happen' },
      { type: 'ul', items: [
        "Copied Revit projects: an RVT saved under a new name keeps the internal element IDs that GlobalIds derive from. Export both files and the elements they share come out with the same GlobalIds, which collide as soon as the two IFC files are merged.",
        "Copy-paste in authoring tools: Duplicating a family instance without triggering a GUID refresh — common in ArchiCAD and Vectorworks — produces two elements with identical GlobalIds.",
        "Model merges: Merging two IFC files without checking for GUID collisions between them is a guaranteed way to introduce duplicates, especially if both files were exported from the same source model.",
        "Script-generated GUIDs: Custom export scripts that generate GUIDs using plain UUID (32 hex chars) and truncate to 22 characters without the correct base-64 encoding — producing non-unique strings or invalid format.",
      ]},
      { type: 'related', to: 'ifc-guids-changing-every-export', section: 'Why Revit Regenerates GUIDs', why: 'The related problem: GUIDs that change between exports, and how to keep them stable in Revit.' },
      { type: 'h2', text: 'What Duplicate GUIDs Break' },
      {
        type: 'feature-grid',
        items: [
          { icon: '💬', title: 'BCF coordination', body: "BCF issues reference elements by GlobalId. A duplicate means comments attach to whichever element the receiving tool happens to load first — the other element becomes unreachable by reference." },
          { icon: '🔗', title: 'Revit IFC links', body: "Revit's IFC link resolver uses GlobalIds to track element versions across model updates. Duplicates cause elements to randomly switch identity between updates, breaking change-tracking." },
          { icon: '📋', title: 'CDE asset registers', body: "CDEs like ACC and ProjectWise index IFC elements by GlobalId for handover data. Duplicates create phantom assets that appear in the register but can't be located in the model." },
          { icon: '📊', title: 'COBie exports', body: "COBie sheets key facilities management data to IfcSpace and IfcAsset GlobalIds. Duplicate spaces produce duplicate rows in the FM handover package." },
        ],
      },
      { type: 'h2', text: 'How to Detect Duplicate GUIDs' },
      {
        type: "p",
        text: "Run a check before you deliver. As a test, we gave two walls of our Poblenou pavilion sample (IFC4, 257 KB) the same GlobalId. The check listed one error, \"Duplicate GUID\", with the name of the second wall, its class, the repeated value and the entity number (#) of the element that used it first. That number is how you find the pair. The file opens in the browser and is not uploaded unless you choose to send it.",
      },
      {
        type: 'ifc-demo',
        modelId: 'duplex-architecture',
        title: 'Validate the Duplex model live',
        description: "Open the buildingSMART duplex in the viewer to see what a clean validation report looks like. Then try opening one of your own project files to check for duplicate GUIDs.",
        schema: 'IFC2x3',
        size: '2.4 MB',
      },
      { type: 'h2', text: 'How to Fix Duplicate GUIDs' },
      { type: 'h3', text: 'Option 1: Auto-fix in the validator' },
      {
        type: "p",
        text: [
          "Open the file, find the \"Duplicate GUID\" issue and click Apply fix: that element gets a new valid GlobalId of 22 characters, and the other one keeps the old value. The steps are on the ",
          { text: "fix duplicate GUIDs", href: "https://www.ifcvieweronline.eu/tools/fix-duplicate-guids/" },
          " page. Before you do it, check which of the two elements your BCF comments mean, because comments will follow the one that keeps the old GlobalId.",
        ],
      },
      { type: 'h3', text: 'Option 2: Fix in Revit' },
      { type: 'p', text: "In Revit: select the elements that share a GlobalId and look at their IfcGUID parameter. If the value was copied from another element, clear it and export again: the exporter then derives the GlobalId from the element itself. To save the GlobalIds in the model, turn on \"Store the IFC GUID in an element parameter after export\" under File → Export → IFC → Modify Setup → Advanced." },
      { type: 'h3', text: 'Option 3: Fix in ArchiCAD' },
      {
        type: "p",
        text: [
          "In Archicad, look for the copy first: if two elements came out with the same GlobalId, delete one, model it again, and export to check that it has its own value. In Archicad 22, the IFC translator also has a \"Generate new values\" option that gives every element a new GlobalId. ",
          { cite: "ac22-guid" },
          " Avoid it on a running project: it removes the duplicates, but it breaks every reference you already have.",
        ],
      },
      { type: 'callout', variant: 'warning', text: "Never fix duplicate GUIDs by manually editing the IFC text file and typing new random strings. The IFC GUID format has specific constraints — the first character must be in the range 0–3 (values 0x00–0x03 in the 6-bit alphabet), and random ASCII will produce invalid GlobalIds." },
      { type: 'tool', id: 'guid-fixer' },
    ],
  },

  // ── Post 4 ─────────────────────────────────────────────────────────────────

  {
    slug: 'ifc-vs-rvt-vs-nwd',
    title: 'IFC, RVT, NWD, DWG: Which BIM File Format Should You Deliver?',
    excerpt: "Your structural engineer delivers RVT. Your MEP contractor uses NWD. The client wants IFC. Your PM is asking for DWG drawings. Here's how to navigate the format maze and why open BIM actually matters for delivery.",
    seoTitle: 'IFC, RVT, NWD or DWG: Which Should You Deliver?',
    seoDescription: 'Structural delivers RVT, MEP uses NWD, the client wants IFC and the PM asks for DWG. How to navigate the format maze, and why open BIM matters.',
    date: '2026-05-10',
    readTimeMin: 9,
    category: 'Tools & comparisons',
    categorySlug: 'tools',
    author: 'IFC Viewer Team',
    heroImage: 'ifc-vs-rvt-vs-nwd',
    content: [
      { type: 'p', text: "BIM projects produce models in a dozen formats. Most of them are proprietary. Most of them require the same £5,000 software license to open. When the client needs to inspect the model, run a quantity takeoff, or hand it to a facilities manager for the next 30 years, none of those licenses will be there." },
      { type: 'p', text: "That's the practical argument for IFC. Not ideology — logistics." },
      { type: 'h2', text: 'The Four Formats You\'ll Actually Encounter' },
      {
        type: 'feature-grid',
        items: [
          { icon: '📦', title: 'IFC (.ifc)', body: "ISO 16739-1. Open, vendor-neutral, schema-driven. Every certified BIM tool can export it. The only format your client can still open in 2045." },
          { icon: '🔒', title: 'RVT (.rvt)', body: "Autodesk Revit native. Rich parametric data and family libraries. Requires Revit to open — and the correct Revit version. Not forward-compatible." },
          { icon: '🔗', title: 'NWD / NWF (.nwd)', body: "Navisworks. A coordination-only format: aggregates geometry from multiple sources for clash detection and timeliner. Read-only; no way to push changes back." },
          { icon: '📐', title: 'DWG (.dwg)', body: "AutoCAD / Autodesk. 2D drawings and some 3D geometry. Not a BIM format — no semantic data, no spatial hierarchy, no property sets." },
        ],
      },
      {
        type: 'comparison',
        left: {
          label: 'IFC — Open BIM',
          color: 'accent',
          items: [
            'Readable by any certified BIM tool',
            'Permanent asset — no vendor dependency',
            'Includes full property sets and spatial hierarchy',
            'Supports BCF coordination workflows',
            'Can be validated against schema rules',
            'ISO 16739-1 internationally standardised',
            'Required for ISO 19650 compliance deliveries',
          ],
        },
        right: {
          label: 'RVT / NWD — Proprietary',
          color: 'muted',
          items: [
            'Requires vendor software to open',
            'Format changes break backwards compatibility',
            'Richer parametric data in the native tool',
            'Faster for internal design workflow',
            'NWD clash detection is more precise than IFC clash',
            'No universally agreed schema for validation',
            'Difficult to deliver to FM without a licence',
          ],
        },
      },
      { type: 'h2', text: 'When to Use Each Format' },
      { type: 'h3', text: 'Use IFC for:' },
      { type: 'ul', items: [
        "All formal CDE deliveries and information exchanges between organisations.",
        "Handover packages to clients, facilities managers, and asset owners.",
        "Any delivery governed by ISO 19650 or a project EIR.",
        "Cross-discipline coordination where participants use different authoring tools.",
        "Long-term archival — an IFC file from 2004 still opens in a 2026 validator.",
      ]},
      { type: 'h3', text: 'Use RVT for:' },
      { type: 'ul', items: [
        "Internal design work within an all-Revit team.",
        "Sharing design intent with consultants who also use Revit and the same version.",
        "Parametric design exploration where IFC round-tripping would destroy family relationships.",
      ]},
      { type: 'callout', variant: 'info', text: "The answer to 'IFC or RVT for delivery?' is almost always IFC. The question is really 'which IFC schema?' — IFC4 for new projects, IFC2x3 only if your CDE or receiving tool explicitly requires it." },
      { type: 'tool', id: 'viewer', why: 'Open an IFC in the browser to see what the receiving side will actually get.' },
      { type: 'h2', text: "IFC Schema Versions: Which to Choose" },
      { type: 'ul', items: [
        "IFC4 (ISO 16739-1:2018): the usual choice for new building projects. It adds map coordinates and a shorter way to write triangle meshes. Check first that every receiving tool can import it.",
        "IFC2x3: The legacy standard from 2006. Still widely supported and required by some contracts and CDEs. Choose if your EIR specifies it, or if any receiving tool doesn't support IFC4.",
        "IFC4x3: The new infrastructure extension for roads, bridges, tunnels. Only relevant for civil/infrastructure projects. Limited tool support as of 2026.",
      ]},
      { type: 'related', to: 'ifc2x3-vs-ifc4', section: 'Upgrade to IFC4 If...', why: 'When moving to IFC4 is worth it — and when IFC2x3 is still the safer delivery.' },
      { type: 'h2', text: 'Why Most Projects Still Deliver IFC2x3' },
      { type: 'p', text: "Inertia. IFC2x3 was the standard for 15 years; every tool supports it. IFC4 has been available since 2013 and ISO-ratified since 2018, but many CDEs, viewer tools, and procurement workflows were built around IFC2x3 assumptions. Until your CDE explicitly validates IFC4, check before you upgrade." },
      {
        type: 'ifc-demo',
        modelId: 'sample-house',
        title: 'IFC4 Sample House',
        description: "A real IFC4 residential model with full property sets, correct spatial hierarchy, and IFC4-native geometry. Open it to see how IFC4 validation compares to IFC2x3 — and what a 90+ Health Score looks like.",
        schema: 'IFC4',
        size: '2.3 MB',
      },
    ],
  },

  // ── Post 5 — 7 Validation Errors (existing, kept as richest version) ────────

  {
    slug: 'common-ifc-validation-errors',
    title: 'The 7 Most Common IFC Validation Errors (and How to Fix Them)',
    excerpt: "Duplicate GUIDs, orphan elements, and broken spatial hierarchies can get an IFC delivery rejected. Here's how to spot and fix each one before the model reaches the CDE.",
    seoTitle: 'The 7 Most Common IFC Validation Errors, and the Fixes',
    seoDescription: 'Duplicate GUIDs, orphan elements and broken spatial hierarchies can get an IFC delivery rejected. How to spot and fix each one before the CDE sees it.',
    date: '2026-05-05',
    readTimeMin: 8,
    category: 'Validation',
    categorySlug: 'validation',
    author: 'IFC Viewer Team',
    content: [
      { type: 'p', text: "Every BIM coordinator has been there: you export an IFC file, send it to the Common Data Environment, and it gets rejected because of structural errors you didn't know existed. These seven errors are the first ones to check, because all of them can be found and fixed before delivery." },
      {
        type: 'stat-row',
        stats: [
          { value: 45, suffix: '', label: 'rules checked' },
          { value: 7,  suffix: '',  label: 'errors in this guide' },
          { value: 30, suffix: 's', label: 'to validate any model' },
          { value: 100, suffix: '%', label: 'runs in your browser' },
        ],
      },
      { type: 'h2', text: '1. Duplicate GlobalIds (GUIDs)' },
      { type: 'p', text: "A GlobalId is the permanent identity of an IFC element — it survives model merges, version updates, and software migrations. When two elements share the same GUID, every tool that relies on stable references (BCF workflows, Revit link tracking, CDE versioning) breaks silently." },
      { type: 'callout', variant: 'tip', text: "In Revit: File → Export → IFC → Modify Setup → Advanced → turn on \"Store the IFC GUID in an element parameter after export\". The GlobalId stays saved in the element and later exports reuse it." },
      { type: 'related', to: 'duplicate-guids-ifc', section: 'How to Fix Duplicate GUIDs', why: 'The full fix for the most common error, per authoring tool.' },
      { type: 'explainer', scene: 'ids-heatmap' },
      { type: 'h2', text: '2. Orphan Elements' },
      { type: 'p', text: "An orphan is a physical element with no spatial container in the IFC hierarchy — it exists in the file but doesn't appear in Project → Site → Building → Storey. Most viewers skip orphans entirely. The cause is usually elements placed on a level without being associated with a floor plan, or linked-file elements that lost their host storey on export." },
      { type: 'h2', text: '3. Wrong Container' },
      { type: 'p', text: "The element has a container, but it's the wrong one — placed directly inside IfcSite instead of inside a storey. The schema allows it, and it is right for pipes, external works or a garden wall. Building walls or columns inside IfcSite will confuse every downstream tool from Navisworks to Solibri." },
      { type: 'h2', text: '4. Broken Aggregates' },
      { type: 'p', text: "IfcRelAggregates is the relationship that builds the spatial tree. A broken aggregate means one of these relationships points to a non-existent entity — typically because the entity was deleted after the relationship was written, or during a model merge that didn't propagate deletions correctly." },
      { type: 'h2', text: '5. Spatial Hierarchy Violations' },
      { type: 'p', text: "IFC mandates a strict order: IfcProject → IfcSite → IfcBuilding → IfcBuildingStorey → physical elements. When this order is broken — a Building directly under Project without a Site, elements placed in IfcBuilding instead of a storey — many tools fail to build the tree correctly." },
      { type: 'h2', text: '6. Missing IfcProject' },
      { type: 'p', text: "Every valid IFC file must contain exactly one IfcProject. It's the root node of the entire model hierarchy. Some export workflows that generate sub-models omit it. The result is a file that parses without errors but has no spatial root." },
      { type: 'h2', text: '7. Empty Element Names' },
      { type: 'p', text: "Elements with Name = \"\" or null aren't a schema violation, but they break nearly every downstream workflow: BCF comments can't reference them clearly, quantity takeoff tables show blank rows, and clash reports become unreadable." },
      {
        type: 'ifc-demo',
        modelId: 'duplex-architecture',
        title: 'Run a live validation',
        description: "Open the buildingSMART duplex and see what a clean IFC validation report looks like — then try one of your own models to check for these seven errors.",
        schema: 'IFC2x3',
        size: '2.4 MB',
      },
      { type: 'h2', text: 'Pre-Delivery Checklist' },
      { type: 'ol', items: [
        'Run validation before every CDE upload — not after.',
        'Target Health Score ≥ 80 for coordination deliveries.',
        'Zero duplicate GUIDs — non-negotiable for BCF workflows.',
        'All physical elements inside a storey, not directly under Site or Building.',
        'One IfcProject at the root — always.',
        'Name every element, even generically ("Wall-001" beats empty string).',
        'Spatial hierarchy: Project → Site → Building → Storey → elements.',
      ]},
      { type: 'tool', id: 'fix-guides' },
    ],
  },

  // ── Post 6 ─────────────────────────────────────────────────────────────────

  {
    slug: 'ifc-health-score-explained',
    title: 'IFC Health Score: The Single Number Your BIM Team Needs',
    excerpt: 'What is an IFC Health Score, how is it calculated, and why should every project BEP specify a minimum threshold before CDE delivery?',
    date: '2026-04-22',
    readTimeMin: 5,
    category: 'Validation',
    categorySlug: 'validation',
    author: 'IFC Viewer Team',
    content: [
      { type: 'p', text: "A Health Score is a single 0–100 number that summarises the structural and data quality of an IFC file. Think of it like a credit score for your model: below 60 means serious problems, 60–80 means needs attention before coordination, 80+ means ready for CDE delivery." },
      productFilm('film-repair', 'en'),
      { type: 'h2', text: "How It's Calculated" },
      { type: 'p', text: "The score uses a logarithmic penalty model: each validation issue subtracts points from 100, but the penalty diminishes with scale. A model with 1,000 duplicate GUID errors is penalised more than one with 10, but not 100× more — this prevents a large, dense model from looking arbitrarily worse than a small, sparse one for the same underlying problem density." },
      { type: 'p', text: "Issue severity is weighted: schema errors carry 3× the penalty of warnings, which carry 3× the penalty of info checks. The final score is calculated per-model and aggregated when multiple models are open." },
      { type: 'tool', id: 'validator' },
      { type: 'h2', text: 'What Score Should You Require?' },
      { type: 'ul', items: [
        '≥ 90 — Design development and LOD 300+ coordination deliveries.',
        '≥ 80 — Standard BIM coordination and CDE uploads.',
        '≥ 70 — Concept design and LOD 200 exchanges.',
        '< 60 — Not suitable for any formal CDE delivery.',
      ]},
      { type: 'callout', variant: 'info', text: "Add a minimum Health Score threshold to your project's BIM Execution Plan. 'IFC deliveries must achieve a Health Score ≥ 80 before upload to the CDE' costs nothing to write and prevents enormous coordination delays." },
      { type: 'related', to: 'ifc-acceptance-criteria', section: 'The acceptance criteria table', why: 'Where the required score sits among the other acceptance criteria for a delivery.' },
      { type: 'h2', text: 'Why a Single Number Matters' },
      { type: 'p', text: "Detailed validation reports — 400 issues across 12 rule categories — are invaluable for fixing problems. But they're not useful for tracking progress over time or communicating quality to stakeholders who don't work in IFC files." },
      { type: 'p', text: "A Health Score creates a shared reference point that everyone understands: the model is at 73, we need it at 80 before coordination. It turns model quality from a vague aspiration into a measurable deliverable criterion." },
    ],
  },

  // ── Post 7 ─────────────────────────────────────────────────────────────────

  {
    slug: 'clean-ifc-export-revit',
    title: 'How to Export Clean IFC Files from Revit: A Step-by-Step Guide',
    excerpt: "Revit's default IFC export settings produce avoidable validation warnings by the dozen. Here are the exact settings that eliminate the most common failures before the file reaches the CDE.",
    seoTitle: 'How to Export Clean IFC Files from Revit, Step by Step',
    seoDescription: 'Revit’s default IFC export settings produce avoidable validation warnings by the dozen. The exact settings that eliminate the most common failures.',
    date: '2026-04-10',
    readTimeMin: 7,
    category: 'Export fixes',
    categorySlug: 'export-fixes',
    author: 'IFC Viewer Team',
    content: [
      { type: 'p', text: "Revit has supported IFC export since 2012, but the default settings are optimized for the widest compatibility with receiving software — not for quality. This means they make conservative choices that create validation warnings by the dozen. Here's how to change that." },
      { type: 'h2', text: 'Step 1: Use the Open Source IFC Exporter' },
      { type: 'p', text: "Autodesk's built-in IFC exporter is functional but lags behind the community-maintained open source version. The open source exporter (free on the Autodesk App Store) generates cleaner GUIDs, better spatial hierarchies, and properly supports IFC4. Install it before configuring any export settings." },
      { type: 'h2', text: 'Step 2: Choose the Right IFC Version' },
      { type: 'p', text: "Unless your project specification explicitly requires IFC2x3, export to IFC4 Reference View. IFC4 is the current ISO standard, produces smaller file sizes for complex geometry via tessellated meshes, and resolves several structural ambiguities present in the older schema." },
      { type: 'h2', text: 'Step 3: Configure These Settings' },
      { type: 'bimo-checklist', id: 'clean-ifc-export-revit:settings', title: 'Revit IFC export settings', items: [
        { label: '"Store the IFC GUID in an element parameter after export": On', hint: 'Later exports reuse the saved GlobalId, so BCF references keep pointing at the same element.' },
        { label: '"Site Placement": Shared Coordinates', hint: 'Prevents elements from being placed 10 km from the WCS origin.' },
        { label: '"Include Steel Connections": Off', hint: 'Unless you are delivering a structural steel model.' },
        { label: '"Export Base Quantities": On', hint: 'Needed for LOD 200+ deliveries.' },
        { label: '"Split Walls and Columns by Level": On', hint: 'Ensures walls are associated with individual storeys.' },
      ]},
      { type: 'bimo-tip', emotion: 'curious', text: 'Save these as a named export setup in Revit ("Modify Setup…" → duplicate). The next export — or the next person on the team — starts from the right settings instead of the defaults.' },
      { type: 'callout', variant: 'warning', text: "Never export directly to the CDE. A failed delivery that requires re-upload creates a new version in the CDE audit trail and notifies the entire project team. Always validate locally first." },
      { type: 'tool', id: 'validator', why: 'Check the export before it leaves your machine — the settings only matter if the result passes.' },
      { type: 'h2', text: 'Common Revit-Specific Issues After Export' },
      { type: 'ul', items: [
        'Proxy overuse: Revit families without an IFC mapping export as IfcBuildingElementProxy. Map common families to proper IFC classes in the export mapping table.',
        'Coordinate offset: Verify the project shares coordinates with the survey point before export.',
        'Missing property sets: Revit properties export as custom Psets by default. Review the Pset mapping to ensure required standard Psets are included.',
      ]},
      { type: 'related', to: 'revit-ifc-export-breaks', section: 'The Diagnostic Workflow', why: 'When the export still breaks: the five usual causes, in the order to check them.' },
      { type: 'bimo-quiz', title: 'Quick check', questions: [
        { q: 'Which option saves each GlobalId in the model so that later exports reuse it?', options: ['Export Base Quantities', 'Store the IFC GUID in an element parameter after export', 'Split Walls and Columns by Level'], answer: 1, why: 'The exporter reads the saved value first, so BCF topics keep pointing at the same elements.' },
        { q: 'Elements land ~10 km from the origin after export. Which setting do you check first?', options: ['Export Base Quantities', 'Site Placement', 'Split Walls and Columns by Level'], answer: 1, why: 'Site Placement set to Shared Coordinates keeps the model where the survey point says it is.' },
        { q: 'A Revit family has no IFC mapping. What does it export as?', options: ['IfcBuildingElementProxy', 'IfcWall', 'It is skipped'], answer: 0, why: 'Unmapped families fall back to proxies — map common families to proper IFC classes in the mapping table.' },
      ]},
    ],
  },

  // ── Post 8 ─────────────────────────────────────────────────────────────────

  {
    slug: 'ifc2x3-vs-ifc4',
    title: 'IFC2x3 vs IFC4: Should You Upgrade Your Export Schema?',
    excerpt: "If the contract names a version, export that one. If it does not, choose by what the file must carry. A table for each case, what changed in IFC4, and one object saved both ways.",
    seoDescription: 'IFC2x3 or IFC4? A table to decide, what changed between them, and the same object saved both ways: 183 KB in IFC2x3 and 89 KB in IFC4.',
    date: '2026-03-28',
    dateModified: '2026-12-24',
    readTimeMin: 6,
    category: 'Tools & comparisons',
    categorySlug: 'tools',
    author: 'IFC Viewer Team',
    references: [
      { id: 'versions', title: 'IFC schema specifications', source: 'buildingSMART International', url: 'https://technical.buildingsmart.org/standards/ifc/ifc-schema-specifications/' },
      { id: 'mapconversion', title: 'IfcMapConversion', source: 'buildingSMART, IFC4 ADD2 TC1', url: 'https://standards.buildingsmart.org/IFC/RELEASE/IFC4/ADD2_TC1/HTML/schema/ifcrepresentationresource/lexical/ifcmapconversion.htm' },
      { id: 'faceset', title: 'IfcPolygonalFaceSet', source: 'buildingSMART, IFC4 ADD2 TC1', url: 'https://standards.buildingsmart.org/IFC/RELEASE/IFC4/ADD2_TC1/HTML/schema/ifcgeometricmodelresource/lexical/ifcpolygonalfaceset.htm' },
      { id: 'facility', title: 'IfcFacility', source: 'buildingSMART, IFC 4.3', url: 'https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcFacility.htm' },
    ],
    content: [
      { type: 'p', text: "Export the version that your contract names. If it names none, ask which versions the receiver's program can import. Choose IFC4 when the file must carry map coordinates or large triangle meshes, and stay on IFC2x3 when the receiver cannot read anything newer." },
      {
        type: 'table',
        headers: ['Your case', 'Export', 'Why'],
        rows: [
          ['The contract or the BEP names a version', 'That version', 'It is a delivery requirement, like the file name'],
          ["The receiver's program only imports IFC2x3", 'IFC2x3', 'A newer file is of no use if it cannot be opened'],
          ['The project exchanges IFC2x3 and it works', 'IFC2x3', 'A change of version means testing every import again'],
          ['The model must carry its map coordinates', 'IFC4', 'IfcMapConversion does not exist in IFC2x3'],
          ['Terrain, furniture or sculpted shapes made of triangles', 'IFC4', 'It writes each face in fewer lines. See the example below'],
          ['A bridge, a road or a railway', 'IFC 4.3', 'IfcFacility and its parts belong to that version'],
        ],
        layout: 'cards',
      },
      { type: 'p', text: "To see which version a file uses, open it in a text editor and read the line FILE_SCHEMA, near the top. It says IFC2X3, IFC4 or IFC4X3." },
      { type: 'h2', text: 'Dates and ISO numbers' },
      {
        type: 'table',
        headers: ['Version', 'Published', 'ISO number'],
        rows: [
          ['IFC2x3', 'December 2005. Correction TC1 in July 2007', 'ISO/PAS 16739:2005'],
          ['IFC4', 'February 2013', 'ISO 16739:2013'],
          ['IFC4 ADD2 TC1', 'October 2017', 'ISO 16739-1:2018'],
          ['IFC 4.3 ADD2', 'April 2024', 'ISO 16739-1:2024'],
        ],
      },
      { type: 'p', text: ['These dates come from the ', { text: 'list of versions that buildingSMART publishes', cite: 'versions' }, '. IFC2x3 TC1, IFC4 ADD2 TC1 and IFC 4.3 ADD2 are the three it marks as official.'] },
      { type: 'h2', text: 'What Changed in IFC4' },
      { type: 'ul', items: [
        'Triangle meshes: the points are stored once, and each face is a short list of point numbers. IfcTriangulatedFaceSet does this in IFC4, and IfcPolygonalFaceSet since IFC4 ADD2.',
        'Map coordinates: IfcMapConversion says where the model stands on a national grid, and how it is turned.',
        'Quantities are not new: IfcElementQuantity is also in IFC2x3. If areas and volumes are missing, look at the export settings, not at the version.',
        'Bridges, roads and railways are not part of IFC4. IfcFacility belongs to IFC 4.3.',
      ]},
      { type: 'p', text: ['The buildingSMART documentation describes ', { text: 'IfcPolygonalFaceSet', cite: 'faceset' }, ', ', { text: 'IfcMapConversion', cite: 'mapconversion' }, ' and ', { text: 'IfcFacility', cite: 'facility' }, '. For bridges and roads, see ', { text: 'IFC 4.3 explained', to: 'ifc-4-3-infrastructure-explained' }, '.'] },
      { type: 'related', to: 'ifc-coordinates-georeferencing', section: 'IFC4 Georeferencing Entities', why: 'One IFC4 change that matters in practice: real georeferencing with IfcMapConversion.' },
      { type: 'h2', text: 'The same object in both versions' },
      { type: 'p', text: ['We wrote one flower planter twice with a script: the same points, the same 1,516 triangles and the same size. Download both and compare them: ', { text: 'planter-ifc2x3.ifc', href: 'https://www.ifcvieweronline.eu/samples/ifc/planter-ifc2x3.ifc' }, ' and ', { text: 'planter-ifc4.ifc', href: 'https://www.ifcvieweronline.eu/samples/ifc/planter-ifc4.ifc' }, '.'] },
      {
        type: 'image', localized: true,
        src: 'blog/images/ifc2x3-ifc4-same-shape-file-size.jpg',
        alt: 'Clay planter beside lines of its two IFC files: IFC2x3 needs three lines for each face and 183 KB, IFC4 needs one line and 89 KB',
        caption: 'The same planter in two files. One face takes three lines in IFC2x3 and one line in IFC4.',
        width: 1600, height: 900,
        srcSet: [{ src: 'blog/images/ifc2x3-ifc4-same-shape-file-size-800.webp', width: 800 }, { src: 'blog/images/ifc2x3-ifc4-same-shape-file-size.webp', width: 1600 }],
        sizes: '(max-width: 860px) 100vw, 820px',
        credit: 'IFC Viewer Online',
      },
      {
        type: 'table',
        headers: ['The planter', 'IFC2x3', 'IFC4'],
        rows: [
          ['File size', '183,180 bytes', '88,543 bytes'],
          ['Lines', '5,114', '1,465'],
          ['Zipped', '37,443 bytes', '18,304 bytes'],
          ['Triangles', '1,516', '1,516'],
        ],
      },
      { type: 'p', text: "Here the IFC4 file is 52 % smaller. Do not expect that for a whole building: this object is made only of triangles. A wall or a beam is often stored as an outline and a length, and both versions write that in the same way. A plain cylinder stored like that takes 1.9 KB in IFC2x3 and 1.7 KB in IFC4." },
      { type: 'h2', text: 'Upgrade to IFC4 If...' },
      { type: 'p', text: "Upgrade if you need one of the changes above and every receiver can read the file. Test it before you promise it:" },
      { type: 'steps', items: [
        { title: 'Export a small part in both versions', body: "Take one storey with walls, doors, a stair and some equipment." },
        { title: 'Compare the two files in a viewer', body: "Look at the number of elements, the property sets and the position of the model." },
        { title: 'Send the IFC4 file to each receiver', body: "Ask them to import it in the program they will use, not only to look at it." },
        { title: 'Write the version in the BEP', body: "Name the schema and the model view definition, so that everybody exports the same." },
      ] },
      { type: 'callout', variant: 'tip', text: "Include the common data environment in the test. Upload the file, download it again and compare the FILE_SCHEMA line and the size." },
      { type: 'tool', id: 'viewer', why: 'Open your IFC2x3 or IFC4 export to see what actually reaches the receiver.' },
    ],
  },

  // ── Post 9 ─────────────────────────────────────────────────────────────────

  {
    slug: 'iso19650-ifc-checklist',
    title: 'ISO 19650 Compliance for IFC Deliveries: A Practical Checklist',
    excerpt: 'ISO 19650 specifies information requirements for BIM deliveries. Here is what that means for your IFC files — from filename conventions to embedded project metadata — and how to verify compliance before submission.',
    seoTitle: 'ISO 19650 for IFC Deliveries: A Practical Checklist',
    seoDescription: 'What ISO 19650 information requirements mean for your IFC files — from filename conventions to embedded metadata — and how to verify them before you send.',
    date: '2026-03-15',
    readTimeMin: 9,
    category: 'Delivery & ISO 19650',
    categorySlug: 'delivery',
    author: 'IFC Viewer Team',
    content: [
      { type: 'p', text: "ISO 19650 is the international standard for managing information over the whole life cycle of a built asset using BIM. Part 2 covers information management during capital delivery phases — which is where most IFC delivery requirements originate." },
      { type: 'h2', text: 'Part 1: File Naming Convention' },
      { type: 'p', text: "ISO 19650-2 §6.3 specifies a filename structure built from fields separated by hyphens: [Project] - [Originator] - [Volume/System] - [Level/Location] - [Type] - [Role] - [Classification] - [Number].[Extension]." },
      { type: 'callout', variant: 'info', text: "What matters most is consistency and documentation in the Project Information Requirements. An agreed, consistently applied convention is better than a theoretically correct one the team can't follow." },
      { type: 'h2', text: 'Part 2: IfcProject Metadata' },
      { type: 'p', text: "ISO 19650-2 §9.2 requires that IfcProject contain: LongName (the official project name), Description (a brief project description), and ObjectType (the project type and phase). These three fields are the minimum — and they're missing in the majority of IFC files in practice." },
      { type: 'h2', text: 'Part 3: File Header Traceability' },
      { type: 'p', text: "The IFC STEP file header FILE_NAME record has author and organization fields. ISO 19650-2 §9.1 requires these to be populated for traceability. Most tools leave them as empty strings by default." },
      { type: 'h2', text: 'ISO 19650 Compliance Checklist' },
      {
        type: "bimo-checklist",
        id: "iso19650-ifc-checklist:delivery",
        items: [
          { label: "Filename follows the convention specified in the PIR." },
          { label: "IfcProject.LongName = official project name as it appears in contracts." },
          { label: "IfcProject.Description = brief project description." },
          { label: "IfcProject.ObjectType = project type and current phase." },
          { label: "FILE_NAME author field = originator's full name." },
          { label: "FILE_NAME organization field = originator's company name." },
          { label: "All physical elements have IfcRelAssociatesClassification." },
          { label: "Classification system matches the one agreed in the PIR." },
          { label: "Health Score ≥ 80 (structural quality prerequisite for formal delivery)." },
        ],
      },
      { type: 'related', to: 'ifc-model-handover-documentation', section: '5. The transmittal note', why: 'What the transmittal that accompanies each container should record.' },
      { type: 'h2', text: 'Turning the Checklist Into an Agreement' },
      {
        type: 'p',
        text: ['A checklist only changes behaviour once it is somebody\'s obligation. The wording that puts these items into a BIM Execution Plan is in ', { text: 'BEP clauses that actually prevent bad IFC deliveries', to: 'bim-execution-plan-ifc-quality-clauses' }, '; the table the receiver applies at the gate is in ', { text: 'IFC acceptance criteria', to: 'ifc-acceptance-criteria' }, '; and what travels alongside the file is in ', { text: 'what to hand over with an IFC model', to: 'ifc-model-handover-documentation' }, '.'],
      },
      {
        type: 'ebook-cta',
        book: 'bim-information',
        headline: 'The machinery behind the checklist',
        body: 'The BIM Information Handbook covers what this checklist sits inside: how a common data environment actually works, the OIR → AIR → EIR → BEP requirement chain, level of information need instead of LOD numbers, delivery planning and handover. 48 pages, free.',
      },
      { type: 'tool', id: 'handbook' },
      { type: 'related', to: 'review-subcontractor-ifc-models' },
    ],
  },

  // ── Post 10 — Quick win: GUIDs change on every export ────────────────────────

  {
    slug: 'ifc-guids-changing-every-export',
    title: 'Why IFC GUIDs Change on Every Export (and How to Keep Them Stable)',
    excerpt: "You re-export the same model, send it to your coordinator, and every BCF comment, clash issue, and FM tag is suddenly pointing at the wrong element — or nothing at all. The cause: your IFC GlobalIds were regenerated. Here's why it happens and how to lock them down.",
    seoTitle: "IFC GUIDs Change on Every Export? How to Keep Them",
    seoDescription: "Compare two exports to see if your GlobalIds change, then fix the setting in Revit, Archicad or Civil 3D. With a table: changed, duplicate or invalid GUID.",
    date: '2026-06-03',
    dateModified: "2026-12-24",
    readTimeMin: 8,
    category: 'Export fixes',
    categorySlug: 'export-fixes',
    author: 'IFC Viewer Team',
    references: [
      {
        id: "revit-guid",
        title: "IFC export setup: Advanced tab",
        source: "Autodesk, Revit 2027 help",
        year: "2026",
        url: "https://help.autodesk.com/cloudhelp/2027/ENU/Revit-DocumentPresent/files/GUID-E0AB249A-E046-43A4-A7C0-AE8CE62D22E1.htm",
      },
      {
        id: "ac22-guid",
        title: "IFC translator settings: GlobalId",
        source: "Graphisoft, Archicad 22 help",
        year: "2018",
        url: "https://help.graphisoft.com/AC/22/INT/_AC22_Help/115_IFC/115_IFC-41.htm",
      },
      {
        id: "ac30-id",
        title: "IFC identifiers in Archicad",
        source: "Graphisoft, Archicad 30 help",
        year: "2026",
        url: "https://help.graphisoft.com/AC/30/INT/Topics/121_IFC/121_IFC-11.html",
      },
      {
        id: "c3d-ifc",
        title: "IFC 4.3 extension for Civil 3D",
        source: "Autodesk, Civil 3D help",
        year: "2022",
        url: "https://help.autodesk.com/cloudhelp/2022/ENU/Civil3D-IFC/files/GUID-D2711E3E-F990-4D76-B31C-30E321697C04.htm",
      },
    ],
    content: [
      {
        type: "p",
        text: "An IFC GUID changes between exports when the program can no longer give the element the same identity: the element was deleted and drawn again, it exports as several IFC parts, or the export is set to create new values. To find out, export twice without touching the model and compare the two files. If the same element has a different GlobalId, the fix is in the export settings, not in the IFC.",
      },
      {
        type: "table",
        headers: ["Problem", "What it is", "How to test it", "Where to fix it"],
        rows: [
          [
            "Changed GUID",
            "The same element has a different GlobalId in the next export",
            "Compare two exports of the same model",
            "In the export settings: this article",
          ],
          [
            "Duplicate GUID",
            "Two elements in one file share a GlobalId",
            "Check one file",
            "In the file, with the fix tool, and then in the model",
          ],
          [
            "Invalid GUID",
            "The value is not 22 characters of the IFC alphabet, or it starts with something other than 0, 1, 2 or 3",
            "Check one file",
            "In the script or tool that wrote it",
          ],
        ],
        layout: "cards",
      },
      { type: 'p', text: "If you coordinate clashes, run BCF workflows, or hand a model to facilities management, stable GlobalIds are not optional. They are the only thing that lets a tool say 'this wall in revision 4 is the same wall as in revision 2'. When they drift, every reference that pointed at the old ID silently dangles." },
      {
        type: 'stat-row',
        stats: [
          { value: 22, suffix: '', label: 'chars in an IFC GUID' },
          { value: 3,  suffix: '', label: 'max value of first char' },
          { value: 0,  suffix: ' bytes', label: 'uploaded to validate' },
          { value: 100, suffix: '%', label: 'runs in browser' },
        ],
      },
      { type: 'h2', text: 'What a Stable GlobalId Is Supposed to Be' },
      { type: 'p', text: "Every IFC entity that inherits from IfcRoot carries a GlobalId: a 22-character string using IFC's custom base-64 alphabet (0–9, A–Z, a–z, _, $). The spec is explicit that it should be globally unique and persistent — the same logical element keeps the same GlobalId across revisions and across software round-trips. That persistence is what makes change tracking, BCF, and asset registers possible." },
      {
        type: 'code',
        lang: 'ifc',
        text: `// Revision 2
#1402 = IFCWALL('3LYa_FRDj3zhLfyYoQv6Jr', $, 'Exterior Wall - 300mm', ...);

// Revision 3 — same wall, regenerated GlobalId. Every reference to the old ID now dangles.
#1402 = IFCWALL('2hQ8pZ_a1ABxKm9dELc0Ru', $, 'Exterior Wall - 300mm', ...);`,
      },
      { type: 'callout', variant: 'warning', text: "A regenerated GlobalId is not a schema error. The file validates against the schema, opens cleanly in any viewer, and looks correct. The damage only shows up downstream, days later, when a BCF issue resolves to the wrong element — which is exactly why it's so expensive to debug after the fact." },
      { type: 'h2', text: 'Why Revit Regenerates GUIDs' },
      { type: 'p', text: "There is not always a clean one-to-one mapping between a Revit element and the IFC entity it exports to. A single Revit element can export as several IFC entities, as a railing or a stair does, while the stored IFC GUID is a parameter of the Revit element. Check the GlobalIds of those parts in two exports before you rely on them." },
      { type: 'p', text: "The export option that stores the IFC GUID in an element parameter keeps the value in the Revit model so that it can be reused. The exporter uses that value when it is valid, and otherwise derives the GlobalId from Revit's internal element ID." },
      { type: 'ul', items: [
        "Sub-element splitting: one host element exporting to multiple IFC entities (railings, stairs, curtain walls, roofs with fascias), where the parts need their own check.",
        "Elements deleted and modelled again: the replacement has a new internal ID, so it exports with a new GlobalId even if it looks identical.",
        "Copy Similar and Split can leave two Revit elements with the same IfcGUID value. The export replaces the duplicate, so one of them gets a new GlobalId.",
        "Round-tripping through a tool that doesn't preserve GlobalIds (open-and-resave in a viewer or converter) rewrites them.",
      ]},
      { type: 'h2', text: 'The Other Half: Invalid GUID Range' },
      { type: 'p', text: "There's a related failure that hand-rolled export scripts hit constantly. The first character of a valid IFC GlobalId can only encode the values 0–3 in the 6-bit alphabet, because a 128-bit UUID packed into 22 base-64 characters leaves the leading sextet with only two significant bits. Scripts that take a plain 32-hex-character UUID and naively truncate or re-encode it produce a first character outside that range." },
      {
        type: 'pull-quote',
        text: "The GUID values are out of the valid range — if the first digit is anything other than 0, 1, 2 or 3, it is not a conformant IFC GlobalId.",
        cite: 'buildingSMART Forums — common IFC export mistakes',
      },
      { type: 'p', text: "An out-of-range GlobalId will be silently tolerated by lenient parsers and rejected by strict ones — so the same file 'works' in one tool and fails validation in another, which is maddening to diagnose without a checker that flags the range explicitly." },
      { type: 'related', to: 'duplicate-guids-ifc', section: 'What Duplicate GUIDs Break', why: 'Why GUID problems matter downstream: BCF, clash results and model comparison.' },
      { type: 'h2', text: 'How to Detect Unstable or Invalid GUIDs' },
      {
        type: "p",
        text: "One file cannot tell you whether its GUIDs are stable. You need two exports of the same model:",
      },
      {
        type: "ol",
        items: [
          "Export the model to IFC.",
          "Without changing anything, export it again with the same settings and another file name.",
          "Open the revision comparison, linked below, and drop in the two files.",
          "If it reports no changes, the GUIDs are stable. If elements appear as removed and added although you changed nothing, they got new GUIDs.",
        ],
      },
      {
        type: "p",
        text: [
          "We ran this test on our Poblenou pavilion sample (IFC4, 257 KB). The same file twice gave 0 changes. Then we replaced its 932 GlobalIds and nothing else: the ",
          { text: "revision comparison", href: "https://www.ifcvieweronline.eu/?compare" },
          " listed 175 changes, with 18 elements removed, 18 added and 139 relations changed, in a building that was identical. It matched the walls by their geometry; curtain walls, stairs and openings came out as removed and new. The comparison runs in the browser, and the files are not uploaded unless you choose to send them.",
        ],
      },
      {
        type: "p",
        text: "Duplicate and malformed GUIDs are different: they show up in a check of one file. Our check reports repeated GlobalIds and values that are not 22 characters of the IFC alphabet. It does not test the first character, so look at that one yourself if a script wrote the file.",
      },
      {
        type: 'ifc-demo',
        modelId: 'duplex-architecture',
        title: 'Check GlobalIds in a real model',
        description: "Open the buildingSMART duplex to see a clean GlobalId report, then drop in two consecutive exports of your own model to spot which elements had their IDs regenerated.",
        schema: 'IFC2x3',
        size: '2.4 MB',
      },
      { type: 'tool', id: 'guid-fixer', why: 'Finds duplicate GlobalIds in a file and repairs them, in the browser — useful when the authoring model can’t be re-exported in time.' },
      { type: 'h2', text: 'How to Keep GUIDs Stable' },
      { type: 'h3', text: 'Revit' },
      { type: 'p', text: "In File → Export → IFC → Modify Setup → Advanced, turn on \"Store the IFC GUID in an element parameter after export\". Revit writes each GlobalId to the element's IfcGUID parameter and reuses it in later exports. Do not clear or overwrite that parameter, and edit elements instead of deleting and redrawing them. For elements that split into multiple IFC entities, accept that the sub-entities may not be perfectly stable — anchor your coordination on the host element's ID." },
      { type: 'h3', text: 'ArchiCAD' },
      {
        type: "p",
        text: [
          "The Archicad 22 help describes a GlobalId option in the IFC translator for export: \"Keep ARCHICAD IFC ID\" keeps the identity, and \"Generate new values\" gives every element a new GlobalId each time. ",
          { cite: "ac22-guid" },
          " We did not find that option in the Archicad 30 help, which says that each element gets its Archicad IFC ID automatically. ",
          { cite: "ac30-id" },
          " Whatever your version, confirm it with the two-export test above.",
        ],
      },
      { type: "h3", text: "Civil 3D" },
      {
        type: "p",
        text: [
          "Autodesk’s IFC 4.3 extension stores each GUID in a property set and uses it again in the next export. The parts inside a corridor are the exception: they get new GUIDs every time. Do not hang BCF comments on them. ",
          { cite: "c3d-ifc" },
        ],
      },
      { type: 'h3', text: 'Fixing what already drifted' },
      {
        type: "p",
        text: [
          "Changed GUIDs cannot be repaired in the file, because the old values are not in it: correct the export and send the model again. Duplicate or malformed GUIDs can be repaired with the ",
          { text: "GUID fix tool", href: "https://www.ifcvieweronline.eu/tools/fix-duplicate-guids/" },
          ", which writes a new valid GlobalId.",
        ],
      },
      { type: 'callout', variant: 'tip', text: "Put it in the BEP: 'IFC deliveries must use stable GlobalIds across revisions. Files with out-of-range or duplicate GlobalIds will be rejected at the CDE.' One sentence prevents an entire class of coordination failures." },
      { type: 'p', text: ["Related reading on the duplicate-GUID case (two elements, one ID) and the full set of structural checks: see ", { text: 'Duplicate GUIDs in IFC', to: 'duplicate-guids-ifc' }, ' and ', { text: 'The 7 Most Common IFC Validation Errors', to: 'common-ifc-validation-errors' }, ' in this blog.'] },
      {
        type: "bimo-quiz",
        questions: [
          { q: "Which Revit setting saves the GlobalId in the element so that later exports can reuse it?", options: ["Store the IFC GUID in an element parameter after export","Export Base Quantities","Exporting to IFC4 instead of IFC2x3"], answer: 0, why: "The exporter writes the GlobalId to an element parameter and reads it back next time, as long as the value is valid." },
          { q: "A GlobalId starts with the character \"Z\". What does that tell you?", options: ["It is fine — any base-64 character works","It is out of range: the first character must encode 0–3","It was generated by ArchiCAD"], answer: 1, why: "A 128-bit UUID packed into 22 base-64 characters leaves only two significant bits in the first character." },
          { q: "Why is GUID drift so expensive to catch?", options: ["The file fails schema validation","Each export looks valid on its own — the damage appears downstream in BCF and clash results","Viewers refuse to open the file"], answer: 1, why: "A regenerated GlobalId is not a schema error; you only see it when you compare revisions or a BCF issue lands on the wrong element." },
        ],
      },
    ],
  },

  // ── Post 11 — Quick win: properties missing after Revit export ───────────────

  {
    slug: 'ifc-properties-missing-after-export',
    title: "IFC Properties Missing After Export: Fixes for Revit, Archicad and Tekla",
    excerpt: "You exported the model, opened the IFC, and half your parameters are gone — or worse, they exported fine for you but vanished when a colleague ran the same export. Here's the checklist that explains why IFC properties go missing from Revit and how to get every one of them across.",
    seoTitle: "IFC Properties Missing? Fix Revit, Archicad, Tekla",
    seoDescription: "The IFC opens and the geometry is right, but Psets or parameters are missing. Find your symptom, then the setting to change in Revit, Archicad or Tekla.",
    date: '2026-06-03',
    dateModified: "2026-12-24",
    readTimeMin: 8,
    category: 'Export fixes',
    categorySlug: 'export-fixes',
    author: 'IFC Viewer Team',
    faqs: [
      {
        q: "Why are my Revit parameters not in the IFC?",
        a: "Either the parameter is empty on that element, or it is not part of any property set that the export writes. Turn on the common property sets for the standard ones, and define a user property set for your own parameters.",
      },
      {
        q: "How do I export custom properties from Archicad to IFC?",
        a: "In the IFC translator for export, tick Element Properties in the Data Conversion preset. To choose the property set and name, add a rule in the Property Mapping preset.",
      },
      {
        q: "Why does Tekla leave out a whole property set?",
        a: "Trimble documents that if no value is found for one property, the set is not written at all. Add optional=true to that property in the property set file.",
      },
      {
        q: "How do I check which property sets are in an IFC file?",
        a: "Open the file in a viewer, click an element and read its property sets. You can do it in the browser with IFC Viewer Online, without uploading the file.",
      },
    ],
    references: [
      {
        id: "revit-psets",
        title: "Create User-Defined Property Sets for IFC",
        source: "Autodesk, Revit 2027 help",
        year: "2026",
        url: "https://help.autodesk.com/cloudhelp/2027/ENU/Revit-Model/files/GUID-0968B3FF-832B-4155-8B36-E848ACC97B95.htm",
      },
      {
        id: "revit-setup",
        title: "IFC export setup options",
        source: "Autodesk, Revit 2026 help",
        year: "2025",
        url: "https://help.autodesk.com/cloudhelp/2026/ENU/Revit-DocumentPresent/files/GUID-E029E3AD-1639-4446-A935-C9796BC34C95.htm",
      },
      {
        id: "revit-general",
        title: "IFC export setup: General tab",
        source: "Autodesk, Revit 2027 help",
        year: "2026",
        url: "https://help.autodesk.com/cloudhelp/2027/ENU/Revit-DocumentPresent/files/GUID-D2B8FD04-13B5-4A99-88CB-42F02ED3D363.htm",
      },
      {
        id: "ac-conversion",
        title: "Data Conversion for IFC export",
        source: "Graphisoft, Archicad 30 help",
        year: "2026",
        url: "https://help.graphisoft.com/AC/30/INT/Topics/121_IFC/121_IFC-42.html",
      },
      {
        id: "ac-mapping",
        title: "Property Mapping for IFC export",
        source: "Graphisoft, Archicad 30 help",
        year: "2026",
        url: "https://help.graphisoft.com/AC/30/INT/Topics/121_IFC/121_IFC-38.html",
      },
      {
        id: "tekla-psets",
        title: "Property sets for IFC export",
        source: "Trimble, Tekla Structures 2026 help",
        year: "2026",
        url: "https://help.trimble.com/doc/tekla-structures/2026/int_admin_creating_property_sets_for_ifc",
      },
    ],
    content: [
      {
        type: "p",
        text: "If properties are missing after an IFC export, the cause is almost always in the program that wrote the file: the value is empty, the property set was not selected, or the property is not mapped to IFC. The geometry looks perfect, so nobody notices until someone needs the data. Find your symptom in the table and go to the fix.",
      },
      {
        type: "table",
        headers: ["Symptom", "Likely cause", "Fix"],
        rows: [
          [
            "A property is missing on some elements only",
            "The value is empty on those elements, or it is stored on the type",
            "Fill in the value and export again; look at the type’s properties too",
          ],
          [
            "Pset_WallCommon and the other standard sets are missing",
            "The common property sets were not exported",
            "Revit: turn on the IFC common property sets. Tekla: include them in Property set definitions",
          ],
          [
            "Your own parameters are missing on every element",
            "They are not part of any exported property set",
            "Revit: define a user property set. Archicad: tick Element Properties or add a mapping rule. Tekla: add them to a property set",
          ],
          [
            "A whole Tekla property set is missing",
            "One of its properties has no value",
            "Add optional=true to that property",
          ],
          [
            "The export works for you but not for a colleague",
            "A different export setup, shared parameter file or mapping file",
            "Use the same files on every computer",
          ],
          [
            "The value is there, under another name",
            "It was mapped to a different property set",
            "Search for the value, then correct the mapping",
          ],
        ],
        layout: "cards",
      },
      { type: 'p', text: "Before you change a single export setting, confirm the properties are actually missing rather than just hiding under a different property set name. Open the IFC and click any element — the full property set list shows you exactly which Psets and values survived the export." },
      {
        type: 'ifc-demo',
        modelId: 'duplex-architecture',
        title: 'Inspect property sets on a real model',
        description: "Open the buildingSMART duplex, click any wall, and browse its complete property sets. Then open your own export and check whether your parameters made it across — and under which Pset.",
        schema: 'IFC2x3',
        size: '2.4 MB',
      },
      { type: 'h2', text: "Cause 1: The Parameter Has No Value" },
      {
        type: "p",
        text: "Start with the data, not the export. If the parameter is empty on an element, there is no value to carry across. Fill it in on one element, export again and open the file. If the property now appears, your setup is right and only the data was missing. Check the type as well: a value entered on the Revit type may be written on the IFC type and not on each element.",
      },
      { type: 'h2', text: "Cause 2: Unit Mismatch With the IFC Schema" },
      {
        type: "p",
        text: "Each line of a property set definition declares a data type, such as Text, Length or Boolean. If your Revit parameter holds a different kind of value, for example a length where the definition expects a count, do not expect it to arrive as you typed it. Compare the declared type with the parameter’s type, and test the line on one element.",
      },
      { type: 'callout', variant: 'tip', text: "Workaround for a unit mismatch: create a new Revit parameter with a different name and the correct data type, then map that parameter to the target IFC property in your Pset mapping file. This sidesteps the name collision that's blocking the export." },
      { type: 'h2', text: "Cause 3: Custom Pset Mapping File Problems" },
      {
        type: "p",
        text: [
          "From Revit 2026.3 you define your own property sets in the Manage Property Sets dialog. In earlier versions they come from a tab-separated text file, which the new dialog can import. ",
          { cite: "revit-psets" },
          " If a name in that definition does not match a Revit parameter, the property has nothing to read and does not arrive.",
        ],
      },
      { type: 'ul', items: [
        "Confirm the property sets or mapping file are selected in the export setup. Autodesk notes that changes to the In-Session Setup are not saved between sessions, so save your own setup.",
        "Match parameter names exactly, including case and spacing.",
        "Make sure the declared data type (Text, Real, Integer, Boolean) matches the Revit parameter's type.",
        "Verify the parameter exists on the categories you're exporting — a wall Pset line won't populate doors.",
      ]},
      { type: 'related', to: 'clean-ifc-export-revit', section: 'Step 3: Configure These Settings', why: 'The exporter settings that decide which property sets are written at all.' },
      { type: 'h2', text: "Cause 4: It Works for One Person but Not Another" },
      { type: 'p', text: "A genuinely confusing case reported repeatedly: the same model exports all parameters when one team member runs it, but loses shared parameters when a colleague exports it. Compare the two exports before you look for a deeper cause: the IFC setup each person selected, the shared parameter file and the custom Pset mapping file. Changes made to the In-Session Setup are not saved between sessions, so a colleague will not have them." },
      { type: 'callout', variant: 'warning', text: "Store the shared parameter file and the IFC Pset mapping file on a shared network location or in your project template, and point everyone's Revit at the same copy. Then everyone exports with the same definitions." },
      { type: 'h2', text: "Cause 5: Standard Psets Were Never Enabled" },
      {
        type: "p",
        text: [
          "Pset_WallCommon, Pset_DoorCommon and the rest of the common property sets are the standard names that other programs look for. In Revit 2026, open File → Export → IFC → Modify Setup, go to the Property Sets tab and turn on \"Export IFC common property sets\". ",
          { cite: "revit-setup" },
          " In Revit 2027 the property sets are chosen from Parameter Mapping, on the General tab. ",
          { cite: "revit-general" },
        ],
      },
      { type: 'tool', id: 'validator', why: 'Check which property sets actually reached the IFC before you send it.' },
      { type: "h2", text: "Archicad: Export Your Properties With the Translator" },
      {
        type: "p",
        text: [
          "In Archicad the export is controlled by the translator you pick, so the same model can give two different files. These steps follow the Archicad 30 help. ",
          { cite: "ac-conversion" },
          " ",
          { cite: "ac-mapping" },
        ],
      },
      {
        type: "ol",
        items: [
          "Open File → Interoperability → IFC → IFC Translators and select the translator for export that you use.",
          "In its Data Conversion preset, tick Element Properties. Choose whether to export all of them or only the visible ones.",
          "For IFC properties, choose \"All IFC Properties\", or \"Only Properties set in the Property Mapping Preset\" if the client asked for a fixed list.",
          "To send an Archicad property to a named set, for example Pset_WallCommon, open the Property Mapping preset, select the property and add a rule. Assign it at a parent level such as IfcElement if it applies to every class.",
          "Save with that translator, open the IFC and click one element.",
        ],
      },
      { type: "h2", text: "Tekla Structures: Add the Property Set" },
      {
        type: "ol",
        items: [
          "Go to File → Export → IFC. In the Property sets list choose <new> and click Edit.",
          "In Property set definitions, add a property set. Its name must not start with Pset_ or Qto_, which are reserved for buildingSMART.",
          "Bind the set to at least one IFC entity, for example IfcBeam.",
          "Add each property to the set, then save.",
          "Select your set in the export dialog. Check it again if you change Export type, because the selection can change with it.",
        ],
      },
      {
        type: "p",
        text: [
          "One rule surprises many users: if Tekla finds no value for a property, it does not write the property set at all. Add optional=true to that property to keep the rest of the set. ",
          { cite: "tekla-psets" },
        ],
      },
      { type: 'related', to: 'tekla-ifc-weight-missing', why: "The same problem for one value: how to get the weight of Tekla parts into the IFC." },
      { type: 'h2', text: "The Pre-Delivery Property Checklist" },
      {
        type: "bimo-checklist",
        id: "ifc-properties-missing-after-export:checklist",
        items: [
          { label: "Fill in the empty parameters in Revit and export again." },
          { label: "Enable 'Export IFC Common Property Sets' so standard Psets are included." },
          { label: "Select your custom Pset mapping file in the export setup (check it didn't reset)." },
          { label: "Confirm the shared parameter file and mapping file are identical across the team." },
          { label: "Resolve unit mismatches by remapping to a correctly-typed parameter." },
          { label: "Export to a local folder, open the IFC, and verify the properties survived — before the file reaches the CDE." },
        ],
      },
      { type: 'p', text: ["For the export settings that prevent GUID, coordinate, and proxy problems at the same time, see ", { text: 'How to Export Clean IFC Files from Revit', to: 'clean-ifc-export-revit' }, ". To confirm nothing else is wrong before delivery, ", { text: 'run a full validation', to: 'how-to-validate-ifc-file' }, " and target a Health Score of 80 or above."] },
    ],
  },

  // ── Post 12 — High leverage: validate IFC before sending (BOFU) ──────────────

  {
    slug: 'how-to-validate-ifc-file',
    title: 'How to Validate an IFC File Before You Send It (Free, No Upload)',
    excerpt: "Your BEP says 'deliver a quality IFC' but never defines how to check it. Here are the three real ways to validate an IFC file — the buildingSMART service, IfcOpenShell, and an in-browser health check — what each one actually catches, and the pre-send checklist that stops models being rejected at the CDE.",
    seoTitle: 'How to Validate an IFC File Online (Free, No Upload)',
    seoDescription: 'IFC model validation, step by step: three real ways to validate an IFC file online before you send it, and what each one actually catches.',
    date: '2026-06-03',
    dateModified: '2026-08-23',
    readTimeMin: 12,
    category: 'Validation',
    categorySlug: 'validation',
    author: 'IFC Viewer Team',
    references: [
      { id: 'iso19650', title: 'ISO 19650-2: Delivery phase of the assets', source: 'ISO', year: '2018', url: 'https://www.iso.org/standard/68080.html', note: 'Defines the CDE workflow and when an information container may be shared — the reason a check belongs BEFORE upload.' },
      { id: 'bsi-validate', title: 'IFC Validation Service', source: 'buildingSMART International', url: 'https://validate.buildingsmart.org/', note: 'The official conformance checker: schema, normative rules and bSDD. Requires uploading the file.' },
      { id: 'ifc-schema', title: 'IFC 4.3 documentation', source: 'buildingSMART International', url: 'https://ifc43-docs.standards.buildingsmart.org/', note: 'The standard itself — entity definitions and the rules a conformant file must follow.' },
      { id: 'ifcopenshell', title: 'IfcOpenShell', source: 'Open-source toolkit', url: 'https://ifcopenshell.org/', note: 'Python/C++ IFC library; its validate module checks schema conformance locally and in CI.' },
      { id: 'ids', title: 'IFC model checker: schema, quality and IDS', to: 'ifc-model-checker-guide', note: 'How project requirements (IDS) sit on top of schema and quality checks.' },
    ],
    keywords: ['how to validate an IFC file', 'validate IFC before sending', 'IFC validation checklist', 'free IFC validator', 'buildingSMART validation service', 'IfcOpenShell validate', 'IFC Health Score', 'pre-delivery IFC check'],
    faqs: [
      {
        q: 'How do I validate an IFC file for free?',
        a: "Three free routes, and they check different things. The buildingSMART Validation Service checks schema conformance (you upload the file). IfcOpenShell's validate module checks it locally from Python. A browser-based health check runs practical delivery rules client-side in about 30 seconds with nothing uploaded. Before a delivery you normally want the practical check; before a contractual conformance claim you want buildingSMART.",
      },
      {
        q: 'Does a schema-valid IFC file mean it is ready to deliver?',
        a: "No. Schema validity only says the file is correctly packaged according to ISO 10303-21 and the IFC schema. A file with zero schema errors can still have duplicate GlobalIds, elements sitting outside any storey, thousands of unnamed elements and geometry 10 km from the origin — all of which get models rejected at the CDE. Most rejected deliveries are schema-valid.",
      },
      {
        q: 'Can I validate an IFC file without uploading it anywhere?',
        a: "Yes. A browser validator parses the IFC with WebAssembly on your own machine, so the bytes never reach a server — the 45 quality rules, the Health Score and the IDS engine all run client-side. For NDA-covered or public-sector models that cannot be sent to a third-party service, this is usually the only compliant option.",
      },
      {
        q: 'What Health Score should I reach before sending a model?',
        a: "80 or above for a normal CDE delivery or design coordination round. 90 or above for LOD 300+ and ISO 19650 milestone submissions. 70 is acceptable for an internal concept-stage review. Below 60 the model has structural problems — fix the export before anyone else opens it.",
      },
      {
        q: 'How long does validating an IFC file take?',
        a: "A browser health check on a typical 20–200 MB discipline model takes seconds to about a minute, because parsing and checking run in a background thread. The buildingSMART service depends on upload time and queue. An IfcOpenShell run is roughly proportional to file size and is normally used unattended in CI.",
      },
      {
        q: 'What should I check in an IFC file before delivery?',
        a: "GlobalIds unique and well-formed, every physical element inside a storey, exactly one IfcProject with a complete spatial hierarchy, no orphan elements, coordinates near the world origin, standard property sets present, elements named, and proxies kept to a minimum. Then a Health Score of 80 or above, recorded on the transmittal.",
      },
    ],
    content: [
      {"type":"p","text":["Want to check a model right now? The free ",{"text":"IFC model health check","href":"https://www.ifcvieweronline.eu/ifc-health-check/"}," gives it a score from 0 to 100 and a printable report, and ",{"text":"IFC model validation online","href":"https://www.ifcvieweronline.eu/ifc-validator/"}," runs all 45 rules in your browser — nothing is uploaded."]},
      { type: 'p', text: "Almost everyone exports an IFC and sends it. Almost no one checks it first — not because they don't care, but because 'validate the IFC' is genuinely ambiguous. Validate against what? The schema? The project requirements? Whether it'll open in the coordinator's tool? Those are three different questions with three different tools, and conflating them is why so many models get rejected at the Common Data Environment." },
      { type: 'p', text: "This is the practical map: what 'valid' means, the three ways to check it, what each one will and won't catch, and the checklist to run in the ten minutes before you hit send." },
      { type: 'h2', text: 'The 60-Second Answer' },
      { type: 'p', text: "If you just need the model checked before a deadline, this is the whole workflow:" },
      { type: 'steps', items: [
        { title: 'Export to a local folder', body: ['Never straight to the ', { text: 'CDE', def: 'Common Data Environment — the shared project repository where information containers are published and reviewed (ISO 19650).' }, { cite: 'iso19650' }, '.'] },
        { title: 'Open the file in a browser validator', body: 'It parses locally, so nothing is uploaded.' },
        { title: 'Read the Health Score, then sort by severity', body: 'Severity, not count: one critical issue matters more than many minor ones.' },
        { title: 'Fix the causes in the authoring tool and re-export', body: 'Revit, ArchiCAD, Tekla — wherever the model was built.', detail: 'Never hand-edit the IFC text: it routinely breaks GUIDs and references in ways far harder to find than the original problem.', detailLabel: 'Why not edit the IFC?' },
        { title: 'Re-check, then upload with the score', body: 'Confirm a Health Score of 80 or above and record it on the transmittal.' },
      ]},
      { type: 'related', to: 'revit-ifc-export-breaks', section: 'The Diagnostic Workflow', why: 'If the issues trace back to a Revit export, this is the order to check the five usual causes in before you re-export.' },
      { type: 'p', text: "The rest of this article is why each step is there, and which tool to reach for when the fast route isn't enough." },
      { type: 'h2', text: "What 'Valid' Actually Means" },
      { type: 'p', text: "There are two layers, and they're independent. A file can pass one and fail the other." },
      {
        type: 'feature-grid',
        items: [
          { icon: '📐', title: 'Schema validity', body: "Does the file conform to the IFC standard (ISO 10303-21 syntax, IFC schema, MVD rules)? A file can be schema-valid and still be useless for coordination." },
          { icon: '🩺', title: 'Practical health', body: "Will it actually work downstream? Stable GUIDs, correct spatial hierarchy, named elements, sensible coordinates, present property sets. This is what gets models rejected — and it's not what schema checkers measure." },
        ],
      },
      { type: 'callout', variant: 'info', text: "A file with zero schema errors can still score 40 on a practical health check — broken spatial hierarchy, thousands of unnamed elements, geometry 10 km from the origin. Schema-valid does not mean delivery-ready." },
      { type: 'p', text: ["There is a third layer above these two: checking the model against your project's own information requirements with buildingSMART IDS", { cite: 'ids' }, ". That belongs to the EIR rather than to the file itself, and it has its own guide — see ", { text: 'IFC Model Checker: schema, quality and IDS', to: 'ifc-model-checker-guide' }, ". This article stays on the two layers you have to clear before any delivery."] },
      { type: 'h2', text: 'Option 1: The buildingSMART Validation Service' },
      { type: 'p', text: ["The official, free, web-based service from buildingSMART International", { cite: 'bsi-validate' }, ". It judges conformity against the IFC standard", { cite: 'ifc-schema' }, ": STEP syntax, schema compliance, normative rules, and buildingSMART Data Dictionary alignment. It produces an authoritative pass/fail report — this is the reference for schema correctness."] },
      { type: 'ul', items: [
        "Best for: certifying that a file conforms to the IFC standard, especially for formal or contractual schema-conformance claims.",
        "What it doesn't do: it isn't a practical 'is this good enough to coordinate' score, and you upload the file to a service — a non-starter for confidential project data you can't send to a third party.",
      ]},
      { type: 'h2', text: 'Option 2: IfcOpenShell (for developers)' },
      { type: 'p', text: ["If you write Python, IfcOpenShell", { cite: 'ifcopenshell' }, " validates from the command line: python -m ifcopenshell.validate model.ifc. It's scriptable, free, runs locally, and integrates into CI pipelines for teams that automate QA."] },
      {
        type: 'code',
        lang: 'bash',
        text: `# Validate an IFC file locally with IfcOpenShell
python -m ifcopenshell.validate path/to/model.ifc

# Pipe the results into your own pre-delivery checks
python validate_and_score.py model.ifc`,
      },
      { type: 'ul', items: [
        "Best for: developers and BIM-automation teams who want validation inside a script or build pipeline.",
        "What it doesn't do: there's no 3D view and no one-click report — a coordinator who just wants to know if the model is OK won't install Python for it.",
      ]},
      { type: 'h2', text: 'Option 3: An In-Browser Health Check (30 Seconds)' },
      { type: 'p', text: "Drag the IFC into the viewer. It parses client-side via WebAssembly — nothing is uploaded — runs 45 practical validation rules in a background thread, and returns a single Health Score from 0 to 100 plus a per-issue breakdown you can see against the 3D model. This is the layer the other two don't cover: a fast, private, practical judgment of whether the model is fit to send." },
      {
        type: 'ifc-demo',
        modelId: 'duplex-architecture',
        title: 'Validate a model live',
        description: "Open the buildingSMART duplex to see a clean Health Score and report, then drop in your own export to check it before delivery. Your file is not uploaded unless you choose to.",
        schema: 'IFC2x3',
        size: '2.4 MB',
      },
      { type: 'h2', text: 'What Each Tool Actually Catches' },
      { type: 'p', text: "The three options aren't competing answers to one question — they cover different failures. This is the honest breakdown:" },
      {
        type: 'table',
        headers: ['Check', 'buildingSMART service', 'IfcOpenShell', 'Browser health check'],
        rows: [
          ['STEP / schema conformance', 'Yes — authoritative', 'Yes', 'Basic integrity only'],
          ['Normative rules and bSDD', 'Yes', 'Partial', 'No'],
          ['Duplicate or malformed GlobalIds', 'Partial', 'Partial', 'Yes'],
          ['Spatial hierarchy and orphan elements', 'No', 'Partial', 'Yes'],
          ['Coordinates far from the origin', 'No', 'No', 'Yes'],
          ['Missing property sets and names', 'No', 'No', 'Yes'],
          ['Single deliverability score', 'No', 'No', 'Yes — Health Score 0–100'],
          ['Issues navigable against the 3D model', 'No', 'No', 'Yes'],
          ['Runs without uploading the file', 'No', 'Yes', 'Yes'],
          ['Scriptable in CI', 'Via API', 'Yes', 'No'],
        ],
        caption: 'Coverage as of August 2026. "Partial" means the failure is detectable but not reported as a named, actionable issue.',
      },
      { type: 'h2', text: 'Which One to Use, When' },
      {
        type: 'comparison',
        left: {
          label: 'Use the in-browser health check when…',
          color: 'accent',
          items: [
            'You want to know if a model is fit to send, right now',
            "The file is confidential and can't be uploaded anywhere",
            'You need a number to put in a transmittal or BEP',
            'You want to see issues against the 3D model, not just a log',
            'You are a coordinator, not a developer',
          ],
        },
        right: {
          label: 'Use buildingSMART / IfcOpenShell when…',
          color: 'muted',
          items: [
            'You need authoritative schema-conformance certification',
            'You are automating QA inside a CI pipeline (IfcOpenShell)',
            'You write Python and want scriptable checks',
            'A contract requires a formal standard-conformance statement',
            'You need MVD / bSDD compliance specifically',
          ],
        },
      },
      { type: 'ebook-cta' },
      { type: 'h2', text: 'The Practical Pre-Send Checklist' },
      { type: 'p', text: "Whatever tool you use, these are the things that actually get models rejected. Each maps to a validation rule with a step-by-step fix guide:" },
      {
        type: "bimo-checklist",
        id: "how-to-validate-ifc-file:checklist",
        items: [
          { label: "No duplicate or out-of-range GlobalIds." },
          { label: "Every physical element sits inside a storey, not directly under Site or Building." },
          { label: "Exactly one IfcProject at the root, with a complete spatial hierarchy." },
          { label: "No orphan elements and no broken aggregates." },
          { label: "Coordinates are sensible — the model is near the world origin, not kilometres away." },
          { label: "Standard property sets are present; elements are named." },
          { label: "Health Score ≥ 80 before any CDE upload." },
        ],
      },
      { type: 'h2', text: 'When the Score Comes Back Low' },
      { type: 'p', text: "A low score is rarely a verdict on the model — it's a pointer at the export settings. Almost every failure traces back to one of five causes, and each is fixed in the authoring tool, not in the IFC:" },
      {
        type: 'table',
        headers: ['What the report says', 'Usual cause', 'Where to fix it'],
        rows: [
          ['GlobalIds changed since the last issue', 'The export regenerates GUIDs instead of persisting them', 'Authoring tool export settings'],
          ['Elements outside any storey', "Levels not flagged as 'Building Story' on export", 'Level settings in Revit'],
          ['Model far from the origin', 'Exported in survey coordinates instead of shared/project coordinates', 'Coordinate setup before export'],
          ['High share of IfcBuildingElementProxy', 'Families with no IFC class mapping', 'IFC export mapping table'],
          ['Property sets missing', 'Pset export disabled, or parameters never mapped', 'Export configuration'],
        ],
      },
      { type: 'p', text: ["Each of these has its own walkthrough: ", { text: 'Why IFC GUIDs Change on Every Export', to: 'ifc-guids-changing-every-export' }, ", ", { text: 'Why Your Revit IFC Export Breaks', to: 'revit-ifc-export-breaks' }, ", ", { text: 'IFC Coordinates Are Wrong', to: 'ifc-coordinates-georeferencing' }, " and ", { text: 'IFC Properties Missing After Export', to: 'ifc-properties-missing-after-export' }, "."] },
      { type: 'callout', variant: 'warning', text: "Never fix a validation issue by editing the IFC text file. Change the cause in the authoring tool and re-export — hand edits routinely break GUIDs and references in ways that are far harder to find than the original problem." },
      { type: 'h2', text: 'Turning the Check Into a Rule' },
      { type: 'p', text: "A check that depends on someone remembering to run it isn't a quality process. Put the threshold in the BEP, and attach the evidence to the delivery:" },
      {
        type: 'table',
        headers: ['Delivery stage', 'Minimum Health Score', 'Evidence to attach'],
        rows: [
          ['Internal concept review', '70', 'Score only'],
          ['Coordination round / CDE upload', '80', 'Score + issue report'],
          ['ISO 19650 milestone, LOD 300+', '90', 'Score + issue report + resolved-issue log'],
        ],
      },
      { type: 'related', to: 'ifc-acceptance-criteria', section: 'The acceptance criteria table', why: 'The receiving side of the same rule: one row per criterion, so accepting or rejecting a model is never a judgement call.' },
      { type: 'callout', variant: 'tip', text: "Make it contractual: 'IFC deliveries must achieve a Health Score ≥ 80, validated before upload, with the score attached to the transmittal.' A schema-only check won't enforce delivery quality — a practical score will." },
      { type: 'p', text: ["Once the threshold is agreed, the rest is repetition: export locally, validate, fix the cause, re-export, deliver with the score attached. For the wider picture of what quality means across a whole project, see ", { text: 'The Complete Guide to IFC Quality', to: 'ifc-quality-guide' }, "."] },
    ],
  },

  // ── Post 13 — High leverage: large IFC crashes the browser ───────────────────

  {
    slug: 'large-ifc-file-browser-crash',
    title: 'Why Large IFC Files Crash Your Browser (and What to Do)',
    excerpt: "A large IFC closes the tab when the browser runs out of memory while it converts the file. Four steps to try now, why it happens, and what we measured with our own files.",
    seoTitle: 'Why Large IFC Files Crash Your Browser (and the Fix)',
    seoDescription: 'A large IFC closes the tab when the browser runs out of memory. Four steps to try now, why it happens, and the memory and times we measured.',
    date: '2026-06-03',
    dateModified: '2026-12-24',
    readTimeMin: 9,
    category: 'Export fixes',
    categorySlug: 'export-fixes',
    author: 'IFC Viewer Team',
    references: [
      { id: 'soft', title: 'Bug 277848: memory limit of a page on iPhone', source: 'WebKit Bugzilla', url: 'https://bugs.webkit.org/show_bug.cgi?id=277848' },
      { id: 'opfs', title: 'Origin private file system', source: 'MDN Web Docs', url: 'https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system' },
    ],
    content: [
      { type: 'p', text: "When a large IFC closes the tab, the usual cause is memory: the browser ran out of it while it turned the file into 3D. The file itself can be fine. Try these four steps, in this order." },
      { type: 'steps', items: [
        { title: 'Use a computer and close the rest', body: "Close other tabs and heavy programs. A phone gives a page much less memory than a computer." },
        { title: 'Open one discipline at a time', body: "If architecture, structure and services are separate files, open the one you need first. Add the others after it has loaded." },
        { title: 'Ask for a smaller export', body: ['Only the storeys or the disciplines you need, without furniture or small parts. ', { text: 'How to reduce the size of an IFC', to: 'reduce-ifc-file-size' }, ' explains what is safe to remove.'] },
        { title: 'Let the first opening finish', body: "The first time is the slow one. If your viewer keeps the converted model, as ours does, the next opening skips that work." },
      ] },
      { type: 'p', text: "Our viewer accepts files up to 1.5 GB in the browser. From 200 MB it shows a notice, and from 1 GB a memory warning. That is the size it accepts, not a promise: we have not published a test with a file that large." },
      { type: 'h2', text: 'Why Large IFC Files Crash the Browser' },
      {
        type: 'feature-grid',
        items: [
          { icon: '📄', title: 'The text is read whole', body: "In an IFC, any line can point to any other. The viewer cannot show a finished model from the first half of the file." },
          { icon: '🔺', title: 'Shapes become triangles', body: "The file describes shapes, and the screen draws triangles. The architectural IFC of our Hotel Vela is 5.2 MB of text and becomes 85,312 triangles." },
          { icon: '🧠', title: 'Memory has a peak', body: "During the conversion, the text, the shapes and the result are in memory together. Afterwards the use goes down." },
          { icon: '🧱', title: 'A page has a limit', body: "The browser gives each page a share of the memory. If the page goes over it, the browser closes it, and you see the crash message or a reload." },
        ],
      },
      { type: 'p', text: "The megabytes alone do not tell you how heavy a model is. In these three sample files, the residential tower has more elements than the hotel and about a quarter of its triangles." },
      {
        type: 'table',
        headers: ['Sample file', 'Size', 'Elements', 'Triangles'],
        rows: [
          ['Residential tower', '3.4 MB', '1,834', '22,294'],
          ['Hotel Vela, architecture', '5.2 MB', '1,107', '85,312'],
          ['Apartment building in Vienna', '13.51 MB', '2,800', '288,831'],
        ],
      },
      { type: 'h2', text: 'What We Measured in Our Viewer' },
      { type: 'p', text: ['Memory of the page while it opens a file that it has not opened before. For comparison, an iPhone starts to limit a page at ', { text: 'about 1.5 GB', cite: 'soft' }, '.'] },
      {
        type: 'table',
        headers: ['File', 'Highest use while converting', 'Highest use while checking', 'Afterwards'],
        rows: [
          ['5 MB', '0.9–1.2 GB', '1.04 GB', 'about 0.8 GB'],
          ['66 MB', '1.31 GB', '1.26–1.35 GB', '0.8 GB'],
        ],
        caption: 'December 2026. Safari engine (WebKit) on a Linux computer with an iPhone profile, not a real iPhone. The app itself uses more than 400 MB before it opens a file.',
        layout: 'cards',
      },
      {
        type: 'bars',
        title: 'Time to open: first time and again',
        unit: ' s',
        items: [
          { label: 'One model, first time', value: 3.39 },
          { label: 'One model, again', value: 0.7, highlight: true },
          { label: 'Three models, first time', value: 4.21 },
          { label: 'Three models, again', value: 1.39, highlight: true },
        ],
        caption: 'Small sample files, 24 September 2026, on a computer with 12 cores and 16 GB. Opening again took a fifth to a third of the time.',
      },
      { type: 'p', text: ['The method and more results are in ', { text: 'how fast an IFC viewer can be in the browser', to: 'fast-ifc-viewer-browser-performance' }, '.'] },
      { type: 'h2', text: 'The Strategies That Actually Help' },
      { type: 'ul', items: [
        "Convert once, open many times. A viewer that stores the converted model does the heavy work only on the first opening.",
        "Draw only what is visible. Parts outside the view, or hidden behind others, do not have to be drawn in every frame.",
        "Store repeated objects once. A hundred identical chairs can share one shape, if the export writes them that way.",
        "Export less. A coordination meeting about structure does not need the furniture.",
        "Zip only for sending. An .ifczip is quicker to send, but the viewer has to unpack it, so it does not save memory.",
      ]},
      { type: 'related', to: 'reduce-ifc-file-size', section: 'Start Safe: Lossless Methods', why: 'Shrink the file before anyone has to open it — the lossless steps come first.' },
      { type: 'h2', text: 'How to Open a Large Model Without a Server or Upload' },
      { type: 'p', text: ['This viewer converts the IFC on your own computer, inside the browser, and keeps the result in ', { text: 'private browser storage', cite: 'opfs' }, '. The file is not uploaded unless you choose to. Try it first with a file that we know, and then with yours. If the sample opens and yours does not, the weight of your file is the likely cause.'] },
      {
        type: 'ifc-demo',
        modelId: 'hotel-vela-arc',
        title: 'Open the hotel from the table',
        description: "The 5.2 MB file with 1,107 elements. Close it and open it again to see the difference the stored copy makes.",
        schema: 'IFC4',
        size: '5.2 MB',
      },
      { type: 'callout', variant: 'tip', text: ['If the model is made of triangle meshes, the version of the export matters too. ', { text: 'IFC2x3 vs IFC4', to: 'ifc2x3-vs-ifc4' }, ' compares the same object in both.'] },
      { type: 'tool', id: 'viewer' },
      { type: 'related', to: 'ifc-clash-detection-browser' },
      { type: 'related', to: 'ifc-file-opens-empty' },
      { type: 'related', to: 'fast-ifc-viewer-browser-performance', why: 'If the file opens but feels slow: what to test in a viewer, with our measurements.' },
    ],
  },

  // ── Post 14 — Why your Revit IFC export breaks (geometry) ────────────────────

  {
    slug: 'revit-ifc-export-breaks',
    title: 'Why Your Revit IFC Export Breaks (and How to Fix Each Cause)',
    excerpt: "The geometry exported fine last week. This week elements are on the wrong floor, walls are missing, and the whole model is sitting in the wrong place. Revit IFC exports break for a handful of predictable reasons — here's how to identify which one bit you, and fix it.",
    seoDescription: 'Elements on the wrong floor, walls missing, the model in the wrong place. Revit IFC exports break for a handful of predictable reasons. Which one bit you.',
    date: '2026-06-03',
    readTimeMin: 9,
    category: 'Export fixes',
    categorySlug: 'export-fixes',
    author: 'IFC Viewer Team',
    content: [
      { type: 'p', text: "\"My Revit IFC export breaks\" is the single most common complaint in BIM forums, and it's frustrating precisely because it's vague — 'breaks' can mean geometry on the wrong level, missing elements, distorted shapes, or a model sitting kilometres from where it should be. Each of those has a different, identifiable cause. This is how to tell them apart and fix the right one instead of guessing." },
      { type: 'p', text: "Start by confirming what actually broke. Open the exported IFC and look: is the geometry distorted, or just in the wrong place? Are elements missing, or just on an unexpected storey? The answer points straight at the cause." },
      {
        type: 'ifc-demo',
        modelId: 'duplex-architecture',
        title: 'See what a clean export looks like',
        description: "Open the buildingSMART duplex to see correct geometry and spatial hierarchy, then open your own broken export and compare — the difference usually makes the cause obvious.",
        schema: 'IFC2x3',
        size: '2.4 MB',
      },
      { type: 'h2', text: 'Cause 1: Geometry Lands on the Wrong Level' },
      { type: 'p', text: "If an element sits on a Revit level that isn't marked as a Building Story, the exporter pushes it down to the next story below — which is why things appear on unexpected floors. Revit only treats levels flagged as Building Story as real storeys in the IFC spatial hierarchy." },
      { type: 'callout', variant: 'tip', text: "Create a level schedule in Revit and set 'Building Story = Yes' only for real occupied storeys. Leave working/reference levels (top-of-steel, datums) unchecked. This single fix resolves most 'elements on the wrong floor' exports." },
      { type: 'h2', text: 'Cause 2: You Opened the IFC Instead of Linking It' },
      { type: 'p', text: "When you open an IFC in Revit, it tries to recreate native Revit elements from the IFC geometry. That works for simple walls and quickly falls apart on complex geometry — curved surfaces, intricate families, anything non-trivial gets mangled. When you link an IFC instead, Revit uses the translation framework to create a clean reference model, and you can update the link when new files arrive." },
      { type: 'ul', items: [
        "Open (Import): use only when you genuinely need editable native Revit elements and the geometry is simple.",
        "Link: use for coordination and review. The geometry stays clean and updates non-destructively.",
      ]},
      { type: 'h2', text: 'Cause 3: The Whole Model Is in the Wrong Place' },
      { type: 'p', text: "If the exported model sits far from the origin — or the geometry looks subtly distorted — it's a coordinate problem. IFC is imported according to Revit's Internal Origin regardless of the Project Base Point and Survey Point, and geometry placed far from the world origin can distort due to floating-point precision. This is its own deep topic; the short version is to export with Shared Coordinates and keep the model near the origin." },
      { type: 'p', text: ["For the full survey-point / base-point / georeferencing breakdown, see ", { text: 'IFC Coordinates Are Wrong', to: 'ifc-coordinates-georeferencing' }, " in this blog."] },
      { type: 'related', to: 'ifc-coordinates-georeferencing', section: 'Revit\'s Three Origins', why: 'Which of Revit\'s three origins the export uses, and why a model lands kilometres away.' },
      { type: 'h2', text: 'Cause 4: Elements Are Missing or Became Proxies' },
      { type: 'p', text: "Two related failures. Elements can vanish if they lost their host storey on export (they become orphans most viewers skip). And Revit families without an IFC class mapping export as IfcBuildingElementProxy — they're technically present but typeless, so downstream tools treat them as generic blobs. If more than a few percent of your model is IfcBuildingElementProxy, your export mapping table needs attention." },
      { type: 'h2', text: 'Cause 5: Properties or GUIDs Came Across Wrong' },
      { type: 'p', text: ["If the geometry is fine but the data is wrong, you're looking at the two other classic export failures: missing property sets and regenerated GlobalIds. Both are common enough to have their own guides — see ", { text: 'IFC Properties Missing After Export', to: 'ifc-properties-missing-after-export' }, ' and ', { text: 'Why IFC GUIDs Change on Every Export', to: 'ifc-guids-changing-every-export' }, ' in this blog.'] },
      { type: 'h2', text: 'The Diagnostic Workflow' },
      { type: 'ol', items: [
        'Export to a local folder — never straight to the CDE.',
        'Open the IFC in a validator and look at the 3D result before anyone else does.',
        'Wrong floor? Fix Building Story flags (Cause 1).',
        'Mangled geometry on import? Link instead of open (Cause 2).',
        'Model far away or distorted? Shared Coordinates + near origin (Cause 3).',
        'Missing elements / too many proxies? Fix the IFC mapping table (Cause 4).',
        'Run validation, target Health Score ≥ 80, then deliver.',
      ]},
      { type: 'callout', variant: 'warning', text: "Never debug a broken export by editing the IFC text file. Fix the cause in Revit and re-export — a hand-edited IFC almost always introduces new problems (invalid GUIDs, broken references) that are harder to find than the original." },
      { type: 'tool', id: 'fix-guides' },
    ],
  },

  // ── Post 15 — PILLAR: The Complete Guide to IFC Quality ──────────────────────

  {
    slug: 'ifc-quality-guide',
    title: 'The Complete Guide to IFC Quality: From Export to Delivery',
    excerpt: "Every BEP demands a 'quality IFC' and almost none define it. This is the complete, practical guide to what IFC quality actually means — the failure categories that get models rejected, how to check each one, and a repeatable workflow that gets you to a deliverable file.",
    seoDescription: 'Every BEP demands a “quality IFC” and almost none define it. The failure categories that get models rejected, how to check each, and a repeatable workflow.',
    date: '2026-06-03',
    readTimeMin: 12,
    category: 'Validation',
    categorySlug: 'validation',
    author: 'IFC Viewer Team',
    content: [
      { type: 'p', text: "If you only read one article on IFC quality, make it this one. It ties together every failure mode that gets a model rejected at the Common Data Environment — and links out to the detailed fix for each. The goal is simple: a file you can deliver with confidence, every time, without surprises three weeks into coordination." },
      { type: 'p', text: "'IFC quality' isn't one thing. It's six categories of failure, each with its own causes, detection, and fix. Understand the map and the rest is mechanical." },
      {
        type: 'stat-row',
        stats: [
          { value: 6,  suffix: '', label: 'failure categories' },
          { value: 45, suffix: '', label: 'validation rules' },
          { value: 80, suffix: '+', label: 'Health Score to deliver' },
          { value: 30, suffix: 's', label: 'to validate any model' },
        ],
      },
      { type: 'h2', text: 'Two Layers: Schema Validity vs Practical Health' },
      { type: 'p', text: ["First, the distinction that confuses everyone. Schema validity means the file conforms to the IFC standard's syntax and structure. Practical health means it'll actually work downstream — stable identities, sound hierarchy, sensible coordinates, present data. A file can be schema-valid and practically broken. Most rejected deliveries are schema-valid. For how to check each layer, see ", { text: 'How to Validate an IFC File Before You Send It', to: 'how-to-validate-ifc-file' }, "."] },
      { type: 'tool', id: 'validator' },
      { type: 'h2', text: 'The Six Failure Categories' },
      {
        type: 'feature-grid',
        items: [
          { icon: '🪪', title: '1. Identity (GUIDs)', body: "Duplicate, regenerated, or out-of-range GlobalIds break BCF, clash tracking, and FM handover. Identity must be stable across revisions." },
          { icon: '🌳', title: '2. Spatial hierarchy', body: "Project → Site → Building → Storey → elements. Orphans, wrong containers, broken aggregates, or a missing IfcProject corrupt the tree." },
          { icon: '📍', title: '3. Coordinates', body: "Models kilometres from the origin, or with the wrong base/survey point, place geometry wrong and can distort it via floating-point error." },
          { icon: '🏷️', title: '4. Data & properties', body: "Missing property sets, empty names, and unmapped proxies make the model unusable for takeoff, BCF, and asset registers." },
          { icon: '📦', title: '5. Geometry & export', body: "Wrong-floor placement, import-vs-link mangling, and proxy overuse — usually traceable to Revit/ArchiCAD export settings." },
          { icon: '⚡', title: '6. Performance & size', body: "1 GB monolithic files that crash viewers. Trim by discipline, prefer IFC4, and use a convert-once pipeline." },
        ],
      },
      { type: 'h2', text: 'Category 1: Identity' },
      { type: 'p', text: ["GlobalIds are the permanent identity of every element. They must be unique within a file, valid in format (22 chars, leading character 0–3), and stable across re-exports. See ", { text: 'Duplicate GUIDs in IFC', to: 'duplicate-guids-ifc' }, ' and ', { text: 'Why IFC GUIDs Change on Every Export', to: 'ifc-guids-changing-every-export' }, ' for detection and fixes.'] },
      { type: 'related', to: 'ifc-guids-changing-every-export', section: 'How to Keep GUIDs Stable', why: 'Keeping identity stable across exports, tool by tool.' },
      { type: 'h2', text: 'Category 2: Spatial Hierarchy' },
      { type: 'p', text: ["IFC mandates a strict containment order. Elements must sit inside a storey, there must be exactly one IfcProject, and aggregate relationships must point at entities that exist. The detailed checklist is in ", { text: 'The 7 Most Common IFC Validation Errors', to: 'common-ifc-validation-errors' }, "."] },
      { type: 'h2', text: 'Category 3: Coordinates' },
      { type: 'p', text: ["Export with Shared Coordinates, keep the model near the world origin, and for georeferenced projects make sure IfcSite, IfcProjectedCRS, and IfcMapConversion are present and consistent. Full breakdown in ", { text: 'IFC Coordinates Are Wrong', to: 'ifc-coordinates-georeferencing' }, "."] },
      { type: 'h2', text: 'Category 4: Data & Properties' },
      { type: 'p', text: ["Enable standard property sets, name every element, and map families to proper IFC classes so they don't export as proxies. See ", { text: 'IFC Properties Missing After Export From Revit', to: 'ifc-properties-missing-after-export' }, "."] },
      { type: 'h2', text: 'Category 5: Geometry & Export' },
      { type: 'p', text: ["Most geometry failures originate in the authoring tool's export settings. See ", { text: 'How to Export Clean IFC Files from Revit', to: 'clean-ifc-export-revit' }, ', ', { text: 'Why Your Revit IFC Export Breaks', to: 'revit-ifc-export-breaks' }, ', and — for cross-tool exchange — ', { text: 'Revit ↔ Archicad via IFC', to: 'revit-archicad-ifc-roundtrip' }, '.'] },
      { type: 'h2', text: 'Category 6: Performance & Size' },
      { type: 'p', text: ["Large files aren't a quality failure per se, but they block everyone downstream. Trim, prefer IFC4 tessellation, and use a convert-once viewer. See ", { text: 'Why Large IFC Files Crash Your Browser', to: 'large-ifc-file-browser-crash' }, "."] },
      { type: 'h2', text: 'The Health Score: One Number Across All Six' },
      { type: 'p', text: "A Health Score collapses all six categories into a single 0–100 number, severity-weighted and logarithmic, so it reflects real fitness rather than raw issue count. It's the number to put in your BEP and attach to every transmittal." },
      {
        type: 'health-score',
        items: [
          { score: 43, label: 'Critical — do not deliver' },
          { score: 73, label: 'Needs work' },
          { score: 87, label: 'CDE ready' },
          { score: 96, label: 'Excellence' },
        ],
      },
      { type: 'h2', text: 'The Repeatable Pre-Delivery Workflow' },
      { type: 'ol', items: [
        'Configure export settings once (GUIDs stored in the elements, Shared Coordinates, standard Psets, Building Story flags).',
        'Export to a local folder, never straight to the CDE.',
        'Open the file in a validator and read the report across all six categories.',
        'Fix at the source in the authoring tool, then re-export — not by editing the IFC text.',
        'Re-validate until Health Score ≥ 80.',
        'Attach the score to the transmittal and deliver.',
      ]},
      {
        type: 'ifc-demo',
        modelId: 'duplex-architecture',
        title: 'Run the full quality check',
        description: "Open a real model and see all six categories scored in one report. Then drop in your own file and walk the pre-delivery workflow end to end.",
        schema: 'IFC2x3',
        size: '2.4 MB',
      },
      { type: 'callout', variant: 'info', text: "Bookmark this guide as your team's IFC quality reference. Each category links to a step-by-step fix — together they cover the vast majority of CDE rejections." },
    ],
  },

  // ── Post 16 — IFC coordinates / georeferencing ───────────────────────────────

  {
    slug: 'ifc-coordinates-georeferencing',
    title: 'IFC Coordinates Are Wrong: Survey Point, Base Point & Georeferencing Explained',
    excerpt: "You import the IFC and the building is two kilometres away — or sitting at the origin when it should be georeferenced to a national grid. Revit's three coordinate systems and IFC's georeferencing entities don't line up by default. Here's how to get the model where it belongs.",
    seoTitle: "IFC in the Wrong Place? Fix Coordinates by Symptom",
    seoDescription: "IFC at 0,0,0, kilometres away, rotated, at the wrong height or jagged? Find the cause in a table, then the export steps for Revit, Archicad, Tekla and Civil 3D.",
    date: '2026-06-03',
    dateModified: "2026-12-24",
    readTimeMin: 9,
    category: 'Export fixes',
    categorySlug: 'export-fixes',
    author: 'IFC Viewer Team',
    faqs: [
      {
        q: "Why is my IFC at 0,0,0?",
        a: "The file was exported from a local origin and carries no map position, or the program that opens it ignores the position it has. Check whether the file contains IfcMapConversion. If it does not, export again with the survey point or shared coordinates.",
      },
      {
        q: "Why is my IFC rotated?",
        a: "The export used project north and the other models use true north, or the reverse. Agree on one, set the angle in the authoring program and export every discipline the same way.",
      },
      {
        q: "Which coordinate base should I choose in Revit?",
        a: "The one your BIM execution plan names. For models that must land on a map, that is normally Shared Coordinates or Survey Point, with the EPSG code of the project.",
      },
      {
        q: "Does IFC2x3 support georeferencing?",
        a: "Only partly. IfcSite can hold a latitude, a longitude and an elevation, but IfcMapConversion and IfcProjectedCRS were added in IFC4. Use IFC4 or later when the position matters.",
      },
    ],
    references: [
      {
        id: "revit-geo",
        title: "IFC export setup: Geographic Reference tab",
        source: "Autodesk, Revit 2027 help",
        year: "2026",
        url: "https://help.autodesk.com/cloudhelp/2027/ENU/Revit-DocumentPresent/files/GUID-E1581AE4-012E-4A0D-B26C-6E5573F49963.htm",
      },
      {
        id: "revit-adv",
        title: "IFC export setup: Advanced tab",
        source: "Autodesk, Revit 2027 help",
        year: "2026",
        url: "https://help.autodesk.com/cloudhelp/2027/ENU/Revit-DocumentPresent/files/GUID-E0AB249A-E046-43A4-A7C0-AE8CE62D22E1.htm",
      },
      {
        id: "ac-geom",
        title: "Geometry Conversion for IFC export",
        source: "Graphisoft, Archicad 30 help",
        year: "2026",
        url: "https://help.graphisoft.com/AC/30/INT/Topics/121_IFC/121_IFC-37.html",
      },
      {
        id: "tekla-export",
        title: "Export to IFC",
        source: "Trimble, Tekla Structures 2026 help",
        year: "2026",
        url: "https://help.trimble.com/doc/tekla-structures/2026/int_exporting_into_ifc",
      },
      {
        id: "tekla-base",
        title: "Base points",
        source: "Trimble, Tekla Structures 2026 help",
        year: "2026",
        url: "https://help.trimble.com/doc/tekla-structures/2026/int_base_point",
      },
      {
        id: "c3d-export",
        title: "Export to IFC",
        source: "Autodesk, Civil 3D 2025 help",
        year: "2024",
        url: "https://help.autodesk.com/cloudhelp/2025/ENU/Civil3D-UserGuide/files/GUID-C5C9DEEE-2C46-4094-B350-05829C1ED5DC.htm",
      },
      {
        id: "c3d-ext",
        title: "IFC 4.3 extension for Civil 3D",
        source: "Autodesk, Civil 3D help",
        year: "2022",
        url: "https://help.autodesk.com/cloudhelp/2022/ENU/Civil3D-IFC/files/GUID-D2711E3E-F990-4D76-B31C-30E321697C04.htm",
      },
    ],
    content: [
      {
        type: "p",
        text: "When an IFC lands in the wrong place, the geometry is usually fine and the reference point is wrong: the file was exported from a different origin than the other models, or it does not say where that origin is on the map. The way it fails tells you the cause. Find your symptom in the table, then use the steps for your program further down.",
      },
      {
        type: "table",
        headers: ["What you see", "Likely cause", "Fix"],
        rows: [
          [
            "The model sits at 0,0,0",
            "No map position in the file, or the program that opens it ignores it",
            "Export with the survey point or shared coordinates and an EPSG code, in IFC4 or later",
          ],
          [
            "The model is far from the others",
            "The disciplines were exported from different origins",
            "Agree on one reference point and use the same coordinate base in every export",
          ],
          [
            "The model is rotated",
            "One file uses project north and another true north",
            "Set the true north angle and export all the files the same way",
          ],
          [
            "The model is at the wrong height",
            "The site elevation is missing, or it is counted twice",
            "Compare the height of one known floor; check the elevation of the survey point and of the site",
          ],
          [
            "Edges look jagged or shake",
            "The geometry itself has coordinates in the millions",
            "Model near a local origin and put the real position in IfcMapConversion",
          ],
        ],
        layout: "cards",
      },
      { type: 'h2', text: "Revit's Three Origins" },
      {
        type: 'feature-grid',
        items: [
          { icon: '⚙️', title: 'Internal Origin', body: "Revit's fixed internal (0,0,0). IFC import positions geometry relative to this — regardless of the other two points. This is why imported IFCs often land in the 'wrong' place." },
          { icon: '📌', title: 'Project Base Point', body: "The project's local reference (e.g. a grid intersection). Used for setting-out dimensions within the design." },
          { icon: '🌍', title: 'Survey Point', body: "The real-world / geodetic reference that ties the model to a site or national grid. The basis for true georeferencing." },
        ],
      },
      { type: 'callout', variant: 'warning', text: "IFC files are imported according to Revit's Internal Origin, not the Project Base Point or Survey Point. If the survey point carries no relation to the internal origin, coordinates can come out wrong when the model moves between Revit, IFC, and GIS." },
      { type: 'h2', text: 'IFC4 Georeferencing Entities' },
      { type: 'p', text: "Georeferencing is embedded in IFC4 via three entities working together. Get them right and any compliant tool can place your model on the planet." },
      { type: 'ul', items: [
        "IfcSite — carries the site's reference latitude, longitude, and elevation.",
        "IfcProjectedCRS — declares the coordinate reference system (e.g. an EPSG code for a national grid).",
        "IfcMapConversion — the transform (offset, scale, rotation) from the model's local engineering coordinates to the projected CRS.",
      ]},
      { type: 'callout', variant: 'info', text: "If there's a discrepancy between IfcMapConversion and the data in IfcSite, IfcMapConversion takes priority. Don't rely on IfcSite latitude/longitude alone for precise positioning — the map conversion is the authoritative transform." },
      { type: 'related', to: 'view-ifc-on-3d-map-online', section: 'What Makes a Map Placement Trustworthy?', why: 'What correct georeferencing looks like once the model is placed on a real map.' },
      { type: 'h2', text: 'Why Geometry Distorts Far From the Origin' },
      {
        type: "p",
        text: "Graphics cards draw with 32-bit numbers, and those get coarser as they grow. At a northing of 4.58 million metres the smallest step is half a metre; at 432,000 metres it is about 3 centimetres. That is why edges shake when someone models at national grid values. As a test, we moved the site of our Poblenou pavilion sample to its real grid coordinates without a map conversion: the check reported \"Large coordinate offset\", 432.3 km east and 4,584.2 km north of the origin. The fix is to model near a local origin and keep the real position in IfcMapConversion.",
      },
      { type: 'related', to: 'ifc-file-opens-empty', why: "If the file looks empty instead of misplaced, start here: one stray element far away is a common reason." },
      { type: 'h2', text: 'Getting It Right on Export' },
      {
        type: "bimo-checklist",
        id: "ifc-coordinates-georeferencing:checklist",
        items: [
          { label: "Set the Survey Point to the agreed real-world reference for the project." },
          { label: "Model near the Project Base Point / internal origin — not at true grid coordinates." },
          { label: "Export with Shared Coordinates / Site Placement set to shared." },
          { label: "For IFC4 / IFC4.3 deliveries, confirm IfcSite, IfcProjectedCRS, and IfcMapConversion are written and consistent." },
          { label: "Open the result and check the model sits where expected before delivery." },
        ],
      },
      { type: "h3", text: "Revit" },
      {
        type: "p",
        text: [
          "In File → Export → IFC → Modify Setup, open the Geographic Reference tab. Choose the Coordinate Base (Shared Coordinates, Survey Point, Project Base Point or Internal Origin) and enter the EPSG code of the projected coordinate system, which needs an IFC4 export. ",
          { cite: "revit-geo" },
          " If only the height is wrong, look on the Advanced tab at \"Include IFCSITE elevation in the site local placement origin\". ",
          { cite: "revit-adv" },
        ],
      },
      { type: "h3", text: "Archicad" },
      {
        type: "p",
        text: [
          "In the IFC translator for export, open the Geometry Conversion preset and look at how the model position is defined. The default is Survey Point and Project Origin: the Survey Point becomes the global origin of the IFC, and the Project Origin becomes the position of IfcSite. Set the Survey Point and its georeferencing data before you export. It counts even when it is hidden. ",
          { cite: "ac-geom" },
        ],
      },
      { type: "h3", text: "Tekla Structures" },
      {
        type: "p",
        text: [
          "Keep the model near the origin and define a base point in File → Project properties → Base points, with its easting, northing, elevation and angle to north. ",
          { cite: "tekla-base" },
          " In File → Export → IFC, set Location by to that base point. For IFC4 you then choose IfcMapConversion or the IfcSite coordinate system; Trimble recommends the second only if the program that receives the file does not read the first. ",
          { cite: "tekla-export" },
          " Do not move the project base point once the project has started.",
        ],
      },
      { type: "h3", text: "Civil 3D" },
      {
        type: "p",
        text: [
          "Assign the coordinate system to the drawing before you export. Civil 3D 2025 includes it in the file automatically when you export with IFC version 4. ",
          { cite: "c3d-export" },
          " With the IFC 4.3 extension, use a coordinate system that has an EPSG code; the extension takes its reference point first from the geographic location marker of the drawing. ",
          { cite: "c3d-ext" },
        ],
      },
      {
        type: "callout",
        variant: "info",
        text: "To confirm the position, open the export in the viewer and go to the Map tab. If the file has georeferencing, the model is placed on a real map, with streets, satellite or terrain; if it has none, the tab says so and you place it by hand. The file opens in the browser and is not uploaded unless you choose to send or convert it.",
      },
      {
        type: 'ifc-demo',
        modelId: 'duplex-architecture',
        title: 'Check where your model actually sits',
        description: "Open a model in the viewer and inspect its placement and spatial structure. Then load your own export to confirm it lands at the origin, not kilometres away.",
        schema: 'IFC2x3',
        size: '2.4 MB',
      },
      { type: 'p', text: ["Coordinates are part of the broader quality picture — for the full pre-delivery framework see ", { text: 'The Complete Guide to IFC Quality', to: 'ifc-quality-guide' }, ". And note that IFC 4.3 extends georeferencing significantly for infrastructure (roads, rail, bridges), where alignment and linear positioning add another layer on top of the entities above."] },
      { type: 'tool', id: 'viewer', why: 'Open the export and check where it lands before you send it.' },
    ],
  },

  // ── Post 17 — Revit ↔ Archicad round-trip ────────────────────────────────────

  {
    slug: 'revit-archicad-ifc-roundtrip',
    title: 'Revit ↔ Archicad via IFC: The Round-Trip Problems Nobody Warns You About',
    excerpt: "You link an Archicad IFC into Revit and find duplicate geometry floating hundreds of feet in the air — even though the same file looks perfect in the cloud viewer. Cross-tool IFC exchange has failure modes that only show up between vendors. Here's what breaks and how to work around it.",
    seoTitle: 'Revit ↔ Archicad via IFC: The Round-Trip Problems',
    seoDescription: 'An Archicad IFC linked into Revit shows duplicate geometry floating in the air, though the same file looks perfect elsewhere. What breaks between vendors.',
    date: '2026-06-03',
    readTimeMin: 8,
    category: 'Export fixes',
    categorySlug: 'export-fixes',
    author: 'IFC Viewer Team',
    content: [
      { type: 'p', text: "IFC is supposed to make tool choice irrelevant — the architect uses Archicad, the engineer uses Revit, and the open format bridges them. In practice, the Revit ↔ Archicad exchange has failure modes that only appear when you cross vendors, and they cause real coordination headaches because the file looks fine right up until it doesn't." },
      { type: 'pull-quote', text: "Random duplicates of geometry, suspended hundreds of feet in the air — even though the IFC displays correctly in the online viewer.", cite: 'Autodesk Community — Revit & Archicad interoperability' },
      { type: 'h2', text: 'The Symptom: It Looks Fine in One Tool, Broken in Another' },
      { type: 'p', text: "The most reported failure: an Archicad IFC links into Revit with phantom duplicate geometry, sometimes displaced far from the model — yet the exact same file renders perfectly in a cloud viewer. This is the key diagnostic clue. When a file is correct in one tool and broken in another, the file is usually fine; the importer is interpreting it differently." },
      { type: 'callout', variant: 'tip', text: "Always sanity-check a cross-tool IFC in a neutral viewer first. If it's correct there but broken in Revit's link, the problem is Revit's IFC import interpretation, not the Archicad export — which changes how you fix it." },
      { type: 'h2', text: 'What Actually Goes Wrong' },
      { type: 'ul', items: [
        "Import interpretation differences: each vendor's importer rebuilds geometry from the IFC representation its own way. Representations that are valid but unusual (certain swept solids, mapped items) can be doubled or misplaced by a different tool's importer.",
        "Open vs Link: opening an Archicad IFC in Revit forces a conversion to native elements that mangles complex geometry. Linking uses the reference framework and stays clean — link, don't open.",
        "Source matters: the same IFC linked from a desktop folder versus from a cloud/CDE folder can produce different results, because the resolver path differs.",
        "GlobalId and mapping mismatches: Archicad and Revit don't always agree on how source elements map to IFC classes, which surfaces as type or identity drift across the round trip.",
      ]},
      { type: 'related', to: 'ifc-properties-missing-after-export', section: 'Cause 3: Custom Pset Mapping File Problems', why: 'Property mapping is where most round-trip data gets lost.' },
      { type: 'h2', text: 'How to Make the Exchange Reliable' },
      { type: 'ol', items: [
        'Agree the IFC schema and MVD up front (IFC4 Reference View is a good cross-tool default).',
        'On the Archicad side, enable stable GlobalIDs and a clean translator preset matched to the receiving tool.',
        'On the Revit side, link the IFC — never open/import it for coordination.',
        'Validate the IFC in a neutral viewer before linking, so you know whether a fault is in the file or the importer.',
        'If duplicates appear only in Revit, try linking from a local copy and check the import settings rather than blaming the export.',
      ]},
      {
        type: 'ifc-demo',
        modelId: 'duplex-architecture',
        title: 'Use a neutral viewer as the referee',
        description: "Open the cross-tool IFC here first. If it's clean in this viewer but broken after linking into Revit, you've isolated the problem to the importer — not the file.",
        schema: 'IFC2x3',
        size: '2.4 MB',
      },
      { type: 'p', text: ["Cross-tool exchange is one slice of overall model quality — for the complete pre-delivery framework see ", { text: 'The Complete Guide to IFC Quality', to: 'ifc-quality-guide' }, ', and for stable identities across the round trip see ', { text: 'Why IFC GUIDs Change on Every Export', to: 'ifc-guids-changing-every-export' }, '.'] },
      { type: 'tool', id: 'validator', why: 'Check each exchanged file with the same rules on both sides of the round trip.' },
    ],
  },

  // ── Post 18 — Comparison: free online IFC viewers ────────────────────────────

  {
    slug: 'free-online-ifc-viewers-compared',
    title: 'Free Online IFC Viewers Compared (2026): Privacy, Size Limits & Features',
    excerpt: "There are a dozen free browser-based IFC viewers now, and they make very different trade-offs — some upload your file to a server, some cap out at 10 MB, some have no validation at all. Here's an honest comparison to help you pick the right one for the job.",
    seoTitle: 'Free Online IFC Viewers Compared (2026): Privacy & Limits',
    seoDescription: 'A dozen free browser IFC viewers, with very different trade-offs: some upload your file, some cap at 10 MB, some never validate. An honest comparison.',
    date: '2026-06-03',
    readTimeMin: 8,
    category: 'Tools & comparisons',
    categorySlug: 'tools',
    author: 'IFC Viewer Team',
    content: [
      { type: 'p', text: "Free online IFC viewers have multiplied — you no longer need a £5,000 workstation to open an IFC. But 'free browser viewer' covers tools that work in fundamentally different ways, and the differences matter when the file is confidential, large, or needs checking rather than just looking at. This is a practical comparison of what to weigh up, not a leaderboard." },
      { type: 'h2', text: 'The Four Things That Actually Differ' },
      {
        type: 'feature-grid',
        items: [
          { icon: '🔒', title: 'Upload vs local', body: "The biggest divide. Some viewers send your file to a server to process it; others parse it entirely in your browser. For confidential project data, server upload is often a hard no." },
          { icon: '📏', title: 'File size limit', body: "Free tiers range from ~10 MB to ~500 MB or more. Many viewers that feel snappy on a demo choke on a real federated model." },
          { icon: '🩺', title: 'Validation', body: "Most viewers only display geometry. A few also check the model — duplicate GUIDs, spatial hierarchy, a quality score. This is the difference between looking and knowing." },
          { icon: '🔑', title: 'Account & storage', body: "Some require sign-up and store your models in the cloud (with quotas); others need no account and keep nothing." },
        ],
      },
      { type: 'h2', text: 'The Landscape in 2026' },
      { type: 'ul', items: [
        "Privacy-first, local viewers: parse the IFC client-side via WebAssembly, no upload, no account. Best for confidential files. (This viewer is in this category.)",
        "Upload-based cloud viewers: process server-side, often with collaboration features and cloud storage, usually behind a sign-up and a free-tier quota.",
        "Lightweight 'quick look' tools: open a small IFC fast with pan/zoom, but cap file size low and offer no property inspection or validation.",
        "LCA / platform viewers: an IFC viewer bolted onto a larger product (e.g. carbon or estimating tools), generous on size but tied to that platform's workflow.",
      ]},
      { type: 'h2', text: 'How to Choose for the Job in Front of You' },
      {
        type: 'comparison',
        left: {
          label: 'Pick a private, local viewer when…',
          color: 'accent',
          items: [
            "The file is confidential and can't be uploaded",
            'You need to validate, not just look',
            'You want a Health Score / quality report',
            'You need to check the model against an IDS / BEP requirement',
            'The model is large and you want convert-once caching',
            "You don't want to create an account",
          ],
        },
        right: {
          label: 'A cloud / platform viewer may fit when…',
          color: 'muted',
          items: [
            'You need persistent cloud storage of models',
            'You want built-in multi-user collaboration',
            'The viewer is part of a platform you already use',
            'Sharing a hosted link with non-technical reviewers matters',
            'File confidentiality is not a constraint',
          ],
        },
      },
      { type: 'related', to: 'best-free-ifc-viewer', section: 'Decision Matrix: Matching the Tool to Your Workflow', why: 'A situation-by-situation matrix across ten viewers, desktop tools included.' },
      { type: 'h2', text: "Where This Viewer Fits" },
      { type: 'p', text: "This one is deliberately in the private/local camp: it parses IFC in your browser via WebAssembly (zero bytes uploaded, no account), handles files up to ~500 MB with convert-once caching, and — the part most free viewers skip — runs 45 validation rules and returns a Health Score. It goes further than most: drop a buildingSMART .ids file to check the model against contractual delivery requirements (all six IDS 1.0 facets, validated against the official test cases), coordinate issues with full BCF 2.1 / 3.0 import and export, and place a georeferenced model on a real-world 3D map (street, satellite or terrain) — all client-side, no API key, nothing uploaded. So it's not just 'can I see it', it's 'is it any good, does it meet the spec, and where does it sit'." },
      {
        type: 'ifc-demo',
        modelId: 'duplex-architecture',
        title: 'Try the local + validation approach',
        description: "Open the buildingSMART duplex with no upload and no account, and see the Health Score appear automatically. Then drop in a file of your own to compare.",
        schema: 'IFC2x3',
        size: '2.4 MB',
      },
      { type: 'callout', variant: 'tip', text: "Quick decision rule: if the file is confidential or you need to check its quality, choose a local viewer with validation. If you need cloud storage and collaboration and confidentiality isn't a concern, a platform viewer makes sense. Match the tool to the constraint, not the brand." },
      { type: 'p', text: ["Once you've picked a viewer, the next question is usually whether the model is actually deliverable — for that, see ", { text: 'How to Validate an IFC File Before You Send It', to: 'how-to-validate-ifc-file' }, ' and ', { text: 'The Complete Guide to IFC Quality', to: 'ifc-quality-guide' }, '.'] },
      { type: 'tool', id: 'viewer' },
    ],
  },

  // ── Post 19 — Reduce IFC file size ───────────────────────────────────────────

  {
    slug: 'reduce-ifc-file-size',
    title: 'How to Reduce IFC File Size (Without Breaking the Model)',
    excerpt: 'Zip it first: our four test files came out 80 to 85% smaller and nothing was lost. After that, every method takes something out of the model. What to cut, what it costs, and how to see where the bytes of your file are.',
    seoDescription: 'Zip the IFC as .ifczip first: four test files came out 80 to 85% smaller with nothing lost. Then what else you can cut, and what each cut costs.',
    date: '2026-06-03',
    readTimeMin: 6,
    category: 'Export fixes',
    categorySlug: 'export-fixes',
    author: 'IFC Viewer Team',
    references: [
      {
        id: 'bs-formats',
        title: 'IFC Formats',
        source: 'buildingSMART International',
        url: 'https://technical.buildingsmart.org/standards/ifc/ifc-formats/',
        note: 'The list of official IFC file formats, .ifcZIP included.',
      },
      {
        id: 'ms-zip',
        title: 'Zip and unzip files',
        source: 'Microsoft Support',
        url: 'https://support.microsoft.com/en-us/windows/experience/storage-filemanagement/zip-and-unzip-files',
        note: 'How to make a ZIP in Windows.',
      },
      {
        id: 'apple-zip',
        title: 'Zip and unzip files and folders on Mac',
        source: 'Apple Support',
        url: 'https://support.apple.com/guide/mac-help/zip-and-unzip-files-and-folders-on-mac-mchlp2528/mac',
        note: 'How to make a ZIP on a Mac.',
      },
      {
        id: 'revit-ifc',
        title: 'IFC Export Setup Options',
        source: 'Autodesk · Revit 2026 Help',
        url: 'https://help.autodesk.com/cloudhelp/2026/ENU/Revit-DocumentPresent/files/GUID-E029E3AD-1639-4446-A935-C9796BC34C95.htm',
        note: 'File type, level of detail, property sets and 2D elements in the export.',
      },
      {
        id: 'tessellated',
        title: 'IfcTessellatedFaceSet',
        source: 'buildingSMART International · IFC 4.3 documentation',
        url: 'https://standards.buildingsmart.org/IFC/DEV/IFC4_3/HTML/lexical/IfcTessellatedFaceSet.html',
        note: 'The compact mesh IFC4 added.',
      },
    ],
    faqs: [
      {
        q: 'Does an .ifczip lose any data?',
        a: 'No. It is a ZIP: the IFC that comes out is the one that went in. We unpacked our four test files and compared them byte for byte.',
      },
      {
        q: 'Does a zipped IFC open faster?',
        a: 'No. It downloads faster, but the viewer has to unpack it and then read the same model. If a file is too heavy to open, zipping it will not help.',
      },
      {
        q: 'How much smaller can an IFC get without losing data?',
        a: 'Our four files, from 0.24 to 13.51 MB, came out 80 to 85% smaller with a normal ZIP. Yours may differ, but trying takes a minute.',
      },
    ],
    dateModified: '2026-12-24',
    content: [
      { type: 'p', text: 'Zip it as .ifczip first. The four files below came out 80 to 85% smaller, and once unpacked they were identical, byte for byte. A zipped file is quicker to send and to store. It is not lighter to open: the viewer still has to unpack it and read the whole model.' },
      { type: 'p', text: 'If the model itself is too heavy, something has to come out of it. This guide keeps the two apart: first what loses nothing, then what changes the file and what you give up each time.' },
      {
        type: 'table',
        headers: ['File', 'IFC', 'As .ifczip', 'Smaller by'],
        rows: [
          ['Hotel tower, architecture', '5.23 MB', '1.04 MB', '80.2%'],
          ['Apartment building', '13.51 MB', '2.76 MB', '79.6%'],
          ['FZK house', '2.53 MB', '0.50 MB', '80.3%'],
          ['Steel hall', '0.24 MB', '0.04 MB', '85.1%'],
        ],
        caption: 'Measured on 24 December 2026 with standard ZIP compression. You can open three of these models from our examples page; the script is scripts/blog/measure-ifc-size.mjs in our public repository.',
      },
      { type: "p", text: ["Before you cut anything, run the file through the ", { text: "free IFC validator", href: "https://www.ifcvieweronline.eu/ifc-validator/" }, ": it flags a file that is unusually heavy for its number of elements, and the check does not upload the file."] },
      { type: 'h2', text: 'Start Safe: Lossless Methods' },
      {
        type: 'p',
        text: [
          'An .ifczip is an ordinary ZIP with one IFC inside and a different extension. It is one of the file formats buildingSMART lists for IFC ',
          { cite: 'bs-formats' },
          '. An IFC is plain text that repeats the same words thousands of times, which is why it shrinks so much. GUIDs, properties and geometry stay exactly as they were. These are the steps from Microsoft ',
          { cite: 'ms-zip' },
          ' and Apple ',
          { cite: 'apple-zip' },
          ':',
        ],
      },
      {
        type: 'ol',
        items: [
          'Windows: right-click the .ifc and choose Show more options > Send to > Compressed (zipped) folder.',
          'Mac: Control-click the .ifc in the Finder and choose Compress.',
          'Change the end of the name from .zip to .ifczip. If you cannot see the extension, turn on file name extensions first.',
          'From Revit you can skip those steps: in the IFC export setup, set the file type to Zipped IFC.',
        ],
      },
      {
        type: 'callout',
        variant: 'tip',
        text: 'Our viewer opens .ifczip and plain .zip files directly. If the program of the person who receives it does not, they only have to unzip it and they have your original IFC.',
      },
      { type: 'h2', text: 'Then cut: find out what is heavy first' },
      { type: 'p', text: 'There is no single thing that makes an IFC big. We counted the bytes of the same four files by what each line describes. In three of them most of the file is geometry, so removing properties would hardly show. In the steel hall it is the other way round: the shapes are simple profiles and the properties take up more than half.' },
      {
        type: 'image',
        src: 'blog/images/ifc-file-size-by-content.jpg',
        alt: 'Bar chart of four IFC files split into geometry, properties and everything else: geometry is 82, 81 and 67% in three of them and 27% in the steel hall',
        caption: 'Share of the bytes in each file. Geometry counts shapes, points and positions; properties count property sets and quantities.',
        width: 1600,
        height: 900,
        localized: true,
        srcSet: [{ src: 'blog/images/ifc-file-size-by-content-800.webp', width: 800 }, { src: 'blog/images/ifc-file-size-by-content.webp', width: 1600 }],
        sizes: '(max-width: 860px) 100vw, 820px',
        credit: 'IFC Viewer Online · IFC: Fischer et al., TU Wien (CC BY 4.0); KIT',
      },
      {
        type: 'table',
        headers: ['What is heavy', 'What you can do', 'What you lose'],
        rows: [
          ['Curved or very detailed shapes', 'Export with a lower level of detail', 'Curves become coarser; small parts may lose their shape'],
          ['Property sets nobody asked for', 'Export only the sets in the requirements', 'Every other property, for everyone who gets the file'],
          ['2D notes and filled regions', 'Leave 2D elements out of the export', 'The annotations'],
          [
            'Elements the receiver does not need',
            'Export one discipline, or only what a prepared view shows',
            'Those elements; agree on it before you send the file',
          ],
        ],
        caption: 'All of these change the model. Keep the full file, and send the reduced one as a copy.',
      },
      {
        type: 'p',
        text: [
          'In Revit these are options of the same IFC export setup: level of detail, property sets, 2D plan view elements and only the elements visible in the view ',
          { cite: 'revit-ifc' },
          '. Other programs have their own names for them.',
        ],
      },
      { type: 'h2', text: 'Does IFC4 make the file smaller?' },
      {
        type: 'p',
        text: [
          'Sometimes. IFC4 added a compact way to write meshes: one list of points, and faces that refer to it by number ',
          { cite: 'tessellated' },
          '. IFC2x3 has to write such a shape face by face. A model full of meshed objects can gain from that; a model of simple walls and slabs, much less. We wrote one flower planter of 1,516 triangles both ways: 183 KB in IFC2x3 and 89 KB in IFC4. That file is all mesh, and we have not measured a whole building. It is a new export, not a compression, and the receiver has to accept IFC4: see ',
          { text: 'IFC2x3 vs IFC4', to: 'ifc2x3-vs-ifc4' },
          '.',
        ],
      },
      { type: 'callout', variant: 'warning', text: "Avoid 'optimisers' that strip GlobalIds, property sets, or the spatial hierarchy to hit a size target. A 50 MB file that's lost its GUIDs and Psets is worthless for coordination and FM — you've made it small and useless. Always re-validate after any lossy step." },
      { type: 'h2', text: 'Verify After Shrinking' },
      { type: 'p', text: "Whatever you remove, confirm the slimmed file is still sound: open it, check the spatial hierarchy survived, the required properties are present, and the Health Score is still where it needs to be. Reducing size should never reduce deliverability." },
      {
        type: 'ifc-demo',
        modelId: 'duplex-architecture',
        title: 'Check a slimmed model is still healthy',
        description: "Open your reduced IFC and confirm the hierarchy, properties, and Health Score survived the trim — before you send it on.",
        schema: 'IFC2x3',
        size: '2.4 MB',
      },
      { type: 'p', text: ["If the goal is simply to view a huge model rather than deliver a smaller one, the file size may not be the real problem — see ", { text: 'Why Large IFC Files Crash Your Browser', to: 'large-ifc-file-browser-crash' }, " for the viewer-side fixes."] },
      { type: 'related', to: 'large-ifc-file-browser-crash', section: 'Why Large IFC Files Crash the Browser', why: 'What actually makes a large file fail to open, so you know which reductions matter.' },
      { type: 'tool', id: 'validator', why: 'Re-run the checks on the smaller file: shrinking must not cost GUIDs, properties or hierarchy.' },
    ],
  },

  // ── Post 20 — Dev: read property sets in Python ──────────────────────────────

  {
    slug: 'read-ifc-property-sets-python',
    title: 'Read IFC Property Sets in Python with IfcOpenShell',
    excerpt: "You need to pull property data out of an IFC — quantities, classifications, custom Psets — and into a spreadsheet, a database, or a QA check. IfcOpenShell makes it a few lines of Python. Here's the practical cookbook, including the get_psets shortcut everyone wishes they'd found first.",
    seoDescription: 'Pull quantities, classifications and custom Psets out of an IFC with IfcOpenShell — a practical Python cookbook, including the get_psets shortcut.',
    date: '2026-06-03',
    readTimeMin: 8,
    category: 'Tools & comparisons',
    categorySlug: 'tools',
    author: 'IFC Viewer Team',
    content: [
      { type: 'p', text: "Sooner or later every BIM-adjacent developer needs to get data out of an IFC: element quantities for a takeoff, classifications for a register, custom property sets for a QA rule. IfcOpenShell is the open-source library that makes this tractable in Python. This is the practical path — the manual way to understand it, and the one-line shortcut for when you just need the data." },
      { type: 'h2', text: 'Open the File and Find Elements' },
      {
        type: 'code',
        lang: 'python',
        text: `import ifcopenshell

model = ifcopenshell.open("model.ifc")

# All walls in the file
walls = model.by_type("IfcWall")
print(f"{len(walls)} walls")

# A single element by its GlobalId
el = model.by_guid("3LYa_FRDj3zhLfyYoQv6Jr")`,
      },
      { type: 'h2', text: 'The Manual Way (Understand the Structure)' },
      { type: 'p', text: "Property sets aren't stored on the element directly — they hang off it through a relationship. An element's IsDefinedBy holds IfcRelDefinesByProperties relations, each pointing to a property set (the RelatingPropertyDefinition). Inside the set, HasProperties lists the individual properties, most of which are IfcPropertySingleValue with a Name and a NominalValue." },
      {
        type: 'code',
        lang: 'python',
        text: `wall = walls[0]

for rel in wall.IsDefinedBy:
    if rel.is_a("IfcRelDefinesByProperties"):
        pset = rel.RelatingPropertyDefinition
        if pset.is_a("IfcPropertySet"):
            print(pset.Name)  # e.g. "Pset_WallCommon"
            for prop in pset.HasProperties:
                if prop.is_a("IfcPropertySingleValue") and prop.NominalValue:
                    print(f"  {prop.Name} = {prop.NominalValue.wrappedValue}")`,
      },
      { type: 'callout', variant: 'info', text: "NominalValue is itself a typed wrapper (IfcText, IfcReal, IfcBoolean…). The actual value is in .wrappedValue. Forgetting this is the single most common stumbling block when people first traverse Psets by hand." },
      { type: 'h2', text: 'The Shortcut: get_psets()' },
      { type: 'p', text: "The manual traversal is worth understanding once, but for real work use the utility: ifcopenshell.util.element.get_psets() returns every property set on an element as a plain dictionary — Pset names as keys, property dicts as values. It's far less error-prone than walking the relationships yourself." },
      {
        type: 'code',
        lang: 'python',
        text: `import ifcopenshell.util.element as ue

psets = ue.get_psets(wall)
# {'Pset_WallCommon': {'IsExternal': True, 'FireRating': 'REI 60', 'id': 1234}, ...}

fire_rating = psets.get("Pset_WallCommon", {}).get("FireRating")

# Quantities only (areas, volumes, lengths)
qtos = ue.get_psets(wall, qtos_only=True)`,
      },
      { type: 'callout', variant: 'warning', text: "get_psets() expects a single element, not a list. Pass one element at a time — iterate your elements and call it per element. Passing a list is the most common error people hit with it." },
      { type: 'h2', text: 'Export Every Element to a Table' },
      {
        type: 'code',
        lang: 'python',
        text: `import csv
import ifcopenshell.util.element as ue

with open("elements.csv", "w", newline="") as f:
    writer = csv.writer(f)
    writer.writerow(["GlobalId", "Class", "Name", "Pset", "Property", "Value"])
    for el in model.by_type("IfcBuildingElement"):
        for pset_name, props in ue.get_psets(el).items():
            for key, value in props.items():
                if key == "id":
                    continue
                writer.writerow([el.GlobalId, el.is_a(), el.Name, pset_name, key, value])`,
      },
      { type: 'h2', text: 'Where Reading Stops and Viewing Begins' },
      { type: 'p', text: "Python is ideal for batch extraction and automated QA in a pipeline. But when you want to eyeball the property sets on a specific element — or hand the file to someone who doesn't write code — a viewer that shows Psets per element on click is the faster path. The two complement each other: script the bulk checks, inspect the edge cases visually." },
      {
        type: 'ifc-demo',
        modelId: 'duplex-architecture',
        title: 'Inspect Psets visually',
        description: "Open the duplex and click any element to see its full property sets — the same data get_psets() returns, without writing any code.",
        schema: 'IFC2x3',
        size: '2.4 MB',
      },
      { type: 'related', to: 'view-ifc-web-threejs-fragments', section: 'The Production Pattern: Convert Once, Load Many', why: 'The next step for developers: rendering IFC in a web app without re-parsing it on every load.' },
      { type: 'tool', id: 'sdk' },
    ],
  },

  // ── Post 21 — Dev: view IFC in the browser (web-ifc / Fragments) ─────────────

  {
    slug: 'view-ifc-web-threejs-fragments',
    title: 'How to View IFC in the Browser with three.js, web-ifc & Fragments',
    excerpt: "Loading an IFC into a three.js scene sounds simple until the first 200 MB model freezes the tab for two minutes. The trick the libraries teach is: don't parse IFC at runtime. Here's how web-ifc, Fragments, and a convert-once pipeline actually fit together.",
    seoTitle: 'View IFC in the Browser with three.js and web-ifc',
    seoDescription: 'Loading an IFC into three.js is simple until a 200 MB model freezes the tab. The trick: do not parse IFC at runtime. How the pieces fit together.',
    date: '2026-06-03',
    readTimeMin: 9,
    category: 'Tools & comparisons',
    categorySlug: 'tools',
    author: 'IFC Viewer Team',
    content: [
      { type: 'p', text: "Rendering IFC on the web is a solved problem — but only if you follow the pattern the libraries are built around. Developers who try the naive approach (load the .ifc, parse it, build meshes, every time) hit a wall on the first real model: the tab freezes for a minute or more while WebAssembly chews through the file. The fix isn't a faster parser; it's parsing once and never again." },
      { type: "p", text: [{ text: "IFC Viewer Online", href: "https://www.ifcvieweronline.eu/" }, " is built on web-ifc, Fragments and three.js: open a model there to see what this stack does with a real file before you write your own."] },
      { type: 'h2', text: 'The Stack' },
      {
        type: 'feature-grid',
        items: [
          { icon: '🧩', title: 'web-ifc', body: "The WebAssembly core (from That Open) that reads and writes IFC at near-native speed in the browser or Node. The foundation everything else sits on." },
          { icon: '🔷', title: 'Fragments', body: "That Open's optimized geometry format. You convert IFC → Fragments once; loading the .frag afterward is dramatically faster than re-parsing the IFC." },
          { icon: '🎬', title: 'three.js', body: "The WebGL renderer that draws the scene. Fragments produce three.js-compatible geometry you add to a scene, camera, and controls like any other meshes." },
        ],
      },
      { type: 'h2', text: 'The Naive Approach (and Why It Hurts)' },
      {
        type: 'code',
        lang: 'javascript',
        text: `import * as WebIFC from "web-ifc";

const api = new WebIFC.IfcAPI();
await api.Init();

// Parsing the raw IFC at runtime — fine for tiny files, painful for real ones
const data = new Uint8Array(await file.arrayBuffer());
const modelID = api.OpenModel(data);
// ...extract geometry, build meshes... (slow, blocks the main thread)`,
      },
      { type: 'callout', variant: 'warning', text: "Runtime IFC parsing is too slow for production. As the That Open docs put it: parse and convert to Fragments once, save the result, and load that on every subsequent session. Don't re-parse the IFC on every page load." },
      { type: 'h2', text: 'The Production Pattern: Convert Once, Load Many' },
      { type: 'ol', items: [
        'Convert the IFC to Fragments a single time (on upload, in a worker, or in a build step).',
        'Persist the .frag output — in cache, OPFS, or object storage.',
        'On every load after that, fetch the Fragments and render — no IFC parsing involved.',
        'Run the heavy work in a Web Worker so the main thread stays responsive.',
      ]},
      {
        type: 'code',
        lang: 'javascript',
        text: `import * as OBC from "@thatopen/components";

const components = new OBC.Components();
const fragments = components.get(OBC.FragmentsManager);
const ifcLoader = components.get(OBC.IfcLoader);
await ifcLoader.setup();

// First time only: IFC → Fragments
const model = await ifcLoader.load(ifcBytes);

// Serialize once, reuse forever
const frag = fragments.export(model.group);
await saveToCache(frag);          // OPFS / IndexedDB / server

// Subsequent loads: skip IFC entirely
const cached = await loadFromCache();
fragments.load(cached);            // fast`,
      },
      { type: 'h2', text: 'Common Pitfalls' },
      { type: 'ul', items: [
        "\"memory access out of bounds\": the web-ifc WASM ran out of memory on a big file — convert in a worker, increase available memory, or process in chunks.",
        "Geometry far from the origin jitters: models authored at true geographic coordinates lose floating-point precision; rebase to a local origin. (See 'IFC Coordinates Are Wrong'.)",
        "No server-side rendering: web-ifc runs in the browser/Node, not as a no-JS SSR step — plan for client-side or a build-time conversion, not request-time SSR.",
        "Loading optimization: tile and cull large models so you only draw what's near the camera. (See 'Why Large IFC Files Crash Your Browser'.)",
      ]},
      { type: 'related', to: 'large-ifc-file-browser-crash', section: 'The Strategies That Actually Help', why: 'Memory and parsing strategies for the large files that break naive viewers.' },
      { type: 'h2', text: "Or Don't Build It" },
      { type: 'p', text: "This is exactly the pipeline this viewer runs: web-ifc for parsing, a Fragments-style convert-once step, OPFS caching so repeat loads are ~10× faster, and validation on top. If your goal is to view and check IFCs rather than to build a viewer, you can skip the engineering and just open the file." },
      {
        type: 'ifc-demo',
        modelId: 'ifc4-revit-arc',
        title: 'See the pipeline in action',
        description: "A production-size IFC4 model loaded with exactly this convert-once, cached pipeline. Open it, then reload — the second load is near-instant.",
        schema: 'IFC4',
        size: '14 MB',
      },
      { type: 'h2', text: 'Embed It in Your Own Page' },
      { type: 'p', text: "If you host your IFC somewhere public (a CORS-enabled bucket, a raw repo link, or your CDE), you can drop this exact viewer into a blog post, docs page, or CDE panel with a single iframe — no build step. Paste a URL below, tweak the layout, and copy the snippet. The model is fetched in the visitor's browser, so nothing is uploaded to us." },
      {
        type: 'embed-configurator',
        title: 'Build your IFC embed',
        description: 'Paste a public IFC URL, choose a layout, and copy the iframe. Live preview updates as you go.',
      },
      { type: 'tool', id: 'sdk' },
    ],
  },

  // ── B2B Post 1 — NDA / Confidential projects ──────────────────────────────

  {
    slug: 'ifc-viewer-confidential-nda-projects',
    title: 'Can You Use an Online IFC Viewer with Confidential Project Data?',
    excerpt: "The NDA in your project contract doesn't care which software you use. Before opening a sensitive IFC in any online tool, here's the technical test that tells you — in 30 seconds — whether your data stays on your machine.",
    seoTitle: 'Online IFC Viewer with Confidential Project Data?',
    seoDescription: 'Your NDA does not care which software you use. The technical test that tells you, in 30 seconds, whether a sensitive IFC stays on your machine.',
    date: '2026-06-04',
    readTimeMin: 7,
    category: 'Privacy & security',
    categorySlug: 'privacy',
    author: 'IFC Viewer Team',
    featured: false,
    content: [
      {
        type: 'stat-row',
        stats: [
          { value: 0, suffix: ' bytes', label: 'of your IFC file uploaded to open it' },
          { value: 100, suffix: '%', label: 'processed in your browser' },
          { value: 0, suffix: '', label: 'server connections needed to open the model' },
          { value: 30, suffix: 's', label: 'to verify it with DevTools' },
        ],
      },
      { type: 'p', text: "The question every BIM coordinator asks before opening a confidential file in an unfamiliar online tool: does this thing upload my model somewhere? If the answer is yes — and for most cloud-based BIM viewers, it is — then your NDA, your client confidentiality obligations, and your firm's data policy all have something to say about it." },
      { type: 'p', text: "This post gives you the technical answer for IFC Viewer Online, plus a 30-second DevTools test you can run yourself to verify it independently." },
      { type: 'h2', text: "The Core Question: Does 'Client-Side' Actually Mean Client-Side?" },
      { type: 'p', text: "Browser-based tools split into two categories. The first uploads your file to a vendor server, runs the processing there, and streams results back to your screen. The second does everything inside your own browser tab — the WebAssembly runtime executes on your own hardware, accessing only your own RAM and local storage." },
      { type: 'p', text: "IFC Viewer Online belongs to the second category. Your file is parsed by web-ifc — an open-source IFC parser compiled to WebAssembly — running directly in your browser process. The parsed geometry lives in your browser's memory and OPFS (Origin Private File System), a sandboxed local area no other site or server can touch. Opening and checking a model transmits none of it, and the file is not uploaded unless you choose to send or convert it." },
      { type: 'callout', variant: 'tip', text: 'Verify it yourself: open Chrome DevTools (F12) → Network tab → filter by XHR/Fetch. Drag your IFC into the viewer. You will see PostHog analytics events (no model content) and font/asset loading on first visit — and zero requests carrying IFC data.' },
      { type: 'h2', text: 'What Stays on Your Device When You Open a File' },
      { type: 'ul', items: [
        'The IFC file binary — not a single byte transmitted',
        'Model geometry, coordinates, and spatial structure',
        'All IfcPropertySets and element properties',
        'Element names, descriptions, and GlobalIds',
        'Parsed geometry cached to OPFS — local, sandboxed, invisible to any server',
        'Edits (GUID fixes, property changes) until you explicitly export the corrected file',
      ]},
      { type: 'h2', text: "What Does Go Outside Your Browser (and Why It's Safe)" },
      { type: 'ul', items: [
        'Anonymous analytics events via PostHog: "file opened", "validation ran", "export clicked". No model content, no filenames, no property values — verifiable in DevTools.',
        'Your email address — only if you voluntarily submit the footer subscription form.',
        'A validation issue summary — only if you click Share Report. The URL encodes Health Score and issue list, not model geometry. You control when and whether to share.', 'The IFC file itself, only if you sign in and choose to send it or convert it on our server. Anyone with the resulting link can download it, so do not use this if your NDA forbids it.',
      ]},
      { type: 'related', to: 'gdpr-bim-ifc-data-guide', section: 'When Is an IFC File Personal Data?', why: 'The legal side of the same question: when a model counts as personal data under GDPR.' },
      { type: 'h2', text: 'Three NDA Scenarios — What the Rules Say' },
      { type: 'h3', text: "Scenario 1: You're reviewing a client's model under NDA" },
      { type: 'p', text: "You've received an IFC from a client under NDA. You want to run a health check before a coordination meeting. Because the model is processed entirely in your browser, there is no data transfer event that would implicate the NDA. The model is not uploaded for the check: you're using your browser as a local analysis environment, not a cloud service." },
      { type: 'h3', text: "Scenario 2: You're a subcontractor validating before CDE submission" },
      { type: 'p', text: "You're preparing to upload an IFC to a project CDE. Before submission, you validate it locally. No upload, no server, no issue. The CDE upload happens from your authoring tool to the CDE platform. The validator is a local step that precedes it." },
      { type: 'h3', text: 'Scenario 3: You want to share the validation report with your team' },
      { type: 'p', text: "The Share Report feature encodes the issue list (rule violations, counts, model name) into a URL rendered by a Cloudflare Worker. This is opt-in — you choose when to share. The URL contains issue summaries, not model geometry. If your NDA covers issue summaries, skip Share Report and export a PDF screenshot instead." },
      {
        type: 'comparison',
        left: {
          label: 'IFC Viewer Online',
          color: 'accent',
          items: [
            'IFC processed 100% in browser (WebAssembly)',
            'No model data transmitted to open or check a file',
            'No account, no login required',
            'No Data Processing Agreement needed to open or check a file',
            'Works offline once loaded',
            'Open-source — fully auditable on GitHub',
          ],
        },
        right: {
          label: 'Cloud-based BIM viewers',
          color: 'muted',
          items: [
            'Upload model to vendor servers for processing',
            'Model stored in vendor data centres',
            'Account required (identity tied to uploads)',
            'DPA required for GDPR Article 28 compliance',
            'Internet connection required every session',
            'Closed source — no audit possible',
          ],
        },
      },
      { type: 'h2', text: 'The 30-Second DevTools Verification' },
      { type: 'ol', items: [
        'Open Chrome or Edge. Navigate to the viewer.',
        'Press F12 → Network tab → filter by "XHR" or "Fetch".',
        'Drag your most sensitive IFC file into the viewer and wait for it to load.',
        'Inspect every request in the panel. You will see PostHog analytics events (no model content) — and nothing else.',
        'Clear the filter and check "WS" (WebSocket) — none will open for model data.',
      ]},
      { type: 'p', text: [
        'If you need a written record of this for a security review, the full ',
        { text: 'Privacy Policy', href: `${import.meta.env?.BASE_URL ?? '/'}privacy` },
        ' documents every data flow, and the MIT-licensed source code on GitHub is fully auditable.',
      ]},
      { type: 'pull-quote', text: "There is no service agreement to review with your client to open a model: the file is not uploaded unless you choose to.", cite: 'IFC Viewer Online FAQ' },
      { type: 'tool', id: 'validator', why: 'Try it with DevTools open: validate a model and watch that the file never leaves the browser.' },
    ],
  },

  // ── B2B Post 2 — GDPR + BIM ───────────────────────────────────────────────

  {
    slug: 'gdpr-bim-ifc-data-guide',
    title: 'GDPR and BIM Data: What Every Project Manager Needs to Know (2026)',
    excerpt: "IFC files can contain personal data under GDPR. Sharing a model with a subcontractor via a cloud tool creates data processing obligations with legal teeth. Here's what EU project teams need to understand before the next BIM delivery.",
    seoTitle: 'GDPR and BIM Data: What Project Managers Need to Know',
    seoDescription: 'IFC files can contain personal data under GDPR, and sharing a model via a cloud tool creates obligations with legal teeth. What EU teams need to know.',
    date: '2026-06-04',
    readTimeMin: 9,
    category: 'Privacy & security',
    categorySlug: 'privacy',
    author: 'IFC Viewer Team',
    featured: false,
    content: [
      { type: 'p', text: "GDPR is not just an IT department problem. It applies to any team that handles information about identifiable people — and on a construction project, that can mean BIM coordinators, project managers, and delivery teams." },
      { type: 'p', text: "This guide covers three things: when IFC data is actually personal data under GDPR, what happens legally when you use a cloud BIM tool to process it, and how to choose tools that remove the compliance overhead entirely." },
      { type: 'h2', text: 'When Is an IFC File Personal Data?' },
      { type: 'p', text: "GDPR Article 4 defines personal data as any information relating to an identified or identifiable natural person. Most IFC files don't contain personal data in the obvious sense — they describe buildings, not people. But edge cases are more common than teams realise:" },
      { type: 'ul', items: [
        "IfcSpace elements named after occupants ('Dr. Smith's Office', 'Johnson Suite') can constitute personal data if the name identifies a living natural person.",
        'IfcActor and IfcPerson entities — if your model includes responsible persons (project manager, BIM coordinator) with names and contact details, those are personal data.',
        'Photos embedded as IfcDocumentInformation — images of workers on-site included in design documentation.',
        'Access control data attached to security-relevant spaces — information about who is authorised to enter a specific room.',
      ]},
      { type: 'callout', variant: 'info', text: "For most commercial IFC deliveries — generic building models without named occupants or embedded personnel records — the model is not personal data and GDPR does not apply to the model content itself. But if your project includes any of the above, the rules change." },
      { type: 'h2', text: 'The Legal Structure: Controller, Processor, and Article 28' },
      { type: 'p', text: "When you use a cloud BIM tool that processes IFC files on its servers, two GDPR roles are created. You (or your organisation) are the data controller — you determine the purpose of processing. The tool vendor is a data processor — they act on your behalf. GDPR Article 28 requires a written Data Processing Agreement (DPA) between you and every processor before you share personal data with them." },
      { type: 'p', text: "In practice: if your project IFC contains personal data (IfcPerson entries, named spaces, embedded photos) and you upload it to a cloud BIM viewer, you need a DPA with that vendor. Many small BIM tool vendors don't have DPAs readily available — meaning you're technically in breach of GDPR the moment you upload." },
      { type: 'callout', variant: 'warning', text: "If you're a contractor uploading a client's IFC to a cloud tool, you're processing the client's data on their behalf. Your client's legal team will expect confirmation that you've carried out GDPR due diligence on every tool in your workflow." },
      { type: 'h2', text: 'How Client-Side Processing Eliminates the Problem' },
      { type: 'p', text: "Tools that process IFC files entirely in the browser never receive the model data. If model data never reaches a server, there is no data processing event under GDPR for the model content — no controller-processor relationship, no DPA to negotiate, no data residency decision, no breach notification obligation." },
      { type: 'p', text: "This is the practical reason why browser-native processing matters for B2B projects: it removes an entire compliance category before the project even begins." },
      {
        type: 'feature-grid',
        items: [
          { icon: '✅', title: 'Local validation before CDE upload', body: 'Run a health check before uploading to the CDE. No third-party data processing — you stay the sole data controller throughout.' },
          { icon: '✅', title: 'Sharing a validation report', body: 'Share a report URL containing issue summaries only — no model geometry, no personal data from the IFC.' },
          { icon: '⚠️', title: 'Cloud BIM viewer', body: "Model uploaded to vendor servers. If it contains personal data, you need a DPA and a data residency decision before upload." },
          { icon: '⚠️', title: 'Coordination platform (ACC, BIM 360)', body: 'Autodesk provides a DPA as part of their Terms of Service — verify it covers your project data categories and storage region.' },
        ],
      },
      { type: 'tool', id: 'validator', why: 'Validation that runs entirely in the browser — no upload, so no processor to vet.' },
      { type: 'h2', text: 'Six Questions to Ask Any BIM Tool Vendor' },
      { type: 'ol', items: [
        'Is model data processed locally on the user\'s device, or uploaded to your servers?',
        'If uploaded: where are your servers located? (EU data residency matters for GDPR)',
        'Do you have a Data Processing Agreement (DPA) available for GDPR Article 28 compliance?',
        'What data do you retain after the user closes the session?',
        'Who are your sub-processors (infrastructure, analytics, storage)?',
        'Are you ISO 27001 or SOC 2 Type II certified?',
      ]},
      { type: 'related', to: 'bim-tool-it-security-checklist', section: '1. Where is project data stored?', why: 'The IT-security version of the vendor questions, with what a good answer looks like.' },
      { type: 'h2', text: 'IFC Viewer Online: GDPR at a Glance' },
      {
        type: 'feature-grid',
        items: [
          { icon: '🔒', title: 'No model upload', body: 'IFC files parsed by WebAssembly running in your browser. Nothing reaches our servers. No DPA required for model data.' },
          { icon: '📊', title: 'Cookieless analytics', body: 'Anonymous usage events via PostHog in memory-only mode — no tracking cookies set. Legal basis: legitimate interest.' },
          { icon: '📧', title: 'Email by consent only', body: 'Collected only with explicit opt-in. Processed via Resend. Unsubscribe at any time.' },
          { icon: '🔗', title: 'Shared reports are opt-in', body: 'Issue summaries only — no model geometry, no personal data from the IFC file. You decide when to share.' },
        ],
      },
      { type: 'pull-quote', text: "Browser-native processing removes an entire category of GDPR compliance obligation: there is no data controller-processor relationship to manage when the model never reaches a server." },
      { type: 'p', text: [
        'For formal vendor assessments, the full ',
        { text: 'Privacy Policy', href: `${import.meta.env?.BASE_URL ?? '/'}privacy` },
        ' documents every data flow in plain English, including the legal basis for each processing activity.',
      ]},
    ],
  },

  // ── B2B Post 3 — IT Security Checklist ────────────────────────────────────

  {
    slug: 'bim-tool-it-security-checklist',
    title: 'The BIM Tool IT Security Checklist: 10 Questions Your IT Department Will Ask',
    excerpt: "IT won't approve a new tool just because it's useful. They'll ask about data residency, encryption, GDPR, sub-processors, and source auditability. Here are the 10 standard questions — and exactly how IFC Viewer Online answers each one.",
    seoTitle: 'BIM Tool IT Security Checklist: 10 Questions IT Will Ask',
    seoDescription: 'IT will ask about data residency, encryption, GDPR, sub-processors and source auditability. The 10 standard questions, and how this tool answers each.',
    date: '2026-06-04',
    readTimeMin: 8,
    category: 'Privacy & security',
    categorySlug: 'privacy',
    author: 'IFC Viewer Team',
    featured: false,
    content: [
      { type: 'p', text: "BIM tools have to survive IT approval. In large AEC firms and public sector organisations, any browser-based tool that handles project data goes through a security review — sometimes a formal DPIA, sometimes an email thread with the IT security lead. Either way, you need documented answers before the conversation starts." },
      { type: 'p', text: "This is the plain-English security record for IFC Viewer Online. Send this page to your IT department directly, or use it as a baseline to evaluate any BIM tool you're considering." },
      {
        type: 'stat-row',
        stats: [
          { value: 10, suffix: '', label: 'security questions answered' },
          { value: 0, suffix: '', label: 'servers needed to open your model' },
          { value: 100, suffix: '%', label: 'open-source and auditable' },
          { value: 0, suffix: '', label: 'accounts needed to view or validate' },
        ],
      },
      { type: 'h2', text: '1. Where is project data stored?' },
      { type: 'p', text: "An IFC you open is not stored on any server. A file is stored on ours only if you sign in and choose to send or convert it. All parsing, 3D rendering, and validation run in your browser via WebAssembly. The only 'storage' is your browser's Origin Private File System (OPFS) — a sandboxed local area on your own device that no website or server can access. When you close the tab, the data stays on your machine." },
      { type: 'h2', text: '2. Does the tool transmit model data over the internet?' },
      { type: 'p', text: "Not to open, view or validate it. The IFC file is opened by browser File APIs and passed directly to the WebAssembly parser. No XHR or Fetch requests carry model data. Verify this in your browser's DevTools Network tab: filter for XHR/Fetch while loading a file and you will see zero outbound requests for model content." },
      { type: 'related', to: 'ifc-viewer-confidential-nda-projects', section: 'The 30-Second DevTools Verification', why: 'How to verify the answer yourself in 30 seconds instead of trusting the vendor.' },
      { type: 'h2', text: '3. What data does the tool collect?' },
      { type: 'ul', items: [
        "Anonymous usage events via PostHog: 'file opened', 'validation ran', 'export clicked'. No model content, no filenames, no property values.",
        'Email address — only if the user voluntarily submits the subscription form.',
        'Validation issue summary — only if the user explicitly clicks Share Report.',
      ]},
      { type: 'h2', text: '4. Is the tool GDPR compliant?' },
      { type: 'p', text: [
        "Yes. Opening or validating a model sends no model data to a server, so that use creates no data processing relationship under GDPR for model content. A file you choose to send or convert is processed on our server. Analytics run in cookieless (memory-only) mode — no tracking cookies set. Email collected only with explicit consent. Full ",
        { text: 'Privacy Policy', href: `${import.meta.env?.BASE_URL ?? '/'}privacy` },
        ' published and maintained.',
      ]},
      { type: 'h2', text: '5. Who are the sub-processors?' },
      { type: 'ul', items: [
        'PostHog — anonymous product analytics. Hosted in the European Union (Frankfurt, Germany).',
        'Resend — email delivery. Sends the email updates users subscribed to and the emails about files they send or convert.',
        'Cloudflare — hosts the site and serves its pages. Runs the shared-report function, processes issue summaries explicitly shared by the user, and stores the files a signed-in user chooses to upload, in Western Europe.',
        'Clerk — sign-in and accounts, where they are offered. Processes account details only if the user creates an account.',
      ]},
      { type: 'p', text: "None of these sub-processors receives an IFC you only open in the browser. Conversion of the files you choose to upload runs on a server we operate ourselves. Cloudflare, Clerk and Resend process some data in the United States; where that applies, transfers rely on safeguards such as Standard Contractual Clauses." },
      { type: 'h2', text: '6. What encryption is used?' },
      { type: 'p', text: "All communication uses TLS (HTTPS). Opening a model transmits no model data; a file you choose to upload travels over the same TLS connection. Local OPFS storage is managed by the browser and subject to the operating system's own disk encryption (BitLocker on Windows, FileVault on macOS)." },
      { type: 'h2', text: '7. Does the tool require user accounts or credentials?' },
      { type: 'p', text: "Not to view or validate a model: users open the viewer by URL with no login. An account is only needed for the optional features that use our server, such as sending a file or converting it." },
      { type: 'h2', text: '8. Can we use it on a public sector or defence project?' },
      { type: 'p', text: "For standard commercial confidentiality and NDA-governed projects, yes. Model data is not uploaded unless you choose to. For projects with classified data handling requirements (UK Official or above, ITAR/NIST-governed), assess whether the browser environment itself meets your classification baseline — as you would for any browser-based tool." },
      { type: 'h2', text: '9. Is the source code auditable?' },
      { type: 'p', text: "Yes. The full source code is MIT-licensed and publicly available at github.com/j03rul4nd/ifc-viewer-online. Your security team can review the codebase, confirm the absence of data exfiltration code, and fork it for internal deployment if required." },
      { type: 'h2', text: '10. What is the data retention policy?' },
      { type: 'ul', items: [
        'IFC model data: not received, so not retained, when you only open or validate a file. The Privacy Policy covers files you choose to upload.',
        'Analytics events: retained by PostHog per their standard data retention policy.',
        'Email addresses: until the user unsubscribes or requests deletion.',
        'Shared validation report links: expire after 90 days.',
        'Local OPFS cache: controlled by the user; cleared when browser storage is cleared.',
      ]},
      { type: 'callout', variant: 'tip', text: "Share this page with your IT department. The Privacy Policy at /privacy and the open-source code on GitHub provide all supporting documentation for a standard vendor security questionnaire or DPIA." },
      {
        type: 'comparison',
        left: {
          label: 'IFC Viewer Online',
          color: 'accent',
          items: [
            'Model data: 0 bytes transmitted to open or validate a file',
            'No account needed to view or validate',
            'Data residency: on the user\'s own device',
            'GDPR: cookieless, legitimate interest',
            'Source code: MIT open-source, fully auditable',
            '4 sub-processors, none receives a model you only open',
            'Works offline — no persistent server dependency',
          ],
        },
        right: {
          label: 'Typical cloud BIM viewer',
          color: 'muted',
          items: [
            'Model uploaded and stored on vendor servers',
            'Account required — credentials to manage',
            'Data residency: vendor data centres',
            'GDPR: DPA required, cookie consent UI needed',
            'Closed source — no independent audit possible',
            'Many sub-processors (cloud infra, CDN, analytics)',
            'Outage risk if vendor\'s servers are unavailable',
          ],
        },
      },
      { type: 'h2', text: 'A Note for Security Teams' },
      { type: 'p', text: "The IFC Viewer Online viewer is a static web application that opens and validates models without server-side processing. Sending a file or converting it on our server is optional and needs an account. The primary risk surface is the browser runtime and the JavaScript/WebAssembly code delivered over HTTPS from Cloudflare. For formal DPIAs or vendor assessment questionnaires, the Privacy Policy, the MIT-licensed source code, and this document should be sufficient for standard commercial security reviews." },
    ],
  },

  // ── The delivery-contract trio ─────────────────────────────────────────────
  // Three posts about the layer *around* the IFC file: what the BEP should say,
  // how a receiver accepts or rejects, and what travels alongside the model.
  // They interlink with each other and feed /ebook (The IFC Delivery Handbook),
  // which is the long-form version of the same argument.

  {
    slug: 'bim-execution-plan-ifc-quality-clauses',
    title: 'BEP Clauses That Actually Prevent Bad IFC Deliveries',
    excerpt: "Most BEPs say models must be \"of suitable quality\" and nothing else — which is why quality arguments never end. Four short clauses, written to be pasted, that turn an opinion into a testable condition.",
    seoDescription: 'Most BEPs say models must be “of suitable quality” and nothing else, which is why quality arguments never end. Four short clauses, written to be pasted.',
    date: '2026-08-07',
    readTimeMin: 9,
    category: 'Delivery & ISO 19650',
    categorySlug: 'delivery',
    author: 'IFC Viewer Team',
    keywords: ['BIM execution plan clauses', 'BEP IFC quality', 'IFC delivery requirements', 'BEP template quality', 'ISO 19650 BEP', 'IFC acceptance clause'],
    faqs: [
      { q: 'What should a BEP say about IFC quality?', a: 'At minimum four things: that every container is checked before issue with a named rule set, a numeric minimum quality threshold, that GlobalIds must be persistent between revisions, and that all teams use the same shared reference point and metric SI units. Each one is testable — which is what separates a clause from a wish.' },
      { q: 'What is a reasonable minimum Health Score to require in a BEP?', a: 'A threshold of 80/100 is a workable starting point for coordination-stage deliveries: it rejects structurally broken files without demanding information that is outside the level of information need for the stage. Record the rule set alongside the number — a score is meaningless without knowing which checks produced it.' },
      { q: 'Can a BEP clause require GUID stability?', a: 'Yes, and it is the single most valuable clause you can add. GlobalIds that change on every export silently break issue tracking, revision comparison and asset data reconciliation, and no amount of downstream effort can repair the history once it is lost.' },
    ],
    content: [
      { type: 'p', text: "Open a random BIM Execution Plan at the information delivery section and you will find a sentence like this: \"All models shall be delivered in a suitable format and be of appropriate quality for their intended use.\" Everybody signs it. Nobody can fail it, and nobody can enforce it." },
      { type: 'p', text: "That sentence is why IFC quality arguments on projects are so bitter: there is nothing to point at. When the coordinator says the model is unusable and the author says it is fine, both are giving opinions, because the contract never converted \"quality\" into a condition anyone could test." },
      { type: 'pull-quote', text: "A quality clause that cannot fail is not a clause. It is a hope with a clause number." },
      { type: 'h2', text: 'What makes a clause enforceable' },
      { type: 'p', text: "Three properties, and they are worth checking against anything already in your BEP:" },
      { type: 'ol', items: [
        "It names a test. Not \"good quality\" but a specific check, run by a specific method, producing a specific output.",
        "It names a threshold. A number, a count, or a binary condition — something a reviewer can compare against without judgement.",
        "It names what happens when the threshold is missed. A clause with no consequence is documentation, not a requirement.",
      ]},
      { type: 'p', text: "The four clauses below have all three. They are deliberately short: a quality clause nobody reads has no effect, and a clause that fits on half a page gets quoted back at people, which is the entire point." },
      { type: 'callout', variant: 'info', text: "These are drafting aids, not legal advice. Adapt them to your project, your appointment and your jurisdiction, and have them reviewed by whoever signs your contracts." },

      { type: 'h2', text: 'Clause 1 — Automated check before issue' },
      { type: 'code', lang: 'text', text: "Every IFC container issued to the CDE at status S2 (Shared) or above shall\nhave been checked with the project's agreed rule set within the 24 hours\npreceding issue. The check report shall be issued alongside the container.\nContainers issued without a check report may be rejected without review." },
      { type: 'p', text: "The last sentence does the work. Without it, the clause creates an obligation with no cost attached to skipping it, and it will be skipped on the week when the programme is tight — which is exactly the week the check matters." },
      { type: 'p', text: "Note the placement: at S2, not at publication. By the time something is published, three disciplines have coordinated against it, and a structural fault means re-doing their work rather than yours. The whole economics of pre-delivery checking depends on catching things at the Work in progress → Shared boundary." },
      {
        type: 'p',
        text: ['If you have not settled on a rule set yet, start from the standard checks any validator runs — the ', { text: 'most common IFC validation errors', to: 'common-ifc-validation-errors' }, ' cover the great majority of real rejections, and they are the same everywhere because they come from export settings rather than from modelling style.'],
      },

      { type: 'h2', text: 'Clause 2 — A minimum quality threshold' },
      { type: 'code', lang: 'text', text: "IFC containers shall achieve a Health Score of at least 80/100 under the\nproject rule set. Containers scoring below the threshold may be issued only\nwith the prior written agreement of the Information Manager, recording the\nfindings concerned and the reason." },
      { type: 'p', text: "Two design decisions worth copying. First, the escape hatch is explicit: sometimes a model below the threshold genuinely needs to be shared, and a rule with no legitimate exception gets ignored rather than followed. Second, the exception has to be written down, which converts \"we agreed to let it go\" into a record with a date and an author." },
      {
        type: 'p',
        text: ['Pick your threshold deliberately. A score is a compression of a whole report into one number, weighted by category and severity — worth understanding before you contractualise it. The ', { text: 'guide to the IFC Health Score', to: 'ifc-health-score-guide' }, ' explains what moves it and by how much.'],
      },
      { type: 'callout', variant: 'warning', text: "Always record the rule set next to the number. A score of 92 under a permissive rule set and a score of 92 under a strict one are not the same claim, and a threshold clause that omits the rule set can be met by disabling checks." },

      {
        type: 'ebook-cta',
        headline: 'All four clauses, plus the acceptance table and two emails',
        body: 'The IFC Delivery Handbook has these clauses in full, an acceptance criteria table you can paste into an EIR appendix, and the two emails to send when a delivery has to go back. 64 pages, free.',
      },

      { type: 'related', to: 'ifc-health-score-guide', section: 'What Each Threshold Means', why: 'What the numbers in the threshold clause mean in practice.' },
      { type: 'h2', text: 'Clause 3 — Identifier stability' },
      { type: 'code', lang: 'text', text: "IFC GlobalIds shall be persistent for the life of the project: the identifier\nof an element shall not change between revisions unless the element itself is\ndeleted and replaced. Task teams shall configure authoring and export tools\naccordingly, and shall report any event that invalidates identifiers (model\nrecreation, round-trip import, template migration) at the time it occurs." },
      { type: 'p', text: "If you add only one clause from this article, add this one. Threshold clauses improve the average delivery; the identifier clause prevents a class of damage that cannot be repaired afterwards." },
      { type: 'p', text: "When GlobalIds change on every export, three things break silently and simultaneously: issues detach from the elements they were raised against, revision comparison becomes fiction because every element looks new, and asset data cannot be reconciled with the model it came from. None of these produce an error message. They produce a project where nobody quite trusts the coordination history and nobody can say why." },
      {
        type: 'p',
        text: ['The reporting obligation in the last sentence matters more than it looks. GUID turnover is usually caused by a process event somebody knows about — a model rebuilt, a file round-tripped through another tool. Knowing when it happened is the difference between a note in the log and a forensic exercise. See ', { text: 'why IFC GUIDs change on every export', to: 'ifc-guids-changing-every-export' }, ' for the specific causes, and ', { text: 'duplicate GUIDs in IFC files', to: 'duplicate-guids-ifc' }, ' for the related failure where two elements share one identifier.'],
      },

      { type: 'h2', text: 'Clause 4 — Shared coordinates and units' },
      { type: 'code', lang: 'text', text: "All task teams shall use the project shared reference point and rotation\ndefined in {document}, and shall deliver in metric SI length units. Storey\nnames and elevations shall follow the agreed level schedule without local\nvariation." },
      { type: 'p', text: "This is the clause that only pays off in federation. Each discipline model can be internally perfect and the federated set still be unusable, because three failure modes are invisible until models meet: models referenced to different origins, one file in imperial units, and per-discipline level schedules that require a translation table maintained by a human." },
      {
        type: 'p',
        text: ['The georeferencing half is the one that produces the spectacular failures — a building several hundred kilometres from site, or rotated. The mechanics are covered in ', { text: 'IFC coordinates and georeferencing', to: 'ifc-coordinates-georeferencing' }, '.'],
      },

      { type: 'h2', text: 'Where these clauses go' },
      {
        type: 'table',
        headers: ['Document', 'What belongs there'],
        rows: [
          ['EIR (client-side)', 'What the client requires: the purpose of each delivery, the classification system, the asset data expected at handover.'],
          ['BEP (delivery team)', 'How it will be met: these four clauses, the named rule set, the export configuration references, the responsibility matrix.'],
          ['BEP appendix', 'The acceptance criteria table — one row per criterion, with the project position filled in before the first delivery.'],
          ['Transmittal', 'The per-delivery statement: revision, suitability, score, rule set, and any findings accepted by agreement.'],
        ],
        caption: 'The clauses are worth little on their own — they need a place where the receiver applies them, which is the acceptance criteria table.',
      },
      {
        type: 'p',
        text: ['That table is the subject of the next article: ', { text: 'IFC acceptance criteria — how to accept or reject a model without an argument', to: 'ifc-acceptance-criteria' }, '. And once a container passes, the question becomes what travels with it, which is covered in ', { text: 'what to hand over with an IFC model', to: 'ifc-model-handover-documentation' }, '.'],
      },

      { type: 'tool', id: 'handbook' },
      { type: 'h2', text: 'The one-paragraph version' },
      { type: 'p', text: "If your BEP is already written and reopening it is politically expensive, add this single paragraph to the information delivery section and you will have captured most of the value:" },
      { type: 'code', lang: 'text', text: "IFC containers issued at S2 or above shall be checked with the project rule\nset immediately before issue, shall reach a Health Score of at least 80/100,\nand shall carry persistent GlobalIds between revisions. The check report\nshall accompany the container; exceptions require the written agreement of\nthe Information Manager." },
      {
        type: 'p',
        text: ['To see what those requirements look like in practice before you commit to them, run the checks on a model you have already delivered — the ', { text: 'pre-delivery model check workflow', to: 'how-to-check-ifc-model-before-delivery' }, ' takes about a minute per file, and the result will tell you whether 80 is a generous threshold on your project or an ambitious one.'],
      },
      { type: 'callout', variant: 'tip', text: "Run your last three delivered models through the checks before you set the number. A threshold that your own team cannot currently meet is a clause that will be waived on the first delivery, and a clause waived once is a clause gone." },
      { type: 'related', to: 'review-subcontractor-ifc-models' },
      { type: 'related', to: 'bim-rule-library-versions-approval' },
    ],
  },

  {
    slug: 'ifc-acceptance-criteria',
    title: 'IFC Acceptance Criteria: How to Accept or Reject a Model Without an Argument',
    excerpt: "\"This model is unusable\" versus \"the model is fine\" is an argument with no ending. A one-page acceptance table, agreed before the first delivery, turns it into a five-minute check with a documented outcome.",
    seoTitle: 'IFC Acceptance Criteria: Accept or Reject Without a Row',
    seoDescription: '“This model is unusable” versus “the model is fine” is an argument with no ending. A one-page acceptance table turns it into a five-minute check.',
    date: '2026-08-07',
    readTimeMin: 10,
    category: 'Delivery & ISO 19650',
    categorySlug: 'delivery',
    author: 'IFC Viewer Team',
    keywords: ['IFC acceptance criteria', 'reject IFC model', 'BIM model acceptance', 'IFC quality gate', 'CDE acceptance checklist', 'IFC delivery review'],
    faqs: [
      { q: 'On what grounds can you reject an IFC delivery?', a: 'On any ground agreed in advance and testable on the file: structural findings at severity error, a Health Score below the agreed threshold, incomplete check coverage, GUID turnover above an agreed percentage, wrong units, wrong coordinate reference, or a filename that breaks the project convention. Rejecting on grounds that were never agreed is how quality reviews turn into disputes.' },
      { q: 'Who decides whether an IFC model is acceptable?', a: 'The information manager applies criteria that the whole delivery team agreed before the first delivery — usually recorded in a table appended to the BEP. The point of agreeing first is that acceptance becomes an application of a rule rather than a judgement about somebody\'s work.' },
      { q: 'What should you do when a model fails acceptance?', a: 'Return it with the specific findings, the rule identifiers, the element counts and a plain statement of what is blocked until it is fixed — and hold coordination on that container rather than working around it. Working around a failed delivery teaches the project that the gate is optional.' },
    ],
    content: [
      { type: 'p', text: "Somewhere on every project there is a moment where a coordinator opens a delivered model, spends twenty minutes discovering it cannot be used, and writes an email that begins \"unfortunately\". What happens next depends almost entirely on one thing: whether anybody wrote down, in advance, what an acceptable delivery looks like." },
      { type: 'p', text: "If they did, the email is short, factual and uncontroversial. If they did not, the email is the opening move in a negotiation about whose standards apply, and it will be re-litigated at every gateway for the rest of the project." },
      { type: 'h2', text: 'Acceptance is a checklist, not an opinion' },
      { type: 'p', text: "The mental shift is small and it changes everything. Reviewing a delivery is not assessing quality — it is applying agreed criteria to a file. That has three consequences worth stating explicitly:" },
      { type: 'ul', items: [
        "The reviewer needs no authority beyond the agreed table. They are not judging the model author's competence; they are reporting a result.",
        "The author can predict the outcome before they issue. Anything predictable can be prevented, which is the entire point.",
        "The disagreement, when it happens, is about the criteria — a conversation that can be held once, calmly, rather than every month in the middle of a delivery.",
      ]},
      { type: 'pull-quote', text: "You cannot reject a delivery for failing a standard the sender never agreed to. You can only reject it for failing the one you both did." },

      { type: 'h2', text: 'The acceptance criteria table' },
      { type: 'p', text: "This is the artefact. Ten rows, one page, appended to the BEP or the EIR. The third column is empty on purpose — the project fills it in before the first delivery, and that act of filling it in is where the real agreement happens." },
      {
        type: 'table',
        headers: ['Criterion', 'Reject if…', 'Project position'],
        rows: [
          ['Structural integrity', 'Any schema or spatial finding at severity error', 'Reject / accept with note'],
          ['Health Score', 'Below the agreed threshold', 'Threshold: __ /100'],
          ['Check coverage', 'Any check reported as not-run or failed', 'Reject / re-run required'],
          ['Identifier stability', 'GUID turnover above an agreed percentage between revisions', 'Max turnover: __ %'],
          ['Naming', 'Filename does not follow the agreed convention', 'Reject / rename and log'],
          ['Georeferencing', 'Model not on the project shared reference point', 'Reject'],
          ['Units', 'Non-metric length units', 'Reject'],
          ['Classification', 'Elements without a classification reference', 'Applies from stage: __'],
          ['Property sets', 'Required psets missing for the declared level of information need', 'Pset schedule: __'],
          ['Spaces', 'Spaces without name, long name or floor area', 'Applies from stage: __'],
        ],
        caption: 'Its purpose is not to be strict — it is to be decided. A lenient table that everybody agreed beats a strict one that arrived with the rejection email.',
      },
      {
        type: 'p',
        text: ['The first three rows are the ones that carry the weight, and they are also the ones most often left out. The clauses that put them into the BEP in the first place are covered in ', { text: 'BEP clauses that actually prevent bad IFC deliveries', to: 'bim-execution-plan-ifc-quality-clauses' }, '.'],
      },

      { type: 'h2', text: 'Row 3 deserves its own section: check coverage' },
      { type: 'p', text: "Most acceptance tables check the results of a validation run. Almost none check whether the run actually happened, and that is a hole big enough to drive a delivery through." },
      { type: 'p', text: "A check that did not run looks exactly like a check that passed: both produce zero findings. A large file times out, a worker crashes, a geometry-dependent check quietly gives up — and the report comes back clean with a perfect score. The delivery is accepted, having been checked in name only." },
      { type: 'callout', variant: 'warning', text: "Ask any validation tool one question before you trust its clean reports: how do I know every check ran? A tool that reports only \"pass\" and \"fail\", with no third state for \"not attempted\", cannot answer it." },
      {
        type: 'table',
        headers: ['Coverage state', 'What it means', 'Acceptance action'],
        rows: [
          ['Ran', 'The check completed. Zero findings means zero findings.', 'Trust the result.'],
          ['Not run', 'Attempted but produced no outcome — usually a timeout or a cancelled run.', 'Re-run before accepting. Never read as a pass.'],
          ['Failed', 'The check errored.', 'Report it. A score computed over failed checks is not comparable to a clean run.'],
        ],
      },

      {
        type: 'ebook-cta',
        headline: 'The acceptance table, ready to paste',
        body: 'This table, the four BEP clauses behind it, and the complete reference to every check it depends on — with the fix for each one in Revit, ArchiCAD, Tekla and Allplan. 64 pages, free.',
      },

      { type: 'h2', text: 'Reviewing a delivery in five minutes' },
      {
        type: "bimo-checklist",
        id: "ifc-acceptance-criteria:checklist",
        items: [
          { label: "Open the container and run the project rule set. Under a minute for most discipline models." },
          { label: "Check coverage first, results second. If anything did not run, stop — you do not have a review yet." },
          { label: "Read the score against the threshold, then the findings at severity error. Everything else is a note, not a gate." },
          { label: "Compare against the previous revision. New findings are the story; resolved ones are the receipt that the last review was acted on." },
          { label: "Record the outcome in the transmittal or the CDE comment — score, rule set, coverage, and any finding accepted by agreement." },
        ],
      },
      {
        type: 'p',
        text: ['Step 1 is the same routine the sender should have run before issuing; ', { text: 'how to check an IFC model before delivery', to: 'how-to-check-ifc-model-before-delivery' }, ' walks through it from the sending side. When both ends run the same checks, the review stops being an inspection and becomes a confirmation.'],
      },

      { type: 'tool', id: 'validator', why: 'Run the review checks on the received file in the browser — nothing is uploaded.' },
      { type: 'h2', text: 'How to write the rejection' },
      { type: 'p', text: "The register matters as much as the content, because the person receiving it is usually behind schedule and rarely at fault personally. Three rules: name the criterion, not the model. Give the cause, not just the symptom. Say what is blocked and for how long." },
      { type: 'code', lang: 'text', text: "Hi {name},\n\nWe've run the agreed pre-acceptance check on {filename} (rev {n}) and it\ncomes back at {score}/100, below the {threshold} we set in clause {x} of\nthe BEP.\n\nThe two findings driving that are:\n  - {rule id} — {plain description} ({n} elements)\n  - {rule id} — {plain description} ({n} elements)\n\nBoth look like export settings rather than modelling, so they should be\nquick — the report is attached with the element references.\n\nWe'll hold coordination on this container until the next issue." },
      { type: 'p', text: "Notice what is absent: any adjective about the model, and any speculation about why it happened. A number, two rule identifiers, a likely cause and a consequence. That is a message nobody has to defend themselves against, which is why it gets acted on instead of escalated." },
      { type: 'callout', variant: 'tip', text: "\"Both look like export settings rather than modelling\" is the most useful sentence in that email. Roughly nine findings in ten are a setting, and saying so out loud converts a criticism into a five-minute fix." },

      { type: 'related', to: 'common-ifc-model-errors', section: 'The ten errors at a glance', why: 'The errors a rejection usually cites, and how the sender fixes each one.' },
      { type: 'h2', text: 'When to accept a model that failed' },
      { type: 'p', text: "Sometimes the right answer is yes anyway — the missing information is outside the level of information need for the stage, or a supplier has not delivered yet, or the alternative is stopping the project. Accepting a failed delivery is a legitimate decision. Accepting it silently is not." },
      { type: 'p', text: "A waived finding needs three things attached: a reason, a person who agreed, and a date. That is the whole difference between a finding accepted and a finding ignored, and it is what stops the same issue being rediscovered as a crisis two stages later." },
      {
        type: 'p',
        text: ['Those waivers belong in the transmittal, alongside the report and everything else that travels with the container — see ', { text: 'what to hand over with an IFC model', to: 'ifc-model-handover-documentation' }, '.'],
      },
      { type: 'related', to: 'review-subcontractor-ifc-models' },
    ],
  },

  {
    slug: 'ifc-model-handover-documentation',
    title: 'What to Hand Over With an IFC Model (Beyond the IFC)',
    excerpt: "A delivery is a claim: this model is fit for this purpose at this revision. Evidence is what turns the claim into something the receiver can check without repeating your work — and what stops the same argument happening twice.",
    seoDescription: 'A delivery is a claim: this model is fit for this purpose at this revision. Evidence is what lets the receiver check it without repeating your work.',
    date: '2026-08-07',
    readTimeMin: 9,
    category: 'Delivery & ISO 19650',
    categorySlug: 'delivery',
    author: 'IFC Viewer Team',
    keywords: ['IFC handover documentation', 'BIM delivery evidence', 'IFC transmittal', 'BCF issue file', 'COBie handover', 'validation report delivery'],
    faqs: [
      { q: 'What documents should accompany an IFC model delivery?', a: 'A validation report naming the rule set and the coverage, a record of the check tied to the exact file, a BCF file for issues that remain open, asset data where the stage requires it, and a short transmittal note stating revision, suitability, score, waived findings and what the container is not suitable for.' },
      { q: 'Why attach a validation report to a delivery?', a: 'Because it makes the quality claim checkable without the receiver repeating your work. A report that names its rule set and its coverage lets the reviewer confirm in seconds what would otherwise take them twenty minutes and a second opinion.' },
      { q: 'What is a transmittal note for an IFC delivery?', a: 'Six lines stating the container name, revision and suitability status, schema, when it was checked and with what, the score, the findings left open by agreement, and explicitly what the container is not suitable for. It is the cheapest dispute prevention available on a BIM project.' },
    ],
    content: [
      { type: 'p', text: "Every IFC delivery is an assertion: this model is fit for this purpose, at this revision. The file itself does not carry that assertion — it carries geometry and data. Everything that makes the assertion checkable travels alongside it, and on most projects almost none of it does." },
      { type: 'p', text: "That is why the same conversation happens twice. The first time, somebody checks the model and finds it acceptable. The second time — a month later, a different person, a different gateway — somebody checks it again, because there was no record of the first check that anybody could rely on." },
      { type: 'h2', text: 'Five artefacts, four of which you already have' },
      {
        type: 'table',
        headers: ['Artefact', 'Answers', 'Audience'],
        rows: [
          ['Validation report', 'What was checked and what was found', 'The receiving coordinator'],
          ['Check record', 'That the check happened, on this exact file, at this time', 'The information manager, the client, an auditor'],
          ['Issue file (BCF)', 'What is not fixed, and where to look', 'The person who has to act'],
          ['Asset data (COBie)', 'What the building contains, as data', 'The client and the FM team'],
          ['Transmittal note', 'Revision, status, score, rule set, waivers', 'Everyone, and the record'],
        ],
      },
      { type: 'p', text: "Assembling all five takes about ten minutes once, and rather less every time after that. It replaces roughly four emails per delivery, and it is the difference between a delivery that is accepted and a delivery that is discussed." },

      { type: 'h2', text: '1. The validation report' },
      { type: 'p', text: "Export it, attach it, and do not paraphrase it in the email body. Three properties make a report useful to somebody who was not there when it ran:" },
      { type: 'ul', items: [
        "It names the rule set, not just the results. A score without its rule set cannot be interpreted, and cannot be compared to the next revision.",
        "It states coverage — which checks ran, which did not. A report that cannot distinguish \"passed\" from \"not attempted\" is a marketing document.",
        "It carries element identifiers, so a finding can be located rather than hunted for. A report you have to go looking with is a report nobody uses twice.",
      ]},
      {
        type: 'p',
        text: ['If you are not sure which findings in your report are worth reporting on and which are noise, ', { text: 'the most common IFC model errors', to: 'common-ifc-model-errors' }, ' is a reasonable triage list — the structural ones are the ones a receiver cares about.'],
      },

      { type: 'related', to: 'how-to-validate-ifc-file', section: 'What Each Tool Actually Catches', why: 'Which check produces which report — and what each one cannot see.' },
      { type: 'h2', text: '2. The check record' },
      { type: 'p', text: "The weakest link in every quality process is that the check and the claim are separate things. Anyone can say a model scored 92. A check record ties the number to a specific file: the file's own fingerprint, the rule set, the schema, the timestamp, the score." },
      { type: 'p', text: "Two properties make such a record worth more than a screenshot of a panel:" },
      { type: 'ol', items: [
        "It is derived from the file's content, so that changing one byte of the model and re-issuing the same record is detectable.",
        "It is verifiable by the receiver, independently, without your involvement. A record that only your own software can confirm is a promise, not evidence.",
      ]},
      { type: 'callout', variant: 'info', text: "This matters more every year. As soon as a delivery is a payment milestone — and increasingly it is — \"we checked it\" stops being a professional courtesy and becomes a claim somebody may contest. The cheapest moment to make it verifiable is before it is contested." },

      {
        type: 'ebook-cta',
        headline: 'The whole delivery process, in one PDF',
        body: 'The evidence pack, the seven-step delivery workflow, the acceptance criteria table, and a reference to every validation check with the fix in Revit, ArchiCAD, Tekla and Allplan. 64 pages, free, no account.',
      },

      { type: 'h2', text: '3. The issue file' },
      { type: 'p', text: "BCF exists so that issues survive leaving your screen. Its whole value is the viewpoint: a camera position, a selection and a comment, which together mean the receiver spends ten seconds finding the problem instead of ten minutes." },
      { type: 'p', text: "Two conventions separate a BCF file that gets acted on from one that gets ignored:" },
      { type: 'ul', items: [
        "One topic per cause, not per element. Four thousand elements missing a property set are one topic with a representative viewpoint — not four thousand topics that make the file unopenable.",
        "Title the topic with the rule identifier and the fix, not the symptom. \"Missing property set — add the required Pset to the export template\" is actionable; \"missing properties\" is a complaint.",
      ]},

      { type: 'h2', text: '4. Asset data' },
      { type: 'p', text: "COBie, or whatever schedule your client asked for, is the point at which model quality becomes commercially visible — because it is delivered to somebody who never opens a model and has no way to interpret an excuse." },
      { type: 'p', text: "It is also, usefully, a validator of your validator. Spaces without names, types without manufacturers, components not assigned to a space: those gaps arrive as blank columns that a facilities manager can see at a glance. If a COBie export from your model would be embarrassing, the model is not ready, whatever the geometry looks like." },

      { type: 'h2', text: '5. The transmittal note' },
      { type: 'p', text: "Six lines, and it prevents most delivery disputes:" },
      { type: 'code', lang: 'text', text: "Container:        {filename}\nRevision/status:  {rev} - {suitability code}\nSchema:           {IFC2X3 | IFC4 | IFC4X3}\nChecked:          {date} - rule set {name} - {n} of {n} checks completed\nHealth Score:     {score}/100\nOpen by agreement: {rule id - reason - agreed with - date}\nNot suitable for: {e.g. quantity take-off, fabrication}" },
      { type: 'p', text: "The last line is the one people skip, and it is the one that protects you. Stating what a container is not for is not defensive — it is the definition of a level of information need, delivered at the only moment anybody actually reads it." },
      { type: 'callout', variant: 'tip', text: "Put the transmittal note in the CDE comment field as well as the email. Emails leave the project when people do; the CDE record is what the next information manager will find." },

      { type: 'h2', text: 'What this adds up to' },
      { type: 'p', text: "Nothing here is new technology, and none of it requires a tool you do not already have. What it requires is treating a delivery as a claim that somebody else has to be able to check — which is a small change in posture with a disproportionate effect on how many deliveries come back." },
      {
        type: 'p',
        text: ['The criteria the receiver applies to all of this are covered in ', { text: 'IFC acceptance criteria', to: 'ifc-acceptance-criteria' }, ', and the clauses that make them binding in ', { text: 'BEP clauses that actually prevent bad IFC deliveries', to: 'bim-execution-plan-ifc-quality-clauses' }, '. For the ISO 19650 framing around all three, see the ', { text: 'ISO 19650 IFC delivery checklist', to: 'iso19650-ifc-checklist' }, '.'],
      },
      { type: 'tool', id: 'handbook' },
      { type: 'related', to: 'weekly-bim-client-update' },
    ],
  },

  // ── English posts, continued ───────────────────────────────────────────────
  // (These were historically appended to BLOG_POSTS_FR by mistake, which put
  //  their static shells under /fr/blog/. They are English, so they live here.)

  // ── Article #1 — "ifc editor online" primary keyword ────────────────────────

  {
    slug: 'ifc-editor-online',
    title: 'Free Online IFC Editor: Edit IFC Properties Without Revit or Archicad',
    excerpt: "Edit IFC properties free in your browser — nothing uploaded, no Revit needed. Honest guide to every tool: Revit, ArchiCAD, Solibri, BIMVision, and when each one wins.",
    seoTitle: 'Free Online IFC Editor: Edit Properties Without Revit',
    seoDescription: 'Edit IFC properties free in your browser — nothing uploaded, no Revit needed. An honest guide to Revit, ArchiCAD, Solibri and BIMVision too.',
    date: '2026-06-28',
    readTimeMin: 11,
    category: 'Tools & comparisons',
    categorySlug: 'tools',
    author: 'IFC Viewer Team',
    featured: false,
    heroImage: 'ifc-editor-online',
    keywords: ['ifc editor online', 'free ifc editor', 'edit ifc properties', 'ifc property editor', 'edit ifc without revit', 'ifc viewer online', 'ifc file editor'],
    content: [
      {
        type: 'stat-row',
        stats: [
          { value: 0,   suffix: ' € / month', label: 'to edit properties online' },
          { value: 0,   suffix: ' bytes',      label: 'uploaded to any server' },
          { value: 45,  suffix: '',            label: 'validation rules checked' },
          { value: 100, suffix: '%',           label: 'runs in your browser' },
        ],
      },
      {
        type: 'p',
        text: "Editing an IFC file sounds like it should be simple. You open the file, change a property, save it. But between the software costs, the vendor lock-in, and the loss of data on round-trips, the reality for most teams is far messier.",
      },
      {
        type: 'p',
        text: "This article is an honest guide to what 'editing IFC' actually means, which tools do it well, which are the wrong tool for the job, and where a free browser-based IFC property editor fills the gap — without a £5,000 software subscription.",
      },
      {
        type: 'h2',
        text: 'What Does "Editing an IFC File" Actually Mean?',
      },
      {
        type: 'p',
        text: "Not all IFC editing is the same. The kind of edit you need determines which tool is right. There are three distinct types:",
      },
      {
        type: 'feature-grid',
        items: [
          {
            icon: '📐',
            title: 'Geometry editing',
            body: "Changing shapes, positions, dimensions. Requires a parametric authoring tool — Revit, ArchiCAD, Tekla. You must re-export IFC from the source model. No viewer can do this.",
          },
          {
            icon: '🏷️',
            title: 'Property & metadata editing',
            body: "Changing element names, descriptions, property set values, classifications. Can be done directly on the IFC file without touching geometry. This is what most people actually need.",
          },
          {
            icon: '🔧',
            title: 'Structural fixes',
            body: "Repairing duplicate GUIDs, fixing broken spatial hierarchy, correcting missing IfcProject metadata. Targeted corrections to make a file schema-compliant and coordination-ready.",
          },
        ],
      },
      {
        type: 'callout',
        variant: 'info',
        text: "If you need to change geometry — wall thickness, door dimensions, slab height — you need the source model in the original authoring tool. No IFC editor can do this non-destructively. If you need to change property values, names, or fix data quality issues, you don't.",
      },
      { type: 'related', to: 'revit-ifc-export-breaks', section: 'Cause 5: Properties or GUIDs Came Across Wrong', why: 'Before editing the IFC: when the fix belongs in the authoring tool instead.' },
      {
        type: 'h2',
        text: 'The Honest Tool Comparison',
      },
      {
        type: 'p',
        text: "There is no single best IFC editor — there is a best tool for each editing scenario. Here is the real picture for every major option.",
      },
      {
        type: 'h3',
        text: 'Revit — The Complete Authoring Environment',
      },
      {
        type: 'p',
        text: "Revit is the dominant BIM authoring tool for architecture and MEP in most markets. It produces some of the richest IFC exports available, and with the open-source IFC exporter it handles property set mapping, GUID stability, and spatial hierarchy correctly.",
      },
      {
        type: 'ul',
        items: [
          "Cost: Autodesk AEC Collection ~£4,800 / year. Revit standalone ~£2,800 / year.",
          "IFC editing method: Import the IFC file, edit as a Revit model, re-export to IFC.",
          "The round-trip problem: Importing IFC into Revit is lossy by design. Custom property sets not in Revit's mapping get dropped. Classification data is often lost. Geometry may be re-tessellated. What you export is not necessarily what was in the original file.",
          "Ideal when: You own the original RVT model and are the originator. You need parametric edits — geometry, families, levels, phases.",
          "Not ideal when: You received a raw IFC from another party and need to fix a handful of property values without destroying the file's original structure.",
        ],
      },
      {
        type: 'h3',
        text: 'ArchiCAD — The Open BIM Champion',
      },
      {
        type: 'p',
        text: "ArchiCAD has the strongest native IFC support of any authoring tool. Its IFC translator lets you map Graphisoft attributes to IFC property sets with granular control, and it supports stable GlobalIds across re-exports — something Revit required years of community advocacy to achieve.",
      },
      {
        type: 'ul',
        items: [
          "Cost: Graphisoft ArchiCAD ~£3,600 / year (varies by region and bundle).",
          "IFC editing method: Same as Revit — import, edit, re-export.",
          "Round-trip quality: Better than Revit for most cases. ArchiCAD's IFC import preserves more property sets and is less aggressive about re-mapping element types. Still not lossless for files originally authored in Revit.",
          "Ideal when: You're the originator using ArchiCAD, or you received an IFC from another ArchiCAD user and need to make compatible edits.",
          "Not ideal when: You received a Revit-exported IFC and need to patch a few values — the import will still alter the file's internal structure.",
        ],
      },
      {
        type: 'h3',
        text: 'Solibri — The Best Pure Validation Tool',
      },
      {
        type: 'p',
        text: "Solibri (now Solibri Office) is the industry reference for IFC model checking. Its rule engine is more sophisticated than any other commercial tool — if you need to verify compliance with project-specific information requirements (IRs), Solibri is the standard. But it is not an editor.",
      },
      {
        type: 'ul',
        items: [
          "Cost: Solibri Office ~€2,700 / year. Solibri Site (viewer) is free.",
          "What it does: View, validate, clash-check, BCF annotation, IDS checking (partial), COBie inspection. Does not modify IFC data.",
          "What it cannot do: Change element names, fix property values, repair GUIDs, or export a corrected IFC file. You annotate issues in BCF, then fix them in the authoring tool.",
          "Ideal when: You're a BIM coordinator doing formal model checking against EIR or project-specific rules, running clash detection, or producing a BCF issue report for the design team.",
          "Not ideal when: You need to fix the data yourself, right now, without a round-trip through the authoring tool.",
        ],
      },
      {
        type: 'h3',
        text: 'BIMVision — Free IFC Viewer, Not an Editor',
      },
      {
        type: 'p',
        text: "BIMVision is a popular free Windows desktop app for viewing IFC files. It has good geometry support, a clean spatial tree, and handles large files reasonably well. It is not an IFC editor in any meaningful sense.",
      },
      {
        type: 'ul',
        items: [
          "Cost: Free (Windows only).",
          "What it does: 3D viewing, element inspection, property browsing, basic measurements.",
          "What it cannot do: Modify property values, fix GUIDs, rename elements, or export an altered IFC. Read-only.",
          "Ideal when: You're on Windows, need a free viewer for large files, and don't need to make changes.",
          "Not ideal when: You need to edit anything — properties, names, or data quality issues.",
        ],
      },
      {
        type: 'h3',
        text: 'IFC Viewer Online — Free Browser-Based IFC Property Editor',
      },
      {
        type: 'p',
        text: "IFC Viewer Online fills the gap between full authoring tools and read-only viewers. It's a browser-based tool that lets you view, validate, and non-destructively edit IFC property data — without installing anything, without uploading your file to a server, and without a software licence.",
      },
      {
        type: 'ul',
        items: [
          "Cost: Free.",
          "Platform: Any browser — Chrome, Firefox, Safari, Edge. Windows, Mac, Linux, iPad.",
          "Privacy: The IFC file is not uploaded unless you choose to. Parsing and editing run entirely in browser via WebAssembly.",
          "What you can edit: Element Name, LongName, Description (inline in the model tree). Property set values (inline in the sidebar). GlobalIds (regenerate spec-compliant GUIDs). Batch auto-fix for all validation-detected issues.",
          "What you cannot edit: Geometry, element shapes, positions, family types, structural relationships. If you need these, you need the source model.",
          "Ideal when: You received an IFC file from another party and need to fix metadata, names, or data quality issues without a full authoring tool round-trip.",
        ],
      },
      {
        type: 'h2',
        text: 'Side-by-Side: Which Tool for Which Task',
      },
      {
        type: 'comparison',
        left: {
          label: 'IFC Viewer Online (free)',
          color: 'accent',
          items: [
            'Edit element names and descriptions inline',
            'Edit single values in property sets',
            'Fix duplicate GUIDs (auto or manual)',
            'Repair IfcProject metadata',
            'Run 45-rule validation + Health Score',
            'Export corrected IFC with full diff',
            'Works in-browser, nothing uploaded',
            'Free, no installation, no account',
          ],
        },
        right: {
          label: 'Revit / ArchiCAD (paid)',
          color: 'muted',
          items: [
            'Edit geometry, shapes, dimensions',
            'Add and delete elements',
            'Change element IFC class / type',
            'Parametric family editing',
            'Full project authoring workflow',
            'Richer property mapping control',
            'Required for geometry-level changes',
            '£2,800–£5,000 / year',
          ],
        },
      },
      {
        type: 'h2',
        text: 'Try It: Edit a Real IFC Model Right Now',
      },
      {
        type: 'p',
        text: "The viewer below loads a real IFC2x3 model — the buildingSMART duplex apartment. Click any element to see its properties in the sidebar. Click the edit icon next to any property value to modify it. Click an element name in the tree to rename it inline. No upload, no account, no installation.",
      },
      {
        type: 'ifc-demo',
        modelId: 'duplex-architecture',
        title: 'Duplex Apartment — Live Edit Demo',
        description: "Click any element to inspect it, then use the edit icon next to any property value to change it. Changes are tracked as a non-destructive diff — nothing is written until you export. Try clicking the validation tab to see the Health Score for this model.",
        schema: 'IFC2x3',
        size: '2.4 MB',
        showProperties: true,
        allowFullscreen: true,
        variant: 'hero',
      },
      {
        type: 'h2',
        text: 'How the Non-Destructive Editing Model Works',
      },
      {
        type: 'p',
        text: "Every change you make is recorded as a diff — a structured record of what changed (which GlobalId, which property, which value). The original IFC data is never mutated in memory. When you export, the engine replays all diffs against the original file to produce the corrected output.",
      },
      {
        type: 'feature-grid',
        items: [
          {
            icon: '↩️',
            title: 'Full undo / redo',
            body: "Every edit is a reversible command. Ctrl+Z undoes changes in order. There's no risk of accidentally destroying data — the original is always intact.",
          },
          {
            icon: '🔍',
            title: 'Diff before export',
            body: "Before downloading the corrected IFC, you can review the complete list of changes. Each diff shows the GlobalId of the affected element, the property changed, and the old and new values.",
          },
          {
            icon: '🏷️',
            title: 'Keyed by GlobalId',
            body: "Edits are indexed by element GlobalId, not express ID. GlobalIds are stable across exports; express IDs are not. This means a diff written against one export of a model applies cleanly to the next re-export of the same model.",
          },
          {
            icon: '📤',
            title: 'Clean export',
            body: "The exported IFC is your original file with only the diff applied. No structural changes, no re-tessellation, no dropped property sets. The elements you didn't touch are byte-identical to the original.",
          },
        ],
      },
      {
        type: 'h2',
        text: 'Practical Editing Walkthrough',
      },
      {
        type: 'h3',
        text: 'Fixing Element Names',
      },
      {
        type: 'ol',
        items: [
          "Open your IFC file — drag it onto the viewer or click Open a file.",
          "Open the spatial tree on the left panel. Elements with empty names show as their IFC class (e.g. 'IfcWall').",
          "Click the element you want to rename. Its row in the tree becomes editable — click the name field directly.",
          "Type the new name and press Enter. The diff is recorded.",
          "Repeat for as many elements as needed, then export the corrected IFC.",
        ],
      },
      {
        type: 'h3',
        text: 'Editing Property Set Values',
      },
      {
        type: 'ol',
        items: [
          "Click any element in the 3D view or the tree to select it.",
          "In the sidebar, scroll to the Properties tab. All property sets for that element are listed.",
          "Click the edit icon (pencil) next to any property value.",
          "Type the new value and confirm. The diff records the Pset name, property name, and new value.",
          "Changes apply to that specific element (keyed by GlobalId) — other elements with the same Pset are not affected unless you edit them too.",
        ],
      },
      {
        type: 'h3',
        text: 'Fixing Duplicate GUIDs',
      },
      {
        type: 'p',
        text: "Duplicate GUIDs are the most common structural IFC error and the one most likely to cause rejection at the CDE. They're also fully auto-fixable:",
      },
      {
        type: 'ol',
        items: [
          "Run validation (Ctrl+Shift+V or the Validate button).",
          "Look for RULE_DUPLICATE_GUID issues in the validation panel.",
          "Click the batch auto-fix button to generate new spec-compliant GlobalIds for all duplicates at once.",
          "Export the corrected IFC — the new GUIDs are 22-character strings using the IFC base-64 alphabet with a valid leading character (0–3).",
        ],
      },
      {
        type: 'callout',
        variant: 'tip',
        text: "Always run validation before and after editing. The post-edit Health Score tells you whether your changes resolved the issues or revealed new ones. Target ≥ 80 for CDE delivery.",
      },
      {
        type: 'h2',
        text: 'When to Use Each Tool: Decision Guide',
      },
      {
        type: 'p',
        text: "Here's a quick reference for the common scenarios BIM coordinators and architects face:",
      },
      {
        type: 'ul',
        items: [
          "Received IFC, need to fix property values → IFC Viewer Online. No round-trip, no authoring tool needed.",
          "Received IFC, need to fix GUIDs → IFC Viewer Online. Auto-fix applies to all duplicates at once.",
          "Received IFC, need to change geometry → You need the original source model. Contact the originator.",
          "Your own Revit model needs property fixes → Fix in Revit, re-export with correct settings. Do not round-trip through IFC unless you have to.",
          "Need to validate against project-specific rules → Solibri, or IFC Viewer Online with IDS profiles.",
          "Need to view a large IFC on a machine without authoring tools → IFC Viewer Online or BIMVision.",
          "Need to produce a BCF issue report → Solibri (most powerful) or IFC Viewer Online's BCF panel (free).",
        ],
      },
      {
        type: 'h2',
        text: 'Embed the IFC Editor in Your Own Tools',
      },
      {
        type: 'p',
        text: "If you're building a BIM platform, a CDE, or a project extranet, you can embed the IFC viewer and editor as an iframe — no backend required, no API key. Your users get a full-featured IFC viewer with validation and property inspection, without leaving your application.",
      },
      {
        type: 'embed-configurator',
        title: 'Configure your embed',
        description: 'Paste a public IFC URL to generate an iframe snippet you can add to any webpage.',
        defaultModelUrl: 'https://raw.githubusercontent.com/youshengCode/IfcSampleFiles/main/Ifc2x3_Duplex_Architecture.ifc',
        defaultFileName: 'Ifc2x3_Duplex_Architecture.ifc',
        defaultHeight: 560,
      },
      {
        type: 'h3',
        text: 'Using the JavaScript SDK',
      },
      {
        type: 'p',
        text: "For deeper integration — loading files from your database, responding to element selection, or triggering validation programmatically — use the IFC Viewer SDK:",
      },
      {
        type: 'code',
        lang: 'html',
        text: `<!-- The SDK is an ES module -->
<div id="viewer" style="width:100%;height:600px"></div>

<script type="module">
  import { IfcViewer } from 'https://www.ifcvieweronline.eu/sdk/ifc-viewer.es.js';

  const viewer = new IfcViewer('#viewer', {
    ui: 'minimal',            // 'minimal' | 'full' | 'kiosk' | 'client'
    validate: true,           // run 45-rule validation automatically
    lang: 'en',               // 'en' | 'es' | 'de' | 'fr' | …
    panels: ['scene', 'map'], // limit the tool rail; [] for none
  });
  await viewer.whenReady();

  // Load an IFC from a public, CORS-enabled URL
  await viewer.addFromUrl('https://your-cdn.com/project-model.ifc');

  // Or from bytes — your own upload flow, nothing leaves the browser.
  // Note the order: name first. The buffer is transferred, not copied.
  await viewer.add('project-model.ifc', arrayBuffer);

  // Listen for element selection
  viewer.on('element-selected', (el) => {
    console.log('Selected:', el.expressId, el.ifcType, el.name);
  });

  // Listen for validation completion
  viewer.on('validation-completed', (r) => {
    console.log('Health Score:', r.qualityScore);
    console.log('Errors:', r.errors, 'Warnings:', r.warnings);
  });

  // Open a tool panel, or ask what is available
  viewer.openPanel('map');
  const { open, available } = await viewer.getPanels();
</script>`,
      },
      {
        type: 'callout',
        variant: 'info',
        text: "The SDK loads files entirely in the browser using WebAssembly — IFC bytes never reach the IFC Viewer servers. You can pass ArrayBuffer from your own upload handler: the model goes from your user's filesystem directly into the viewer, without any intermediate server hop.",
      },
      {
        type: 'h2',
        text: 'What the Free Online IFC Editor Cannot Do',
      },
      {
        type: 'p',
        text: "Being honest about limitations matters — picking the wrong tool wastes time. Here is what the browser-based editor cannot do, and what to use instead:",
      },
      {
        type: 'ul',
        items: [
          "Edit geometry: No. You need the source model in Revit, ArchiCAD, or Tekla. Geometry is computed from the IFC's STEP-encoded shape representations — it cannot be modified non-destructively in a viewer.",
          "Change an element's IFC class (e.g. IfcWall → IfcCurtainWall): No. Class reassignment requires authoring tool knowledge about what properties and relationships are valid for the new class.",
          "Add or delete elements: No. Adding a new element requires generating valid geometry, relationships, and a spatial placement — only authoring tools can do this correctly.",
          "Edit complex relationships (IfcRelAssociatesClassification, IfcRelDefinesByType): Not yet. These are on the roadmap, but as of today only property values, names, and GUIDs are editable.",
          "Handle 1 GB+ files: Performance degrades above 300–400 MB on most machines. For very large models, open them in sections or use desktop tools like Solibri or Autodesk Forma.",
        ],
      },
      {
        type: 'pull-quote',
        text: "The right IFC editor is the one that solves your specific problem — not the most powerful one, not the cheapest one.",
        cite: 'IFC Viewer Blog',
      },
      {
        type: 'h2',
        text: 'Summary: Free IFC Editor Online vs Desktop Tools',
      },
      {
        type: 'p',
        text: "A free online IFC editor is not a replacement for Revit or ArchiCAD — and it's not trying to be. It fills a real gap that authoring tools don't address: what do you do when you receive an IFC file and need to fix its data without a round-trip through the tool that created it?",
      },
      {
        type: 'feature-grid',
        items: [
          {
            icon: '✅',
            title: 'Use IFC Viewer Online when…',
            body: "You received a file from another party and need to fix names, properties, or GUIDs. You need a fast Health Score before a CDE delivery. You're on a machine without BIM authoring software.",
          },
          {
            icon: '🔧',
            title: 'Use Revit / ArchiCAD when…',
            body: "You own the original source model and need to make geometry changes. You're authoring a new BIM deliverable from scratch. You need full parametric control and family management.",
          },
          {
            icon: '🔍',
            title: 'Use Solibri when…',
            body: "You're a BIM coordinator doing formal model checking against project information requirements. You need sophisticated clash detection and BCF reporting for a whole project team.",
          },
          {
            icon: '👁️',
            title: 'Use BIMVision when…',
            body: "You're on Windows and need a free desktop viewer for occasional file inspection with no editing requirement.",
          },
        ],
      },
      {
        type: 'p',
        text: ["Start by running a validation check on your model — it takes under 30 seconds and tells you exactly what needs fixing. Then ", { text: 'see the 7 most common IFC validation errors', to: 'common-ifc-validation-errors' }, ' to understand what each issue means and how to fix it. For Revit-specific property export problems, the ', { text: 'IFC properties missing after export checklist', to: 'ifc-properties-missing-after-export' }, ' covers every cause.'],
      },
    ],
  },

  // ── Article #2 — "ifc model checker" primary keyword ────────────────────────

  {
    slug: 'ifc-model-checker-guide',
    title: 'IFC Model Checker: The Complete Guide to IFC Validation, Model Quality, and IDS',
    excerpt: "IFC model checker guide: schema, model quality (45 rules + Health Score), and IDS are three independent layers. Confusing them causes delivery failures. Complete breakdown for BIM coordinators.",
    seoTitle: 'IFC Model Checker: The Complete Guide to IFC Validation',
    seoDescription: 'Schema, model quality (45 rules + Health Score) and IDS are three independent layers. Confusing them causes delivery failures. The full breakdown.',
    date: '2026-06-28',
    readTimeMin: 20,
    category: 'Validation',
    categorySlug: 'validation',
    author: 'IFC Viewer Team',
    featured: false,
    keywords: ['ifc model checker', 'ifc model validation', 'ifc checker online', 'ids validation', 'ifc validation tool', 'buildingSMART IDS', 'ifc quality check', 'bim model validation'],
    faqs: [
      {
        q: 'Does passing Level 1 schema validation mean I can skip Level 2 quality checking?',
        a: "No. Level 1 and Level 2 measure completely different properties. A schema-valid file can have zero property sets, empty element names, no classification, and no ISO 19650 metadata — and score 20 on a quality check. You always need both. Level 1 means 'the file is correctly packaged'; Level 2 means 'the contents are what was requested'.",
      },
      {
        q: 'Is IDS a replacement for the buildingSMART Validation Service?',
        a: "No. IDS checks project-specific information requirements (Level 3). The buildingSMART Validation Service checks schema compliance (Level 1). They operate at completely different levels. An IDS-passing model that fails schema validation would be a logical contradiction — Level 1 integrity is a prerequisite for meaningful Level 3 checking.",
      },
      {
        q: 'Which IDS facets should I prioritise for a standard BIM delivery?',
        a: "The Property facet is the one to learn first: it asks for a named value in a property set on a given element type, such as a FireRating on every door. Classification comes next on projects that use Uniclass or OmniClass. The Entity facet appears in almost every specification as an applicability filter. Start with Entity + Property, add Classification if your EIR requires it.",
      },
      {
        q: 'Can I validate an IFC model without uploading it anywhere?',
        a: "Yes. Browser-based validators process the file entirely in your browser using WebAssembly. The IFC is not uploaded for the check — all 45 quality rules, the Health Score calculation, and the full IDS engine run client-side. For models with data handling restrictions, this is often the only compliant option.",
      },
      {
        q: 'What Health Score threshold should I specify in the BEP?',
        a: "≥ 80 is the standard threshold for CDE delivery and design coordination. ≥ 90 for LOD 300+ deliveries and ISO 19650 formal milestone submissions. ≥ 70 is acceptable for concept-stage internal reviews. Below 60, the model has structural quality problems and should not be delivered to any external party.",
      },
      {
        q: 'Can a single IFC model checker tool cover all three validation levels?',
        a: "Some tools do. IFC Viewer Online covers Level 1 (integrity rules), Level 2 (45-rule quality check with Health Score), and Level 3 (IDS 1.0 engine validated against all 100 official bSI testcases). Solibri covers Level 2 and Level 3 but not browser-based processing. The buildingSMART Validation Service covers Level 1 only.",
      },
    ],
    content: [
      {
        type: 'callout',
        variant: 'info',
        text: "TL;DR — There are three independent validation layers. Level 1 (IFC integrity) asks: is the file a valid IFC schema? Level 2 (model quality) asks: is the data complete and useful for coordination? Level 3 (IDS) asks: does the file meet this project's contractual information requirements? All three are needed before a formal delivery. Passing one says nothing about the others.",
      },
      {
        type: 'stat-row',
        stats: [
          { value: 3,  suffix: '',  label: 'independent validation layers' },
          { value: 45, suffix: '',  label: 'model quality rules' },
          { value: 6,  suffix: '',  label: 'IDS facets (buildingSMART 1.0)' },
          { value: 0,  suffix: '',  label: 'bytes uploaded — browser only' },
        ],
      },
      {
        type: 'p',
        text: "Every IFC delivery conversation eventually hits the same wall. The structural engineer says the file passed the validator. The BIM coordinator sees half the property sets missing and asks which validator. The client's EIR specifies IDS requirements nobody has checked. The CDE rejects the upload. Three weeks later, everyone is confused about what 'valid' even means.",
      },
      {
        type: 'p',
        text: "The confusion is understandable — the word 'validation' covers three completely different operations that share a name. Getting them untangled is one of the most consequential things a BIM coordinator can do for a project.",
      },
      { type: 'h2', text: 'Three Completely Different Validation Problems' },
      {
        type: 'p',
        text: "Think of a building permit application. The building control officer independently verifies three things: whether the drawings are legible and complete (file integrity), whether the design meets building regulations (quality and compliance), and whether it meets the client's specific brief (project requirements). A legible drawing can completely ignore fire regulations. A fire-compliant scheme can miss the client's acoustic specification entirely. These are separate questions with separate answers.",
      },
      {
        type: 'feature-grid',
        items: [
          {
            icon: '🔩',
            title: 'Level 1 — IFC Integrity',
            body: "Is the file a valid IFC according to ISO 10303-21 and ISO 16739-1? Are GlobalIds unique and format-compliant? Is the spatial hierarchy coherent? Schema-level binary checking.",
          },
          {
            icon: '📊',
            title: 'Level 2 — Model Quality',
            body: "Is the data actually useful for coordination? Are property sets populated? Do elements follow naming conventions? Are classifications present? This governs real deliveries — not schema compliance.",
          },
          {
            icon: '📋',
            title: 'Level 3 — IDS Validation',
            body: "Does the model satisfy this project's contractual information requirements? EIR and AIR requirements encoded as machine-readable IDS specifications, checked facet by facet against every element.",
          },
        ],
      },
      {
        type: 'p',
        text: "These three layers are completely independent. A file can be Level 1 schema-valid while being useless for coordination because no property sets were exported. An IDS check can pass for all declared requirements while the model has 400 duplicate GUIDs. A Health Score of 91 says nothing about whether the client's fire-rating requirements are encoded and met. Each layer answers a different question — all three are needed before a formal delivery.",
      },
      { type: 'h2', text: 'Level 1: IFC File Integrity — Is This a Valid IFC?' },
      {
        type: 'p',
        text: "Level 1 is schema checking. It answers a binary question: does this file conform to the IFC schema (ISO 16739-1) and the physical file format (ISO 10303-21 STEP)? Most IFC parsers silently accept files that fail Level 1 checks — they are permissive by design, because strict rejection would break too many workflows. That permissiveness hides the damage until it surfaces downstream.",
      },
      { type: 'h3', text: 'What Level 1 Integrity Checking Covers' },
      {
        type: 'ul',
        items: [
          "GlobalId uniqueness: every IfcRoot entity must have a unique 22-character GlobalId using IFC's base-64 alphabet. Duplicate GlobalIds are a schema violation that parsers accept but that silently corrupt BCF workflows, CDE versioning, and FM asset registers.",
          "GlobalId format compliance: the first character of a valid IFC GlobalId encodes values 0–3 only (two significant bits from a 128-bit UUID). Scripts that naively truncate UUIDs produce out-of-range leading characters — invalid by spec, tolerated by most parsers, rejected by strict validators. Our own check tests the length and the characters, not this first one.",
          "Spatial hierarchy completeness: the IFC schema mandates IfcProject → IfcSite → IfcBuilding → IfcBuildingStorey. Missing nodes (a Building directly under Project, a storey outside any building) are schema violations with real downstream consequences.",
          "IfcRelAggregates chain integrity: the relationship entities that build the spatial tree must reference existing entities. Dangling references — where a relationship points to a deleted or missing entity — break tree navigation in every downstream tool.",
          "IfcRelContainedInSpatialStructure: physical elements must be contained in a spatial element (typically IfcBuildingStorey). Elements with no containment relationship are orphans — invisible in most tools' spatial navigation.",
          "Exactly one IfcProject: every valid IFC file must contain exactly one IfcProject as the hierarchy root. Sub-models that omit it parse without error but have no spatial anchor.",
          "FILE_NAME and FILE_DESCRIPTION header fields: the STEP file header carries traceability metadata. ISO 19650-2 requires these to be populated — most tools leave them as empty strings.",
          "Geometry validity: non-manifold meshes, faces with zero area, bodies with reversed normal winding, self-intersecting boundary representations that fail to produce valid solids in receiving tools.",
        ],
      },
      { type: 'h3', text: 'What Level 1 Does NOT Check' },
      {
        type: 'ul',
        items: [
          "Whether property sets are populated or correct — a schema-valid model with zero Psets passes Level 1.",
          "Whether element names follow any project naming convention.",
          "Whether classification codes are present, correct, or consistent.",
          "Whether LOD quantity requirements (IfcElementQuantity at LOD 300+) are satisfied.",
          "Whether the model meets any project-specific or contractual information requirement.",
        ],
      },
      {
        type: 'callout',
        variant: 'warning',
        text: "The most dangerous validation mistake in BIM: a team runs the buildingSMART Validation Service, sees 'schema compliant', and considers the model validated. Schema compliance says nothing about data quality. A file where every element has Name='' and zero property sets is perfectly schema-valid and completely useless for coordination.",
      },
      { type: 'h3', text: 'The buildingSMART Validation Service for Level 1' },
      {
        type: 'p',
        text: "The buildingSMART IFC Validation Service (validate.buildingsmart.org) is the authoritative reference for Level 1 schema compliance — it uses the same engine deployed for IFC software certification. Run it when: you need to certify IFC output from a custom exporter, you're troubleshooting a file that parsers handle inconsistently, or a contract clause explicitly requires a buildingSMART schema certificate.",
      },
      {
        type: 'p',
        text: "What it does not do: check data quality, validate naming conventions, inspect property set completeness, check ISO 19650 metadata fields, or assess whether the model meets any project requirement. It is a schema tool, not a project delivery gate.",
      },
      {
        type: 'ifc-demo',
        modelId: 'office-architecture',
        title: 'Inspect a complex real-world IFC — all three validation layers',
        description: "A multi-storey office building exported from Revit. Open the Validation tab to see the full 45-rule quality report and Health Score. Then try loading an IDS specification to see Level 3 checking on the same model.",
        schema: 'IFC4',
        size: '14 MB',
        showProperties: true,
        allowFullscreen: true,
      },
      { type: 'h2', text: 'Level 2: Model Quality Checking — The Layer That Actually Governs Deliveries' },
      {
        type: 'p',
        text: "Model quality checking is the layer most BIM coordinators mean when they say 'IFC validation', even though they rarely call it by that name. It answers practical questions: Is the data here? Is it correct? Is it consistent? Can someone downstream actually use this model for coordination, cost planning, or FM?",
      },
      {
        type: 'p',
        text: "Unlike Level 1, quality checking is not binary. A model doesn't simply pass or fail — it has a quality profile across dozens of dimensions. The Health Score (0–100) aggregates these dimensions into a single number that can be written into a BEP, tracked across revisions, and attached to transmittals as evidence of delivery quality.",
      },
      { type: 'h3', text: 'What the 45-Rule Quality Check Covers' },
      {
        type: 'feature-grid',
        items: [
          {
            icon: '🔑',
            title: 'Core structural rules (18)',
            body: "Duplicate GUIDs, orphan elements, wrong containment, broken aggregates, missing IfcProject, empty element names, invalid storey placement. The rules that cause the most CDE rejections in practice.",
          },
          {
            icon: '📍',
            title: 'Spatial + file header (11)',
            body: "ISO 19650 metadata fields on IfcProject, FILE_NAME author and organisation population, site placement vs. shared coordinates, element-to-storey association, building storey completeness.",
          },
          {
            icon: '📋',
            title: 'LOD, classification, MEP (9)',
            body: "IfcElementQuantity presence at LOD 300+, IfcRelAssociatesClassification on structural and architectural elements, MEP system connectivity, proxy overuse (IfcBuildingElementProxy as a % of the model).",
          },
          {
            icon: '📐',
            title: 'Geometry + storey integrity (6)',
            body: "Element bounding box validity, storey elevation ordering, elements below the ground plane, floor slab absence from storey, coordinate origin offset from WCS, clash detection (optional rule, off by default).",
          },
        ],
      },
      { type: 'h3', text: 'The Health Score: Model Quality as a Single Number' },
      {
        type: 'p',
        text: "The Health Score uses logarithmic penalty weighting. Schema errors carry 3× the weight of warnings; warnings carry 3× the weight of info checks. The 1,000th instance of the same issue subtracts far fewer points than the 10th — this prevents large, dense models from appearing arbitrarily worse than small sparse models for the same underlying problem density. A model with 800 naming warnings can score 83; a model with 12 broken spatial references scores 41. Severity is what drives the score, not volume.",
      },
      {
        type: 'health-score',
        items: [
          { score: 31, label: 'Critical — structural failures, do not deliver' },
          { score: 58, label: 'Poor — significant remediation required' },
          { score: 74, label: 'Fair — acceptable for internal review only' },
          { score: 87, label: 'Good — CDE delivery ready' },
          { score: 96, label: 'Excellent — ISO 19650 milestone quality' },
        ],
      },
      {
        type: 'callout',
        variant: 'tip',
        text: "Put the threshold and the tool in the BEP — not just 'validate the IFC' but 'validate using [named tool], achieve Health Score ≥ 80 as measured before upload, attach the report to the transmittal'. Vague quality requirements produce vague quality. Specific, measurable requirements with named tools produce deliverable evidence.",
      },
      { type: 'h3', text: 'What Model Quality Checking Does NOT Do' },
      {
        type: 'ul',
        items: [
          "Verify project-specific information requirements — that is Level 3 (IDS). Quality rules are generic best-practice checks, not your EIR.",
          "Fix the model — quality checking produces a report. Remediation happens in the authoring tool or, for property and GUID fixes, in an IFC property editor.",
          "Provide the schema compliance certificate required by buildingSMART certification programs — that is Level 1 via the buildingSMART Validation Service.",
          "Tell you whether the model is geometrically correct — some geometry integrity checks are included, but a quality checker is not a clash detection or BIM authoring tool.",
        ],
      },
      { type: 'related', to: 'ifc-health-score', section: 'The 11 Quality Dimensions That Drive Your Score', why: 'The eleven dimensions a quality check scores, one by one.' },
      { type: 'h2', text: 'Level 3: IDS Validation — Exchange Requirements as Machine-Readable Code' },
      {
        type: 'p',
        text: "IDS (Information Delivery Specification) is a buildingSMART standard for encoding project-specific information requirements in a machine-readable XML format. It is the missing link between an EIR — which is a Word document — and a validation engine that can systematically check a model against it. IDS 1.0 became an official buildingSMART standard in 2023.",
      },
      { type: 'h3', text: 'What buildingSMART IDS Actually Is' },
      {
        type: 'p',
        text: "An IDS file is an XML document containing one or more specifications. Each specification has an applicability section (which elements does this apply to?) and a requirements section (what must those elements have?). The engine checks every element in the model that matches the applicability, verifies it satisfies all requirements, and reports pass or fail per element, per specification. The result is a machine-generated audit trail of contractual compliance.",
      },
      {
        type: 'p',
        text: "The buildingSMART reference test suite contains 100 official testcases that define the expected behaviour of any conforming IDS engine — they are the specification in runnable form. An IDS engine that passes all 100 testcases has demonstrated it will interpret .ids specifications consistently with the standard.",
      },
      { type: 'h3', text: 'The Six IDS Facets' },
      {
        type: 'ul',
        items: [
          "Entity: restricts applicability or requirements by IFC entity type (IFCWALL, IFCDOOR, IFCBEAM) and optionally predefined type. This is the filter most specifications start with.",
          "Attribute: checks IFC attribute values that sit directly on the entity — Name, Description, ObjectType, Tag, PredefinedType. Attributes are distinct from property sets and are checked differently.",
          "Property: checks a named property within a named property set (Pset_WallCommon.FireRating, Pset_DoorCommon.IsExternal). The most commonly used facet. Supports data type constraints and pattern matching on values.",
          "Classification: checks that elements carry a classification reference via IfcRelAssociatesClassification — Uniclass 2015, OmniClass, NBS, or a custom scheme. Can constrain the classification system name and code pattern.",
          "Material: checks that elements have an assigned material via IfcMaterial, IfcMaterialLayerSet, or IfcMaterialConstituentSet. Optionally constrains the material name — useful for fire-rating or sustainability requirements.",
          "PartOf: checks that elements participate in a required spatial or logical relationship — contained in a storey, aggregated into a building system, hosted in a specific building. The facet that enforces spatial hierarchy compliance for specific element types.",
        ],
      },
      {
        type: 'code',
        lang: 'xml',
        text: `<?xml version="1.0" encoding="UTF-8"?>
<ids:ids xmlns:ids="http://standards.buildingsmart.org/IDS"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://standards.buildingsmart.org/IDS ids_09.xsd">
  <ids:info>
    <ids:title>Stage 3 Architecture — EIR Data Requirements</ids:title>
    <ids:description>Fire safety and classification requirements.</ids:description>
    <ids:ifcVersion>IFC4</ids:ifcVersion>
  </ids:info>
  <ids:specifications>

    <!-- All walls must carry a fire rating property -->
    <ids:specification name="Wall FireRating required" minOccurs="1">
      <ids:applicability>
        <ids:entity>
          <ids:name><ids:simpleValue>IFCWALL</ids:simpleValue></ids:name>
        </ids:entity>
      </ids:applicability>
      <ids:requirements>
        <ids:property dataType="IFCLABEL">
          <ids:propertySet><ids:simpleValue>Pset_WallCommon</ids:simpleValue></ids:propertySet>
          <ids:baseName><ids:simpleValue>FireRating</ids:simpleValue></ids:baseName>
        </ids:property>
      </ids:requirements>
    </ids:specification>

    <!-- Structural walls must carry a Uniclass 2015 classification -->
    <ids:specification name="Structural wall classification" minOccurs="0">
      <ids:applicability>
        <ids:entity>
          <ids:name><ids:simpleValue>IFCWALL</ids:simpleValue></ids:name>
          <ids:predefinedType><ids:simpleValue>SOLIDWALL</ids:simpleValue></ids:predefinedType>
        </ids:entity>
      </ids:applicability>
      <ids:requirements>
        <ids:classification>
          <ids:system><ids:simpleValue>Uniclass 2015</ids:simpleValue></ids:system>
        </ids:classification>
      </ids:requirements>
    </ids:specification>

  </ids:specifications>
</ids:ids>`,
      },
      { type: 'h3', text: 'EIR → IDS: The Translation Step Most Teams Skip' },
      {
        type: 'p',
        text: "An EIR specifies what information the client needs. An IDS encodes those requirements so a machine can check them. The translation between the two is the step almost nobody does — because it requires someone who understands both the information requirements and the IDS XML schema well enough to write a specification that tests exactly what the EIR asks for, no more and no less.",
      },
      {
        type: 'p',
        text: "The consequence: teams either skip IDS entirely and rely on informal manual review at delivery, or use a generic IDS file that does not reflect their actual EIR. Both produce false confidence. An IDS check that passes against a generic specification tells you nothing about whether your specific client requirements are met.",
      },
      {
        type: 'callout',
        variant: 'warning',
        text: "IDS validates only what you specified. If your .ids file requires FireRating on walls but your EIR also requires IsExternal on doors, Uniclass codes on all structural elements, and IfcElementQuantity on slabs — and you didn't write those specifications — the IDS engine reports all requirements met while half your EIR is unchecked. The quality of an IDS check is only as good as the .ids file driving it.",
      },
      { type: 'h3', text: 'Profile-Based IDS: A Practical Starting Point' },
      {
        type: 'p',
        text: "Not every team writes IDS from scratch. A practical approach is to maintain a library of reusable IDS profiles: one for Stage 3 architecture, one for MEP Stage 4, one for structural handover. Each profile covers the most common requirements for that phase and discipline, and is extended per-project with client-specific additions. IDS profiles can be loaded directly into the validation engine and composed — you can run multiple .ids files against the same model and aggregate the results.",
      },
      { type: 'tool', id: 'validator', why: 'Runs all three levels — integrity, quality rules and IDS — in the browser.' },
      { type: 'h2', text: 'How the Three Levels Work Together — The Validation Pipeline' },
      {
        type: 'p',
        text: "The three layers form a quality gate that a model passes through in sequence. Each level has a different cadence: Level 1 runs on every export (a sanity check), Level 2 runs before any CDE upload (the quality gate), Level 3 runs before formal delivery milestones (the contract check). Running them out of order wastes time — there is no value in running IDS against a file with a broken spatial hierarchy.",
      },
      {
        type: 'code',
        lang: 'text',
        text: `
  ┌──────────────────────────────────────────────────────┐
  │  EXPORT IFC from authoring tool                      │
  │  (Revit, ArchiCAD, Tekla, Allplan, Vectorworks…)     │
  └───────────────────────┬──────────────────────────────┘
                          │
                          ▼
  ┌──────────────────────────────────────────────────────┐
  │  LEVEL 1 — IFC Integrity                             │
  │  • GlobalId uniqueness & format (22 characters)      │
  │  • Spatial hierarchy: Project→Site→Building→Storey   │
  │  • IfcRelAggregates chain integrity                  │
  │  • IfcRelContainedInSpatialStructure (no orphans)    │
  │  • Exactly one IfcProject                            │
  │  • FILE_NAME header traceability fields              │
  └─────────┬────────────────────────────────────────────┘
  Fail ◄────┤  Fix in authoring tool (or IFC property editor)
            │  Pass
            ▼
  ┌──────────────────────────────────────────────────────┐
  │  LEVEL 2 — Model Quality (45 rules)                  │
  │  • Naming conventions / empty element names          │
  │  • Property set completeness (Pset_WallCommon etc.)  │
  │  • ISO 19650 metadata (IfcProject.LongName etc.)     │
  │  • Classification presence and consistency           │
  │  • LOD quantity sets, proxy audit, MEP connectivity  │
  │  → Health Score 0–100                                │
  └─────────┬────────────────────────────────────────────┘
  Score<80 ◄┤  Fix properties / names in IFC editor or authoring tool
            │  Score ≥ 80
            ▼
  ┌──────────────────────────────────────────────────────┐
  │  LEVEL 3 — IDS Validation                            │
  │  • Project-specific EIR / AIR requirements           │
  │  • .ids specification(s) for this milestone          │
  │  • Six facets: entity, attribute, property,          │
  │    classification, material, partOf                  │
  └─────────┬────────────────────────────────────────────┘
  Fail ◄────┤  Fix per IDS issue report → export BCF → remediate
            │  All requirements met
            ▼
  ┌──────────────────────────────────────────────────────┐
  │  DELIVER TO CDE                                      │
  │  Attach: Health Score report + IDS pass certificate  │
  └──────────────────────────────────────────────────────┘
`,
      },
      { type: 'h2', text: 'The Comparison Table: Level 1 vs Level 2 vs Level 3' },
      {
        type: 'table',
        headers: ['Dimension', 'L1: IFC Integrity', 'L2: Model Quality', 'L3: IDS Validation'],
        rows: [
          ['Question answered', 'Is the file a valid IFC schema?', 'Is the data useful for coordination?', 'Does it meet project information requirements?'],
          ['Standard', 'ISO 10303-21 (STEP), ISO 16739-1 (IFC)', 'BIM best practice, ISO 19650 norms', 'buildingSMART IDS 1.0 (XML schema)'],
          ['Defined by', 'buildingSMART (fixed schema)', 'BIM team / EIR (project-agreed rules)', 'Client / employer (per-project)'],
          ['Output', 'Pass / Fail + schema error list', 'Health Score 0–100 + prioritised issue list', 'Pass / Fail per specification'],
          ['Can replace others?', 'No', 'No', 'No — all three needed'],
          ['Cadence', 'Every IFC export', 'Before CDE upload', 'Before delivery milestone'],
          ['Passes but fails another?', 'Zero Psets, no names → L1 pass, L2 fail', 'Fire rating missing (IDS spec) → L3 fail', 'Duplicate GUIDs, broken hierarchy'],
          ['Example tools', 'bSmart Validator, IFC Viewer Online', 'IFC Viewer Online, Solibri, IfcOpenShell', 'IFC Viewer Online (IDS engine), Solibri'],
        ],
      },
      { type: 'h2', text: 'When to Use the buildingSMART Validation Service — An Honest Assessment' },
      {
        type: 'p',
        text: "The buildingSMART IFC Validation Service checks files against the official schema using a multi-part engine: STEP physical file syntax, IFC schema EXPRESS rules, informal proposition rules derived from the spec, and normative IFC constraint rules. It is the reference tool for Level 1 schema compliance.",
      },
      { type: 'h3', text: 'Use it when' },
      {
        type: 'ul',
        items: [
          "Certifying IFC export from a custom exporter: the buildingSMART checker produces the reference result used for software certification. No other tool's output substitutes for it in certification contexts.",
          "Diagnosing parser inconsistency: when a file opens cleanly in one tool and errors in another, the buildingSMART checker establishes which behaviour is schema-correct. This is diagnostically valuable even if the file is otherwise usable.",
          "A contract clause requires it: some procurement specifications reference buildingSMART schema compliance as a delivery requirement. In that case, the certificate from the official service is what satisfies the clause.",
          "Validating an IDS file itself: the buildingSMART IDS schema validator checks whether your .ids file is a valid IDS document — distinct from running it against a model.",
        ],
      },
      { type: 'h3', text: 'Do not use it as a substitute for' },
      {
        type: 'ul',
        items: [
          "Model quality checking — the service does not check property set completeness, naming conventions, classification, or any data quality rule.",
          "Project-specific validation — schema compliance says nothing about whether the model meets the client's EIR.",
          "Pre-CDE delivery confirmation — a schema-valid model with empty Psets and blank names will pass the buildingSMART checker and fail any meaningful quality gate.",
        ],
      },
      {
        type: 'callout',
        variant: 'info',
        text: "The buildingSMART Validation Service requires file upload. For models containing sensitive asset data, residential occupant information, or metadata that qualifies as personal data under GDPR, check whether upload to a third-party service is compliant with your project's data handling requirements before using it.",
      },
      { type: 'h2', text: 'Cloud IFC Validator vs Browser-Based IFC Validator' },
      {
        type: 'p',
        text: "The distinction between cloud validation (file uploaded to a remote server) and browser-based validation (file processed locally via WebAssembly) matters more than most teams realise — especially for government, defence, and sensitive commercial projects.",
      },
      {
        type: 'comparison',
        left: {
          label: 'Browser-Based Validation',
          color: 'accent',
          items: [
            'IFC file not uploaded for the check',
            'GDPR compliant by design — no data transfer',
            'Works offline: site visits, restricted networks',
            'No upload quota or file size restriction',
            'Instant feedback — no network round-trip latency',
            'Consistent performance independent of server load',
            'No account, API key, or subscription required',
            'Works on government-restricted network environments',
          ],
        },
        right: {
          label: 'Cloud Validation',
          color: 'muted',
          items: [
            'File uploaded to remote server for processing',
            'Data processing agreement (DPA) required for GDPR',
            'Suited for automated CI/CD validation pipelines',
            'Central audit log across projects and teams',
            'API and webhook integration for delivery automation',
            'Scales horizontally for batch model processing',
            'Can run headless without a browser session',
            'Results queryable across historical runs',
          ],
        },
      },
      { type: 'h3', text: 'When Cloud Validation Makes Sense' },
      {
        type: 'ul',
        items: [
          "Automated CI/CD pipelines: when validation should trigger automatically every time a model is committed or uploaded — similar to how software teams run automated tests on every code push. Cloud APIs with webhooks are the right architecture here.",
          "Organisation-wide audit: when a BIM manager needs a central record of validation runs across multiple projects and teams. Cloud services can aggregate and trend data across runs in ways per-machine tools cannot.",
          "Batch processing: auditing a library of existing models — all IFC files delivered to a CDE over the past two years — is practical in cloud batch mode and impractical to do manually in a browser.",
          "Non-sensitive models: for projects where data handling requirements do not prohibit cloud upload, cloud validators offer CI/CD integration that browser tools do not match.",
        ],
      },
      { type: 'h3', text: 'When Browser-Based Is the Better Choice' },
      {
        type: 'ul',
        items: [
          "Government and defence projects: models for public infrastructure, defence facilities, and secure assets routinely carry data handling restrictions that prohibit upload to third-party services. Browser-based validation is the only compliant option.",
          "Sensitive residential and commercial schemes: BIM models often contain occupant information, owner addresses, and asset metadata that qualifies as personal data under GDPR Article 4. Processing these on a third-party server without a valid DPA and legal basis is non-compliant.",
          "Site and field use: a 200 MB IFC file over a 4G connection uploads slowly and unreliably. Browser validation processes it locally in seconds with no dependency on uplink bandwidth.",
          "Pre-validation before cloud upload: even when a team uses a cloud validator as the formal gate, running a browser-based check first catches obvious issues without the upload — reducing cloud usage costs and upload frequency.",
        ],
      },
      {
        type: 'callout',
        variant: 'warning',
        text: "GDPR Article 4 defines personal data broadly — it includes building occupant names, owner addresses, and sometimes asset reference codes if they link back to identifiable individuals. Before uploading an IFC file to any cloud service, verify whether the model contains personal data and whether your organisation has a valid legal basis, a signed DPA, and appropriate data transfer safeguards in place.",
      },
      { type: 'h2', text: 'Six Validation Mistakes BIM Teams Make — and What They Actually Mean' },
      { type: 'h3', text: 'Mistake 1: "IDS passed — the model is good"' },
      {
        type: 'p',
        text: "IDS validates only what the .ids specification declares. If your file requires FireRating on walls but your EIR also requires IsExternal on doors, Uniclass codes on structural elements, and quantity sets on slabs — and those were not written into the specification — the engine reports all requirements met while half your EIR is unchecked. An IDS pass is a contractual confirmation against a specific specification. It is not a general quality certificate.",
      },
      { type: 'h3', text: 'Mistake 2: "The buildingSMART checker said it\'s valid"' },
      {
        type: 'p',
        text: "Schema validity is the floor, not the ceiling. A file where every element has Name='' and zero property sets is perfectly schema-valid. A model with no IfcElementQuantity, no classification, and every physical element placed directly in IfcSite rather than a storey is perfectly schema-valid. Passing the buildingSMART checker means the STEP file is correctly formatted — it says nothing about whether the data is useful.",
      },
      { type: 'h3', text: 'Mistake 3: "I can open it in a viewer, so it\'s fine"' },
      {
        type: 'p',
        text: "IFC viewers are permissive by design — they are built to display geometry regardless of data quality. A viewer that refused to open schema-invalid or data-poor files would be unusable. Geometry rendering correctly tells you nothing about property set completeness, naming conventions, GUID stability, classification, or any of the 45 quality dimensions. Viewing a file is categorically different from validating it.",
      },
      { type: 'h3', text: 'Mistake 4: Checking geometry only, ignoring property data' },
      {
        type: 'p',
        text: "A common reflex is to open the IFC, inspect the 3D model, and if the building looks right, declare the file done. Geometry accounts for roughly 30% of what makes an IFC file useful. Property sets, classifications, element names, type assignments, and quantity sets are what FM systems, cost managers, and CDE asset registers actually consume. A geometrically correct file with blank property sets fails handover.",
      },
      { type: 'h3', text: 'Mistake 5: Validating once, at the delivery deadline' },
      {
        type: 'p',
        text: "Treating validation as the final step before a CDE submission means remediating issues under pressure with no buffer. A model with 800 validation issues discovered the day before the deadline will either be delivered with known problems or miss the deadline. The correct cadence: Level 1 after every export, Level 2 before every internal review (weekly minimum), Level 3 two weeks before each formal milestone.",
      },
      { type: 'h3', text: 'Mistake 6: Ignoring GUID stability across re-exports' },
      {
        type: 'p',
        text: "Duplicate GUIDs within a file are a Level 1 issue and are detectable by any validator. But GUID instability across re-exports — where the same element gets a different GlobalId each time the model is exported — is invisible to single-file validation. When GlobalIds drift between revisions, every BCF comment, CDE element reference, and FM asset tag silently becomes a dangling reference. This requires a two-revision comparison and a check of export settings, not just single-file validation.",
      },
      { type: 'h2', text: 'A Practical Validation Workflow for BIM Coordinators' },
      {
        type: 'ol',
        items: [
          "After every IFC export: run a Level 1 check. Takes under 30 seconds in any browser-based validator. Fix GlobalId duplicates, orphan elements, and spatial hierarchy breaks before they compound across revisions.",
          "Before every internal review (weekly or per-sprint): run a full Level 2 quality check. Review the Health Score trend. A score declining across revisions means new issues are being introduced — find the source before it becomes a pattern.",
          "On receipt of any discipline model from a third party: run Level 1 and Level 2 before federating. A model you receive may carry issues you inherit into the coordination model — detect them immediately, not three weeks into coordination on a broken federation.",
          "Two weeks before any formal milestone delivery: run all three levels. Health Score ≥ 80 target before IDS. Two weeks gives time to remediate without pressure. Flag early — do not absorb the buffer.",
          "Before uploading to the CDE: run Level 2 and Level 3. Attach the Health Score certificate and IDS pass report to the transmittal. This creates a documented audit trail and gives the information manager everything needed to accept the delivery.",
          "After any authoring tool version upgrade or change to export settings: re-establish the GUID stability baseline by comparing two consecutive exports. A Revit upgrade or a changed export configuration can silently change GlobalId generation behaviour.",
        ],
      },
      {
        type: 'callout',
        variant: 'tip',
        text: "Automate the cadence: set a recurring calendar reminder for Level 2 validation before every coordination meeting. Treat a declining Health Score as a sprint issue, not a pre-delivery emergency. The teams that arrive at delivery milestones with high scores are the ones that ran weekly checks — not the ones that ran it once the night before.",
      },
      { type: 'h2', text: 'Expert Tips' },
      {
        type: 'feature-grid',
        items: [
          {
            icon: '⚡',
            title: 'Triage by penalty, not count',
            body: "Don't fix issues in order of volume — fix them in order of Health Score impact. Three missing IfcProject metadata fields can cost 15 points. Eight hundred naming warnings might cost 8 points total. Use the severity breakdown to triage by impact.",
          },
          {
            icon: '🔒',
            title: 'Lock export settings in a template',
            body: "Every time export settings are manually reconfigured, there is risk of drifting to a different configuration. Create a named IFC export setup in your authoring tool, commit it to the project template, and document the required settings in the BEP. Configuration drift is the root cause of most 'it worked last time' export problems.",
          },
          {
            icon: '📁',
            title: 'Translate EIR to IDS at project start',
            body: "Translate the most critical EIR clauses into an IDS specification in the first two weeks of the project. Even a partial .ids file — five or six specifications — is better than full manual EIR review at delivery time, and catches systematic data gaps early when they are cheap to fix.",
          },
          {
            icon: '🌐',
            title: 'Validate each discipline model before federating',
            body: "Issues from one discipline model can mask or interact with issues from another in a federation. Validate clean inputs, federate clean. Running validation only on the coordination model after federation makes it harder to assign issues to the correct originator.",
          },
        ],
      },
      { type: 'h2', text: 'Frequently Asked Questions' },
      { type: 'h3', text: 'Does passing Level 1 mean I can skip Level 2?' },
      {
        type: 'p',
        text: "No. Level 1 and Level 2 measure completely different properties of a file. A schema-valid file (Level 1) can have zero property sets, empty element names, no classification, and no ISO 19650 metadata — and score 20 on a quality check (Level 2). You always need both. Think of Level 1 as 'the file is correctly packaged' and Level 2 as 'the contents of the package are what was requested'.",
      },
      { type: 'h3', text: 'Is IDS a replacement for the buildingSMART Validation Service?' },
      {
        type: 'p',
        text: "No. IDS checks project-specific information requirements (Level 3). The buildingSMART Validation Service checks schema compliance (Level 1). They operate at completely different levels and address different questions. An IDS-passing model that fails schema validation would be a logical contradiction — Level 1 integrity is a prerequisite for meaningful Level 3 checking.",
      },
      { type: 'h3', text: 'Which IDS facets should I prioritise for a standard BIM delivery?' },
      {
        type: 'p',
        text: "The Property facet is the one to learn first: it asks for a named value in a property set on a given element type, such as a FireRating on every door. Classification comes next on projects that use Uniclass or OmniClass. The Entity facet appears in almost every specification as an applicability filter. Material and PartOf address specific contractual requirements. Start with Entity + Property, add Classification if your EIR requires it, and expand from there.",
      },
      { type: 'h3', text: 'Can I validate an IFC without uploading it anywhere?' },
      {
        type: 'p',
        text: "Yes. Browser-based validators process the file entirely in your browser using WebAssembly. The IFC is not uploaded for the check — all 45 quality rules, the Health Score calculation, and the full IDS engine run client-side. For models with data handling restrictions — government assets, sensitive residential data, defence infrastructure — this is often the only compliant option.",
      },
      { type: 'h3', text: 'What Health Score threshold should I specify in the BEP?' },
      {
        type: 'p',
        text: "≥ 80 is the standard threshold for CDE delivery and design coordination. ≥ 90 for LOD 300+ design development deliveries and ISO 19650 formal milestone submissions. ≥ 70 is acceptable for concept-stage internal reviews. Below 60, the model has structural quality problems and should not be delivered to any external party under any circumstance.",
      },
      { type: 'h3', text: 'Can a single tool cover all three validation levels?' },
      {
        type: 'p',
        text: "Some tools do. IFC Viewer Online covers Level 1 (integrity rules including GUID, hierarchy, and file header checks), Level 2 (45-rule quality check with Health Score), and Level 3 (IDS 1.0 engine validated against all 100 official bSI testcases). Solibri covers Level 2 and Level 3 with a more sophisticated rule engine but no browser-based processing. The buildingSMART Validation Service covers Level 1 only. IfcOpenShell can be scripted for Level 1 and Level 2.",
      },
      { type: 'h2', text: 'Summary' },
      {
        type: 'pull-quote',
        text: "Schema-valid is not project-valid. Project-valid is not EIR-compliant. All three validation layers are needed — and conflating them is the root cause of most formal delivery failures.",
        cite: 'IFC Viewer Blog',
      },
      {
        type: 'feature-grid',
        items: [
          {
            icon: '🔩',
            title: 'Level 1: Run on every export',
            body: "Schema integrity, GlobalId uniqueness and format, spatial hierarchy. Takes 30 seconds. Catches the structural failures that silently corrupt BCF, CDE versioning, and FM asset registers downstream.",
          },
          {
            icon: '📊',
            title: 'Level 2: Gate every CDE delivery',
            body: "45 quality rules, Health Score, naming conventions, property set completeness, ISO 19650 metadata. Require ≥ 80 in your BEP and EIR. This is the layer that makes a model useful — not just parseable.",
          },
          {
            icon: '📋',
            title: 'Level 3: Verify before every milestone',
            body: "IDS specifications that encode your EIR and AIR in machine-readable form. Translate the critical clauses at project start, not the week before delivery. An IDS pass is a documented contractual audit trail.",
          },
        ],
      },
      {
        type: 'p',
        text: ["Run a full quality check on your current model — under 30 seconds in any browser, nothing uploaded. Then read the ", { text: 'IFC Health Score guide', to: 'ifc-health-score-guide' }, " to understand how the score is calculated and what threshold to set in your BEP. If property values or GUIDs need fixing on a received file, the ", { text: 'free online IFC editor guide', to: 'ifc-editor-online' }, " covers non-destructive property editing without a round-trip through the authoring tool. And for the most common structural failures that cause Level 1 rejections, see ", { text: 'the 7 most common IFC validation errors', to: 'common-ifc-validation-errors' }, "."],
      },
    ],
  },

  // ── Article #4 — "IFC Health Score" / "IFC model quality" (definitive reference)

  {
    slug: 'ifc-health-score',
    title: 'IFC Health Score: The Definitive Guide for BIM Coordinators and Managers',
    excerpt: "An IFC Health Score is not a percentage — it is a decision-making tool. How it is calculated, what each band means, how to set thresholds in the BEP, and how to use it as a quality gate at every project stage.",
    seoTitle: 'IFC Health Score: The Definitive Guide for Coordinators',
    seoDescription: 'A Health Score is not a percentage, it is a decision-making tool. How it is calculated, what each band means, and how to set thresholds in the BEP.',
    date: '2026-06-28',
    readTimeMin: 22,
    category: 'Validation',
    categorySlug: 'validation',
    author: 'IFC Viewer Team',
    featured: true,
    keywords: [
      'IFC Health Score', 'IFC model quality', 'IFC validation score', 'BIM model quality',
      'IFC quality check', 'IFC validation', 'IFC model checker', 'BIM QA',
      'OpenBIM validation', 'IFC quality assessment', 'model health score',
    ],
    faqs: [
      {
        q: 'What is an IFC Health Score?',
        a: "An IFC Health Score is a 0–100 number that summarises the structural and data quality of an IFC model against a set of validation rules. It is not a percentage of rules passed — it is a weighted, logarithmic penalty model where structural errors carry more weight than data warnings. A score of 80+ is generally considered suitable for CDE delivery; below 60 indicates structural problems that will cause failures in downstream tools.",
      },
      {
        q: 'How is an IFC Health Score calculated?',
        a: "The score starts at 100. Each validation rule failure subtracts points using a logarithmic decay function — the first few instances subtract more than later instances of the same rule. Schema errors (structural failures like missing IfcProject or broken hierarchy) carry three times the penalty weight of data warnings (such as naming inconsistencies). Logarithmic scaling prevents a large model from scoring worse than a small model for the same underlying problem density.",
      },
      {
        q: 'What IFC Health Score should I specify in the BEP?',
        a: "≥ 80 is the standard threshold for CDE delivery and cross-discipline coordination. ≥ 90 for ISO 19650 formal milestone submissions and LOD 300+ design development deliveries. ≥ 70 is acceptable for concept-stage internal reviews only. Specify the threshold in the EIR (contractual) as well as the BEP — only the EIR creates a legally enforceable quality gate.",
      },
      {
        q: 'Can a model score 100 and still have quality problems?',
        a: "Yes. A Health Score measures 45 structural and data quality rules. It does not measure IDS compliance (project-specific information requirements), semantic accuracy (whether property values are factually correct), or design intent. A model with syntactically correct but factually wrong property values will score 100. The score confirms structural and data completeness, not project correctness.",
      },
      {
        q: 'Does a high Health Score mean I can skip IDS validation?',
        a: "No. The Health Score and IDS validation answer different questions. The Health Score asks: is this model well-formed and data-complete? IDS asks: does this model meet the specific information requirements of this project? A model can score 95 and fail IDS validation because it is missing the Pset_WallCommon values required by the EIR. Both checks are always necessary.",
      },
      {
        q: 'Is a Health Score of 100 always the goal?',
        a: "Not always. The appropriate threshold depends on delivery stage and project type. A concept design review might accept 70. A CDE delivery requires 80. An ISO 19650 formal submission targets 90+. Pursuing 100 at the concept stage wastes effort that should go into design development. Define the threshold for each delivery milestone in the BEP and EIR — then validate against that threshold, not the maximum.",
      },
    ],
    content: [
      {
        type: 'callout',
        variant: 'info',
        text: "TL;DR — A Health Score is a 0–100 decision signal, not a percentage. 80+ means deliver. Below 60 means structural problems exist. The score tells you whether to deliver now; the rule breakdown tells you what to fix. Set the threshold in your EIR, not just the BEP.",
      },
      {
        type: 'stat-row',
        stats: [
          { value: 45, suffix: '', label: 'quality rules checked' },
          { value: 100, suffix: '', label: 'max score (not always the goal)' },
          { value: 80, suffix: '+', label: 'target for CDE delivery' },
          { value: 0, suffix: ' bytes', label: 'uploaded to validate' },
        ],
      },
      { type: 'h2', text: 'What an IFC Health Score Actually Is — and Is Not' },
      {
        type: 'p',
        text: "Every BIM project has a vague quality requirement in the BEP. 'Deliver a quality IFC.' Nobody defines what that means until a model gets rejected at the CDE, a clash session is wasted on orphan elements, or a handover package is missing half its asset data. The IFC Health Score exists to make that vague requirement concrete — a single number, calculated the same way every time, on every machine, by every tool that implements it.",
      },
      {
        type: 'p',
        text: "But the most common mistake is treating it as a percentage. It is not. A score of 73 does not mean 73% of something is correct. It is a weighted, severity-adjusted, logarithmically-scaled quality signal. Understanding that distinction changes how you set thresholds, how you interpret results, and how you communicate quality to project stakeholders who do not work inside IFC files.",
      },
      {
        type: 'comparison',
        left: {
          label: 'A Health Score IS',
          color: 'accent',
          items: [
            'A 0–100 weighted summary of structural and data quality',
            'A contractable deliverable criterion — it belongs in the EIR',
            'A decision signal: can I deliver this model today?',
            'A progress indicator that updates on every validation run',
            'Comparable across model versions, disciplines, and team members',
            'Affected by severity (errors penalise more than warnings)',
            'Logarithmically scaled (10,000 name warnings ≠ 10,000 × 1 name warning)',
          ],
        },
        right: {
          label: 'A Health Score IS NOT',
          color: 'muted',
          items: [
            'A percentage of validation rules passed',
            'A measure of design correctness or project accuracy',
            'A replacement for IDS / EIR compliance checking',
            'A guarantee that property values are semantically correct',
            'A substitute for BIM Coordinator professional review',
            'An absolute measure — thresholds are project- and stage-specific',
            'A tool score — the same model gives the same score in any tool implementing the same rules',
          ],
        },
      },
      { type: 'h2', text: 'Why Traditional Validation Reports Create Decision Paralysis' },
      {
        type: 'p',
        text: "A standard validation report on a mid-complexity Revit export typically contains between 200 and 1,200 individual issues across 8 to 12 rule categories. It tells you everything and nothing at the same time. The Information Manager sees 847 issues and rejects the model. The BIM Coordinator opens the report, scrolls past 620 naming convention warnings (all the same rule), and finds three actually critical errors buried on page 12.",
      },
      {
        type: 'p',
        text: "The problem is that raw issue counts are uninformative without severity weighting. A model with 800 naming warnings and zero structural errors is categorically different from a model with 12 broken spatial hierarchies and a missing IfcProject. A Health Score collapses that distinction into a single, actionable number — and the rule breakdown beneath it gives the prioritised action list.",
      },
      {
        type: 'pull-quote',
        text: "A report with 847 issues tells you there are problems. A Health Score of 74 tells you whether you can deliver today — and a score of 34 tells you to stop coordination until it is fixed.",
        cite: 'IFC Viewer Blog',
      },
      { type: 'h2', text: 'How a Health Score Is Calculated' },
      {
        type: 'p',
        text: "The calculation starts at 100 and subtracts points for every rule failure. Two mechanisms prevent the score from becoming a simple issue count:",
      },
      {
        type: 'feature-grid',
        items: [
          {
            icon: '⚖️',
            title: 'Severity weighting',
            body: "Schema errors (structural failures: missing IfcProject, broken aggregates, circular references) carry 3× the penalty of quality warnings (empty names, missing classifications). This reflects the actual impact hierarchy — a structural failure breaks downstream tools; a naming warning does not.",
          },
          {
            icon: '📉',
            title: 'Logarithmic decay',
            body: "The first occurrence of a rule failure subtracts more points than the thousandth. A model with 10 duplicate GUIDs and a model with 10,000 duplicate GUIDs are different in severity — but not 1,000× different. Logarithmic scaling prevents file size from contaminating the quality signal.",
          },
        ],
      },
      {
        type: 'code',
        lang: 'text',
        text: `Conceptual scoring model:

  score = 100

  for each failing rule:
    base_penalty = rule.severity_weight × log(1 + issue_count)
    score -= base_penalty

  Severity weights:
    schema_error  → 3.0×   (missing IfcProject, broken hierarchy, duplicate GUIDs)
    quality_error → 1.5×   (missing property sets, wrong container placement)
    warning       → 1.0×   (naming conventions, missing classifications)
    info          → 0.3×   (optional metadata gaps, non-critical omissions)

  score = max(0, score)

Note: The actual formula is proprietary to each tool implementation.
This is the conceptual model — the penalty shape, not the exact coefficients.`,
      },
      {
        type: 'callout',
        variant: 'info',
        text: "The logarithmic scale is the reason a model with 10,000 naming warnings can still score 81 — while a model with 6 broken spatial hierarchies scores 52. Both are real outcomes. The score is not counting issues; it is measuring the quality impact those issues represent.",
      },
      { type: 'tool', id: 'validator' },
      { type: 'h2', text: 'The 11 Quality Dimensions That Drive Your Score' },
      {
        type: 'p',
        text: "The 45 validation rules group into eleven quality dimensions. Understanding which category is driving your score down tells you where to focus remediation effort before the next validation run:",
      },
      {
        type: 'ul',
        items: [
          "Schema integrity — Does the file contain exactly one IfcProject? Are all aggregate relationships pointing to existing entities? Are there circular spatial references?",
          "GlobalId uniqueness and format — Are all GlobalIds unique within the file? Is each one made of 22 characters of the IFC base-64 alphabet?",
          "Spatial hierarchy — Is the containment chain Project → Site → Building → Storey → physical element intact for all elements?",
          "Element containment — Are any physical elements orphaned (no spatial container), or placed directly inside IfcBuilding or IfcSite instead of a storey?",
          "Element naming — Are Name and Description fields populated on all IfcRoot entities that represent physical elements or spaces?",
          "Property set completeness — Are the expected standard property sets (Pset_WallCommon, Pset_SpaceCommon, etc.) present and populated on the element types that require them?",
          "ISO 19650 metadata — Are IfcProject.LongName, Description, and ObjectType populated? Are the FILE_NAME header author and organization fields non-empty?",
          "Classification — Do physical elements carry an IfcRelAssociatesClassification relationship? Is the classification system consistent across the file?",
          "Material assignments — Do structural, architectural, and finishing elements have material layer set or material profile set definitions?",
          "Geometry integrity — Are there degenerate faces, self-intersecting surfaces, or non-manifold geometry that will cause failures in clash detection and quantity takeoff?",
          "LOD consistency — Does the property set density match the declared Level of Development? An LOD 300 delivery missing area and volume quantities fails this check.",
        ],
      },
      { type: 'h2', text: 'Score Ranges: What Each Band Means and What to Do' },
      {
        type: 'health-score',
        items: [
          { score: 97, label: 'Excellent — ISO 19650 ready' },
          { score: 89, label: 'Very Good — CDE delivery ready' },
          { score: 77, label: 'Acceptable — review before formal delivery' },
          { score: 61, label: 'Poor — significant corrections needed' },
          { score: 38, label: 'Critical — do not deliver' },
        ],
      },
      {
        type: 'table',
        headers: ['Score Range', 'Band', 'Interpretation and action'],
        rowHeaders: true,
        rows: [
          ['95 – 100', 'Excellent ✅', 'Suitable for all formal deliveries including ISO 19650 submissions. Minor or no rule failures. No action needed.'],
          ['85 – 94', 'Very Good 🟢', 'Minor data completeness issues. CDE-ready for standard coordination. Resolve remaining failures before LOD 300+.'],
          ['70 – 84', 'Acceptable 🟡', 'Meaningful data quality gaps. Acceptable for internal review and concept design. Must be reviewed and improved before any cross-discipline coordination or CDE upload.'],
          ['50 – 69', 'Poor 🟠', 'Significant structural or data problems. Not suitable for coordination. Fix all schema errors first, then address the highest-impact data quality rules.'],
          ['Below 50', 'Critical 🔴', 'Fundamental structural failures: orphan elements, broken hierarchy, missing IfcProject, circular refs. Return to authoring tool. Do not deliver under any circumstance.'],
        ],
      },
      {
        type: 'p',
        text: "These ranges are a starting framework. The appropriate threshold for your project depends on the delivery stage, contractual requirements, and what the receiving party's tools can tolerate. A highway authority accepting infrastructure IFC files for a GIS system may require ≥ 90 at every exchange; a small residential practice doing internal coordination may work comfortably at ≥ 70 during design development. The bands above reflect industry consensus, not a single fixed rule.",
      },
      {
        type: 'callout',
        variant: 'tip',
        text: "If you are setting a threshold for the first time and have no project history to calibrate from: start at ≥ 80 for CDE delivery. Run validation on your last three IFC exports to see where your team currently lands. If you are routinely scoring 65, an 80 target with a remediation plan is more useful than a 90 target your team cannot reach.",
      },
      { type: 'related', to: 'ifc-acceptance-criteria', section: 'When to accept a model that failed', why: 'Scores are thresholds, not verdicts: when a model below the line can still be accepted.' },
      { type: 'h2', text: 'Three Real Project Scenarios: Health Scores in Context' },
      {
        type: 'p',
        text: "Abstract thresholds are easier to apply when you have seen them against real models. The following scenarios are composites drawn from common patterns seen across architectural, MEP, and infrastructure IFC deliveries.",
      },
      { type: 'h3', text: 'Scenario 1: Architectural IFC — Score 95' },
      {
        type: 'p',
        text: "A mid-sized commercial office building, LOD 300, exported from ArchiCAD 27. The validation report shows 43 issues: 38 naming convention warnings across generic annotation elements ('Annotation-001' instead of a descriptive name), and 5 instances of missing material assignments on curtain wall panels. No schema errors. No duplicate GUIDs. Spatial hierarchy is intact. IfcProject metadata is fully populated. ISO 19650 file header is complete. The score is 95. The BEP requires ≥ 85 for CDE delivery. Decision: deliver as-is, note the naming issues as a non-blocking comment in the transmittal, schedule material assignment correction in the next revision.",
      },
      { type: 'h3', text: 'Scenario 2: MEP Services IFC — Score 68' },
      {
        type: 'p',
        text: "A full mechanical and electrical services model, LOD 250, exported from Revit 2025 MEP. Score: 68. The rule breakdown shows the causes in priority order: 214 duplicate GlobalIds (high severity — elements copied from an older linked model kept its IfcGUID values), 89 elements placed directly inside IfcBuilding instead of a storey (spatial containment failure — HVAC risers that cross multiple floors were placed at the building level rather than anchored to the basement storey), 44 IfcFlowTerminal elements with no classification (Uniclass was required by the EIR), and 312 naming warnings on distribution boards. The spatial containment failures and duplicate GUIDs are schema-level: they will corrupt BCF references and break FM export. This model should not be delivered. Fix GUIDs (auto-fixable), correct the storey placement for the risers, add classification — then revalidate. Expected score after remediation: ≥ 83.",
      },
      { type: 'h3', text: 'Scenario 3: Infrastructure IFC — Score 82' },
      {
        type: 'p',
        text: "An IFC4.3 highway alignment model exported from Civil 3D via a custom exporter, covering a 4 km road section with drainage and kerb elements. Score: 82. The main penalty sources: 67 elements without classification (Uniclass Table J was required), missing quantity sets on 104 kerb elements (the contract requires explicit lengths in BaseQuantities), and inconsistent IfcProject.LongName (the header shows the filename rather than the official project title). No structural errors. No duplicate GUIDs. The client's specification requires a minimum score of 80 for model exchanges during construction. The model passes. The coordinator notes the three areas for correction before the formal design freeze submission, where the threshold increases to 90.",
      },
      {
        type: 'callout',
        variant: 'info',
        text: "The key insight across all three scenarios: the score tells you whether to deliver, and the rule breakdown tells you exactly where to spend the next hour of remediation effort. Both pieces of information are needed — the score without the breakdown is a traffic light without a dashboard.",
      },
      { type: 'h2', text: 'How BIM Teams Should Use Health Scores Across the Project Lifecycle' },
      {
        type: 'p',
        text: "A Health Score is most useful when it is embedded into the project rhythm, not applied only at delivery. The validation run should take less than 30 seconds for any model that can open in a browser — the friction of running it is negligible. The friction of not running it — and discovering structural failures at a CDE gate or a coordination session — is measured in days.",
      },
      {
        type: 'feature-grid',
        items: [
          {
            icon: '📅',
            title: 'Weekly QA during design development',
            body: "Run validation every week during active model authoring. Track the score trend in the project log. A score that drops 15 points between Friday and the following Friday tells you something changed — and is far easier to diagnose now than in six weeks when the model is twice as complex.",
          },
          {
            icon: '🔗',
            title: 'Before every coordination session',
            body: "Every discipline should pass their threshold (≥ 70 for internal, ≥ 80 for cross-discipline) before the session. A federated Navisworks or IFC coordination model built from files scoring below 60 produces nonsense clashes — elements in wrong locations, orphaned MEP runs that cannot be referenced, BCF issues that point at nothing.",
          },
          {
            icon: '📋',
            title: 'Before IDS / EIR validation',
            body: "IDS validation assumes a well-formed, data-complete base model. Running an IDS check against a model with broken spatial hierarchy or duplicate GUIDs produces unreliable results — the IDS engine may misidentify elements, miss containment-based applicability rules, or produce false passes. Require ≥ 75 before any IDS run to get a trustworthy result.",
          },
          {
            icon: '🔄',
            title: 'Before every model exchange',
            body: "Attach the Health Score as a header field on every transmittal. This gives the receiving discipline immediate context before they open the file, and creates an audit trail of model quality progression throughout the project. Some CDEs support custom metadata fields — this is one worth using.",
          },
          {
            icon: '🚪',
            title: 'The CDE delivery gate',
            body: "The non-negotiable checkpoint. The model must meet the BEP-specified threshold before upload. Information Managers should not manually review models that have not been validated — the score report (with timestamp, tool version, and score) should be a mandatory transmittal attachment. Models below threshold are returned to the originator; the score is the objective reason.",
          },
        ],
      },
      {
        type: 'ol',
        items: [
          "Export the IFC from the authoring tool with stable GUID settings enabled.",
          "Open in the browser validator — validation completes in under 30 seconds for most project models.",
          "Read the score. If below your stage threshold, open the rule breakdown.",
          "Sort the issue list by severity (errors first). Address schema errors before data warnings.",
          "Apply auto-fixes where available (GUID duplicates, format errors). Manual fixes for hierarchy and naming issues.",
          "Re-export from the authoring tool with the corrected settings (stable GUIDs, correct storey placement). Re-validate.",
          "When the threshold is met, attach the score report to the transmittal and upload to the CDE.",
        ],
      },
      { type: 'h2', text: 'The Complete Quality Stack: Score → Rules → IDS → BCF → Delivery' },
      {
        type: 'p',
        text: "The Health Score is one layer in a four-layer quality stack. Each layer answers a different question, and they are not substitutes for each other. Understanding the stack is the conceptual foundation for a robust BIM QA workflow:",
      },
      {
        type: 'code',
        lang: 'text',
        text: `┌──────────────────────────────────────────────────────────────────┐
│                      IFC Model File                              │
│               (exported from authoring tool)                     │
└──────────────────────────┬───────────────────────────────────────┘
                           │
                           ▼
┌──────────────────────────────────────────────────────────────────┐
│         45 Quality Rules  →  Health Score (L1 + L2)              │
│   Schema · GUIDs · Hierarchy · Names · Psets · ISO 19650         │
│   Question: Is this model well-formed and data-complete?         │
│   Output:   0–100 score + prioritised rule-level issue list      │
└──────────────────────────┬───────────────────────────────────────┘
                           │  if score ≥ stage threshold
                           ▼
┌──────────────────────────────────────────────────────────────────┐
│                IDS Validation (L3 — Level 3)                     │
│          Project-specific EIR/AIR information requirements       │
│   Question: Does this model satisfy our contractual spec?        │
│   Output:   Pass / Fail per IDS spec + element-level evidence    │
└──────────────────────────┬───────────────────────────────────────┘
                           │  on failures found
                           ▼
┌──────────────────────────────────────────────────────────────────┐
│                    BCF Issue Report                              │
│         Structured coordination issues linked to elements        │
│   Question: What specifically needs to change, and who owns it?  │
│   Output:   BCF 2.1 file shared across authoring tools           │
└──────────────────────────┬───────────────────────────────────────┘
                           │  when all layers pass
                           ▼
┌──────────────────────────────────────────────────────────────────┐
│                   Formal CDE Delivery                            │
│        Model + score evidence + IDS report on transmittal        │
└──────────────────────────────────────────────────────────────────┘`,
      },
      {
        type: 'feature-grid',
        items: [
          {
            icon: '📊',
            title: 'Layer 1–2: Health Score',
            body: "45 rules across schema integrity, GUID uniqueness, spatial hierarchy, property completeness, naming, ISO 19650, classification, geometry, and materials. This is the universal quality floor — it applies to every IFC file regardless of project type. A model below 80 fails the floor check and should not proceed to the next layer.",
          },
          {
            icon: '📋',
            title: 'Layer 3: IDS Validation',
            body: "Project-specific requirements encoded in machine-readable XML by the EIR author. Six facets: Entity (which element types), Attribute (which attributes), Property (which Pset values), Classification, Material, and PartOf. Where the Health Score is universal, IDS is bespoke — a different spec for each project and each discipline package.",
          },
          {
            icon: '💬',
            title: 'BCF Issue Tracking',
            body: "When Health Score rules or IDS checks fail, the issues become BCF topics — structured coordination items with element references, viewpoints, and responsible parties. BCF carries the quality issues from the validation stack into the coordination workflow where they can be assigned, tracked, and resolved.",
          },
          {
            icon: '🚀',
            title: 'CDE Delivery',
            body: "The endpoint of the stack. A model that passes the Health Score gate and the IDS gate has documentary evidence of quality. The score report and IDS validation result are the formal quality evidence attached to the transmittal — giving the Information Manager something to verify rather than something to guess at.",
          },
        ],
      },
      { type: 'h2', text: 'Setting Thresholds in Your BEP and EIR' },
      {
        type: 'p',
        text: "A Health Score threshold without a contractual home is a wish. The EIR (Employer Information Requirements) is the contractual document; the BEP (BIM Execution Plan) is the delivery plan that implements the EIR. The threshold belongs in both — with the EIR version being the enforceable one.",
      },
      {
        type: 'code',
        lang: 'text',
        text: `── EIR clause (contractual, enforceable) ─────────────────────────────────────

  5.4 Model Quality — IFC Health Score

  All IFC information deliveries shall achieve a minimum Health Score
  as specified below, validated prior to upload to the Common Data
  Environment. The Health Score shall be calculated using [agreed tool]
  with [agreed rule set version]. The validation report (including score,
  timestamp, and tool version) shall be attached to the transmittal as
  evidence of compliance.

  Models that do not meet the applicable threshold shall be returned to
  the Originator for remediation. Re-upload shall reset the revision
  counter and generate a new transmittal record.

  Minimum thresholds by LOD and delivery type:

    Internal model review (LOD 100–150):    ≥ 70
    Cross-discipline coordination (LOD 200): ≥ 75
    Detailed design CDE delivery (LOD 300):  ≥ 80
    Construction issue (LOD 350+):           ≥ 85
    As-built / FM handover (LOD 400+):       ≥ 90

── BEP clause (operational, implementation plan) ─────────────────────────────

  3.2 Validation Procedure

  Prior to each CDE upload, the Information Originator shall:
  1. Export IFC with stable GlobalId settings (see Section 4.1).
  2. Run the agreed validation tool against the exported file.
  3. Confirm the Health Score meets or exceeds the applicable threshold.
  4. Attach the score report (PDF or JSON) to the transmittal record.`,
      },
      {
        type: 'callout',
        variant: 'warning',
        text: "Put the threshold in the EIR, not only the BEP. The BEP is the team's own delivery plan — it is not a contract between client and supplier. The EIR is part of the appointment documents. A threshold specified only in the BEP is unenforceable if a supplier disputes a rejected delivery. A threshold in the EIR has the same standing as any other information requirement.",
      },
      { type: 'h2', text: 'Six Common Misconceptions About IFC Health Scores' },
      { type: 'h3', text: 'Misconception 1: "Higher is always better — target 100"' },
      {
        type: 'p',
        text: "The appropriate score depends entirely on the delivery stage. A concept design should target ≥ 70, not ≥ 95. Spending hours bringing an early-stage massing model to 95 is misallocated effort — the naming conventions you fixed will be replaced in three weeks when the scheme changes. Define stage-appropriate thresholds and target those. Reserve the energy for the score increases that happen after LOD 300, where changes are expensive.",
      },
      { type: 'h3', text: 'Misconception 2: "100 means zero problems with the model"' },
      {
        type: 'p',
        text: "A score of 100 means the model passed all 45 structural and data quality rules. It says nothing about whether the property values are factually correct, whether the model meets the project EIR, whether the design intent is accurately represented, or whether there are geometric clashes. A model with every Pset populated with placeholder text scores 100. The score confirms structural health; it does not certify content.",
      },
      { type: 'h3', text: 'Misconception 3: "A Health Score replaces IDS validation"' },
      {
        type: 'p',
        text: "They answer different questions. The Health Score asks: is this file well-formed and data-complete according to universal quality standards? IDS asks: does this model satisfy the specific information requirements of this project and this discipline package? A model can score 95 and fail IDS validation because it is missing the Uniclass 2015 classification required by the EIR, or because the IfcBuildingStorey names do not match the agreed storey naming convention in the project BEP. Both checks are always necessary — they are complementary, not overlapping.",
      },
      { type: 'h3', text: 'Misconception 4: "The score tells me what to fix"' },
      {
        type: 'p',
        text: "The score tells you whether to deliver. The rule-level breakdown beneath it tells you what to fix. A score of 68 without the issue breakdown is a failed fuel gauge without a map. Open the rule detail: sort by severity, read the element counts and descriptions, and fix the highest-severity failures first. The score will update immediately on the next validation run. The two pieces of information — score and breakdown — are always used together.",
      },
      { type: 'h3', text: 'Misconception 5: "A Health Score replaces the BIM Coordinator review"' },
      {
        type: 'p',
        text: "Automated validation catches structural failures, data completeness gaps, and format violations. It cannot review design compliance, spatial feasibility, programme alignment, or buildability. A model that scores 92 and contains a structurally impossible transfer structure will score 92. Professional review by a BIM Coordinator or Information Manager is never replaced by a score — it is supported by one. The score eliminates the checklist noise and focuses the reviewer on what matters.",
      },
      { type: 'h3', text: 'Misconception 6: "My model is fine — it opened in Revit without errors"' },
      {
        type: 'p',
        text: "Opening in a tool without errors is the minimum possible bar. IFC parsers are deliberately tolerant — they load what they can and silently discard or correct what they cannot. A file that opens cleanly in Revit, ArchiCAD, and Navisworks can simultaneously have 300 duplicate GUIDs (breaking BCF across every discipline), 80 orphan elements (missing from every clash report), no IfcProject.LongName (failing ISO 19650 traceability), and a Health Score of 41. 'It opened' is not a quality check.",
      },
      { type: 'h2', text: 'How IFC Viewer Online Implements the Health Score' },
      {
        type: 'p',
        text: "The IFC Viewer Online Health Score runs all 45 quality rules in the browser, in under 30 seconds, on any IFC file — nothing uploaded. Here is what the implementation covers:",
      },
      {
        type: 'feature-grid',
        items: [
          {
            icon: '🔬',
            title: '45 validation rules',
            body: "Full L1 schema integrity and L2 data quality coverage: GlobalId uniqueness and format, spatial hierarchy, orphan detection, naming completeness, ISO 19650 metadata, property set presence, classification, material assignments, and geometry integrity checks.",
          },
          {
            icon: '📊',
            title: 'Health Score with severity weighting',
            body: "Schema errors carry 3× the penalty of warnings. Logarithmic scaling prevents large models from scoring artificially low. The same model produces the same score on every run — it is reproducible and auditable.",
          },
          {
            icon: '🔍',
            title: 'Rule-level breakdown with element counts',
            body: "Every failing rule shows the issue count, severity, affected element types, and a remediation explanation. Sort by severity to prioritise work. The breakdown is the action list; the score is the decision signal.",
          },
          {
            icon: '🔧',
            title: 'Auto-fix for GUIDs',
            body: "Duplicate GlobalIds, and those that are not 22 characters of the IFC alphabet, are auto-fixable in one click. A new spec-compliant 22-character GUID is generated using the correct IFC base-64 alphabet, with a leading character in the valid 0–3 range.",
          },
          {
            icon: '✏️',
            title: 'Non-destructive property editing',
            body: "Fix names, property values, and classification on received files without returning to the authoring tool. Full undo/redo. Changes are stored as an EditDiff[] keyed by GlobalId and applied on export — the original file is never mutated in place.",
          },
          {
            icon: '📋',
            title: 'IDS validation + BCF export',
            body: "After the Health Score gate, run project-specific IDS validation across all six facets (Entity, Attribute, Property, Classification, Material, PartOf). Export failures as BCF 2.1 for distribution to Revit, ArchiCAD, Solibri, and any BCF-capable coordination tool.",
          },
        ],
      },
      {
        type: 'ifc-demo',
        modelId: 'office-architecture',
        title: 'Run a Health Score on a real Revit export',
        description: "This 14 MB office model was exported from Revit — a typical mid-size architectural delivery. Open it to see the Health Score, the rule breakdown by category, and what a real pre-delivery validation report looks like for a commercial project.",
        schema: 'IFC4',
        size: '14 MB',
        variant: 'inline',
      },
      { type: 'h2', text: 'Troubleshooting: When Your Score Does Not Improve' },
      { type: 'h3', text: 'Fixed the issues in Revit but the score did not change' },
      {
        type: 'p',
        text: "The most common cause: the fix was applied to the Revit model but the IFC was not re-exported. Validation runs against the IFC file, not the authoring model. Always re-export after fixing the authoring model, and validate the new IFC export — not the same file you fixed last time.",
      },
      { type: 'h3', text: 'Score jumped from 81 to 47 between two exports' },
      {
        type: 'p',
        text: "A score drop of more than 20 points between revisions usually comes from a change in the export configuration or from a file merge: property sets that are no longer exported, for example, or GlobalIds duplicated by the merge. Compare the two reports rule by rule to see which one grew, then check the IFC exporter settings.",
      },
      { type: 'h3', text: 'Score is 76 but Information Manager requires 80' },
      {
        type: 'p',
        text: "Open the rule breakdown and sort by penalty contribution, not by issue count. The four points separating you from 80 are almost certainly concentrated in 1–2 rules. Fix the highest-penalty rule failures first — often spatial containment errors or missing property sets on a specific element type. Address those two rules, re-export, and revalidate. The score typically moves more than expected because the penalty structure is non-linear.",
      },
      {
        type: 'image',
        src: 'blog/images/ifc-health-score-fix-first-duplicate-guid.jpg',
        alt: "Ranked list of what to fix first: 41 duplicate GUIDs, about +24 points; 42 orphan elements, about +19; 1 missing project, about +5",
        caption: "A test file broken on purpose, with a score of 36. Its 41 duplicate GlobalIds recover more points than its 42 orphan elements, so the shorter list goes first.",
        width: 1600, height: 900,
        localized: true,
        srcSet: [{ src: 'blog/images/ifc-health-score-fix-first-duplicate-guid-800.webp', width: 800 }, { src: 'blog/images/ifc-health-score-fix-first-duplicate-guid.webp', width: 1600 }],
        sizes: '(max-width: 860px) 100vw, 820px',
      },
      { type: 'h3', text: 'Score is 95 but IDS validation is failing' },
      {
        type: 'p',
        text: "This is expected and correct. The Health Score and IDS address different layers. A score of 95 means the model is structurally excellent. IDS failure means it does not meet a specific project requirement — a Pset value, a classification code, a material layer thickness. Check the IDS failure report: it will identify the exact elements, the expected values, and the actual values. Fix in the authoring tool or use non-destructive property editing for received files.",
      },
      { type: 'h2', text: 'Frequently Asked Questions' },
      { type: 'h3', text: 'What is an IFC Health Score?' },
      {
        type: 'p',
        text: "A 0–100 weighted quality signal summarising a model's structural integrity and data completeness against 45 validation rules. It is not a percentage — it is a severity-weighted, logarithmically-scaled score where schema errors count more than data warnings, and the first failure of a rule penalises more than the thousandth.",
      },
      { type: 'h3', text: 'How is it calculated?' },
      {
        type: 'p',
        text: "The score starts at 100. Each rule failure subtracts points based on the failure's severity weight and the logarithm of the issue count. Schema errors (structural failures) carry 3× the penalty of quality warnings. Logarithmic scaling prevents large models from looking artificially worse than small models for the same underlying problem density.",
      },
      { type: 'h3', text: 'What Health Score should I specify in the BEP?' },
      {
        type: 'p',
        text: "≥ 80 for standard CDE delivery and cross-discipline coordination. ≥ 90 for ISO 19650 formal milestone submissions and LOD 300+ deliveries. ≥ 70 for concept-stage internal reviews. Specify it in the EIR (contractual) as well as the BEP. Only the EIR creates a legally enforceable quality gate.",
      },
      { type: 'h3', text: 'Can a model score 100 and still have quality problems?' },
      {
        type: 'p',
        text: "Yes. The score covers 45 structural and data quality rules. It does not cover IDS compliance (project-specific requirements), semantic correctness (whether property values are factually accurate), or design intent. A model with placeholder values in every property set scores 100. The score confirms structural health; it does not certify content.",
      },
      { type: 'h3', text: 'Does a high Health Score mean I can skip IDS validation?' },
      {
        type: 'p',
        text: "No. They answer different questions. Health Score: is this model well-formed and data-complete? IDS: does this model meet the specific information requirements of this project? A score of 95 and a failing IDS check is a common and expected outcome — fix the IDS failures, then revalidate both.",
      },
      { type: 'h3', text: 'Should every model aim for 100?' },
      {
        type: 'p',
        text: "No. Set stage-appropriate thresholds. Pursuing 100 at concept design wastes effort that belongs in design development. The goal is 'does the model meet the threshold for this delivery stage?' Define those thresholds in the BEP and EIR at project start — then validate against them, not against the theoretical maximum.",
      },
      { type: 'h2', text: 'Summary' },
      {
        type: 'pull-quote',
        text: "A model that opened without errors in Revit is not a quality-checked model. It is an unchecked model that happened to parse. The Health Score is the difference between those two things — and it takes 30 seconds to find out which you have.",
        cite: 'IFC Viewer Blog',
      },
      {
        type: 'feature-grid',
        items: [
          {
            icon: '📐',
            title: 'Understand the number',
            body: "The Health Score is a severity-weighted, logarithmically-scaled decision signal. 80+ means CDE-ready. Below 60 means structural problems. Not a percentage — a quality verdict.",
          },
          {
            icon: '📝',
            title: 'Set it contractually',
            body: "Stage-appropriate thresholds belong in the EIR (contractual) and the BEP (operational). Without an EIR clause, the threshold is unenforceable. Add it at project start, before the first delivery.",
          },
          {
            icon: '🔁',
            title: 'Embed it in the rhythm',
            body: "Weekly validation during design development. Pre-session check before coordination. Gate check before CDE upload. Attach the score report to every transmittal. Make the score a project routine, not a delivery-day panic.",
          },
          {
            icon: '🔗',
            title: 'Use the full stack',
            body: "Health Score → IDS → BCF → Delivery. Each layer answers a different question. The score is the floor; IDS is the ceiling. Use both, and export failures to BCF so they can be tracked and resolved in the coordination workflow.",
          },
        ],
      },
      {
        type: 'p',
        text: [
          "For the technical explanation of how the 45 rules are organised into three validation levels, see ",
          { text: 'the complete IFC model checker guide', to: 'ifc-model-checker-guide' },
          ". For the browser vs cloud architecture question — when local processing is the right choice for sensitive project data — see ",
          { text: 'browser-based vs cloud IFC validation', to: 'browser-vs-cloud-ifc-validation' },
          ". If you have a received IFC file with property values, GUIDs, or naming that needs to be corrected before validation, ",
          { text: 'the free online IFC editor guide', to: 'ifc-editor-online' },
          " covers non-destructive editing without a round-trip through the authoring tool. And for the most common structural failures that push scores below 70, see ",
          { text: 'the 7 most common IFC validation errors', to: 'common-ifc-validation-errors' },
          ".",
        ],
      },
      { type: 'related', to: 'batch-validate-ifc-files' },
    ],
  },

  // ── Article #3 — "offline bim validation" / "browser vs cloud ifc validation"

  {
    slug: 'browser-vs-cloud-ifc-validation',
    title: 'Browser-Based IFC Validation vs Cloud: The Architecture Decision BIM Teams Get Wrong',
    excerpt: "Offline IFC validation via WebAssembly — nothing uploaded, works on site. Browser vs cloud IFC validator: privacy, GDPR, upload speed, offline use, and when each architecture wins.",
    seoTitle: 'Browser vs Cloud IFC Validation: The Architecture Decision',
    seoDescription: 'Offline IFC validation via WebAssembly — nothing uploaded, works on site. Browser vs cloud: privacy, GDPR, upload speed, and when each one wins.',
    date: '2026-06-28',
    readTimeMin: 19,
    category: 'Privacy & security',
    categorySlug: 'privacy',
    author: 'IFC Viewer Team',
    featured: false,
    keywords: ['offline bim validation', 'browser ifc validator', 'cloud ifc validator', 'ifc validation without upload', 'ifc privacy gdpr', 'WebAssembly IFC', 'validate ifc offline', 'online ifc validation'],
    faqs: [
      {
        q: 'Is browser-based IFC validation truly private?',
        a: "Yes, when implemented correctly. WebAssembly runs in a sandboxed browser context and the IFC file is created in local browser memory. A correctly implemented browser validator makes no network calls for the IFC file. Verify by opening the browser's network inspector (F12 → Network tab) and confirming no upload occurs when you validate a model.",
      },
      {
        q: 'Can browser IFC validation run offline?',
        a: "Yes, with one caveat. The application must be loaded at least once while online — the WASM binary and JavaScript bundles download on first visit. After that, models cached in OPFS load without any network access. For site visits where connectivity is unreliable, pre-loading the application and model the evening before ensures full offline availability.",
      },
      {
        q: 'What is the practical file size limit for browser-based IFC validation?',
        a: "On hardware with 16 GB RAM, files up to 400–500 MB parse reliably. On 8 GB machines, the practical limit is around 200–250 MB. OPFS caching eliminates the repeat-parse cost — the first parse is the only time you pay the full processing overhead. For files consistently above 500 MB, cloud validation may offer better headroom.",
      },
      {
        q: 'Does WebAssembly introduce security risks in the browser?',
        a: "WASM runs in the same sandboxed environment as JavaScript — it cannot access the filesystem, OS, or network without going through browser APIs subject to the same security policies as any web content. The relevant question is what network calls the application makes. A correctly implemented browser validator makes no network calls for the IFC file.",
      },
      {
        q: 'Can I use both browser and cloud IFC validation in the same project workflow?',
        a: "Yes — this is the most practical arrangement. Coordinators run browser validation locally as a fast, private pre-check. The CDE gateway uses cloud validation with an API for the audit trail and automated acceptance. Browser validation is fast and private; cloud validation provides the official record and organisation-wide reporting. They address different needs and complement each other.",
      },
    ],
    content: [
      {
        type: 'callout',
        variant: 'info',
        text: "TL;DR — Browser validation and cloud validation are fundamentally different architectures. Browser validation processes IFC files locally using WebAssembly — the file never leaves the device. Cloud validation uploads the file to a remote server. Which is right depends on your project type, data handling requirements, and workflow. Neither is universally superior. For sensitive projects, browser validation is often the only compliant option.",
      },
      {
        type: 'stat-row',
        stats: [
          { value: 0,   suffix: ' bytes',  label: 'uploaded in browser validation' },
          { value: 40,  suffix: ' sec',    label: 'to upload 50 MB at 10 Mbps' },
          { value: 45,  suffix: '',        label: 'rules checked client-side' },
          { value: 10,  suffix: '×',       label: 'faster repeat loads via OPFS cache' },
        ],
      },
      {
        type: 'p',
        text: "When a BIM coordinator asks 'where can I validate my IFC file?', the answer they usually get is a URL. A cloud service. Upload the model, wait, get the report. This is the default mental model for IFC validation — and it is the wrong choice for a significant proportion of the projects where it gets applied.",
      },
      {
        type: 'p',
        text: "There are two fundamentally different architectures for IFC validation. Understanding the difference — and knowing which is right for which project — is increasingly a professional competency for BIM managers and digital construction teams. The architecture you choose determines privacy, speed, regulatory compliance, and offline availability in a single decision.",
      },
      { type: 'h2', text: 'Two Completely Different Architectures' },
      {
        type: 'p',
        text: "The distinction is not a product detail. It is a question of where computation happens — and that determines everything that follows.",
      },
      {
        type: 'image',
        src: 'blog/images/cloud-or-browser-ifc-check.jpg',
        alt: "Above, a building is copied from one computer to a server; below, the same building stays inside its own outline",
        caption: "A cloud check needs the file uploaded to a server first. A check in the browser reads the file on your own computer.",
        width: 1600, height: 900,
        localized: true,
        srcSet: [{ src: 'blog/images/cloud-or-browser-ifc-check-800.webp', width: 800 }, { src: 'blog/images/cloud-or-browser-ifc-check.webp', width: 1600 }],
        sizes: '(max-width: 860px) 100vw, 820px',
      },
      {
        type: 'code',
        lang: 'text',
        text: `ARCHITECTURE A — Cloud Validation
══════════════════════════════════

  Your Machine              Internet              Cloud Server
  ────────────              ────────              ────────────
  ① Open IFC file
       │
       │ ② UPLOAD ──────────────────────────────► Server receives file
       │   50 MB   → ~40 s at 10 Mbps                   │
       │   250 MB  → ~3 min at 10 Mbps            ③ Server parses IFC
       │   1 GB    → ~13 min at 10 Mbps                  │
       │                                           ④ Validation runs
       │                                                  │
       │ ⑤ RESULTS ◄───────────────────────────────────────┘
       │
  ⑥ View report

  Data custody: Your machine → Transit (TLS) → Third-party server`,
      },
      {
        type: 'code',
        lang: 'text',
        text: `ARCHITECTURE B — Browser-Based Validation
══════════════════════════════════════════

  Your Machine                        Internet
  ────────────                        ────────
  ① Open IFC file
       │
  ② WASM binary loads                  (Nothing uploaded.
       │                                Nothing leaves the device.
  ③ Web Worker: IFC parsing             Ever.)
       │
  ④ 45 validation rules run
       │
  ⑤ Health Score calculated
       │
  ⑥ WebGL renders 3D model
       │
  ⑦ Results: instant, local

  OPFS cache: parsed geometry persists → repeat load ~10× faster
  Data custody: Your machine only`,
      },
      {
        type: 'p',
        text: "In Architecture A, the IFC file is processed by infrastructure you do not control. It crosses a network, sits on a third-party server, and is handled by software you did not deploy. In Architecture B, the same validation logic runs inside your browser using WebAssembly compiled from the same C++ code that powers native desktop BIM tools — nothing leaves the device, and there is no third party involved in processing.",
      },
      { type: 'h2', text: 'Why IFC Models Contain Sensitive Information' },
      {
        type: 'p',
        text: "The instinct to treat IFC files like PDFs — shareable, uploadable, archivable anywhere — underestimates what is embedded in a complex building model. An IFC file is a structured database of asset information. For many project types, that information is genuinely sensitive, restricted, or classified.",
      },
      {
        type: 'feature-grid',
        items: [
          {
            icon: '🏛️',
            title: 'Government and civic infrastructure',
            body: "Courts, government offices, data centres, critical utilities. Structural vulnerability data, emergency system layouts, and security infrastructure schematics embedded as IFC geometry and properties.",
          },
          {
            icon: '✈️',
            title: 'Airports and transport hubs',
            body: "Security checkpoint geometry, airside boundary layouts, CCTV and sensor placement, emergency system routing. Subject to aviation security and national security classification in most jurisdictions.",
          },
          {
            icon: '🏥',
            title: 'Hospitals and healthcare',
            body: "Patient flow infrastructure, medical gas supply redundancy, critical care unit layouts. Subject to NHS IG requirements (UK) and HIPAA (US). Life-safety system structural data.",
          },
          {
            icon: '🚂',
            title: 'Rail and critical transit',
            body: "Tunnel geometry, signalling infrastructure, emergency egress, power supply topology. Frequently classified as critical national infrastructure with explicit prohibitions on third-party upload.",
          },
          {
            icon: '🏭',
            title: 'Industrial and process plants',
            body: "Process equipment layout, hazardous material containment geometry, safety system placement. Subject to COMAH / SEVESO III regulations in the EU. Commercially sensitive process data.",
          },
          {
            icon: '🔒',
            title: 'Defence and military',
            body: "Explicitly restricted in most countries by defence procurement regulations. IFC files for military infrastructure cannot legally be uploaded to commercial cloud services without specific security clearance and contractual approval.",
          },
        ],
      },
      {
        type: 'p',
        text: "Beyond project type, IFC files embed metadata that qualifies as sensitive under multiple legal frameworks. The STEP file header FILE_NAME field contains author and organisation names. IfcProject properties carry client and project identifiers. Space planning models may include occupant counts and staff distribution. Property sets can reveal system capacities, structural specifications, and operational characteristics of a facility — the kind of information that makes industrial espionage viable.",
      },
      { type: 'h3', text: 'The GDPR and Data Handling Angle' },
      {
        type: 'p',
        text: "GDPR Article 4 defines personal data broadly — it includes any information relating to an identified or identifiable natural person. In BIM, this captures: occupant names in space assignments, owner contact details in IfcProject metadata, personnel counts in fire evacuation calculations, and sometimes asset reference codes if they link back to identifiable individuals through other datasets.",
      },
      {
        type: 'callout',
        variant: 'warning',
        text: "Uploading an IFC file that contains personal data to a commercial cloud service without a signed Data Processing Agreement (DPA) and a valid legal basis under GDPR Article 6 is a compliance violation — regardless of whether the service encrypts data in transit. Under GDPR Article 28, every processor of personal data on behalf of a controller requires a formal DPA. 'The service uses HTTPS' does not constitute a DPA.",
      },
      {
        type: 'p',
        text: "In practice, most large AEC firms and public sector bodies have data handling policies that technically prohibit uploading project models to unapproved third-party services. These policies are frequently ignored at coordinator level because the policy sits in a document management system and the validator URL was shared in a community forum. Browser-based validation makes compliance the path of least resistance — it removes the upload decision entirely.",
      },
      { type: 'related', to: 'ifc-viewer-confidential-nda-projects', section: 'What Stays on Your Device When You Open a File', why: 'Exactly what stays on the device with a client-side viewer, and what does not.' },
      { type: 'h2', text: 'How WebAssembly Changed Browser-Based BIM Tools' },
      {
        type: 'p',
        text: "Understanding why browser validation is now technically credible requires understanding what changed. Before 2017, running a genuine IFC parser in a browser was not seriously considered by any BIM software vendor. The browser could only execute JavaScript, and JavaScript is the wrong language for parsing the ISO 10303-21 STEP format at production speed.",
      },
      { type: 'h3', text: 'Before WebAssembly — The Pre-2017 Situation' },
      {
        type: 'ul',
        items: [
          "IFC parsing required server-side processing — cloud validators existed not as a convenience but as the only viable architecture. There was no performance-competitive alternative.",
          "Browser-based IFC viewers used pre-processed intermediate formats (JSON geometry extracts, simplified meshes) rather than real-time IFC parsing. What you saw was not the IFC — it was a server-generated approximation.",
          "A 50 MB IFC file parsed in pure JavaScript took minutes and would trigger tab crashes on memory-constrained machines. A 200 MB file was effectively impossible in a browser context.",
          "3D rendering was early-stage WebGL — GPU-accelerated but limited to scene complexities manageable in JavaScript. Large structural models with hundreds of thousands of elements were impractical.",
          "Web Workers provided thread isolation but no way to run compiled native code. Performance was bounded by JavaScript's garbage collection pauses and single-threaded execution model.",
        ],
      },
      { type: 'h3', text: 'After WebAssembly — What Is Now Possible' },
      {
        type: 'p',
        text: "WebAssembly (WASM) is a binary instruction format for a stack-based virtual machine that runs in the browser at near-native speed. Code written in C, C++, or Rust is compiled to WASM and executes at roughly 60–90% of native speed inside any modern browser — no plugins, no installation, full memory isolation, guaranteed sandbox. WASM became a W3C standard in 2019 and is available in all major browsers.",
      },
      {
        type: 'p',
        text: "For IFC specifically: web-ifc — the parser used by the @thatopen/components library — is compiled from C++ to WebAssembly. It parses IFC STEP format at the same speed class as native desktop libraries. A 50 MB IFC file parses in under 10 seconds on a modern laptop, inside a browser tab, with no server involved. The same performance class as Solibri or Navisworks loading a local file — but in a browser.",
      },
      {
        type: 'feature-grid',
        items: [
          {
            icon: '⚙️',
            title: 'WASM: C++ speed in the browser',
            body: "web-ifc is compiled from C++ to WebAssembly. IFC STEP parsing runs at 60–90% of native speed — the same performance class as desktop BIM tools. A 50 MB model parses in under 10 seconds on a modern laptop.",
          },
          {
            icon: '🧵',
            title: 'Web Workers: true parallelism',
            body: "WASM parsing runs in a dedicated Web Worker — a separate OS thread. The browser UI stays responsive during heavy model loading. Validation runs in a parallel worker, providing results while geometry loads.",
          },
          {
            icon: '💾',
            title: 'OPFS: persistent local cache',
            body: "The Origin Private File System is a browser-native storage API, sandboxed per origin, inaccessible to servers. Parsed geometry is written to OPFS after first load. Repeat loads are ~10× faster — no re-parsing, no re-upload.",
          },
          {
            icon: '🎮',
            title: 'WebGL / WebGPU: GPU rendering',
            body: "Three.js abstracts WebGL for high-performance 3D rendering. Fragment-based scene management handles models with hundreds of thousands of elements at interactive frame rates. WebGPU support coming for next-generation rendering.",
          },
        ],
      },
      { type: 'h3', text: 'The OPFS Cache: Why Repeat Loads Change the Workflow' },
      {
        type: 'p',
        text: "The Origin Private File System is a browser-native storage layer sandboxed to the current web origin. Other origins, other browser tabs, and — critically — remote servers cannot access its contents. It persists between browser sessions. For IFC workflows, OPFS solves the most painful friction in heavy model tooling: the repeat-parse cost.",
      },
      {
        type: 'p',
        text: "A 250 MB IFC file parsed from scratch takes 20–40 seconds on a modern machine. The same file loaded from OPFS cache loads in 2–3 seconds. For a BIM coordinator who opens the same project model several times a day, OPFS is the difference between a tool that feels fast and one that feels like waiting. And because OPFS storage is sandboxed per origin and lives on the local filesystem, the cached model data never reaches a server — it inherits the same privacy guarantee as the browser validation itself.",
      },
      {
        type: 'callout',
        variant: 'info',
        text: "OPFS is not localStorage or IndexedDB. It provides a real filesystem-like API with synchronous access from Worker threads, large file support, and higher storage quotas than web storage APIs. On a machine with 100 GB of free disk space, OPFS can cache hundreds of gigabytes of parsed IFC geometry. Quota management is exposed to the user via the browser's storage settings.",
      },
      { type: 'h2', text: 'The Upload Bottleneck — Real Numbers' },
      {
        type: 'p',
        text: "The single most underestimated cost of cloud IFC validation is upload time. It is invisible in product comparisons but dominant in the actual workflow. Here is what uploading common IFC file sizes looks like across realistic connection types — and how browser local processing compares:",
      },
      {
        type: 'table',
        headers: ['IFC file size', 'Office (10 Mbps upload)', '4G Mobile (3 Mbps)', 'On-Site (1 Mbps)'],
        caption: 'Upload time only — add server processing on top: 50 MB +5–15 s · 250 MB +30–90 s · 1 GB +2–6 min · 2 GB +5–15 min. Browser validation: 0 s upload, for files up to its 1.5 GB limit.',
        rows: [
          ['50 MB',  '~40 seconds',   '~2 min 15 s',  '~7 minutes'],
          ['250 MB', '~3 min 20 s',   '~11 minutes',  '~33 minutes'],
          ['1 GB',   '~13 minutes',   '~45 minutes',  '~2 h 15 min'],
          ['2 GB',   '~27 minutes',   '~1 h 30 min',  '~4 h 30 min'],
        ],
      },
      {
        // The table lists four sizes × three links; this answers the one
        // question a reader brings to it: how long until I can START checking?
        type: 'bars',
        title: 'A 250 MB model: minutes before the check can start',
        unit: ' min',
        items: [
          { label: 'Browser, local parse (no upload)', value: 0.7, note: '20–40 s first parse on a modern workstation', highlight: true },
          { label: 'Upload from the office (10 Mbps)', value: 3.3 },
          { label: 'Upload over 4G (3 Mbps)', value: 11 },
          { label: 'Upload from site (1 Mbps)', value: 33 },
        ],
        caption: 'Upload time only for server-based tools; their processing adds another 30–90 s.',
      },
      {
        type: 'callout',
        variant: 'info',
        text: "Browser local processing (WebAssembly, modern workstation, first parse): 50 MB ~5–10 s · 250 MB ~20–40 s · 1 GB ~90–180 s. OPFS repeat load (no re-parsing): ~2–5 seconds, for files up to the 1.5 GB limit.",
      },
      {
        type: 'p',
        text: "A 250 MB IFC file — a typical coordination model for a medium commercial project — takes over 3 minutes to upload on a fast office connection. On 4G, it takes 11 minutes. For a BIM coordinator running pre-delivery checks several times a day, upload time alone adds hours of dead wait per week. The validation itself takes a fraction of the upload time.",
      },
      {
        type: 'p',
        text: "On construction sites, where 4G connectivity is the norm and bandwidth is shared between site offices and BIM tablets, uploading a 1 GB IFC file is a 45-minute commitment before a single validation rule runs. Browser-based validation processes the same file locally in 90–180 seconds with no network dependency — and in 2–5 seconds on subsequent sessions thanks to OPFS caching.",
      },
      {
        type: 'callout',
        variant: 'tip',
        text: "Upload speed is asymmetric. Most broadband connections in Europe have upload speeds significantly lower than download. A 100 Mbps download connection often has only 10–20 Mbps upload. Always check the upload rate — not the headline broadband speed — when estimating cloud validation wait times.",
      },
      { type: 'h2', text: 'The Full Comparison: Browser vs Cloud IFC Validation' },
      {
        type: 'table',
        headers: ['Dimension', 'Browser validation', 'Cloud validation'],
        rows: [
          ['Privacy',               '✅ File not uploaded for the check',     '⚠️ File uploaded to server'],
          ['Data sovereignty',      '✅ No third-party custody',        '⚠️ Third-party data custody'],
          ['GDPR compliance',       '✅ Compliant by design',           '⚠️ Requires DPA + legal basis'],
          ['Sensitive projects',    '✅ Only option in many cases',     '❌ Often prohibited'],
          ['Speed (small <50 MB)',  '✅ Near-instant',                  '⚠️ Upload + processing delay'],
          ['Speed (large >250 MB)', '✅ No upload penalty',             '❌ Upload bottleneck'],
          ['Repeat loads',          '✅ OPFS cache (~10× faster)',      '❌ Full re-upload each time'],
          ['Upload time',           '✅ Zero',                          '❌ Proportional to file size'],
          ['Offline availability',  '✅ Full offline support',          '❌ Requires internet'],
          ['On-site field use',     '✅ Works on 4G or offline',        '❌ Slow / unreliable on site'],
          ['Internet dependency',   '✅ None (after initial load)',     '❌ Required every run'],
          ['Batch processing',      '❌ Manual, one at a time',         '✅ API / batch automation'],
          ['CI/CD integration',     '❌ Not suited',                    '✅ Native webhook/API'],
          ['Team audit trail',      '⚠️ Local only',                   '✅ Centralised history'],
          ['Org-wide reporting',    '⚠️ Not aggregated',               '✅ Dashboard across projects'],
          ['Security (data)',       '✅ No transit / server risk',      '⚠️ Transit + server exposure'],
          ['Security (breach)',     '✅ The check leaves no copy on a server',       '⚠️ Depends on cloud provider'],
          ['Very large files >1.5 GB','⚠️ Limited by device RAM',        '✅ Server has more RAM'],
          ['Cost',                  '✅ Free to low-cost',              '⚠️ Per-use or subscription'],
          ['Infrastructure burden', '✅ Zero — runs in browser',        '✅ Managed by provider'],
          ['Setup complexity',      '✅ Open URL, drag file',           '⚠️ Account / API key required'],
        ],
      },
      { type: 'tool', id: 'validator' },
      { type: 'h2', text: 'Where Cloud Validation Is Genuinely Better' },
      {
        type: 'p',
        text: "A comparison that only highlights one side is advocacy. Cloud IFC validation has real advantages in specific contexts — and applying browser validation to those contexts is the wrong call.",
      },
      {
        type: 'feature-grid',
        items: [
          {
            icon: '🔄',
            title: 'Automated CI/CD pipelines',
            body: "Validation triggered automatically on every model commit — analogous to software unit tests. Cloud APIs with webhook responses are the only architecture for headless automation. There is no browser session to run WASM in a server-side pipeline.",
          },
          {
            icon: '📦',
            title: 'Batch processing at portfolio scale',
            body: "Auditing hundreds of existing IFC files across a project portfolio — a legacy data migration, a CDE archive audit — is practical via cloud batch APIs and impractical to run manually in a browser one file at a time.",
          },
          {
            icon: '📊',
            title: 'Centralised team reporting',
            body: "A BIM manager needs a single view of validation history across multiple projects and originators — score trends, issue frequency, compliance over time. Cloud services aggregate this. Browser tools produce local results only.",
          },
          {
            icon: '💻',
            title: 'CDE gateway integration',
            body: "Some CDEs validate incoming IFC uploads automatically before accepting them. This is inherently a server-side operation — the CDE server processes the file, not a user's browser. Cloud validation APIs are the integration point.",
          },
        ],
      },
      {
        type: 'comparison',
        left: {
          label: 'Browser Validation — Best Fit',
          color: 'accent',
          items: [
            'Government and public sector projects',
            'Defence, infrastructure, and airport BIM',
            'Hospital and healthcare facility models',
            'Industrial plant and process engineering',
            'Models with GDPR or data restriction policies',
            'On-site and offline validation',
            'Pre-check before formal cloud submission',
            'Individual coordinators and small teams',
          ],
        },
        right: {
          label: 'Cloud Validation — Best Fit',
          color: 'muted',
          items: [
            'Automated CI/CD validation pipelines',
            'Portfolio-wide batch quality audits',
            'Centralised BIM quality dashboards',
            'CDE gateway and automated delivery gates',
            'Non-sensitive commercial projects at scale',
            'Enterprise multi-team workflow automation',
            'API-driven integration with other systems',
            'Very large files beyond local device RAM',
          ],
        },
      },
      { type: 'h2', text: 'Five Misconceptions About Browser-Based IFC Validation' },
      { type: 'h3', text: 'Misconception 1: "Browser apps are slower than cloud"' },
      {
        type: 'p',
        text: "This was true in 2015. It is not true now. WebAssembly code runs at 60–90% of native C++ speed inside a modern browser. The IFC parsing engine (web-ifc) is compiled from C++ — the same performance category as the libraries that power Solibri, Autodesk's IFC importers, and IfcOpenShell. Combined with zero upload latency, browser validation is frequently faster than cloud for typical model sizes, particularly on connections slower than 50 Mbps upload.",
      },
      {
        type: 'p',
        text: "The misconception persists because people compare browser JavaScript (slow and garbage-collected) to native compiled applications (fast). Modern browser BIM tools do not run in JavaScript for the heavy processing — they run compiled WASM at near-native speed, with JavaScript only orchestrating the workflow. The JS versus WASM distinction is as significant as the difference between Python and C++.",
      },
      { type: 'h3', text: 'Misconception 2: "You must upload an IFC file to validate it"' },
      {
        type: 'p',
        text: "This is false. When you open an IFC file in a browser-based validator, the browser creates a File object in local memory — accessible to WASM and JavaScript running in that browser context, but not transmitted to any network endpoint unless code explicitly calls a fetch or XHR API. You can verify this yourself: open the browser's network inspector (F12 → Network tab) and confirm that no upload occurs when a model is opened and validated.",
      },
      { type: 'h3', text: 'Misconception 3: "Large IFC files cannot run in a browser"' },
      {
        type: 'p',
        text: "Modern browsers can allocate several gigabytes of RAM on typical workstation hardware. A 250 MB IFC file in memory occupies 250 MB — well within what a browser process can allocate on a machine with 16 GB. Web Workers extend this with off-main-thread memory access. For files above 500 MB, chunked spatial loading makes browser processing viable even under tighter memory constraints. OPFS ensures that a large model parsed once never needs to be re-parsed in subsequent sessions.",
      },
      { type: 'h3', text: 'Misconception 4: "Cloud is always more secure"' },
      {
        type: 'p',
        text: "Security is multi-dimensional, not a single attribute. Cloud services typically encrypt data in transit (TLS 1.3) and at rest (AES-256), which addresses passive interception. But they introduce attack surfaces that browser processing eliminates entirely: server-side compromise, misconfigured storage buckets, insider access by cloud provider employees, supply chain attacks on the cloud provider's infrastructure, and data residency violations if the server is located outside contractually required jurisdictions.",
      },
      {
        type: 'p',
        text: "A file that never leaves the device has zero exposure to any network-based threat. The security question is not 'which architecture is more secure in absolute terms?' but 'which threat models are most relevant for this project?' For a Ministry of Defence facility model, browser processing eliminates the upload threat vector completely. For a non-sensitive commercial project where centralised logging matters, cloud controls may be the right trade-off.",
      },
      { type: 'h3', text: 'Misconception 5: "Browser validation is not enterprise-grade"' },
      {
        type: 'p',
        text: "Enterprise-grade software is defined by reliability, feature depth, and institutional supportability — not by deployment architecture. Figma, AutoCAD Web, Google Earth, and Microsoft Office for the Web are enterprise-grade applications running in the browser using WebAssembly and modern web APIs. The same WASM runtime, Web Workers, and WebGL infrastructure that power these applications also powers browser-based IFC validation. 'Browser-based' is an architectural decision about where computation happens — it is not a quality ceiling.",
      },
      { type: 'h2', text: 'Troubleshooting Browser Validation Issues' },
      { type: 'h3', text: 'Model loads but validation seems slow' },
      {
        type: 'p',
        text: "Validation runs in a separate Web Worker and does not block the UI — the 3D model should be interactive while validation runs in the background. If the overall loading process feels slow, check whether the model is loading from OPFS cache (fast) or being parsed from scratch (slower for large files). On first load, a 200 MB file will take 20–40 seconds to parse even locally. Subsequent loads from cache take 2–5 seconds.",
      },
      { type: 'h3', text: 'Out of memory on very large files' },
      {
        type: 'p',
        text: "Files above 400–500 MB can exhaust browser memory on machines with 8–16 GB RAM. Symptoms: the browser tab crashes or becomes unresponsive. Solutions: close other browser tabs to free memory, use a machine with 16+ GB RAM, or split a federated model into discipline-specific files before loading. For files consistently above 500 MB, cloud validation may be the more appropriate architecture — server hardware typically has more RAM headroom.",
      },
      { type: 'h3', text: 'OPFS cache grows large over time' },
      {
        type: 'p',
        text: "OPFS stores parsed geometry fragments for each model loaded. For a project team loading many models over weeks, cache can grow to several gigabytes. The validator's Cache Manager shows all cached files with sizes and allows selective deletion. Browser storage settings also allow clearing all origin storage. The cache is stored on the local device and is not accessible to any remote server.",
      },
      { type: 'h3', text: 'Validation results differ between browser and cloud' },
      {
        type: 'p',
        text: "If results differ, the most common cause is that different rule sets are being applied. Browser validation (45 quality rules) and cloud schema validation (ISO 10303-21 compliance) are checking different things — not the same rules in different places. See the validation layer guide for the distinction between Level 1 schema checking, Level 2 quality checking, and Level 3 IDS. An IDS result should be identical between any two specification-conformant engines running the same .ids file against the same model.",
      },
      { type: 'h2', text: 'Where IFC Viewer Online Fits This Architecture' },
      {
        type: 'p',
        text: "IFC Viewer Online is a browser-based implementation of Architecture B. The IFC parser (web-ifc compiled to WASM), the 45-rule validation engine, the Health Score calculation, the IDS 1.0 checking engine, the BCF panel, and the 3D renderer (Three.js via WebGL) all run in the browser. None of these steps uploads the file. Sending a file or converting it on our server is a separate option, and it only happens if you sign in and choose it.",
      },
      {
        type: 'feature-grid',
        items: [
          {
            icon: '⚡',
            title: 'WASM parsing in a Web Worker',
            body: "web-ifc (C++ → WASM) runs in a dedicated worker thread. The UI stays responsive during large model loads. A 50 MB file parses in under 10 seconds. A 200 MB file in 20–40 seconds. First result: local. Always.",
          },
          {
            icon: '💾',
            title: 'OPFS caching for repeat loads',
            body: "Parsed geometry fragments persist in OPFS after the first session. Repeat loads are ~10× faster — no re-parsing, no network dependency. The cache is private to the browser origin and inaccessible to remote servers.",
          },
          {
            icon: '📋',
            title: '45 quality rules + IDS 1.0',
            body: "45 model quality rules (structural integrity, ISO 19650, Psets, classification, LOD, MEP) plus a buildingSMART IDS 1.0 engine tested against all 100 official bSI testcases — all client-side.",
          },
          {
            icon: '🔧',
            title: 'Non-destructive property editing',
            body: "Element names, property set values, and GlobalIds can be edited on received IFC files without a round-trip through the authoring tool — and without uploading to any server.",
          },
        ],
      },
      { type: 'h2', text: 'Expert Recommendations: Choosing the Right Architecture' },
      {
        type: 'p',
        text: "The choice between browser and cloud validation is a project-level governance decision, not a tool preference. Here is the decision logic for the most common scenarios:",
      },
      {
        type: 'ul',
        items: [
          "Government, defence, airport, rail, hospital, and industrial plant projects: browser-based validation should be the default assumption. Verify whether your organisation's data handling policy permits model upload before considering cloud. If the policy does not address it, assume upload is prohibited and seek clarification from your data protection officer.",
          "Commercial projects with no data classification: either architecture is viable. Use cloud for centralised audit trails and CI/CD integration. Use browser for speed, privacy preference, and offline capability.",
          "Daily pre-delivery quality checks by individual coordinators: browser validation is faster, simpler, requires no account, and eliminates the upload wait. Run it locally before any formal CDE submission.",
          "Portfolio audits or CDE compliance assessments across many models: cloud batch processing is the right tool. Running 200 models through a cloud API and getting a consolidated quality report is impractical in a browser.",
          "Automated delivery gate within a CDE: cloud validation with API integration is the only practical architecture. There is no browser context available in an automated server-side workflow.",
          "Hybrid workflow: use browser-based validation as the daily quality gate (fast, private, no account required), and reserve cloud for the formal CDE submission where an audit trail, API integration, or batch automation adds genuine value. These architectures are complementary.",
        ],
      },
      {
        type: 'callout',
        variant: 'tip',
        text: "Document your architecture decision in the BIM Execution Plan. 'Validation tool: [name], architecture: browser-based / cloud, reason: [data handling policy / automation requirement]'. When a new team member joins or a project is audited, the decision trail explains why a specific tool was used — not just which tool.",
      },
      { type: 'h2', text: 'Frequently Asked Questions' },
      { type: 'h3', text: 'Is browser-based IFC validation truly private?' },
      {
        type: 'p',
        text: "Yes, when implemented correctly. WebAssembly runs in a sandboxed browser context. The File object containing IFC data is created in local browser memory. For that data to reach a server, code must explicitly call a network API. A correctly implemented browser validator makes no such calls for the IFC file. Verify this by opening the browser's network inspector (F12 → Network tab) and confirming no upload occurs when you open and validate a model.",
      },
      { type: 'h3', text: 'Can browser validation run offline?' },
      {
        type: 'p',
        text: "Yes, with one caveat. The application itself must be loaded at least once while online — the WASM binary and JavaScript bundles download on first visit. After that, a progressive web application can run fully offline. Models cached in OPFS load without any network access. For site visits where connectivity is unreliable, loading the application and pre-caching the project model the evening before ensures offline availability the following day.",
      },
      { type: 'h3', text: 'What is the practical file size limit for browser validation?' },
      {
        type: 'p',
        text: "On hardware with 16 GB RAM (a typical modern workstation or high-end laptop), files up to 400–500 MB parse reliably. On 8 GB machines, the practical limit is around 200–250 MB before memory pressure causes instability. OPFS caching eliminates the repeat-parse cost — so the first parse is the only time you pay the full processing overhead. For files consistently above 500 MB, cloud validation may offer better headroom.",
      },
      { type: 'h3', text: 'Does WebAssembly introduce security risks?' },
      {
        type: 'p',
        text: "WASM runs in the same sandboxed environment as JavaScript — it cannot access the filesystem, operating system, or network without going through browser APIs subject to the same security policies as any web content. The relevant security question is not the WASM runtime itself but what network calls the application makes — and a correctly implemented browser validator makes none for the IFC file.",
      },
      { type: 'h3', text: 'Can I use both architectures in the same project workflow?' },
      {
        type: 'p',
        text: "Yes — this is often the most practical arrangement. Coordinators run browser validation locally as a pre-check before any formal submission. The CDE gateway uses cloud validation with an API for the audit trail and automated acceptance. The browser check is fast and private; the cloud check provides the official record and the organisation-wide reporting. The two architectures address different needs and complement each other.",
      },
      { type: 'h2', text: 'Summary' },
      {
        type: 'pull-quote',
        text: "Where an IFC file goes during validation is not a technical detail. It is a data governance decision that determines regulatory compliance for a large proportion of AEC projects.",
        cite: 'IFC Viewer Blog',
      },
      {
        type: 'feature-grid',
        items: [
          {
            icon: '🔒',
            title: 'Sensitive projects: browser-first',
            body: "Government, defence, healthcare, and infrastructure projects should default to browser-based validation. It is often the only compliant option — not just the convenient one. The check does not upload the file.",
          },
          {
            icon: '🔄',
            title: 'Automation and batch: cloud',
            body: "CI/CD pipelines, portfolio audits, and centralised reporting require cloud architecture. A browser session cannot participate in headless automated workflows or aggregate results across teams.",
          },
          {
            icon: '⚡',
            title: 'Daily validation: browser wins on speed',
            body: "Zero upload time, OPFS-accelerated repeat loads, and no account required. For the pre-delivery checks that define a coordinator's daily workflow, browser processing is faster than cloud at all common model sizes.",
          },
        ],
      },
      {
        type: 'p',
        text: ["To understand what the 45 quality rules actually check — and how they relate to schema validation and IDS — see ", { text: 'the complete IFC model checker guide', to: 'ifc-model-checker-guide' }, ". For the Health Score that summarises quality as a single number, see ", { text: 'the IFC Health Score guide', to: 'ifc-health-score-guide' }, ". If you need to fix property values or GUIDs on a received IFC file without uploading it anywhere, the ", { text: 'free online IFC editor', to: 'ifc-editor-online' }, " applies the same browser-first architecture to non-destructive property editing."],
      },
      { type: 'related', to: 'batch-validate-ifc-files' },
      { type: 'related', to: 'automatic-ifc-validation-ci-webhooks' },
    ],
  },

  // Article #5, the free IFC viewer comparison, lives in blog-comparisons-en.ts.

  // ── Article #6 — SOLIBRI ALTERNATIVE ─────────────────────────────────────

  {
    slug: 'solibri-alternative',
    title: 'Solibri Alternative in 2026: When Browser-Based IFC Validation Is Enough (And When It Is Not)',
    excerpt: "Solibri remains one of the strongest BIM quality control platforms available. Not every IFC workflow needs its full weight. An honest comparison of Solibri and browser-based IFC validation — when each is the right tool, where they complement each other, and how to decide.",
    seoTitle: 'Solibri Alternative: When Browser IFC Validation Is Enough',
    seoDescription: 'Solibri is one of the strongest BIM quality platforms, and not every IFC workflow needs its full weight. An honest comparison, and how to decide.',
    date: '2026-06-30',
    readTimeMin: 22,
    category: 'Tools & comparisons',
    categorySlug: 'tools',
    author: 'IFC Viewer Team',
    featured: false,
    keywords: [
      'Solibri alternative', 'free Solibri alternative', 'browser IFC validator',
      'online IFC validation', 'IFC model checker', 'IFC validation software',
      'OpenBIM validation', 'model checking software', 'BIM validation tool',
      'IFC quality check', 'Solibri vs browser validation',
    ],
    faqs: [
      {
        q: 'Is IFC Viewer Online a replacement for Solibri?',
        a: "Not in all workflows. IFC Viewer Online is a free browser-based tool for quality checking, IDS validation, and property editing — strong for pre-delivery QA and zero-upload scenarios. Solibri is the tool for custom rule authoring, clash detection between disciplines, BCF issue management, and company-wide governance. Many teams use both tools at different stages of the same workflow.",
      },
      {
        q: 'Can I use IFC Viewer Online and Solibri in the same project workflow?',
        a: "Yes — they complement each other effectively. IFC Viewer Online handles instant browser-based pre-checks and IDS validation. Solibri handles complex custom rules and full BCF lifecycle coordination. A common pattern is pre-screening in IFC Viewer Online before opening models in Solibri, saving processing time on models that would fail anyway.",
      },
      {
        q: 'Does IFC Viewer Online support IDS validation like Solibri?',
        a: "IFC Viewer Online supports IDS 1.0 validation with all six facets — Entity, Attribute, Property, Classification, Material, and PartOf — validated against the official bSI testcase suite. Solibri lists checks of required properties against IDS definitions in its Essential plan, and IDS workflows, an IDS editor and an IDS validator in Advanced (solibri.com/pricing, read on 2026-11-10).",
      },
      {
        q: 'What can Solibri do that IFC Viewer Online cannot?',
        a: "Custom rule authoring for organisation-specific BIM requirements, rule-based clash checking, BCF issue management with CDE integrations, quantity and information takeoff, native Revit model federation, and a fully offline plan for restricted networks (solibri.com/pricing, read on 2026-11-10).",
      },
      {
        q: 'Is there a free version of Solibri?',
        a: "Not for new customers. Solibri Anywhere, which had a free version, is now a legacy product: existing free users can keep versions before 26.4.0 (solibri.com/products/legacy-products, read on 2026-11-10). The cheapest current plan is Starter at €99 per licence per year, and model checking starts at Essential, from €1,428 (solibri.com/pricing, read on 2026-11-10). IFC Viewer Online is free for all use cases including commercial work, with no account required.",
      },
      {
        q: 'Which tool is better for privacy-sensitive IFC models?',
        a: "IFC Viewer Online reads the file in the browser via WebAssembly and does not upload it, and it works from any browser without installation. With Solibri it depends on the product: Solibri WebChecker is a service where users upload IFC models, with data stored in the EU or the US, while the Security+ plan is described as air-gapped and fully offline (solibri.com/solutions/webchecker and solibri.com/pricing, read on 2026-11-10). For a network with no internet access at all, the options are Solibri Security+ or a self-hosted copy of IFC Viewer Online.",
      },
    ],
    content: [
      {
        type: 'callout',
        variant: 'info',
        text: "TL;DR — Solibri is the right tool for custom rule authoring, clash detection between disciplines, and BCF coordination with CDE integrations. IFC Viewer Online is the right tool for fast pre-delivery QA, IDS compliance, privacy-sensitive models, and property editing — with zero install and zero upload. The most effective large-project workflows use both.",
      },
      {"type":"p","text":["Short on time? The ",{"text":"Solibri alternative","href":"https://www.ifcvieweronline.eu/solibri-alternative/"}," page has the comparison in one table, with Solibri's current plans and prices and the source of each figure. This article is the long version."]},
      {
        type: 'stat-row',
        stats: [
          { value: 45,  label: 'quality rules (browser)' },
          { value: 6,   label: 'IDS 1.0 facets (browser)' },
          { value: 0,   suffix: ' upload needed', label: "in the browser tool" },
          { value: 0,   label: 'one-size-fits-all answer' },
        ],
      },
      {
        type: 'p',
        text: "Solibri has been the BIM quality control reference tool for over a decade. Its plans run from €99 to €2,772 per licence per year, and model checking starts at the €1,428 Essential plan (solibri.com/pricing, read on 2026-11-10). When a large multi-disciplinary project needs model checking with custom rules, clash detection and BCF issue management, it is hard to beat. This article does not argue otherwise.",
      },
      {
        type: 'p',
        text: "What has changed is the landscape around it. Browser-based tools powered by WebAssembly can now parse, validate, and score IFC files in seconds without installation, without upload, and without a licence fee. For a growing share of IFC validation work — pre-delivery checks, IDS compliance, external partner review, property editing, privacy-sensitive models — these tools are genuinely sufficient. The question is not whether to replace Solibri. It is which part of your workflow actually needs Solibri, and which parts can be handled more efficiently elsewhere.",
      },
      {
        type: 'p',
        text: "We built IFC Viewer Online, so we have direct knowledge of its internals. Everything this article says about Solibri's plans, prices and features was read on Solibri's own website on 2026-11-10: solibri.com/pricing, its product pages, solibri.com/products/legacy-products and solibri.com/solutions/webchecker. Where those pages do not state something, the table says so instead of guessing. Vendors change their plans: check the current pages before you buy.",
      },
      {
        type: 'h2',
        text: 'Quick Comparison: Solibri vs IFC Viewer Online',
      },
      {
        type: 'table',
        headers: ['Feature', 'Solibri', 'IFC Viewer Online'],
        rows: [
          ['Installation', "Not stated on solibri.com; WebChecker runs in the browser", 'None — runs in any browser, any OS'],
          ['Platform', "Not stated on solibri.com", 'Browser (Chrome, Firefox, Safari, Edge)'],
          ['Price', "Starter €99, Essential €1,428, Advanced €2,109, Premium €2,772 per licence per year (starting prices); Security+ on request", 'Free for all use cases — no account, no licence'],
          ['Validation rules', "Predefined rule-based checking from Essential; custom rule creation in Advanced and Premium", '45 built-in IFC quality rules + Health Score (0–100)'],
          ['IDS 1.0 support', "✅ Required-property checks against IDS in Essential; IDS workflows, editor and validator in Advanced", '✅ Full: all 6 facets, 100 official bSI testcases'],
          ['Property editing', "Not stated on solibri.com", '✅ Non-destructive: Psets, GUIDs, names, full undo'],
          ['BCF support', "✅ BCF issue management and CDE integrations, from Essential", "✅ Reads and writes BCF 2.1 and 3.0 files — no BCF server, no issue inbox"],
          ['Health Score', "Not stated on solibri.com", '✅ 0–100 severity-weighted logarithmic score'],
          ['Large models', "Not stated for the desktop plans; WebChecker accepts up to 5 GB per IFC file", "⚠️ 1.5 GB limit per file; in practice, the memory of the device"],
          ['Multi-model', "✅ IFC and native Revit federation, with clash detection, from Essential", '✅ Federation and side-by-side comparison'],
          ['IFC export', "Not stated on solibri.com", '✅ Export corrected IFC with all applied edits'],
          ['GLB export', "Not stated on solibri.com", '✅ Export to GLB for web and visualisation workflows'],
          ['No upload required', "WebChecker uploads the IFC (EU or US data residency); not stated for the other plans", '✅ WASM — model processed entirely on-device'],
          ['Offline capability', "✅ Security+ plan: fully offline operation", "❌ No: the page has to load from the internet"],
          ['Learning curve', "Rule authoring is in the Advanced and Premium plans", 'Low — drag-drop, instant results, no configuration'],
          ['Collaboration', "✅ BCF issue management and CDE integrations", "⚠️ BCF files only; no incoming issue management"],
          ['SDK / embed', "Not stated on solibri.com", '✅ SDK for CI/CD and site embedding'],
          ['Privacy posture', "Security+: air-gapped, no telemetry. WebChecker: the model is uploaded and results are kept 30 days", '✅ On-device WASM; verifiable in browser DevTools'],
        ],
        caption: "IDS 1.0 facets: Entity, Attribute, Property, Classification, Material, PartOf. Solibri column: solibri.com/pricing, solibri.com/products/essential, solibri.com/products/advanced and solibri.com/solutions/webchecker, read on 2026-11-10. \"Not stated\" means those pages do not say.",
        rowHeaders: true,
      },
      {
        type: 'h2',
        text: 'When Solibri Is the Right Tool',
      },
      {
        type: 'p',
        text: "Solibri's core value is not its viewer — it is the rule engine. The ability to author custom rules that encode your organisation's BIM requirements, run them consistently across every model on every project, and track issues through their full lifecycle is something no lightweight tool replicates. The following scenarios genuinely justify Solibri's licence cost:",
      },
      {
        type: 'feature-grid',
        items: [
          {
            icon: '⚙️',
            title: 'Custom rule authoring for BEP/EIR requirements',
            body: "Your BEP specifies that all walls must have a fire rating property, rooms must have occupancy greater than zero, or elements must follow a specific GUID naming pattern. Solibri can check this. Browser-based tools run fixed rule sets — they cannot encode bespoke project requirements without custom development.",
          },
          {
            icon: '📋',
            title: "Quantity and information takeoff",
            body: "Solibri Advanced includes Quantity / Information Takeoff (QTO / ITO): quantities and information taken from the model under rules you define (solibri.com/pricing, read on 2026-11-10). IFC Viewer Online only adds up the quantities already written in the IFC and exports a COBie spreadsheet; it has no takeoff rules.",
          },
          {
            icon: '🏢',
            title: 'Enterprise governance across many projects',
            body: "A firm running 20+ active projects needs consistent QA standards enforced centrally. Solibri sells its Advanced and Premium plans for exactly this: repeatable validation standards across teams and centralised validation frameworks. Every project team runs the same checks.",
          },
          {
            icon: '🔄',
            title: "BCF issue management",
            body: "Solibri Essential and the plans above it include BCF issue management and CDE integrations, so the issues found in a check travel to the platforms where they are assigned and tracked. IFC Viewer Online reads and writes BCF files, and that is all: it does not follow an issue raised in week 2 until it is verified in week 6.",
          },
          {
            icon: '💥',
            title: 'Geometric clash detection in federated models',
            body: "For complex buildings or infrastructure where structural, MEP, and architectural models must be coordinated spatially, Solibri's clash detection (hard and soft clashes in Essential, a clash matrix with tolerances in Advanced) works alongside your own rules and issue management. IFC Viewer Online also tests models against each other, for hard and clearance clashes, in a Pro preview: every count is complete and the first 20 issue groups are listed.",
          },
          {
            icon: '✅',
            title: 'Compliance verification for regulated handover',
            body: "On some government or regulated projects, the acceptance verifier requires Solibri output as the recognised QA artefact. If the procurement contract names a specific validation tool, there is no practical alternative for that specific deliverable.",
          },
        ],
      },
      {
        type: 'h2',
        text: 'When Browser-Based Validation Is Sufficient',
      },
      {
        type: 'p',
        text: "Most IFC files are checked for standard quality issues far more often than they are checked against bespoke organisational rules. The majority use case — a BIM coordinator running a pre-delivery check before submitting to the CDE — does not require rule authoring or a BCF issue inbox. Browser-based tools meet this need efficiently:",
      },
      {
        type: 'feature-grid',
        items: [
          {
            icon: '⚡',
            title: 'Pre-delivery quality checks (daily workflow)',
            body: "Run 45 standard IFC quality rules and get a Health Score before submitting to the CDE. Catches duplicate GUIDs, missing spatial hierarchy, invalid property types, and geometry errors — the most common delivery failure causes — in under 30 seconds, with no software to install.",
          },
          {
            icon: '📄',
            title: 'IDS compliance without a Solibri licence',
            body: "Full IDS 1.0 validation in the browser: all six facets, validated against official bSI testcases. If the EIR specifies an IDS file, load it alongside the IFC model and run the check. No per-seat licence required — accessible to every team member regardless of Solibri availability.",
          },
          {
            icon: '🤝',
            title: 'Reviewing IFC files from external partners',
            body: "A structural engineer or subcontractor sends a model. There is no shared Solibri environment. Open it in the browser, check quality, export BCF issues, send them back — no coordinated software installation, no shared server, no licence provisioning.",
          },
          {
            icon: '🔒',
            title: 'Privacy-sensitive models that cannot be uploaded',
            body: "Government facilities, hospitals, defence assets, or any building where the IFC cannot leave the organisation. WebAssembly processes the file entirely on-device. No bytes reach any server. Demonstrable in browser DevTools.",
          },
          {
            icon: '🔧',
            title: 'Non-destructive property editing on received files',
            body: "The received model has 400 elements with duplicate GlobalIds or wrong Pset values copied from a template. Fix them in the browser, export a clean IFC, re-check. No access to the authoring tool or the original BIM author required.",
          },
          {
            icon: '📚',
            title: 'Teaching OpenBIM and IFC to new team members',
            body: "Introducing IFC validation to a junior coordinator or a student. No software to install, no licence to request, no IT ticket. Open a browser, load a model, see the validation results immediately. The direct feedback loop is pedagogically more effective than a complex configuration process.",
          },
        ],
      },
      { type: 'related', to: 'best-ifc-model-checkers-2026', section: 'IFC model checkers compared', why: 'Ten checkers side by side, Solibri included, with their published prices.' },
      {
        type: 'h2',
        text: 'Typical Workflows: Where Each Tool Belongs',
      },
      {
        type: 'h3',
        text: 'Architecture Studio (5–30 People)',
      },
      {
        type: 'p',
        text: "For a studio of this size, most IFC validation is pre-delivery: verify the export is sound before it reaches the CDE. Solibri is typically not cost-justified for this volume. The full validation cycle looks like this:",
      },
      {
        type: 'code',
        lang: 'text',
        text: `Authoring tool (Revit / ArchiCAD / SketchUp)
         │
         ▼
   Export IFC file
         │
         ▼
IFC Viewer Online ─ browser, zero install
  ├─ Schema check (IFC 2x3 / IFC 4)
  ├─ 45-rule quality check
  ├─ Health Score — meet the BEP threshold?
  └─ IDS check (if EIR specifies an IDS file)
         │
    Pass─┤─────────────────Fail
    │                       │
    ▼                       ▼
Deliver to CDE       Fix in authoring tool
                     — or edit properties /
                       repair GUIDs directly
                       in IFC Viewer Online,
                       then re-check`,
      },
      {
        type: 'h3',
        text: 'Enterprise Contractor (Large Multi-Discipline)',
      },
      {
        type: 'p',
        text: "For a principal contractor managing structural, architectural, and MEP models across a federated set, Solibri handles the coordination stage. Browser-based tools fit at the pre-screening and IDS compliance stages, reducing wasted processing time on models that would fail anyway:",
      },
      {
        type: 'code',
        lang: 'text',
        text: `Discipline models (Architecture / Structure / MEP)
         │
         ▼
IFC Viewer Online ─ pre-screen
  Health Score below agreed threshold?
  ──► Return to authoring team
      (avoid spending Solibri time on a failing model)
         │
    Pass─┘
         │
         ▼
      Solibri
  ├─ Custom BEP / EIR rule sets
  ├─ Geometric clash detection
  ├─ COBie data completeness
  └─ BCF issues ─► discipline leads
         │
         ▼
IFC Viewer Online ─ IDS compliance check
  Run EIR IDS specification against
  each discipline model before delivery
         │
         ▼
BCF export ─► authoring teams for resolution
         │
         ▼
    Final delivery to CDE`,
      },
      {
        type: 'h3',
        text: 'Government Client / Project Owner',
      },
      {
        type: 'p',
        text: "A government authority receiving IFC deliverables from a contracted team needs to verify quality and IDS compliance without necessarily using the same software stack as the contractor. Browser-based validation with no upload requirement fits the receiving side of this workflow precisely:",
      },
      {
        type: 'code',
        lang: 'text',
        text: `IFC file received from contractor
         │
         ▼
IFC Viewer Online ─ no upload required
  ├─ Schema validation (IFC 2x3 / IFC 4)
  ├─ 45-rule quality check
  ├─ Health Score vs acceptance threshold
  └─ IDS compliance (mandatory EIR spec)
         │
   Accept─┤─────────────────Reject
   │                         │
   ▼                         ▼
Internal review          BCF report
                         ─► contractor
   │
   ▼
Formal QA (Solibri, if required
by procurement specification)
   │
   ▼
Project acceptance or rejection`,
      },
      {
        type: 'h2',
        text: 'Pros and Cons',
      },
      {
        type: 'h3',
        text: 'Solibri',
      },
      {
        type: 'comparison',
        left: {
          label: 'Strengths',
          color: 'accent',
          items: [
            'Custom rule authoring — encode any BIM requirement; checks that no fixed rule set can run',
            "BCF issue management and CDE integrations, from the Essential plan",
            "Quantity and information takeoff (QTO / ITO) in the Advanced plan",
            "Governance — repeatable validation standards and centralised frameworks in Advanced and Premium",
            "Clash detection: hard and soft clashes, and a clash matrix between disciplines",
            'Industry-recognised output — accepted by verifiers and clients as the QA artefact',
            "Security+ plan for networks without internet: air-gapped, no telemetry",
          ],
        },
        right: {
          label: 'Limitations',
          color: 'muted',
          items: [
            "Model checking starts at Essential, €1,428 per licence per year; the €99 Starter plan is for viewing models and reviewing results",
            "The free Solibri Anywhere is a legacy product, not available to new customers",
            "Custom rules need the Advanced plan (€2,109) or Premium (€2,772)",
            "WebChecker, the browser service, comes only with Advanced and Premium and uses 50 tokens per check",
            "WebChecker uploads the model and keeps the results for 30 days",
            "The prices are starting prices; Security+ is quoted on request",
            "Operating systems and file-size limits are not stated on the pricing and product pages",
          ],
        },
      },
      {
        type: 'h3',
        text: 'IFC Viewer Online',
      },
      {
        type: 'comparison',
        left: {
          label: 'Strengths',
          color: 'accent',
          items: [
            'Zero installation — opens in any browser on any OS in seconds, from any device',
            'Free for all use cases including commercial work — no licence, no account required',
            'Full IDS 1.0 validation: all six facets, validated against 100 official bSI testcases',
            'Non-destructive property editing: Psets, GUIDs, names, with full undo and IFC re-export',
            'Health Score (0–100) — a single severity-weighted metric for fast quality communication',
            'Zero upload — WASM on-device processing, verifiable in browser DevTools',
            'GLB export, BCF export, multi-model federation, OPFS caching, SDK',
          ],
        },
        right: {
          label: 'Limitations',
          color: 'muted',
          items: [
            'No custom rule authoring — 45 built-in rules only; cannot encode bespoke BIM requirements',
            'No BCF inbox — exports BCF but does not manage an incoming issue lifecycle',
            'No COBie checking or FM property completeness validation',
            'No geometric clash detection between federated model disciplines',
            "1.5 GB limit per file, and in practice the memory of the device",
            'No enterprise governance layer — no centralised rule deployment across an organisation',
            "No offline mode: the page has to load from the internet each time",
          ],
        },
      },
      {
        type: 'h2',
        text: 'Cost Considerations',
      },
      {
        type: 'p',
        text: "Solibri publishes starting prices per licence per year: Starter €99, Essential €1,428, Advanced €2,109 and Premium €2,772; Security+ is quoted on request (solibri.com/pricing, read on 2026-11-10). Starter is for viewing models and reviewing results; model checking is performed in Essential, Advanced or Premium. The total cost of adoption is higher than the licence alone: factor in training, deployment, and the ongoing time cost of developing and updating rule sets as project requirements evolve.",
      },
      {
        type: 'p',
        text: "Solibri Anywhere, the viewer that used to have a free version, is now listed as a legacy product together with Solibri Office, Site and CheckPoint: none of them is available to new customers. People who already use the free version can stay on versions before 26.4.0 (solibri.com/products/legacy-products, read on 2026-11-10).",
      },
      {
        type: 'callout',
        variant: 'warning',
        text: "Prices and plans change. The figures above are the ones on Solibri's site on 2026-11-10; check solibri.com/pricing before you budget. Third-party price comparisons found online are frequently outdated or based on older licensing structures.",
      },
      {
        type: 'p',
        text: "Browser-based tools have zero acquisition cost and zero deployment cost. There are no IT tickets, no installation packages to maintain, no version updates to coordinate across workstations. A new team member, external consultant, or subcontractor accesses IFC Viewer Online by opening a URL — no provisioning, no licence assignment. For organisations with infrequent users who need occasional model checking, this accessibility difference is significant. The licence cost per validated model looks very different for a BIM manager who validates 500 models per year versus a consultant who validates 10.",
      },
      { type: 'tool', id: 'validator' },
      {
        type: 'h2',
        text: 'Privacy: Browser-Local vs Desktop Processing',
      },
      {
        type: 'p',
        text: "IFC Viewer Online processes models in the browser via WebAssembly, and opening or checking a model sends no file content to a server. This matters for government infrastructure, hospitals, industrial facilities, defence assets, or any project where the model is commercially or legally sensitive. Solibri gives two very different answers: WebChecker, where the IFC is uploaded to Solibri's service and the data is stored in the EU or the US, and the Security+ plan, described as air-gapped by design (solibri.com/solutions/webchecker and solibri.com/pricing, read on 2026-11-10).",
      },
      {
        type: 'comparison',
        left: {
          label: 'IFC Viewer Online — browser WASM',
          color: 'accent',
          items: [
            'Model processed in WASM workers — auditable in browser DevTools Network tab',
            'Files not uploaded unless you choose to: you can show clients and auditors that a check sends none',
            'Works from any browser anywhere — no model copy to a licensed workstation required',
            'Accessible to external consultants and remote teams with no VPN or install needed',
            'A check leaves no model data on a remote server',
          ],
        },
        right: {
          label: "Solibri — Security+ plan",
          color: 'muted',
          items: [
            "\"Fully offline operation (no telemetry)\"",
            "\"Air-gapped by design\"",
            "\"Controlled update cycles\"",
            "\"Local data sovereignty\"",
            "Price on request (solibri.com/pricing, read on 2026-11-10)",
          ],
        },
      },
      {
        type: 'callout',
        variant: 'tip',
        text: "To verify IFC Viewer Online processes locally: open browser DevTools (F12), go to the Network tab, load an IFC file, and watch outbound requests. You will see zero file-content requests — all processing happens in WASM workers with no server communication. This is demonstrable to clients and procurement authorities who require evidence of on-device processing.",
      },
      {
        type: 'p',
        text: "For truly air-gapped environments or classified networks where internet access is prohibited, Solibri's Security+ plan is built for the job. IFC Viewer Online has no offline mode: the page has to load from the internet each time, although opening a model does not upload it. The alternative is to host it yourself — the code is MIT-licensed — or to ask for the on-premise installation.",
      },
      {
        type: 'h2',
        text: 'Decision Matrix: Solibri or IFC Viewer Online?',
      },
      {
        type: 'table',
        headers: ['Workflow need', 'Recommended tool', 'Why'],
        rows: [
          ["Custom rules from your organisation's BEP or EIR", 'Solibri', 'Rule authoring engine is purpose-built for this — no equivalent in any fixed-rule-set tool'],
          ['Quick pre-delivery check of a discipline model', 'IFC Viewer Online', 'No install, results in seconds, Health Score at a glance — fastest path to pass/fail'],
          ["Quantity and information takeoff under your own rules", 'Solibri', "QTO / ITO is part of Solibri Advanced; IFC Viewer Online only adds up the quantities already in the file"],
          ['IDS 1.0 compliance check (all six facets)', 'IFC Viewer Online', 'Full IDS 1.0 engine, validated against official bSI testcases — no per-seat licence required'],
          ['Multi-discipline BCF coordination with full issue lifecycle', 'Solibri', "BCF issue management with CDE integrations, from the Essential plan"],
          ['Privacy-sensitive model (no upload permitted)', 'IFC Viewer Online', 'WASM on-device processing — verifiable zero upload from any browser'],
          ['Air-gapped or classified network (no internet access)', 'Solibri', "Security+ plan: fully offline operation, air-gapped by design"],
          ['Fixing broken GUIDs or incorrect property values', 'IFC Viewer Online', 'Non-destructive editing without returning to the authoring tool — export corrected IFC'],
          ['External consultant reviewing a client model remotely', 'IFC Viewer Online', 'No software install, no file upload — load from any browser in seconds'],
          ['Company-wide BIM governance across 10+ simultaneous projects', 'Solibri', "Repeatable validation standards and centralised frameworks in Advanced and Premium"],
          ['Embedding IFC validation in a custom portal or CI/CD pipeline', 'IFC Viewer Online SDK', "Public SDK with a JavaScript API, free to embed"],
          ['Teaching IFC validation to students or new coordinators', 'IFC Viewer Online', 'Free, zero install, immediate feedback — lowest barrier to the broadest audience'],
        ],
        caption: "Many projects combine both tools. These recommendations reflect the most efficient fit for each individual task, not an either/or choice. Solibri features as listed on solibri.com/pricing on 2026-11-10.",
        rowHeaders: true,
      },
      {
        type: 'h2',
        text: 'How the Two Tools Complement Each Other',
      },
      {
        type: 'p',
        text: "The framing of this article as a 'Solibri alternative' reflects how people search — not how the tools actually relate. In practice, the most effective large-project workflows use both tools, each where it is efficient, with models passing between them at defined quality gates. Four complementary patterns that work in real projects:",
      },
      {
        type: 'feature-grid',
        items: [
          {
            icon: '🔍',
            title: 'Pre-screen in browser, process in Solibri',
            body: "Run IFC Viewer Online before opening a model in Solibri. If the Health Score is below an agreed threshold — say 60 — return it to the authoring team without spending Solibri processing time on an obviously failing model. Solibri time is expensive; filter out poor models cheaply first.",
          },
          {
            icon: '📋',
            title: 'IDS in browser, coordination in Solibri',
            body: "Run IDS compliance checks in IFC Viewer Online (full IDS 1.0, no install, no licence per seat). Run coordination, clash detection, and BCF management in Solibri. This division keeps IDS validation accessible to all team members regardless of Solibri licence availability.",
          },
          {
            icon: '🤝',
            title: 'External partners self-check before submission',
            body: "Subcontractors and external consultants who do not have Solibri licences run IFC Viewer Online on their deliverables before submitting. Internal QA then opens Solibri only on models that arrive with a Health Score above the agreed threshold — cutting turnaround cycles.",
          },
          {
            icon: '🔗',
            title: 'SDK for automated pre-qualification',
            body: "Use the IFC Viewer Online SDK to run automated quality checks in a BIM portal or CI/CD pipeline before models enter the Solibri review queue. Reject models below a minimum Health Score automatically — no manual intervention at the gatekeeping stage.",
          },
        ],
      },
      {
        type: 'ifc-demo',
        modelId: 'duplex-architecture',
        title: 'Duplex Apartment — IFC2x3',
        description: "A standard IFC2x3 reference model. Load it, run the 45-rule quality check, and see the Health Score — the kind of pre-delivery check that fits the browser workflow before a model enters Solibri's review queue.",
        schema: 'IFC2x3',
        size: '2.4 MB',
        showProperties: true,
        allowFullscreen: true,
        height: 440,
      },
      {
        type: 'h2',
        text: 'Frequently Asked Questions',
      },
      {
        type: 'h3',
        text: 'Is IFC Viewer Online a replacement for Solibri?',
      },
      {
        type: 'p',
        text: "No — not for all workflows. IFC Viewer Online is a better fit for the subset of tasks it covers: fast pre-delivery QA, IDS compliance, privacy-sensitive models, property editing, and zero-install accessibility. It does not replace Solibri for custom rule authoring, clash detection between disciplines, BCF issue management, or enterprise governance. Many teams will use both, each for what it does best.",
      },
      {
        type: 'h3',
        text: 'Can I use both tools on the same project?',
      },
      {
        type: 'p',
        text: "Yes — this is often the most efficient pattern for large projects. IFC Viewer Online handles pre-screening, IDS compliance, and external-partner review. Solibri handles coordination, custom rules, and full BCF lifecycle management. Models flow between the two tools at defined quality gates. The combination is more efficient than either tool alone for most large-scale, multi-stakeholder workflows.",
      },
      {
        type: 'h3',
        text: 'How does IDS support compare between the two tools?',
      },
      {
        type: 'p',
        text: ["IFC Viewer Online supports IDS 1.0 validation: all six facets (Entity, Attribute, Property, Classification, Material, PartOf), validated against the official bSI testcase suite. Solibri lists IDS workflows, an IDS editor and an IDS validator in its Advanced plan (solibri.com/pricing, read on 2026-11-10). For teams that need IDS compliance without a Solibri licence on every seat, IFC Viewer Online checks IDS 1.0 files at zero cost. See the ", { text: 'IFC model checker guide', to: 'ifc-model-checker-guide' }, " for a breakdown of all three validation levels — schema, quality, and IDS."],
      },
      {
        type: 'h3',
        text: 'Is there a free alternative to Solibri for commercial use?',
      },
      {
        type: 'p',
        text: "For rule-based validation with custom-authored rules: no — there is no free tool that replicates Solibri's rule authoring engine for commercial project use. For standard IFC quality checking (45 rules, Health Score, IDS): yes — IFC Viewer Online is free for all use cases including commercial work, with no account or licence. If the validation need is pre-delivery quality checking rather than bespoke rule authoring, IFC Viewer Online meets it at zero cost.",
      },
      {
        type: 'h3',
        text: 'What is the Health Score and does Solibri have an equivalent?',
      },
      {
        type: 'p',
        text: ["IFC Viewer Online's Health Score is a 0–100 numeric quality metric calculated using a severity-weighted logarithmic penalty model. Errors carry a 3× weight over warnings; a single critical error has more impact than many minor issues — which reflects how a BIM coordinator actually prioritises fixes. Solibri's plan pages do not describe a single numeric score; they describe rule-by-rule results. Both approaches are valid. The Health Score is optimised for fast communication of overall model quality across stakeholders with varying BIM literacy. For the full calculation methodology, see the ", { text: 'IFC Health Score guide', to: 'ifc-health-score' }, "."],
      },
      {
        type: 'h3',
        text: 'Which tool should a small architecture studio use?',
      },
      {
        type: 'p',
        text: "For a studio of 5–30 people running pre-delivery IFC checks without bespoke organisational rules, IFC Viewer Online is the more practical choice: zero cost, zero installation, results in seconds, accessible from any device. Solibri becomes cost-justified when the studio grows to the point where standardised custom rules across multiple simultaneous projects save more time and rework cost than the licence — or when a specific client or project contract mandates it.",
      },
      {
        type: 'h2',
        text: 'Summary',
      },
      {
        type: 'pull-quote',
        text: "Solibri and IFC Viewer Online are not competitors — they solve different problems. Solibri is a BIM governance platform. IFC Viewer Online is a validation access layer. The most effective workflows use both.",
      },
      {
        type: 'feature-grid',
        items: [
          {
            icon: '🏆',
            title: 'Choose Solibri when…',
            body: "You need custom rule authoring, full BCF lifecycle management, COBie checking, enterprise governance, clash detection, or a verifier-accepted QA artefact on a regulated project.",
          },
          {
            icon: '🌐',
            title: 'Choose IFC Viewer Online when…',
            body: "You need fast pre-delivery QA, IDS 1.0 compliance, property editing, zero-upload for sensitive models, or browser-accessible validation for team members without Solibri licences.",
          },
          {
            icon: '🔗',
            title: 'Use both when…',
            body: "Your project has internal coordination (Solibri) and external partner or pre-screening workflows (browser). Pre-screen in IFC Viewer Online; move only passing models into the Solibri queue.",
          },
          {
            icon: '💡',
            title: 'Expert tip',
            body: "Use IFC Viewer Online's Health Score as the intake bar for Solibri. A model below 60 returns to the authoring team before entering the Solibri queue. This alone can significantly reduce coordination cycle time on large projects.",
          },
        ],
      },
      {
        type: 'p',
        text: ["For related reading: the three levels of IFC validation and where each tool fits — see the ", { text: 'IFC model checker guide', to: 'ifc-model-checker-guide' }, ". How the Health Score is calculated and used as a project quality gate — see the ", { text: 'IFC Health Score guide', to: 'ifc-health-score' }, ". Browser-local vs cloud IFC processing — see the guide on ", { text: 'browser vs cloud IFC validation', to: 'browser-vs-cloud-ifc-validation' }, ". Editing and repairing a received IFC without the authoring tool — see the ", { text: 'free online IFC editor guide', to: 'ifc-editor-online' }, ". All major IFC viewers compared — see the ", { text: 'best free IFC viewer comparison', to: 'best-free-ifc-viewer' }, "."],
      },
    ],
  },

  // Article #7, the IFC model checker pillar, lives in blog-comparisons-en.ts.

  // ── Article #8: IFC Model Checker vs IFC Viewer ───────────────────────────
  {
    slug: 'ifc-model-checker-vs-ifc-viewer',
    title: "IFC Model Checker vs IFC Viewer: What's the Difference?",
    excerpt: 'Checkers validate data against rules and produce a quality score. Viewers render geometry and let you browse properties. Here is how to know which one your workflow needs — and when you need both.',
    seoDescription: 'Checkers validate data against rules and produce a score. Viewers render geometry and browse properties. How to know which your workflow needs.',
    date: '2026-06-30',
    author: 'IFC Viewer Online',
    category: 'Tools & comparisons',
    categorySlug: 'tools',
    readTimeMin: 16,
    keywords: ['IFC model checker', 'IFC viewer', 'IFC validator', 'IFC checking vs viewing', 'BIM software comparison', 'IDS tool', 'IFC quality check'],
    faqs: [
      { q: 'What is the difference between an IFC viewer and an IFC model checker?', a: 'An IFC viewer renders 3D geometry and allows property browsing. An IFC model checker validates the data structure against quality rules and project requirements, producing a pass/fail report with a numerical quality score. A viewer shows you what the model looks like; a checker tells you whether the data is correct.' },
      { q: 'Do I need both an IFC viewer and an IFC model checker?', a: 'In most BIM workflows, yes. You need a viewer to inspect geometry, coordinate visually, and navigate the model. You need a checker to validate data quality before CDE upload, coordination, and handover. Many tools combine both functions, so the choice is often about which combined tool fits your workflow best.' },
      { q: 'What is an IFC validator?', a: 'Validator is often used interchangeably with checker, but in a strict sense it refers to schema and EXPRESS validation (Level 1 only) — confirming the file is a valid IFC. A full checker adds quality rule validation (Level 2) and IDS requirement validation (Level 3). The buildingSMART Validation Service is a validator in the strict sense.' },
      { q: 'Which IFC tools combine both viewing and checking?', a: 'IFC Viewer Online, Solibri, BIMcollab Zoom, and BIMVision all combine viewing with some level of checking. The depth of checking varies significantly: IFC Viewer Online includes L1+L2+L3 (IDS); Solibri has deep proprietary rule sets; BIMVision offers basic property checking; BIMcollab focuses on BCF coordination.' },
    ],
    content: [
      {
        type: 'callout',
        variant: 'info',
        text: 'TL;DR — A viewer renders geometry and lets you browse properties. A checker validates data against rules and produces a quality score. Your workflow likely needs both. This article explains the four tool categories (viewer, checker, validator, IDS tool) and helps you decide which combination fits your project stage.',
      },
      { type: 'h2', text: 'The Core Distinction' },
      {
        type: 'p',
        text: 'The confusion between viewers and checkers comes from the fact that many tools do both — you can view a model and check it in the same interface. But the underlying functions are completely different:',
      },
      {
        type: 'comparison',
        left: {
          label: 'IFC Viewer',
          color: 'neutral',
          items: [
            'Renders 3D geometry in browser or desktop',
            'Click elements to browse property sets',
            'Supports section cuts, measurements, annotations',
            'Used for visual coordination and design review',
            'Output: visual inspection, BCF markups, comments',
            'Cannot detect duplicate GUIDs',
            'Cannot verify property set completeness',
            'Cannot validate IDS requirements',
          ],
        },
        right: {
          label: 'IFC Model Checker',
          color: 'accent',
          items: [
            'Parses the IFC data graph and validates against rules',
            'Checks 45+ quality rules: GUIDs, hierarchy, Psets, geometry',
            'Validates IDS 1.0 requirements against project specifications',
            'Produces a Health Score (0–100) for delivery gating',
            'Output: structured report, JSON/CSV export, audit trail',
            'Identifies every duplicate GUID in the file',
            'Verifies Pset completeness across all element types',
            'Validates IDS facets: entity, attribute, property, classification',
          ],
        },
      },
      { type: 'h2', text: 'Four Tool Categories in the IFC Ecosystem' },
      {
        type: 'p',
        text: 'The IFC tooling landscape uses four distinct terms, often interchangeably. Here is what each one means precisely:',
      },
      {
        type: 'table',
        headers: ['Category', 'What it does', 'What it does NOT do', 'Examples'],
        rows: [
          ['IFC Viewer', 'Renders 3D geometry, property browser, section cuts, measurements', 'Quality rule checking, Health Score, IDS validation', 'Autodesk Viewer, Trimble Connect, Dalux, usBIM.viewer+'],
          ['IFC Validator (strict)', 'Schema and EXPRESS validation (Level 1 only)', 'Quality rules (L2), IDS requirements (L3)', 'buildingSMART Validation Service, IfcOpenShell ifcvalidate'],
          ['IFC Model Checker', 'L1 + L2 quality rules (45 rules, Health Score)', 'IDS unless explicitly included', 'IFC Viewer Online (L1+L2+L3), Solibri, BIMcollab Zoom'],
          ['IDS Tool', 'Validates model against IDS 1.0 specification files', 'General quality rules beyond IDS scope', 'IFC Viewer Online, buildingSMART Validator, IfcTester'],
        ],
        caption: 'Four IFC tool categories — what they check and what they do not.',
      },
      { type: 'h2', text: 'When You Need a Viewer' },
      {
        type: 'ul',
        items: [
          'Visual coordination and clash review meetings',
          'Client presentations and design review',
          'On-site model access for contractors',
          'Creating BCF markups for RFIs and design comments',
          'Checking geometric fit and spatial relationships visually',
          'Property browsing during design development',
        ],
      },
      { type: 'h2', text: 'When You Need a Checker' },
      {
        type: 'ul',
        items: [
          'Before uploading a model to the CDE',
          'At each design stage gate in an ISO 19650 workflow',
          'Before combining discipline models for clash detection',
          'Before formal submission to the client or FM',
          'When receiving a model from a subcontractor or consultant',
          'When validating against a project IDS specification',
        ],
      },
      { type: 'tool', id: 'validator' },
      { type: 'h2', text: 'Decision Tree: Which Tool Do You Need?' },
      {
        type: 'code',
        lang: 'text',
        text: `What is your goal?
│
├─ See the model geometry / navigate 3D
│   └─ You need a VIEWER
│       ├─ Free, browser-based: IFC Viewer Online, Autodesk Viewer
│       └─ Desktop: BIMVision, Trimble Connect desktop
│
├─ Confirm the file is valid IFC (schema)
│   └─ You need a VALIDATOR (L1)
│       ├─ buildingSMART Validation Service (online)
│       └─ IFC Viewer Online (L1 runs automatically on open)
│
├─ Confirm the model is quality-ready for delivery
│   └─ You need a CHECKER (L1 + L2)
│       ├─ IFC Viewer Online (browser-local, free, Health Score)
│       └─ Solibri (deeper rule sets, subscription)
│
├─ Validate against project-specific data requirements
│   └─ You need an IDS TOOL (L3)
│       ├─ IFC Viewer Online (full IDS 1.0 support)
│       └─ buildingSMART Validation Service
│
└─ All of the above in one workflow
    └─ IFC Viewer Online (viewer + L1 + L2 + L3 + Health Score)`,
      },
      { type: 'related', to: 'best-free-ifc-viewer', section: 'Decision Matrix: Matching the Tool to Your Workflow', why: 'The same decision, tool by tool, across ten viewers.' },
      { type: 'h2', text: 'Tools That Combine Both Functions' },
      {
        type: 'table',
        headers: ['Tool', 'Viewing', 'L1 Schema', 'L2 Quality (45 rules)', 'L3 IDS 1.0', 'Health Score', 'Cost'],
        rows: [
          ['IFC Viewer Online', '✓ Full 3D', '✓', '✓ 45 rules', '✓ Full IDS 1.0', '✓ 0–100', 'Free'],
          ['Solibri', '✓ Full 3D', '✓', '✓ Deep proprietary rules', 'Partial (via MVD)', '✗', '€99–€2,700/yr'],
          ['BIMcollab Zoom', '✓ Full 3D', '✓', 'Basic', '✗', '✗', '€25–€45/user/mo'],
          ['BIMVision', '✓ Full 3D', '✓', 'Basic Pset check', '✗', '✗', 'Free / €30/mo'],
          ['buildingSMART Validator', '✗ No viewer', '✓', 'Limited', '✓ IDS focus', '✗', 'Free'],
          ['Autodesk Viewer', '✓ Full 3D', '✓ via upload', '✗', '✗', '✗', 'Free (Autodesk account)'],
          ['Trimble Connect', '✓ Full 3D', '✓ via upload', '✗', '✗', '✗', 'Free tier / subscription'],
          ['Dalux', '✓ Full 3D', '✓', '✗', '✗', '✗', 'Custom pricing'],
        ],
        caption: 'Combined viewer+checker tools: checking depth at a glance.',
      },
      {
        type: 'callout',
        variant: 'tip',
        text: 'Expert tip: cloud-based viewers (Autodesk, Trimble, Dalux) require uploading your IFC file to a server. For confidential projects, use a browser-local tool like IFC Viewer Online where the file is not uploaded unless you choose to — verifiable in DevTools Network tab.',
      },
      { type: 'h2', text: 'Common Misconceptions' },
      {
        type: 'feature-grid',
        items: [
          { icon: '❌', title: '"My viewer validates IFC"', body: 'If a viewer can open the file without crashing, it does not mean the file is valid. Viewers are tolerant — they skip what they cannot render. A checker is strict by design.' },
          { icon: '❌', title: '"Schema validation is enough"', body: 'L1 schema validation confirms the file structure is parseable. A schema-valid file can still have hundreds of duplicate GUIDs, missing Psets, and broken hierarchy.' },
          { icon: '❌', title: '"IDS covers quality rules"', body: 'IDS validates project-specific requirements. It does not check general quality: whether all elements have valid GUIDs, storeys are correctly structured, or geometry is sound.' },
          { icon: '❌', title: '"Any score makes it a checker"', body: 'Some tools show a completeness percentage based on a sample. A genuine L2 checker applies the same 45 rules to every element in the file with severity-weighted penalties.' },
        ],
      },
      { type: 'h2', text: 'Workflow Integration: Viewer and Checker Together' },
      {
        type: 'ol',
        items: [
          'Author exports IFC → checker runs L1+L2+L3 → errors returned to author for fixing.',
          'Fixed model re-exported → checker confirms Health Score ≥ threshold → model admitted to CDE.',
          'In the CDE, coordination team opens model in viewer → visual review, BCF markups, clash detection.',
          'Before formal submission → checker re-run → report archived as conformance evidence.',
        ],
      },
      {
        type: 'pull-quote',
        text: 'A viewer tells you what the model looks like. A checker tells you whether the data is correct. Both questions matter — at different points in the delivery workflow.',
        cite: 'Open BIM coordination principle',
      },
      {
        type: 'p',
        text: ['For a detailed step-by-step version of this workflow, see ', { text: 'how to check an IFC model before delivery', to: 'how-to-check-ifc-model-before-delivery' }, '. For a comparison of all major checking tools, see ', { text: 'best IFC model checkers in 2026', to: 'best-ifc-model-checkers-2026' }, '. For the complete overview of validation levels and Health Score, see the ', { text: 'IFC model checker complete guide', to: 'ifc-model-checker' }, '.'],
      },
    ],
  },

  // Article #9, the checker comparison, lives in blog-comparisons-en.ts.

  // ── Article #10: How to Check an IFC Model Before Delivery ───────────────
  {
    slug: 'how-to-check-ifc-model-before-delivery',
    title: 'How to Check an IFC Model Before Delivery (Step-by-Step)',
    excerpt: 'A practical workflow for BIM coordinators: export, schema check, quality check, fix errors, IDS validation, archive the report. With checklists for each stage and ISO 19650 stage gate guidance.',
    seoDescription: 'A practical workflow for BIM coordinators: export, schema check, quality check, fix, IDS validation, archive the report. With a checklist per stage.',
    date: '2026-06-30',
    author: 'IFC Viewer Online',
    category: 'Validation',
    categorySlug: 'validation',
    readTimeMin: 18,
    keywords: ['how to check IFC model', 'IFC model checking workflow', 'IFC delivery checklist', 'BIM coordinator workflow', 'IFC quality check before delivery', 'ISO 19650 IFC check', 'IDS validation workflow'],
    faqs: [
      { q: 'How do I check an IFC model before delivery?', a: 'The recommended workflow has four steps: (1) Export IFC from your authoring tool with consistent settings. (2) Run L1 schema validation to confirm the file is structurally valid. (3) Run L2 quality checking (45 rules) to get a Health Score — aim for 90+ for formal delivery. (4) Run L3 IDS validation if a project IDS file has been issued. Fix any failures, then re-run before uploading to the CDE or submitting to the client.' },
      { q: 'What Health Score should an IFC model have before delivery?', a: 'For formal delivery to a client or FM, aim for a Health Score of 90 or above. For internal coordination uploads to the CDE, 75 is a practical minimum. Models below 50 should be returned to the authoring team before any coordination use. These thresholds should be written into the project BEP so authors know them from day one.' },
      { q: 'What IFC export settings should I use for checking?', a: 'For Revit: use the NBS or Open BIM IFC exporter, not the built-in one. Set coordinate system to project coordinates. Enable all geometry types. Do not simplify or merge elements. Export property sets. For ArchiCAD: use the Coordination View or Design Transfer View profile. Always export with IFCGloballyUniqueId preservation enabled.' },
      { q: 'How long does IFC checking take?', a: 'Schema validation (L1) takes seconds. Quality rule checking (L2) for a typical architectural model (50–200 MB) takes 15–60 seconds in a browser-based tool. IDS validation (L3) adds a further 10–30 seconds depending on the number of IDS specifications and model size. The full three-level check should complete in under two minutes for most project models.' },
    ],
    content: [
      {
        type: 'callout',
        variant: 'info',
        text: 'TL;DR — Check your IFC in four steps before every delivery: export with correct settings, run L1 schema check, run L2 quality check (Health Score ≥ 90 for formal delivery), run L3 IDS check against your project specification. Fix, re-run, then upload. This article gives you the checklists and workflow diagrams to make this repeatable.',
      },
      { type: 'h2', text: 'Why a Checking Workflow Matters' },
      {
        type: 'p',
        text: 'Most IFC quality problems are introduced at the authoring tool level and discovered at the coordination or handover stage — often too late to fix without rework. A systematic pre-delivery checking workflow catches these problems at the cheapest point in the project lifecycle: before the model enters the CDE.',
      },
      {
        type: 'p',
        text: 'The workflow described here takes less than five minutes for a typical model and produces a checking report that serves as a conformance record. It can be run by individual BIM authors before every CDE upload, and by BIM coordinators as a gate check on incoming models.',
      },
      { type: 'explainer', scene: 'flow-versions' },
      { type: 'h2', text: 'The Four-Step Checking Workflow' },
      {
        type: 'code',
        lang: 'text',
        text: `STEP 1: Export
Authoring tool → IFC export with correct settings
        │
        ▼
STEP 2: L1 Schema Check (< 5 seconds)
Is the file structurally valid IFC?
        │ fail → fix export settings or authoring tool issue
        │ pass
        ▼
STEP 3: L2 Quality Check (15–60 seconds)
45 rules: GUIDs, hierarchy, Psets, geometry, names
Health Score calculated (0–100)
        │ fail (score < 75) → return to author with error report
        │ pass
        ▼
STEP 4: L3 IDS Check (10–30 seconds, if IDS exists)
Validate against project IDS specification
        │ fail → return to author with IDS non-conformances
        │ pass
        ▼
Archive report → Upload to CDE`,
      },
      { type: 'h2', text: 'Step 1: Export with Correct Settings' },
      {
        type: 'p',
        text: 'Most IFC quality problems originate in the export, not the model. The authoring tool export settings determine whether the IFC file will contain correct GUIDs, complete property sets, and well-formed geometry.',
      },
      {
        type: 'table',
        headers: ['Authoring tool', 'Recommended export approach', 'Key settings to check'],
        rows: [
          ['Revit', 'Use NBS or Revit IFC exporter (not legacy built-in)', 'IFC version (IFC4 preferred), property sets, coordinate system, geometry types'],
          ['ArchiCAD', 'Use Coordination View 2.0 or Design Transfer View', 'GUID stability enabled, Psets included, storey structure preserved'],
          ['Tekla Structures', 'IFC4 Design Transfer View', 'Assembly/part handling, reinforcement export, naming conventions'],
          ['Allplan', 'IFC4 export with project properties', 'Storey assignment, classification codes, Pset mapping'],
          ['Vectorworks', 'IFC4 or IFC2x3 coordination view', 'Story levels mapped, Pset export enabled, classification assigned'],
        ],
        caption: 'Export guidance by authoring tool — verify with your project BEP.',
      },
      {
        type: 'callout',
        variant: 'tip',
        text: 'Expert tip: create a saved export preset in your authoring tool with all project-correct settings and share it with all authoring team members. One misconfigured export generates hours of correction downstream.',
      },
      {
        type: 'ul',
        items: [
          'Export checklist: IFC version matches project BEP (IFC4 or IFC2x3)',
          'Export checklist: property sets enabled (not suppressed for file size)',
          'Export checklist: coordinate system set to project coordinates (not world origin)',
          'Export checklist: all geometry types included (not simplified or merged)',
          'Export checklist: naming convention matches project convention document',
          'Export checklist: classification codes mapped in export settings',
        ],
      },
      { type: 'h2', text: 'Step 2: L1 Schema Validation' },
      {
        type: 'p',
        text: 'Open the IFC file in a checker. In IFC Viewer Online, L1 schema validation runs automatically when you open the file — it takes seconds. If L1 fails, the checker will report the specific entity or attribute that is invalid. L1 failures usually indicate:',
      },
      {
        type: 'ul',
        items: [
          'Wrong IFC version for the export profile used',
          'Authoring tool bug producing invalid entity references',
          'File corruption during export or transfer',
          'Incorrect file header (e.g., file created with IFC2x3 but labelled IFC4)',
        ],
      },
      {
        type: 'p',
        text: 'Fix L1 failures by correcting the export settings, updating the authoring tool exporter, or contacting the software vendor if the issue is a known bug.',
      },
      { type: 'tool', id: 'validator' },
      { type: 'h2', text: 'Step 3: L2 Quality Check and Health Score' },
      {
        type: 'p',
        text: 'The L2 quality check is the main checking step. Forty-four rules evaluate every element in the model across six categories. The result is a Health Score (0–100) and a prioritised list of issues by severity.',
      },
      {
        type: 'table',
        headers: ['Issue severity', 'Definition', 'Recommended action'],
        rows: [
          ['Error', 'Blocking quality problem — will cause failures in downstream tools', 'Must fix before CDE upload; blocks delivery'],
          ['Warning', 'Quality problem that may cause issues in some downstream workflows', 'Should fix before formal delivery; acceptable for informal coordination'],
          ['Info', 'Advisory — deviation from best practice with no immediate downstream impact', 'Fix at next model revision; does not block delivery'],
        ],
        caption: 'Issue severity levels and recommended BIM coordinator actions.',
      },
      {
        type: 'callout',
        variant: 'tip',
        text: 'Expert tip: when reviewing L2 results, fix errors first and in order of frequency — a single root cause (e.g., one floor plan with no storey assignment) can generate dozens of issues. Fix the root cause, not each individual issue.',
      },
      {
        type: 'ul',
        items: [
          'L2 checklist: Health Score ≥ 90 for formal delivery, ≥ 75 for coordination uploads',
          'L2 checklist: zero duplicate GUIDs',
          'L2 checklist: all building elements assigned to a storey',
          'L2 checklist: all storeys assigned to a building, building assigned to a site',
          'L2 checklist: no elements with empty or generic names (e.g., "Wall" or "Beam 1")',
          'L2 checklist: standard Psets present and populated for all major element types',
          'L2 checklist: no geometry with zero volume or broken Boolean operations',
        ],
      },
      { type: 'related', to: 'common-ifc-model-errors', section: 'The ten errors at a glance', why: 'What the quality check typically finds, and the fix for each.' },
      { type: 'h2', text: 'Step 4: L3 IDS Validation' },
      {
        type: 'p',
        text: 'If a project IDS file has been issued (as part of the EIR or separately), the L3 check validates whether the model contains the required data. An IDS specifies which element types must carry which properties, with which values or value ranges, and with which classification codes.',
      },
      {
        type: 'p',
        text: 'To run L3 validation in IFC Viewer Online: open the IDS panel, upload the project .ids file, and the checker evaluates every applicable element. Results are reported per specification: how many elements are required, how many pass, how many fail, and exactly which elements fail which requirement.',
      },
      {
        type: 'ul',
        items: [
          'L3 checklist: all IDS specifications show 100% pass rate',
          'L3 checklist: no elements show "not-applicable" when they should be in scope',
          'L3 checklist: classification codes match the IDS-required classification system',
          'L3 checklist: required material assignments are present',
          'L3 checklist: required custom Psets and properties exist with correct values',
        ],
      },
      {
        type: 'image',
        src: 'blog/images/ids-check-walls-pass-fail.jpg',
        alt: "Office building with 12 core walls in green and 4 roof parapets in red after an IDS check",
        caption: "Poblenou reference model, checked with the sample IDS “every wall declares a FireRating”: 12 of 16 walls pass with EI 60; the four roof parapets have no value.",
        width: 1600, height: 900,
        localized: true,
        srcSet: [{ src: 'blog/images/ids-check-walls-pass-fail-800.webp', width: 800 }, { src: 'blog/images/ids-check-walls-pass-fail.webp', width: 1600 }],
        sizes: '(max-width: 860px) 100vw, 820px',
      },
      { type: 'h2', text: 'Archiving the Checking Report' },
      {
        type: 'p',
        text: 'A checking report is only useful as a conformance record if it is archived alongside the model. Export the report as JSON (full machine-readable audit trail) or HTML (human-readable summary) and upload it to the CDE with the model. The report should include:',
      },
      {
        type: 'ul',
        items: [
          'Date and time of check',
          'Model file name and version',
          'Tool name and version used for checking',
          'Health Score at time of submission',
          'Error and warning counts by category',
          'IDS specification results if L3 was run',
        ],
      },
      {
        type: 'image',
        src: 'blog/images/ifc-delivery-report-file-score-date.jpg',
        alt: "Printed delivery report: file BCN-IVO-ZZ-XX-M3-A-0002.ifc, Health Score 93/100 and the date 2026-12-23",
        caption: "The top and the last line of the HTML delivery report: which file was checked, its score (93 out of 100) and the day. Keep it next to the IFC you sent.",
        width: 1600, height: 900,
        localized: true,
        srcSet: [{ src: 'blog/images/ifc-delivery-report-file-score-date-800.webp', width: 800 }, { src: 'blog/images/ifc-delivery-report-file-score-date.webp', width: 1600 }],
        sizes: '(max-width: 860px) 100vw, 820px',
      },
      { type: 'h2', text: 'ISO 19650 Stage Gate Integration' },
      {
        type: 'p',
        text: 'ISO 19650-2 defines information delivery milestones at each project stage. The checking workflow maps directly onto these milestones:',
      },
      {
        type: 'table',
        headers: ['Project stage', 'ISO 19650 milestone', 'Minimum check required', 'Health Score threshold'],
        rows: [
          ['Concept / RIBA Stage 2', 'Concept information', 'L1 + L2 quality', '≥ 60'],
          ['Developed Design / RIBA Stage 3', 'Design intent', 'L1 + L2 + L3 (if IDS issued)', '≥ 75'],
          ['Technical Design / RIBA Stage 4', 'Technical design', 'L1 + L2 + L3', '≥ 85'],
          ['Construction / RIBA Stage 5', 'Construction information', 'L1 + L2 + L3', '≥ 90'],
          ['Handover / RIBA Stage 6', 'As-built / FM handover', 'L1 + L2 + L3 full LOI', '≥ 90'],
        ],
        caption: 'ISO 19650 stage gates and recommended checking thresholds by RIBA stage.',
      },
      {
        type: 'callout',
        variant: 'info',
        text: 'These thresholds are recommendations based on common practice — your project BEP should define the accepted Health Score threshold for each delivery milestone. Earlier stages may have lower thresholds to avoid blocking design iteration; later stages should be strict.',
      },
      { type: 'h2', text: 'Fixing Common Issues Before Re-Checking' },
      {
        type: 'p',
        text: ['For a detailed guide to the most common errors and how to fix them, see ', { text: '10 common IFC model errors', to: 'common-ifc-model-errors' }, '. The three most frequent L2 failures are:'],
      },
      {
        type: 'feature-grid',
        items: [
          { icon: '🔑', title: 'Duplicate GUIDs', body: 'Caused by copy-paste of elements in Revit or ArchiCAD without GUID regeneration. Fix: use the authoring tool\'s GUID management tool, or export with a fresh GUID set. In IFC Viewer Online, the error report identifies each duplicate by element name and type.' },
          { icon: '🏗️', title: 'Elements not assigned to storey', body: 'Caused by elements placed at levels that are not connected to the IFC spatial hierarchy. Fix: in Revit, check the element\'s "Level" parameter. In ArchiCAD, check the home storey assignment. Then re-export.' },
          { icon: '📋', title: 'Missing property sets', body: 'Caused by Pset mapping not configured in the export settings, or elements of types that the exporter does not map by default. Fix: review the exporter Pset mapping table and add missing mappings. For custom Psets, use the IDS approach to define them formally.' },
        ],
      },
      {
        type: 'pull-quote',
        text: 'A five-minute check before every CDE upload saves hours of rework downstream. Make it part of the export routine, not a last-minute quality audit.',
        cite: 'BIM coordination best practice',
      },
      {
        type: 'p',
        text: ['See also: the full three-level validation framework in the ', { text: 'IFC model checker complete guide', to: 'ifc-model-checker' }, '. How checkers differ from viewers — ', { text: 'IFC model checker vs IFC viewer', to: 'ifc-model-checker-vs-ifc-viewer' }, '. Which tool to choose — ', { text: 'best IFC model checkers in 2026', to: 'best-ifc-model-checkers-2026' }, '. The 10 most common IFC errors and how to detect each one — ', { text: '10 common IFC model errors', to: 'common-ifc-model-errors' }, '.'],
      },
      {
        type: 'p',
        text: ['And once the check is routine, the next question is what to send with the file and on what grounds the receiver accepts it: ', { text: 'what to hand over with an IFC model', to: 'ifc-model-handover-documentation' }, ' and ', { text: 'IFC acceptance criteria', to: 'ifc-acceptance-criteria' }, '.'],
      },
      {
        type: 'ebook-cta',
        headline: 'The full pre-delivery routine, in one PDF',
        body: 'Every check with the fix in Revit, ArchiCAD, Tekla and Allplan, the Health Score formula in full, the seven-step delivery workflow and a pre-delivery checklist you can print. 64 pages, free.',
      },
      { type: 'related', to: 'batch-validate-ifc-files' },
    ],
  },

  // ── Article #11: 10 Common IFC Model Errors ───────────────────────────────
  {
    slug: 'common-ifc-model-errors',
    title: '10 Common IFC Model Errors and How to Detect Them',
    excerpt: 'Ten errors you can meet in an IFC, starting from what you see on screen. How to check each one, whether our validator finds it by default, and a sample file to compare with yours.',
    seoDescription: 'Ten IFC model errors, from what you see to the cause: how to check each one, which our validator finds by default, and sample files that show them.',
    date: '2026-06-30',
    author: 'IFC Viewer Online',
    category: 'Validation',
    categorySlug: 'validation',
    readTimeMin: 8,
    keywords: ['IFC model errors', 'IFC validation errors', 'duplicate GUID IFC', 'IFC broken hierarchy', 'missing property sets IFC', 'IFC geometry errors', 'IFC checking', 'BIM model quality'],
    faqs: [
      {
        q: 'What errors can an IFC model have?',
        a: 'The ones on this page are: a damaged file, elements without a shape, elements outside the storeys, duplicate GUIDs, elements on the wrong storey, coordinates far from the origin, missing properties or classification, missing quantities, elements exported without their class, and repeated names.',
      },
      {
        q: 'How do I check an IFC for errors?',
        a: 'Open it in the viewer and run the validation. Duplicate GUIDs, elements without a storey, elements without a shape and coordinates far from the origin are checked by default. Property sets, classification and quantities have to be switched on.',
      },
      {
        q: 'Can an IFC have errors with a score of 100?',
        a: 'Yes. The check does not find an element that is listed under the wrong storey, or a wall nobody modelled. Rules that are off do not count either.',
      },
      {
        q: 'Should I fix the IFC or the original model?',
        a: 'The original model, whenever you can. If you only correct the IFC, the error comes back with the next export.',
      },
    ],
    references: [
      {
        id: 'revit-general',
        title: 'IFC Export Setup Options: General Tab',
        source: 'Autodesk · Revit 2027 Help',
        url: 'https://help.autodesk.com/cloudhelp/2027/ENU/Revit-DocumentPresent/files/GUID-D2B8FD04-13B5-4A99-88CB-42F02ED3D363.htm',
      },
      {
        id: 'revit-advanced',
        title: 'IFC Export Setup Options: Advanced Tab',
        source: 'Autodesk · Revit 2027 Help',
        url: 'https://help.autodesk.com/cloudhelp/2027/ENU/Revit-DocumentPresent/files/GUID-E0AB249A-E046-43A4-A7C0-AE8CE62D22E1.htm',
      },
      {
        id: 'revit-geo',
        title: 'IFC Export Setup Options: Geographic Reference Tab',
        source: 'Autodesk · Revit 2027 Help',
        url: 'https://help.autodesk.com/cloudhelp/2027/ENU/Revit-DocumentPresent/files/GUID-E1581AE4-012E-4A0D-B26C-6E5573F49963.htm',
      },
      {
        id: 'revit-options',
        title: 'IFC Export Setup Options',
        source: 'Autodesk · Revit 2026 Help',
        url: 'https://help.autodesk.com/cloudhelp/2026/ENU/Revit-DocumentPresent/files/GUID-E029E3AD-1639-4446-A935-C9796BC34C95.htm',
      },
      {
        id: 'ac-manager',
        title: 'Navigating in the IFC Project Manager',
        source: 'Graphisoft · Archicad 29 Help',
        url: 'https://help.graphisoft.com/AC/29/INT/_AC29_Help/121_IFC/121_IFC-12.htm',
      },
      {
        id: 'ac-guid',
        title: 'IFC Global Unique Identifier Attribute (GlobalId)',
        source: 'Graphisoft · Archicad 22 Help',
        url: 'https://help.graphisoft.com/AC/22/INT/_AC22_Help/115_IFC/115_IFC-41.htm',
      },
      {
        id: 'ac-types',
        title: 'Type Mapping for IFC Export',
        source: 'Graphisoft · Archicad 30 Help',
        url: 'https://help.graphisoft.com/AC/30/INT/Topics/121_IFC/121_IFC-35.html',
      },
      {
        id: 'ac-properties',
        title: 'Property Mapping for IFC Export',
        source: 'Graphisoft · Archicad 30 Help',
        url: 'https://help.graphisoft.com/AC/30/INT/Topics/121_IFC/121_IFC-38.html',
      },
      {
        id: 'ac-data',
        title: 'Data Conversion for IFC Export',
        source: 'Graphisoft · Archicad 30 Help',
        url: 'https://help.graphisoft.com/AC/30/INT/Topics/121_IFC/121_IFC-42.html',
      },
      {
        id: 'ac-rules',
        title: 'Examples of Property Mapping Rules',
        source: 'Graphisoft · Archicad 30 Help',
        url: 'https://help.graphisoft.com/AC/30/INT/Topics/121_IFC/121_IFC-41.html',
      },
    ],
    dateModified: '2026-12-25',
    content: [
      { type: 'p', text: 'Something in the IFC looks wrong, or somebody sent it back. Find what you see in the table below; each error then has its check, its fix and, where we have one, a sample file that opens with one click.' },
      {
        type: 'p',
        text: [
          'Use this page to go from a symptom to its cause. ',
          { text: 'The most common validation errors', to: 'common-ifc-validation-errors' },
          ' explains the messages of a validation report, and the ',
          { text: 'fix guides', href: 'https://www.ifcvieweronline.eu/fix/' },
          ' have one page for each rule.',
        ],
      },
      { type: 'h2', text: 'The ten errors at a glance' },
      {
        type: 'table',
        headers: ['What you see', 'Error', 'Our check'],
        rows: [
          ['The file does not open', '1. Damaged or incomplete file', 'Does not find it'],
          ['The model tree is full and the view is empty', '2. Elements without a 3D shape', 'Finds it, on by default'],
          ['Elements disappear when you filter by storey', '3. Broken hierarchy or elements outside the storeys', 'Finds it, on by default'],
          ['A comment opens on the wrong element', '4. Two elements with the same GUID', 'Finds it, on by default'],
          ['The 3D is right and the quantities by floor are not', '5. Elements on the wrong storey', 'Does not find it'],
          ['The model is far away, or does not line up with the others', '6. Coordinates far from the origin', 'Finds it, on by default'],
          ['The client asks for a property and it is not there', '7. Missing properties or classification', 'Finds it if you switch the rule on'],
          ['The totals come out short or at zero', '8. Missing quantities', 'Finds it if you switch the rule on'],
          ['Walls or equipment do not appear when you filter by type', '9. Elements exported without their class', 'Finds it, on by default'],
          ['A list shows the same name again and again', '10. Repeated names and elements without a type', 'Finds it, on by default'],
        ],
        caption: 'In our order, from what stops a delivery to what makes the data harder to use. It is not a ranking by frequency.',
      },
      { type: 'tool', id: 'fix-guides' },
      { type: 'h2', text: '1. Damaged or incomplete file' },
      { type: 'p', text: 'Compare its size with the original and open it in a text editor: a complete IFC ends with the line END-ISO-10303-21;. If that line is missing, the download or the export stopped halfway. Copy the file again or export it again.' },
      {
        type: 'p',
        text: [
          'Our check cannot start on a file that does not open. ',
          {
            text: 'Open the cut file',
            href: 'https://www.ifcvieweronline.eu/?model=https%3A%2F%2Fwww.ifcvieweronline.eu%2Fsamples%2Fifc%2Ffault-cut-short.ifc&name=fault-cut-short.ifc',
          },
          ': it is one of our samples with the last 40% missing.',
        ],
      },
      { type: 'h2', text: '2. Elements without a 3D shape' },
      { type: 'p', text: 'The elements are in the file with their names and properties, but the export wrote no geometry for them. Click one in the tree: its properties appear and nothing lights up in the view.' },
      {
        type: 'p',
        text: [
          'The rule ',
          { text: 'element without 3D shape', href: 'https://www.ifcvieweronline.eu/fix/no-geometry/' },
          ' is on by default. ',
          {
            text: 'Open the sample without geometry',
            href: 'https://www.ifcvieweronline.eu/?model=https%3A%2F%2Fwww.ifcvieweronline.eu%2Fsamples%2Fifc%2Ffault-no-geometry.ifc&name=fault-no-geometry.ifc',
          },
          ': the check gives one error and a score of 40.',
        ],
      },
      {
        type: 'p',
        text: [
          'An empty view has other causes too, such as a hidden category or an element very far away. ',
          { text: 'IFC file opens empty', to: 'ifc-file-opens-empty' },
          ' separates them step by step.',
        ],
      },
      { type: 'h2', text: '3. Broken hierarchy or elements outside the storeys' },
      { type: 'p', text: 'An IFC is ordered like a tree: the project contains the site, the site contains the building, the building contains its storeys and each storey its elements. If a link is wrong, a whole storey can be out of place.' },
      {
        type: 'p',
        text: [
          'Three rules check the links, and all three are on by default: ',
          { text: 'spatial hierarchy', href: 'https://www.ifcvieweronline.eu/fix/spatial-hierarchy/' },
          ', for a storey or a building that hangs from the wrong place; ',
          { text: 'broken aggregation', href: 'https://www.ifcvieweronline.eu/fix/broken-aggregate/' },
          ', for a link to something that is not in the file; and ',
          { text: 'circular reference', href: 'https://www.ifcvieweronline.eu/fix/circular-reference/' },
          ', for an element that ends up inside itself.',
        ],
      },
      { type: 'p', text: 'The other case is the loose element. It exists, but the file does not say which storey it is on, so it is missing from quantities by floor and from floor filters.' },
      {
        type: 'p',
        text: [
          'The rule ',
          { text: 'orphan element', href: 'https://www.ifcvieweronline.eu/fix/orphan-element/' },
          ' is on by default and lists them. Walls and doors that hang directly from the site are reported as well.',
        ],
      },
      {
        type: 'p',
        text: [
          'In Archicad, look for them in the IFC Project Manager: an element that was moved to the site or the building goes back to its Home Story when you drag it out of the tree ',
          { cite: 'ac-manager' },
          '. In Revit, check the level: only levels with Building Story switched on are exported ',
          { cite: 'revit-general' },
          '.',
        ],
      },
      { type: 'h2', text: '4. Two elements with the same GUID' },
      { type: 'p', text: 'The GlobalId identifies each element. If two share it, a BCF comment or a comparison between versions cannot tell them apart. You cannot see it in 3D.' },
      {
        type: 'p',
        text: [
          'The rule ',
          { text: 'duplicate GUID', href: 'https://www.ifcvieweronline.eu/tools/fix-duplicate-guids/' },
          ' is on by default and names the repeated elements.',
        ],
      },
      {
        type: 'p',
        text: [
          'In Revit, the option "Store the IFC GUID in an element parameter after export" lets you see the value of each element ',
          { cite: 'revit-advanced' },
          '. Archicad can keep its own IDs or generate new ones at export; its help recommends keeping them for BCF ',
          { cite: 'ac-guid' },
          '. The causes and the repair are in ',
          { text: 'duplicate GUIDs in IFC', to: 'duplicate-guids-ifc' },
          '.',
        ],
      },
      { type: 'h2', text: '5. Elements on the wrong storey' },
      { type: 'p', text: 'Hide the storeys one by one. Whatever stays floating belongs to a different storey in the file.' },
      {
        type: 'p',
        text: [
          'Our check does not find this one: the storey exists, so the data is valid. ',
          {
            text: 'Open the sample',
            href: 'https://www.ifcvieweronline.eu/?model=https%3A%2F%2Fwww.ifcvieweronline.eu%2Fsamples%2Fifc%2Ffault-wrong-storey.ifc&name=fault-wrong-storey.ifc',
          },
          ': four walls, a door and a stair of Level 02 are listed under Level 01, and the score is still 100.',
        ],
      },
      {
        type: 'p',
        text: [
          'Each program chooses the storey in its own way. The steps for Revit, Archicad and Tekla are in ',
          { text: 'IFC elements on the wrong storey', to: 'ifc-elements-wrong-storey' },
          '.',
        ],
      },
      { type: 'h2', text: '6. Coordinates far from the origin' },
      { type: 'p', text: 'Load two disciplines together. If one lands kilometres away, they were exported with different origins. Very large coordinates can also make the 3D shake or lose precision.' },
      {
        type: 'p',
        text: [
          'The rule ',
          { text: 'large coordinate offset', href: 'https://www.ifcvieweronline.eu/fix/coordinate-offset/' },
          ' is on by default and warns above 10 km. If the file is georeferenced it only gives a note, because then the distance is expected. ',
          {
            text: 'Open the sample',
            href: 'https://www.ifcvieweronline.eu/?model=https%3A%2F%2Fwww.ifcvieweronline.eu%2Fsamples%2Fifc%2Ffault-far-from-origin.ifc&name=fault-far-from-origin.ifc',
          },
          ': its building stands 432 km east and 4,584 km north of the origin.',
        ],
      },
      {
        type: 'p',
        text: [
          'In Revit, the origin of the export is the Coordinate Base, in the Geographic Reference tab ',
          { cite: 'revit-geo' },
          '. Agree on one for all disciplines and export them again.',
        ],
      },
      { type: 'h2', text: '7. Missing properties or classification' },
      { type: 'p', text: 'Click a few elements of the type the client mentions and look for the property or the code by its exact name.' },
      {
        type: 'p',
        text: [
          'The rules ',
          { text: 'missing property set', href: 'https://www.ifcvieweronline.eu/fix/missing-property-set/' },
          ' and ',
          { text: 'missing classification', href: 'https://www.ifcvieweronline.eu/fix/missing-classification/' },
          ' are off by default, because each project asks for different data. Switch them on, or load the IDS file of the project. ',
          {
            text: 'Open the steel hall',
            href: 'https://www.ifcvieweronline.eu/?model=https%3A%2F%2Fwww.ifcvieweronline.eu%2Fsamples%2Fifc%2Fsteel-hall.ifc&name=steel-hall.ifc',
          },
          ' and switch on the classification rule: all 158 parts are without a code.',
        ],
      },
      {
        type: 'p',
        text: [
          'In Revit, Parameter Mapping decides which property sets are exported ',
          { cite: 'revit-general' },
          '. In Archicad, look at Property Mapping ',
          { cite: 'ac-properties' },
          ' and at the Classifications box in Data Conversion ',
          { cite: 'ac-data' },
          '.',
        ],
      },
      { type: 'h2', text: '8. Missing quantities' },
      { type: 'p', text: 'Lengths, areas and weights are data that the export has to write. Without them, a table of quantities is empty or partial even if the 3D is perfect.' },
      {
        type: 'p',
        text: [
          'The rule ',
          { text: 'missing quantities', href: 'https://www.ifcvieweronline.eu/fix/lod-quantity-missing/' },
          ' is off by default and looks for elements with no quantities at all. It does not notice when only one is missing: ',
          {
            text: 'in this steel hall',
            href: 'https://www.ifcvieweronline.eu/?model=https%3A%2F%2Fwww.ifcvieweronline.eu%2Fsamples%2Fifc%2Ffault-steel-no-weight.ifc&name=fault-steel-no-weight.ifc',
          },
          ' the lengths are there and the weights are not.',
        ],
      },
      {
        type: 'p',
        text: [
          'Switch on "Export base quantities" in Revit ',
          { cite: 'revit-options' },
          ' or "IFC Base Quantities" in Archicad ',
          { cite: 'ac-data' },
          ' and export again. For Tekla, see ',
          { text: 'weight missing in a Tekla IFC', to: 'tekla-ifc-weight-missing' },
          '.',
        ],
      },
      { type: 'h2', text: '9. Elements exported without their class' },
      { type: 'p', text: 'Click the element. If its class is IfcBuildingElementProxy, the export did not know what it was, so it does not appear among the walls, the doors or the pumps.' },
      {
        type: 'p',
        text: [
          'The rule ',
          { text: 'too many proxies', href: 'https://www.ifcvieweronline.eu/fix/proxy-overuse/' },
          ' is on by default. It warns when there are five or more and they are at least 5% of the elements, so one or two go unnoticed.',
        ],
      },
      {
        type: 'p',
        text: [
          'In Revit, assign the IFC class in Category Mapping ',
          { cite: 'revit-general' },
          '. In Archicad, use Type Mapping, by tool or by classification ',
          { cite: 'ac-types' },
          '.',
        ],
      },
      { type: 'h2', text: '10. Repeated names and elements without a type' },
      { type: 'p', text: 'The file is valid, but nobody can tell which wall a line of the list refers to.' },
      {
        type: 'p',
        text: [
          'The rules ',
          { text: 'duplicate name', href: 'https://www.ifcvieweronline.eu/fix/duplicate-name/' },
          ' and ',
          { text: 'missing type', href: 'https://www.ifcvieweronline.eu/fix/missing-type/' },
          ' are on by default. ',
          {
            text: 'Open the steel hall',
            href: 'https://www.ifcvieweronline.eu/?model=https%3A%2F%2Fwww.ifcvieweronline.eu%2Fsamples%2Fifc%2Fsteel-hall.ifc&name=steel-hall.ifc',
          },
          ': both warn about its 158 parts.',
        ],
      },
      {
        type: 'p',
        text: [
          'In Archicad, a mapping rule can build the name from the ID and the material ',
          { cite: 'ac-rules' },
          '. In Revit, "Use visible Revit name as the IFC Entity name" exports the name you see ',
          { cite: 'revit-advanced' },
          '.',
        ],
      },
      {
        type: 'image',
        src: 'blog/images/ifc-walls-same-name.jpg',
        alt: "Apartment building with 65 walls in orange, all of them named Wand-003",
        caption: "Vienna apartment building, TU Wien: 65 of its 298 walls are called Wand-003. The file is valid, but a list or a filter by name cannot tell them apart.",
        width: 1600, height: 900,
        localized: true,
        srcSet: [{ src: 'blog/images/ifc-walls-same-name-800.webp', width: 800 }, { src: 'blog/images/ifc-walls-same-name.webp', width: 1600 }],
        sizes: '(max-width: 860px) 100vw, 820px',
        credit: "IFC: S. Fischer, C. Schranz, H. Urban, D. Pfeiffer, L. Flamm, TU Wien, doi:10.48436/wzp90-dmf60 (CC BY 4.0)",
      },
      { type: 'h2', text: 'What the check cannot tell you' },
      { type: 'p', text: 'A score of 100 means that the rules that are switched on found nothing. The check does not measure volumes, does not test whether solids are closed and does not know whether a wall is missing. For that, look at the model and compare it with the drawings or with the previous version.' },
      {
        type: 'p',
        text: ['For a step-by-step workflow to check and fix these errors before delivery, see ', { text: 'how to check an IFC model before delivery', to: 'how-to-check-ifc-model-before-delivery' }, '. For the tool to run the check, see the ', { text: 'best IFC model checkers comparison', to: 'best-ifc-model-checkers-2026' }, '. For the complete framework behind the checking levels, see the ', { text: 'IFC model checker complete guide', to: 'ifc-model-checker' }, '. For the conceptual distinction between checkers and viewers, see ', { text: 'IFC model checker vs IFC viewer', to: 'ifc-model-checker-vs-ifc-viewer' }, '. To stop them recurring, put a threshold in the contract: ', { text: 'BEP clauses that actually prevent bad IFC deliveries', to: 'bim-execution-plan-ifc-quality-clauses' }, '.'],
      },
      { type: 'related', to: 'ifc-file-opens-empty' },
      {
        type: 'ebook-cta',
        headline: 'All the checks, not just the top ten',
        body: 'The IFC Delivery Handbook documents every validation check one by one — cause, consequence and the exact fix in Revit, ArchiCAD, Tekla and Allplan — plus the delivery workflow and the paperwork around it. 64 pages, free.',
      },
    ],
  },

  // ── Spatial media series: IFC + point clouds + temporal data ─────────────

  {
    slug: 'ifc-point-cloud-browser-scan-to-bim',
    translationKey: 'ifc-point-cloud-scan-to-bim',
    title: 'IFC Point Cloud Viewer: Real Scan-to-BIM Case + Browser Demo',
    excerpt: 'See a real CRAS TLS-to-IFC alignment, inspect sections and launch an interactive IFC + LAS browser demo with no model upload.',
    date: '2026-08-21',
    dateModified: '2026-08-21',
    readTimeMin: 11,
    category: 'Digital twins',
    categorySlug: 'digital-twins',
    author: 'IFC Viewer Team',
    heroImage: 'blog/images/ifc-point-cloud-browser-scan-to-bim-1600x900.jpg',
    heroAlt: 'Real laser scan of the CRAS Labs building in blue, aligned with its IFC model',
    heroImageVariants: [
      { src: 'blog/images/ifc-point-cloud-browser-scan-to-bim-1600x900.jpg', width: 1600, height: 900 },
      { src: 'blog/images/ifc-point-cloud-browser-scan-to-bim-1200x900.jpg', width: 1200, height: 900 },
      { src: 'blog/images/ifc-point-cloud-browser-scan-to-bim-1200x1200.jpg', width: 1200, height: 1200 },
    ],
    keywords: ['IFC point cloud', 'Scan to BIM browser', 'LiDAR BIM overlay', 'point cloud viewer web', 'IFC LAS viewer'],
    faqs: [
      { q: 'Can a browser display IFC and a point cloud together?', a: 'Yes. A WebGL viewer can parse IFC geometry and point-cloud formats such as LAS, LAZ, COPC, PLY, PCD or XYZ, then render both in one local coordinate frame. The difficult part is not drawing them; it is proving units, axes and alignment.' },
      { q: 'Does matching bounding boxes prove Scan-to-BIM alignment?', a: 'No. Similar bounds are only evidence for an initial placement. Trustworthy alignment comes from a shared CRS or a documented transform validated against control points or model surfaces.' },
      { q: 'Is the live example a measured survey?', a: 'The inline live example uses a synthetic, georeferenced Poblenou site scan so it loads quickly and deterministically. The article screenshots also show the real CRAS Labs Scan-vs-BIM dataset and identify its source.' },
    ],
    content: [
      { type: 'p', text: 'Putting an IFC model and a point cloud in the same WebGL scene is visually impressive. Making the comparison defensible is a different job. A useful Scan-to-BIM viewer has to preserve source units, identify the up axis, resolve coordinate systems, expose any manual transform and keep enough points on screen to reveal deviations without exhausting the GPU.' },
      { type: 'p', text: 'This guide separates those concerns. The live example below uses a small synthetic pair for a fast exhibition experience; the validation images use a real terrestrial laser scanning dataset so that a concept illustration is never presented as survey evidence.' },
      {
        type: 'stat-row',
        stats: [
          { value: 7, suffix: '', label: 'supported point formats' },
          { value: 999491, suffix: '', label: 'points in the CRAS web sample' },
          { value: 3, suffix: '', label: 'alignment confidence levels' },
          { value: 0, suffix: ' uploads', label: 'required for local files' },
        ],
      },
      productFilm('film-scan', 'en'),
      { type: 'h2', text: 'Try IFC + a Point Cloud Live' },
      { type: 'p', text: 'Start the example to load a lightweight IFC4 pavilion and its matching LAS survey in the real viewer. Orbit the scene, inspect the overlay and open the full viewer if you want the complete point-cloud controls. This pair is synthetic and uses a shared ETRS89 / UTM 31N reference; it demonstrates the workflow, not the accuracy of a physical instrument.' },
      {
        type: 'spatial-demo',
        demo: 'poblenou-scan-ifc',
        title: 'Poblenou Pavilion — IFC + LAS overlay',
        description: 'Interactive browser example using a bundled IFC4 pavilion and a 150,000-point synthetic site survey with a shared projected CRS.',
        poster: 'blog/images/ifc-point-cloud-browser-scan-to-bim-800x450.jpg',
        posterAlt: 'Real CRAS TLS point cloud aligned with its IFC model, used as the preview for the interactive workflow',
        launchLabel: 'Load IFC + point cloud',
        readyLabel: 'IFC and LAS are ready — drag to orbit',
      },
      { type: 'h2', text: 'What Alignment Actually Means' },
      { type: 'p', text: ['IFC can declare a projected coordinate reference through map conversion data. A point cloud may carry an EPSG code, local survey coordinates or no reference at all. When both sources declare the same CRS, placement can be exact in the mathematical sense. When they do not, the viewer needs a documented transform and must label its confidence. The ', { text: 'buildingSMART IfcMapConversion definition', href: 'https://standards.buildingsmart.org/IFC/RELEASE/IFC4_3/HTML/lexical/IfcMapConversion.htm' }, ' describes the coordinate operation on the IFC side.'] },
      {
        type: 'table',
        headers: ['Alignment rung', 'Evidence', 'What the UI should say'],
        rows: [
          ['Exact', 'Common declared CRS and valid map conversion', 'Aligned by shared coordinate reference'],
          ['Inferred', 'Compatible units, axes and geometry bounds', 'Probable placement — verify against control'],
          ['Manual', 'User translation, rotation and scale', 'Placed manually — not survey control'],
        ],
        caption: 'A confidence label prevents a convenient visual overlay from being mistaken for surveyed truth.',
      },
      {
        type: 'image',
        src: 'blog/images/scan-to-bim-ifc-point-cloud-alignment.jpg',
        alt: 'Perspective view of the CRAS Labs coloured point cloud aligned with translucent IFC walls, doors and windows',
        caption: 'Real Scan-vs-BIM alignment: the CRAS Labs TLS web sample over the unmodified IFC model.',
        width: 1200,
        height: 800,
        credit: 'Abreu et al. · CRAS Labs @ FEUP',
        license: 'https://creativecommons.org/licenses/by/4.0/',
      },
      { type: 'related', to: 'ifc-coordinates-georeferencing', section: 'Why Geometry Distorts Far From the Origin', why: 'The same precision problem that makes far-from-origin scans and models jitter.' },
      { type: 'h2', text: 'A Browser Pipeline That Survives Large Scans' },
      { type: 'p', text: 'The browser should never assume that file size equals resident GPU size. Headers are inspected before allocating. The parser applies a point budget, workers keep decoding off the UI thread, and the renderer stores only the attributes the current display mode needs. For spatially indexed COPC or 3D Tiles, the camera selects visible nodes instead of downloading the whole survey.' },
      { type: 'p', text: ['OGC describes 3D Tiles as a hierarchical standard for streaming massive geospatial content including BIM/CAD and point clouds. That hierarchy is the important idea: screen-space error and view selection decide what to load. See the ', { text: 'official OGC 3D Tiles overview', href: 'https://www.ogc.org/standards/3dtiles/' }, '.'] },
      {
        type: 'feature-grid',
        items: [
          { icon: '🧭', title: 'Keep a local origin', body: 'Global coordinates stay in Float64 metadata; GPU vertices remain small local values to avoid visible jitter.' },
          { icon: '🧱', title: 'Budget points, not files', body: 'A declared count and a resident count are different facts. Show both when sampling or truncation occurs.' },
          { icon: '🎨', title: 'Reuse GPU attributes', body: 'RGB, intensity, classification and deviation views should share buffers instead of cloning the cloud.' },
          { icon: '📦', title: 'Stream indexed formats', body: 'COPC or tiled data lets the camera request spatial nodes while a plain LAS file remains a one-shot decode.' },
        ],
      },
      {
        type: 'image',
        src: 'blog/images/ifc-point-cloud-section-comparison.jpg',
        alt: 'Section view cutting through an IFC model and its registered point cloud to compare wall and ceiling surfaces',
        caption: 'A section makes offsets easier to inspect than an attractive perspective view.',
        width: 1200,
        height: 800,
        credit: 'Abreu et al. · CRAS Labs @ FEUP',
        license: 'https://creativecommons.org/licenses/by/4.0/',
      },
      { type: 'tool', id: 'viewer' },
      { type: 'h2', text: 'How to Present It at a Fair' },
      { type: 'ol', items: [
        'Begin with IFC only so the audience understands the designed geometry.',
        'Reveal the scan at medium opacity and explain the alignment confidence before discussing deviations.',
        'Switch to a section or deviation colour mode; do not rely only on a photogenic perspective.',
        'Pick one point and show source coordinates, classification and distance to make the scene operational.',
        'Finish by loading the offline bundled example again: a repeatable demo is more persuasive than venue Wi-Fi.',
      ]},
      { type: 'callout', variant: 'warning', text: 'A point cloud that visually overlaps an IFC is not automatically survey-accurate. Keep instrument accuracy, registration error, sampling error, modelling tolerance and residual alignment error as separate quantities.' },
      { type: 'p', text: ['The same viewer can also handle time rather than only space. Continue with ', { text: 'the real-time LiDAR architecture and MCAP replay guide', to: 'real-time-lidar-web-digital-twin-mcap' }, ', or add visual project evidence with ', { text: 'IFC video placed on 3D terrain', to: 'ifc-video-3d-terrain-construction-progress' }, '.'] },
      { type: 'p', text: ['To open your own scan in the browser, see the ', { text: 'LAS and LAZ viewer', href: 'https://www.ifcvieweronline.eu/las-laz-viewer/' }, ' or the ', { text: 'E57 viewer', href: 'https://www.ifcvieweronline.eu/e57-viewer/' }, '.'] },
    ],
  },

  {
    slug: 'real-time-lidar-web-digital-twin-mcap',
    translationKey: 'real-time-lidar-web-mcap',
    title: 'Real-Time LiDAR + IFC in the Browser: MCAP Replay Demo',
    excerpt: 'Run the actual web replay interface and learn the bounded buffers, binary frames and telemetry behind an honestly labelled simulated IFC + LiDAR stream.',
    date: '2026-08-21',
    dateModified: '2026-08-21',
    readTimeMin: 12,
    category: 'Digital twins',
    categorySlug: 'digital-twins',
    author: 'IFC Viewer Team',
    heroImage: 'blog/images/ifc-lidar-temporal-replay-real-viewer.jpg',
    heroAlt: 'Actual IFC Viewer Online interface showing a simulated temporal LiDAR replay aligned with the Operations Pavilion IFC',
    heroImageVariants: [
      { src: 'blog/images/real-time-lidar-web-digital-twin-mcap-1600x900.jpg', width: 1600, height: 900 },
      { src: 'blog/images/real-time-lidar-web-digital-twin-mcap-1200x900.jpg', width: 1200, height: 900 },
      { src: 'blog/images/real-time-lidar-web-digital-twin-mcap-1200x1200.jpg', width: 1200, height: 1200 },
    ],
    keywords: ['real-time LiDAR web', 'temporal point cloud browser', 'MCAP point cloud replay', 'IFC digital twin', 'WebSocket point cloud'],
    faqs: [
      { q: 'Is the inline LiDAR example connected to a physical sensor?', a: 'No. It is clearly labelled simulated and deterministic. It validates temporal playback, binary parsing, GPU updates, fault handling and IFC alignment without claiming that a sensor or gateway is connected.' },
      { q: 'Why keep only two or three point-cloud frames?', a: 'For a live view, a fresh frame is more useful than an old one. A bounded newest-valid-frame-wins buffer prevents network jitter or slow rendering from growing latency indefinitely.' },
      { q: 'Can the custom MCAP recording open as ROS PointCloud2 automatically?', a: 'Not automatically. MCAP is a container for timestamped messages with arbitrary serialization. The demo uses an application-owned binary point-frame schema; ROS PointCloud2 and Foxglove PointCloud require explicit adapters.' },
    ],
    content: [
      { type: 'p', text: 'A video of a point cloud and a live point-cloud stream are not the same product. Video has fixed pixels and mature hardware codecs. A temporal point cloud has coordinates, attributes, poses and timestamps that users may inspect or compare with IFC. That flexibility creates a harder transport and memory problem.' },
      { type: 'p', text: 'The architecture below treats recordings and live sources as two adapters feeding one bounded frame contract. It lets a team validate playback, seeking, corruption handling and GPU updates with recorded data before purchasing or integrating a sensor.' },
      {
        type: 'image',
        src: 'blog/images/real-time-lidar-web-pipeline.svg',
        localized: true,
        alt: 'Five-stage real-time LiDAR web pipeline from sensor and edge filtering through binary transport and a two-to-three-frame buffer to an IFC point-cloud overlay',
        caption: 'The browser receives bounded, validated frames; filtering and coordinate normalization belong at the edge.',
        width: 1600,
        height: 900,
        credit: 'IFC Viewer Online',
      },
      { type: 'h2', text: 'Try the Temporal IFC + LiDAR Replay' },
      { type: 'p', text: 'The following live example generates a deterministic scan front around the matching IFC pavilion. The same frame passes through binary encoding, CRC validation and a fixed three-slot transport buffer before it reaches the GPU. Switch to the full viewer to inject deterministic loss, reordering, corruption and a reconnect window.' },
      {
        type: 'spatial-demo',
        demo: 'pavilion-lidar-replay',
        title: 'Operations Pavilion — simulated temporal LiDAR',
        description: 'A 16-second, 12 FPS simulated scan aligned to a bundled IFC4 pavilion. This proves the playback pipeline; it is not a physical-sensor claim.',
        poster: 'blog/images/ifc-lidar-temporal-replay-real-viewer.jpg',
        posterAlt: 'Actual IFC Viewer Online interface showing a simulated temporal LiDAR replay aligned with the Operations Pavilion IFC',
        launchLabel: 'Start simulated LiDAR replay',
        readyLabel: 'Simulated LiDAR is playing — drag to orbit',
      },
      {
        type: 'image',
        src: 'blog/images/ifc-lidar-temporal-replay-real-viewer.jpg',
        localized: true,
        alt: 'IFC Viewer Online displaying a simulated temporal LiDAR scan over the Operations Pavilion IFC with replay and alignment telemetry visible',
        caption: 'Actual product capture: the temporal source is a deterministic simulated replay, while parsing, buffering, GPU updates and IFC alignment run in the real viewer.',
        width: 1600,
        height: 982,
        credit: 'IFC Viewer Online · actual application capture',
      },
      { type: 'h2', text: 'The Minimum Frame Contract' },
      { type: 'p', text: 'A transport packet needs more than XYZ values. Sequence numbers reveal loss and reordering. Nanosecond timestamps align points with video, pose and annotations. A declared origin keeps large world coordinates out of Float32 GPU vertices. Attribute flags prevent the UI from pretending that intensity or classification exists when the source never provided it.' },
      {
        type: 'table',
        headers: ['Field', 'Why it exists', 'Failure caught'],
        rows: [
          ['sequence', 'Monotonic frame identity', 'Loss, duplicate or reorder'],
          ['timestampNs', 'Common temporal reference', 'Video/pose drift'],
          ['origin + bounds', 'Local precision and culling', 'Jitter or absurd allocation'],
          ['pointCount + stride', 'Payload budget', 'Truncated or malicious packet'],
          ['attribute flags', 'Explicit semantics', 'Invented RGB/intensity/class'],
          ['CRC32', 'Payload integrity', 'Corruption in storage or transport'],
        ],
      },
      { type: 'tool', id: 'viewer' },
      { type: 'h2', text: 'Backpressure: Newest Valid Frame Wins' },
      { type: 'p', text: 'A reliable network stream can still produce a bad live experience. If decoding takes 120 ms while frames arrive every 80 ms, a normal queue grows forever and the viewer becomes a delayed recording. The correct live policy is bounded: retain two or three reusable slots, reject invalid frames, discard superseded pending work and present latency and drop counts to the user.' },
      {
        type: 'comparison',
        left: {
          label: 'Unbounded queue',
          color: 'neutral',
          items: ['Latency grows during a slow period', 'Old frames consume memory and decoder time', 'The UI still says connected while showing the past', 'Recovery can take longer than the incident'],
        },
        right: {
          label: 'Bounded live buffer',
          color: 'accent',
          items: ['Memory stays constant', 'The freshest valid frame replaces stale work', 'Drops and age remain visible', 'Recovery is immediate when capacity returns'],
        },
      },
      { type: 'h2', text: 'MCAP for Recording and Reproducible Replay' },
      { type: 'p', text: ['MCAP is a modular container for timestamped publish/subscribe messages with arbitrary serialization. Its chunks and indexes support lookup by time and topic, which is exactly what a replay timeline needs. The ', { text: 'MCAP format specification', href: 'https://mcap.dev/spec' }, ' describes the container and random-access summary records.'] },
      { type: 'p', text: ['Container compatibility is not message compatibility. ROS publishes organized or unordered points through ', { text: 'sensor_msgs/PointCloud2', href: 'https://github.com/ros2/common_interfaces/blob/rolling/sensor_msgs/msg/PointCloud2.msg' }, '; Foxglove defines its own ', { text: 'PointCloud schema', href: 'https://docs.foxglove.dev/docs/sdk/schemas/point-cloud' }, '. The demo MCAP uses a versioned application payload, so importing either ecosystem requires a named adapter rather than hopeful byte casting.'] },
      {
        type: 'feature-grid',
        items: [
          { icon: '📼', title: 'Recorded first', body: 'A licensed fixture makes pause, seek, reconnect and regression tests reproducible before hardware integration.' },
          { icon: '📡', title: 'Live adapter second', body: 'WebSocket or WebTransport changes delivery, not the frame semantics consumed by the renderer.' },
          { icon: '📊', title: 'Visible telemetry', body: 'Latency, frame age, loss, reordering, invalid packets and reconnects belong in the product UI.' },
          { icon: '🧪', title: 'Fault injection', body: 'Deterministic faults turn conference Wi-Fi failure from a surprise into a rehearsed state transition.' },
        ],
      },
      { type: 'callout', variant: 'info', text: 'The inline source is simulated. Calling it LIVE would require a real gateway, a documented sensor, calibration/pose data and an end-to-end latency measurement from capture time to display time.' },
      { type: 'p', text: ['For static measured context, return to the ', { text: 'IFC + point-cloud Scan-to-BIM workflow', to: 'ifc-point-cloud-browser-scan-to-bim' }, '. For a pixel-based resource that can use hardware video codecs and still sit inside the 3D scene, see ', { text: 'IFC + video on 3D terrain', to: 'ifc-video-3d-terrain-construction-progress' }, '.'] },
      { type: 'related', to: 'warehouse-ifc-moving-lidar-digital-twin', section: 'What is actually moving?', why: 'The same frame contract applied to a moving warehouse scene.' },
    ],
  },

  {
    slug: 'ifc-video-3d-terrain-construction-progress',
    translationKey: 'ifc-video-3d-terrain',
    title: 'IFC + Video on 3D Terrain: Interactive Construction Demo',
    excerpt: 'See the actual viewer place video beside IFC as a screen, terrain overlay or billboard, then try metric position and opacity in the browser demo.',
    date: '2026-08-21',
    dateModified: '2026-08-21',
    readTimeMin: 10,
    category: 'Digital twins',
    categorySlug: 'digital-twins',
    author: 'IFC Viewer Team',
    heroImage: 'blog/images/ifc-video-3d-placement-controls-real-viewer.jpg',
    heroAlt: 'Actual IFC Viewer Online interface showing the pavilion, the video billboard and metric position, size and opacity controls',
    heroImageVariants: [
      { src: 'blog/images/ifc-video-3d-terrain-construction-progress-1600x900.jpg', width: 1600, height: 900 },
      { src: 'blog/images/ifc-video-3d-terrain-construction-progress-1200x900.jpg', width: 1200, height: 900 },
      { src: 'blog/images/ifc-video-3d-terrain-construction-progress-1200x1200.jpg', width: 1200, height: 1200 },
    ],
    keywords: ['IFC video 3D', 'construction progress digital twin', 'video texture terrain', 'BIM video viewer', 'IFC trade fair demo'],
    videos: [{
      name: 'Operations Pavilion IFC + 3D video demonstration',
      description: 'An eight-second synthetic construction-progress loop authored for the matching IFC4 operations pavilion and used as a 3D video texture.',
      thumbnailUrl: 'blog/images/ifc-video-terrain-operations-pavilion-poster.jpg',
      contentUrl: 'models/video-demo/operations-pavilion-progress.mp4',
      uploadDate: '2026-08-20',
      duration: 'PT8S',
    }],
    faqs: [
      { q: 'Can an MP4 be placed inside a Three.js IFC scene?', a: 'Yes. An HTMLVideoElement can drive a VideoTexture applied to a plane in the same scene as the IFC model. The application must own and dispose the media element, texture, material and geometry.' },
      { q: 'Which video placement mode works best at a trade fair?', a: 'A camera-facing billboard is the most robust first view because it remains legible as the presenter moves the camera. Ground overlays provide stronger spatial context but require careful placement and opacity.' },
      { q: 'Is the Operations Pavilion clip real construction footage?', a: 'No. It is a clearly labelled synthetic eight-second loop authored with the matching IFC solely to make the offline exhibition workflow reproducible.' },
    ],
    content: [
      { type: 'p', text: 'A normal video player explains time but loses space. A normal IFC viewer explains space but often loses the visual evidence captured on site. Putting the two resources in one 3D frame lets a presenter point at the designed element, the terrain context and the recorded condition without switching applications.' },
      { type: 'p', text: 'The goal is not to drape video everywhere. It is to choose a placement mode that answers a user question: What did this camera see? Where does this progress evidence belong? Which surface or work area is being discussed?' },
      { type: 'h2', text: 'Watch the Offline Example Clip' },
      {
        type: 'video',
        src: 'models/video-demo/operations-pavilion-progress.mp4',
        poster: 'blog/images/ifc-video-terrain-operations-pavilion-poster.jpg',
        title: 'Operations Pavilion construction progress loop',
        description: 'Synthetic eight-second loop paired with the bundled IFC4 pavilion.',
        caption: 'Synthetic media authored for this repository; no real project or site is represented.',
        width: 960,
        height: 540,
      },
      { type: 'h2', text: 'Try IFC + 3D Video Live' },
      { type: 'p', text: 'Start the live example to load the exact IFC companion, create one video texture and frame both resources together. The clip begins muted and loops locally, so the demo does not depend on a streaming service or exhibition Wi-Fi.' },
      {
        type: 'spatial-demo',
        demo: 'pavilion-video-terrain',
        title: 'Operations Pavilion — IFC + video texture',
        description: 'Interactive WebGL example using a bundled IFC4 model and its matching synthetic progress loop as a camera-facing 3D resource.',
        poster: 'blog/images/ifc-video-3d-placement-controls-real-viewer.jpg',
        posterAlt: 'Actual IFC Viewer Online interface showing the pavilion, the video billboard and metric position, size and opacity controls',
        launchLabel: 'Load IFC + 3D video',
        readyLabel: 'IFC and video are ready — drag to orbit',
      },
      {
        type: 'image',
        src: 'blog/images/ifc-video-3d-placement-controls-real-viewer.jpg',
        localized: true,
        alt: 'IFC Viewer Online showing the Operations Pavilion, a video billboard and controls for screen, terrain, position, width and opacity',
        caption: 'Actual product capture: the bundled IFC and MP4 are loaded together and the video surface can be positioned, resized and made transparent.',
        width: 1600,
        height: 1000,
        credit: 'IFC Viewer Online · actual application capture',
        annotations: [
          { x: 38, y: 29, label: 'Video surface', text: 'The MP4 becomes a textured plane in the 3D scene, next to the IFC model.' },
          { x: 89, y: 46, label: 'Surface preset', text: 'Screen, Terrain or Billboard — the three placement modes explained below.' },
          { x: 90, y: 66, label: 'Position and appearance', text: 'X/Y/Z in metres, width and opacity, so the video lines up with the model.' },
          { x: 75, y: 92, label: 'Place automatically', text: 'Positions the video relative to the model for you, instead of by hand.' },
        ],
      },
      { type: 'h2', text: 'Three Placement Modes, Three Different Jobs' },
      {
        type: 'image',
        src: 'blog/images/ifc-video-terrain-placement-modes.svg',
        localized: true,
        alt: 'Comparison of a construction video placed as a vertical screen, a ground-aligned terrain overlay and a camera-facing billboard beside an IFC pavilion',
        caption: 'Screen, ground overlay and billboard are presentation choices, not interchangeable visual effects.',
        width: 1600,
        height: 900,
        credit: 'IFC Viewer Online',
      },
      {
        type: 'table',
        headers: ['Mode', 'Best use', 'Main risk'],
        rows: [
          ['Screen', 'Inspection station, façade or equipment camera', 'Looks detached if its 3D position is arbitrary'],
          ['Ground / terrain', 'Progress area, drone context, excavation evidence', 'Z-fighting or false precision on uneven terrain'],
          ['Billboard', 'Fairs, guided tours and quick storytelling', 'Less spatially authoritative because it follows the camera'],
        ],
      },
      { type: 'related', to: 'view-ifc-on-3d-map-online', section: 'What the 3D Map Adds to an IFC Viewer', why: 'Terrain and map context for the same kind of model, from real open data.' },
      { type: 'h2', text: 'Opacity and Terrain Are Product Controls' },
      { type: 'p', text: 'Opacity is useful when the audience needs to see designed geometry through recorded pixels. It is not a decoration slider: at low opacity the video may become impossible to interpret, while at full opacity it can hide the IFC evidence being discussed. A useful default keeps the media legible and offers a one-click comparison state.' },
      { type: 'p', text: 'A ground video also needs a metric width, local position, yaw and a small surface offset. If the application can sample the visible terrain or scene meshes, it can snap the plane onto the surface. The UI should still expose the resulting placement; an automatic snap is a convenience, not a surveyed transform.' },
      {
        type: 'image',
        src: 'blog/images/ifc-video-terrain-operations-pavilion-poster.jpg',
        alt: 'Operations Pavilion IFC model shown with a warm construction progress video frame prepared for placement as a 3D texture',
        caption: 'The stable poster is used by the player, social metadata and video search markup.',
        width: 960,
        height: 540,
        credit: 'IFC Viewer Online · Blender/Bonsai synthetic asset',
      },
      { type: 'h2', text: 'Performance and Lifecycle Rules' },
      { type: 'ul', items: [
        'Create the HTMLVideoElement and WebGL VideoTexture only after a user opens the example or the resource enters the viewport.',
        'Reuse one texture while changing opacity or placement; do not recreate the decoder for every slider movement.',
        'Pause video when hidden, and dispose the media element, texture, material, geometry and object URL when removed.',
        'Keep a static poster in the page so users and crawlers have useful content before WebGL starts.',
        'Prefer a small local MP4/WebM loop for fairs, then add WebRTC camera or screen capture as an explicitly live source.',
      ]},
      { type: 'h2', text: 'A Five-Minute Fair Narrative' },
      { type: 'ol', items: [
        'Open the IFC alone and frame the pavilion.',
        'Load the matching clip as a billboard so every attendee can see it immediately.',
        'Switch to ground mode and adjust opacity to reveal the spatial relationship.',
        'Move the camera while the clip continues, demonstrating that it is part of the 3D scene rather than an overlay on the webpage.',
        'End by loading the same pair offline again and explain how a real camera, shared screen or recorded inspection could replace the synthetic source.',
      ]},
      { type: 'callout', variant: 'tip', text: 'For discoverability, keep the MP4 and poster at stable crawlable URLs and describe the same video consistently in the visible caption, VideoObject markup and sitemap.' },
      { type: 'p', text: ['If the evidence must remain inspectable as XYZ points rather than pixels, use the ', { text: 'temporal LiDAR and MCAP architecture', to: 'real-time-lidar-web-digital-twin-mcap' }, '. If the comparison is static and measured, start with ', { text: 'IFC + point-cloud Scan-to-BIM alignment', to: 'ifc-point-cloud-browser-scan-to-bim' }, '.'] },
      { type: 'tool', id: 'embed', why: 'Share the model on a web page after the presentation.' },
    ],
  },

  {
    slug: 'warehouse-ifc-moving-lidar-digital-twin',
    title: 'Warehouse Digital Twin: IFC + Moving LiDAR in the Browser',
    seoTitle: 'Warehouse IFC + Moving LiDAR Digital Twin Demo',
    excerpt: 'See a forklift and an autonomous cart move through a dense warehouse point cloud while the IFC stays available as the designed spatial reference.',
    seoDescription: 'Interactive warehouse digital twin demo with IFC, moving LiDAR point clouds, timeline, MCAP export and downloadable IFC + PLY examples.',
    date: '2026-08-27',
    readTimeMin: 8,
    category: 'Digital twins',
    categorySlug: 'digital-twins',
    author: 'IFC Viewer Team',
    lang: 'en',
    translationKey: 'warehouse-ifc-moving-lidar-digital-twin',
    heroImage: 'blog/images/warehouse-ifc-moving-lidar-real-viewer.jpg',
    heroAlt: 'Actual IFC Viewer Online warehouse scene with moving orange forklift returns, cyan autonomous cart points and a translucent IFC reference',
    heroImageVariants: [
      { src: 'blog/images/warehouse-ifc-moving-lidar-digital-twin-1600x900.jpg', width: 1600, height: 900 },
      { src: 'blog/images/warehouse-ifc-moving-lidar-digital-twin-1200x900.jpg', width: 1200, height: 900 },
      { src: 'blog/images/warehouse-ifc-moving-lidar-digital-twin-1200x1200.jpg', width: 1200, height: 1200 },
    ],
    keywords: ['warehouse digital twin', 'IFC LiDAR warehouse', 'moving point cloud web', 'forklift LiDAR visualization', 'MCAP IFC viewer'],
    faqs: [
      { q: 'Is the warehouse LiDAR captured by a physical sensor?', a: 'No. The returns and motion are deterministic synthetic data, clearly labelled in the interface. The IFC loading, alignment, binary transport, bounded buffering, timeline and GPU updates use the real viewer path.' },
      { q: 'Can I download the warehouse files?', a: 'Yes. The compact IFC4 reference and a representative binary PLY snapshot are public assets; the running demo can also generate an indexed MCAP recording locally.' },
      { q: 'Why use points instead of a normal warehouse video?', a: 'Points retain XYZ, intensity and classification. Users can orbit, inspect spatial relationships and compare motion with racks and structure instead of seeing only fixed camera pixels.' },
    ],
    content: [
      { type: 'p', text: 'Warehouse operations are spatial and temporal at once. A model describes fixed racks, slabs and columns; operational evidence describes vehicles, occupied lanes and changing conditions. An IFC plus a temporal point cloud keeps both layers in one coordinate frame without turning the scan into a flat video.' },
      { type: 'p', text: 'The example below is designed for a trade-fair screen: it starts from one button, works without venue Wi-Fi and makes movement legible immediately. It is also deliberately honest. The moving returns are simulated from the same dimension table as the IFC, so this is a workflow and performance demonstration rather than a claim about a connected sensor.' },
      { type: 'h2', text: 'Try the moving warehouse live' },
      {
        type: 'spatial-demo',
        demo: 'warehouse-lidar-replay',
        title: 'Warehouse operations — IFC + moving LiDAR',
        description: 'Interactive 18-second replay with roughly 39,000 visible points, a moving forklift, an autonomous cart and the matching IFC4 warehouse.',
        poster: 'blog/images/warehouse-ifc-moving-lidar-real-viewer.jpg',
        posterAlt: 'Actual product interface showing the moving warehouse LiDAR replay aligned with racks, columns and slabs in its IFC model',
        launchLabel: 'Start warehouse replay',
        readyLabel: 'Warehouse replay is running — drag to orbit',
      },
      { type: 'h2', text: 'What is actually moving?' },
      { type: 'p', text: 'The building shell and rack returns remain stable. The forklift, its mast, an autonomous cart, LiDAR rings and short motion trails are rewritten into the same resident typed arrays on every frame. No new Three.js geometry or GPU buffer is allocated during playback.' },
      {
        type: 'table',
        headers: ['Layer', 'Purpose', 'Lifecycle'],
        rows: [
          ['IFC4 model', 'Designed warehouse context and inspectable objects', 'Loaded once; translucent during replay'],
          ['Static returns', 'Floor, envelope, columns and rack surfaces', 'One deterministic catalogue'],
          ['Moving returns', 'Forklift, autonomous cart, scan rings and trails', 'Updated at 12 FPS in one bounded buffer'],
          ['MCAP recording', 'Portable timestamped example for adapters', 'Generated locally at 2 FPS on demand'],
        ],
      },
      { type: 'related', to: 'real-time-lidar-web-digital-twin-mcap', section: 'Backpressure: Newest Valid Frame Wins', why: 'Why a live view shows the newest valid frame rather than every frame.' },
      { type: 'h2', text: 'Download the reproducible pair' },
      { type: 'p', text: ['Use the ', { text: 'warehouse IFC4 reference', href: '/models/realtime-lidar/IVO-Warehouse-Operations.ifc' }, ' with the ', { text: 'representative PLY snapshot', href: '/models/realtime-lidar/warehouse-operations-snapshot.ply' }, '. Both originate from the same declared dimensions. The PLY header states that it is synthetic and names its companion IFC.'] },
      { type: 'callout', variant: 'info', text: 'A static PLY is useful for testing alignment and styling. Movement exists only in the temporal replay or the generated MCAP sequence; the article never presents a still file as a live sensor feed.' },
      { type: 'h2', text: 'Performance choices for a useful operations view' },
      { type: 'ul', items: ['Keep the frame capacity fixed so a slow GPU cannot cause memory growth.', 'Prefer newest-valid-frame-wins to an ever-growing queue; operational latency matters more than replaying stale frames.', 'Filter and voxelize at the edge for real deployments, then send only the attributes the user can inspect.', 'Pause hidden sources and reuse materials, geometry and typed arrays.', 'Keep the IFC independently visible so users can move from an impressive animation to an actual spatial question.'] },
      { type: 'h2', text: 'From this demo to a real warehouse feed' },
      { type: 'p', text: 'A physical deployment needs sensor timestamps, a calibrated sensor-to-site transform, edge filtering and an adapter into the same frame contract. The user interface should then replace the simulated badge with a source status only when those facts are known. WebSocket or WebTransport is the delivery choice; neither fixes poor registration or an unbounded browser queue.' },
      { type: 'p', text: ['For the lower-level packet and buffering design, see ', { text: 'Real-Time LiDAR in a Web Digital Twin', to: 'real-time-lidar-web-digital-twin-mcap' }, '. For a measured static comparison, start with ', { text: 'IFC + point-cloud Scan-to-BIM alignment', to: 'ifc-point-cloud-browser-scan-to-bim' }, '.'] },
      { type: 'tool', id: 'viewer' },
    ],
  },

  {
    slug: '4d-construction-progress-ifc-temporal-point-cloud',
    title: '4D Construction Progress: IFC + Temporal Point Cloud Demo',
    seoTitle: '4D Construction Progress with IFC + Point Clouds',
    excerpt: 'Scrub through structural phases, follow a lifted panel and reveal a deliberately shifted column return cluster against the IFC reference.',
    seoDescription: 'Live 4D construction progress demo combining IFC and a temporal point cloud, with deviation visualization and downloadable IFC, PLY and MCAP examples.',
    date: '2026-08-27',
    readTimeMin: 9,
    category: 'Digital twins',
    categorySlug: 'digital-twins',
    author: 'IFC Viewer Team',
    lang: 'en',
    translationKey: 'construction-progress-ifc-temporal-point-cloud',
    heroImage: 'blog/images/construction-progress-ifc-lidar-real-viewer.jpg',
    heroAlt: 'Actual IFC Viewer Online construction scene with phased point-cloud structure, moving lifted panel and red shifted-column deviation returns',
    heroImageVariants: [
      { src: 'blog/images/4d-construction-progress-ifc-temporal-point-cloud-1600x900.jpg', width: 1600, height: 900 },
      { src: 'blog/images/4d-construction-progress-ifc-temporal-point-cloud-1200x900.jpg', width: 1200, height: 900 },
      { src: 'blog/images/4d-construction-progress-ifc-temporal-point-cloud-1200x1200.jpg', width: 1200, height: 1200 },
    ],
    keywords: ['4D construction progress', 'IFC temporal point cloud', 'Scan to BIM progress monitoring', 'construction deviation visualization', 'LiDAR IFC timeline'],
    faqs: [
      { q: 'Does the red column prove a measured construction defect?', a: 'No. It is an intentionally shifted synthetic return cluster used to demonstrate how a spatial deviation can be communicated. A real deviation needs registered survey evidence and a documented tolerance method.' },
      { q: 'What makes this different from a construction animation?', a: 'The temporal layer remains XYZ point data with attributes and timestamps. The user can orbit, scrub, compare it with inspectable IFC objects and export an MCAP sequence.' },
      { q: 'Can the timeline represent weekly scans?', a: 'Yes. The same contract can carry individual epochs rather than 12 FPS frames. For real work, label acquisition time, registration transform, coverage and sampling consistently.' },
    ],
    content: [
      { type: 'p', text: 'A 4D construction view becomes useful when time reveals a decision: what exists now, what is planned next and where the observed geometry no longer agrees with the reference. A cinematic build animation answers none of those questions unless every temporal state remains anchored to inspectable project coordinates.' },
      { type: 'p', text: 'This browser example activates slab, column, wall and beam returns in phases. A panel moves through a lift path and, late in the sequence, one deliberately shifted column cluster turns red. The scenario is synthetic and labelled; the playback, bounded GPU update and IFC alignment are the same product path used by external temporal adapters.' },
      { type: 'h2', text: 'Run the 4D progress example' },
      {
        type: 'spatial-demo',
        demo: 'construction-lidar-replay',
        title: 'Structural progress — IFC + temporal point cloud',
        description: 'Interactive 20-second sequence with roughly 41,000 visible points, phased structure, a lifted panel and a deliberate deviation cluster.',
        poster: 'blog/images/construction-progress-ifc-lidar-real-viewer.jpg',
        posterAlt: 'Actual product interface showing phased construction point returns and a red shifted column cluster against a translucent IFC structure',
        launchLabel: 'Start 4D progress replay',
        readyLabel: 'Progress timeline is running — scrub to inspect phases',
      },
      { type: 'h2', text: 'Designed, observed and inferred are different layers' },
      {
        type: 'table',
        headers: ['Layer', 'What it means', 'What it must not imply'],
        rows: [
          ['IFC geometry', 'Planned reference and element identity', 'That the element has been installed'],
          ['Temporal points', 'Observed or simulated spatial returns at a time', 'Automatic acceptance or dimensional compliance'],
          ['Deviation colour', 'A comparison result under declared assumptions', 'Survey-grade accuracy without registration evidence'],
          ['Timeline status', 'Playback position or acquisition epoch', 'A live connection unless a source is actually connected'],
        ],
      },
      { type: 'related', to: 'ifc-point-cloud-browser-scan-to-bim', section: 'What Alignment Actually Means', why: 'Observed progress only counts if scan and model are aligned — what that takes.' },
      { type: 'h2', text: 'Download the construction example' },
      { type: 'p', text: ['Open the ', { text: 'construction IFC4 reference', href: '/models/realtime-lidar/IVO-Construction-Progress.ifc' }, ' beside the ', { text: 'representative construction PLY', href: '/models/realtime-lidar/construction-progress-snapshot.ply' }, '. The source generator and tests keep model dimensions, point bounds and fixed replay capacity reproducible.'] },
      { type: 'h2', text: 'How to make a real progress timeline defensible' },
      { type: 'ol', items: ['Preserve the original scan and acquisition timestamp.', 'Register every epoch into one site frame using control, targets or a validated SLAM trajectory.', 'Record coverage and sampling so missing points are not mistaken for missing work.', 'Compare only the relevant IFC elements and publish the tolerance used.', 'Keep human review available before a status becomes an approval or payment event.'] },
      { type: 'callout', variant: 'warning', text: 'The visual distance between a point and IFC surface is only as trustworthy as the registration transform. A polished red heatmap cannot compensate for unknown units, axes or control error.' },
      { type: 'tool', id: 'viewer' },
      { type: 'h2', text: 'Why the bounded replay matters at a trade fair' },
      { type: 'p', text: 'The example peaks below a fixed 43,000-point buffer and reuses its typed arrays. That keeps the page responsive while the presenter moves the camera and scrubs the timeline. The same controls expose stable and fault-injected transport so the performance story is visible rather than hidden behind a prerecorded screen capture.' },
    ],
  },

  {
    slug: 'utility-tunnel-ifc-mobile-lidar-inspection',
    title: 'Tunnel Inspection Digital Twin: IFC + Mobile LiDAR Replay',
    seoTitle: 'Utility Tunnel IFC + Mobile LiDAR Inspection Demo',
    excerpt: 'Move an inspection trolley through dense services, visualize its scan fan and localize a changing wall-condition cluster in the IFC corridor.',
    seoDescription: 'Interactive utility tunnel inspection with IFC and mobile LiDAR replay, dense point clouds, issue localization, MCAP and downloadable IFC + PLY files.',
    date: '2026-08-27',
    readTimeMin: 8,
    category: 'Digital twins',
    categorySlug: 'digital-twins',
    author: 'IFC Viewer Team',
    lang: 'en',
    translationKey: 'utility-tunnel-ifc-mobile-lidar-inspection',
    heroImage: 'blog/images/utility-tunnel-ifc-lidar-real-viewer.jpg',
    heroAlt: 'Actual IFC Viewer Online utility tunnel with dense service points, moving inspection trolley, cyan scan fan and localized red wall-condition returns',
    heroImageVariants: [
      { src: 'blog/images/utility-tunnel-ifc-mobile-lidar-inspection-1600x900.jpg', width: 1600, height: 900 },
      { src: 'blog/images/utility-tunnel-ifc-mobile-lidar-inspection-1200x900.jpg', width: 1200, height: 900 },
      { src: 'blog/images/utility-tunnel-ifc-mobile-lidar-inspection-1200x1200.jpg', width: 1200, height: 1200 },
    ],
    keywords: ['tunnel inspection digital twin', 'mobile LiDAR IFC', 'utility tunnel point cloud', 'infrastructure inspection web', 'LiDAR issue localization'],
    faqs: [
      { q: 'Is the wall-condition patch an automated diagnosis?', a: 'No. It is a pulsing synthetic point cluster for demonstrating localization and communication. A real diagnosis needs calibrated sensing, a defined measurement method and expert review.' },
      { q: 'Why is the tunnel cloud denser than the other examples?', a: 'Linear infrastructure has repeated services and long surfaces that need enough samples to remain legible while moving. The demo still caps capacity at about 51,000 points and reuses one GPU buffer.' },
      { q: 'Can this architecture work with a mobile mapping trolley?', a: 'Yes, if an edge adapter supplies normalized frames, timestamps and a calibrated pose in the IFC/site coordinate system. The browser should receive bounded display data rather than raw sensor bandwidth.' },
    ],
    content: [
      { type: 'p', text: 'Linear infrastructure is difficult to explain with isolated photos. A defect image may show moisture or deformation, but not which wall segment, service crossing or chainage the evidence belongs to. A mobile point-cloud replay preserves the geometry around the observation while IFC keeps the corridor assets identifiable.' },
      { type: 'p', text: 'The demo combines dense envelope and service returns with a moving inspection trolley, a cyan scan fan and a localized red wall-condition cluster. Everything temporal is synthetic and clearly labelled. It exists to exercise the viewer and give exhibitors a repeatable story without claiming a live device connection.' },
      { type: 'h2', text: 'Inspect the utility tunnel live' },
      {
        type: 'spatial-demo',
        demo: 'tunnel-lidar-replay',
        title: 'Utility tunnel — IFC + mobile LiDAR',
        description: 'Interactive 22-second replay with roughly 49,000 visible points, a moving trolley, scan fan and localized wall-condition cluster.',
        poster: 'blog/images/utility-tunnel-ifc-lidar-real-viewer.jpg',
        posterAlt: 'Actual product interface showing the mobile LiDAR trolley and scan fan inside the matching IFC utility tunnel',
        launchLabel: 'Start tunnel inspection replay',
        readyLabel: 'Inspection replay is running — follow the trolley',
      },
      { type: 'h2', text: 'A useful inspection scene answers three questions' },
      { type: 'ol', items: ['Where is the observation in the asset coordinate system?', 'What surrounding geometry and IFC objects give it context?', 'What is measured evidence, what is an algorithmic result and what is an annotation?'] },
      { type: 'p', text: 'Those questions are why the replay does not replace points with a rendered MP4. Video is excellent for texture and narrative, but a point frame still lets the user change viewpoint, query attributes and compare the observation with the model.' },
      { type: 'related', to: 'ifc-point-cloud-browser-scan-to-bim', section: 'A Browser Pipeline That Survives Large Scans', why: 'How long, dense scans stay responsive in a browser.' },
      { type: 'h2', text: 'Download the tunnel pair' },
      { type: 'p', text: ['Use the ', { text: 'utility tunnel IFC4 model', href: '/models/realtime-lidar/IVO-Utility-Tunnel.ifc' }, ' and the ', { text: 'representative mobile LiDAR PLY', href: '/models/realtime-lidar/utility-tunnel-snapshot.ply' }, ' to test alignment and point styling. Start the live example or export MCAP for movement.'] },
      {
        type: 'table',
        headers: ['Browser responsibility', 'Edge responsibility', 'Project responsibility'],
        rows: [
          ['Validate packet, bound memory, render, inspect and report status', 'Synchronize pose, filter/voxelize, normalize attributes and compress', 'Define asset frame, control, tolerances, retention and review workflow'],
          ['Show source truth and uncertainty', 'Drop corrupt or stale frames', 'Decide what creates an issue or work order'],
        ],
      },
      { type: 'h2', text: 'Performance in a long, repetitive corridor' },
      { type: 'p', text: 'The static service catalogue is created once. Only the trolley, rings, fan and condition patch are rewritten per frame, below a fixed 51,134-point capacity. The viewer draws within its global point budget and can pause, seek or jump to the latest frame without accumulating historical geometry.' },
      { type: 'callout', variant: 'tip', text: 'For a real mobile system, send display-ready levels of detail from the edge. A browser is the right place for interaction and comparison, not for ingesting every raw laser return from the device.' },
      { type: 'tool', id: 'viewer' },
    ],
  },

  {
    slug: 'view-ifc-on-3d-map-online',
    translationKey: 'ifc-3d-map-georeferenced',
    title: 'How to View an IFC on a 3D Map: Georeferenced BIM in the Browser',
    seoTitle: 'View IFC on a 3D Map Online | Georeferenced BIM',
    excerpt: 'Open a real IFC4 pavilion in its Barcelona map context, inspect the live 3D demo, and learn how IfcProjectedCRS and IfcMapConversion place BIM correctly.',
    seoDescription: 'View an IFC on a 3D map online. Try a live georeferenced BIM demo and learn how IfcMapConversion aligns a model with terrain and GIS context.',
    date: '2026-08-27',
    dateModified: '2026-08-27',
    readTimeMin: 10,
    category: 'Digital twins',
    categorySlug: 'digital-twins',
    author: 'IFC Viewer Team',
    lang: 'en',
    heroImage: 'blog/images/ifc-3d-map-ciutadella-real-viewer.jpg',
    heroAlt: 'Actual IFC Viewer Online capture showing the georeferenced Ciutadella Pavilion inside a detailed 3D map of Barcelona',
    heroCredit: 'IFC Viewer Online · OpenStreetMap contributors (ODbL) · terrain attribution visible in viewer',
    keywords: ['view IFC on 3D map', 'IFC GIS viewer', 'georeferenced IFC viewer', 'IfcMapConversion', 'BIM 3D map online', 'IFC terrain viewer'],
    faqs: [
      { q: 'Can I view my own IFC file on a 3D map?', a: 'Yes. Open the IFC in the browser and enable Map mode. A georeferenced IFC can be placed automatically; a file without usable location data can be positioned manually with a map pin.' },
      { q: 'What IFC data provides accurate map placement?', a: 'For IFC4, the strongest route is an IfcProjectedCRS identifying the target coordinate reference system plus IfcMapConversion values for eastings, northings, height, rotation and scale.' },
      { q: 'Is IfcSite latitude and longitude enough?', a: 'It can provide an approximate fallback, but it normally does not carry the same projected-coordinate precision, rotation and vertical reference as a complete map conversion.' },
      { q: 'Does Map mode upload the IFC file?', a: 'The IFC is parsed locally in the browser. Map mode still needs network requests for the selected map, terrain and OpenStreetMap context, so it is not an offline feature.' },
      { q: 'Which coordinate system does the Ciutadella example use?', a: 'The included IFC4 file names EPSG:25831, ETRS89 / UTM zone 31N, and includes a real IfcMapConversion aligned to the Passeig de Lluís Companys axis.' },
    ],
    content: [
      { type: 'p', text: ['Yes: you can view an IFC on a 3D map directly in the browser. The useful version of that sentence is not “put a building near a pin”; it is “read the model coordinate reference system, preserve the engineering geometry, and align terrain plus GIS context around it”. The live example below does exactly that with a small IFC4 pavilion in Barcelona.'] },
      {
        type: 'stat-row',
        stats: [
          { value: 4, suffix: '', label: 'IFC schema' },
          { value: 240, suffix: ' KB', label: 'example file' },
          { value: 137, suffix: '', label: 'model elements' },
          { value: 25831, prefix: 'EPSG:', label: 'projected CRS' },
        ],
      },
      {
        type: 'image',
        src: 'blog/images/ifc-3d-map-ciutadella-real-viewer.jpg',
        alt: 'Actual IFC Viewer Online map mode with the small Ciutadella Pavilion highlighted among extruded Barcelona buildings, tree-lined avenues and terrain',
        caption: 'Actual product capture from the reproducible deep link. The pavilion is the authored IFC; the city, terrain and trees are surrounding map context.',
        width: 1600,
        height: 900,
        credit: 'IFC Viewer Online · OpenStreetMap contributors (ODbL) · terrain attribution visible in viewer',
      },
      productFilm('film-shanghai', 'en'),
      { type: 'h2', text: 'Try the IFC + 3D Map Demo' },
      { type: 'p', text: 'Start the example to load the bundled IFC locally and then request its 3D site context. Orbit, zoom and open the full viewer if you want the complete map controls. External map services can take a few seconds to stream terrain and surrounding features.' },
      {
        type: 'spatial-demo',
        demo: 'ciutadella-map-3d',
        title: 'Ciutadella Pavilion — georeferenced IFC on a 3D map',
        description: 'A bundled 240 KB IFC4 model aligned automatically in Barcelona through EPSG:25831 and IfcMapConversion, with optional terrain and OpenStreetMap surroundings.',
        poster: 'blog/images/ifc-3d-map-ciutadella-real-viewer.jpg',
        posterAlt: 'Actual IFC Viewer Online capture of the Ciutadella Pavilion loaded in Barcelona map mode',
        launchLabel: 'Load the live IFC + 3D map',
        readyLabel: 'IFC and map are ready — drag to orbit',
        height: 560,
      },
      { type: 'h2', text: 'What Makes a Map Placement Trustworthy?' },
      { type: 'p', text: ['The official buildingSMART definition says ', { text: 'IfcMapConversion', href: 'https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcMapConversion.htm' }, ' transforms a local engineering coordinate system into the coordinate reference system of the map using scale, rotation and translation. ', { text: 'IfcProjectedCRS', href: 'https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcProjectedCRS.htm' }, ' identifies that map coordinate system. Those two pieces answer different questions and are both useful.'] },
      {
        type: 'table',
        headers: ['IFC information', 'Question it answers', 'Confidence in this workflow'],
        rows: [
          ['IfcProjectedCRS', 'Which projected map grid and datum?', 'High when the EPSG definition is resolvable'],
          ['IfcMapConversion', 'Where is the local origin, at what rotation, height and scale?', 'High for automatic placement'],
          ['IfcSite RefLatitude / RefLongitude', 'Where is the site approximately?', 'Approximate fallback'],
          ['Manual map pin', 'Where should an ungeoreferenced model be shown?', 'User-provided, not surveyed'],
        ],
        caption: 'Opening successfully is not evidence that an IFC is located correctly. The placement source must remain visible.',
      },
      {
        type: 'image',
        src: 'blog/images/ifc-map-georeferencing-flow.svg',
        localized: true,
        alt: 'Diagram showing local IFC coordinates transformed by IfcProjectedCRS and IfcMapConversion into aligned terrain and 3D map context',
        caption: 'The map aligns around the local model. Keeping geometry near the project origin avoids sacrificing rendering precision to very large global coordinates.',
        width: 1600,
        height: 900,
        credit: 'IFC Viewer Online',
      },
      { type: 'related', to: 'ifc-coordinates-georeferencing', section: 'Getting It Right on Export', why: 'How to export the georeferencing that makes this placement correct.' },
      { type: 'h2', text: 'The Ciutadella File Is a Reproducible Test, Not a Mock-up' },
      { type: 'p', text: 'The example is intentionally small enough to inspect. It is a 24 × 12 m exhibition pavilion on a 4 × 6 m grid, with a foyer, mezzanine gallery, double-height hall, glazed façades and pitched standing-seam roof. Its role is to make placement errors obvious against a recognizable street axis.' },
      { type: 'ul', items: [
        'IFC4 file: BCN-IVO-ZZ-XX-M3-Z-0003.ifc, 240 KB and 137 model elements.',
        'Target CRS: EPSG:25831 — ETRS89 / UTM zone 31N.',
        'Map origin: E 431543.18, N 4582439.59, orthogonal height 18.5 m.',
        'Project X axis: (0.700909, −0.713250), which places the pavilion at roughly −45.5° to grid east.',
        'Site: Passeig de Lluís Companys, about 80 m from the Arc de Triomf and oriented with the promenade rather than square to north.',
      ]},
      {
        type: 'code',
        lang: 'step',
        text: "#63=IFCPROJECTEDCRS('EPSG:25831', ...);\n#64=IFCMAPCONVERSION(#10,#63,\n  431543.18,4582439.59,18.5,\n  0.7009092643,-0.7132504492,1.0);",
      },
      { type: 'p', text: ['The model and its ', { text: 'Blender/Bonsai generation script', href: 'https://github.com/j03rul4nd/ifc-viewer-online/blob/main/scripts/blender/build-ciutadella.py' }, ' are public, so the screenshot and live scene can be rebuilt instead of taken on trust.'] },
      { type: 'h2', text: 'What the 3D Map Adds to an IFC Viewer' },
      {
        type: 'feature-grid',
        items: [
          { icon: '🧭', title: 'Orientation you can verify', body: 'Street axes and neighbouring geometry reveal a wrong north angle immediately.' },
          { icon: '⛰️', title: 'Terrain context', body: 'Relief gives the model a ground reference while a height offset handles datum differences explicitly.' },
          { icon: '🏙️', title: 'Surrounding massing', body: 'OpenStreetMap buildings, water, parks, trees and bridges provide site context without becoming IFC elements.' },
          { icon: '📐', title: 'Engineering coordinates preserved', body: 'The model remains in its local metre-based frame; the basemap moves into the scene rather than rewriting the IFC geometry.' },
        ],
      },
      { type: 'callout', variant: 'info', text: 'Map surroundings are context, not survey. Many OpenStreetMap building heights are estimated, procedural trees are contextual and terrain sources have their own resolution and vertical-datum limits.' },
      { type: 'tool', id: 'viewer' },
      { type: 'h2', text: 'Local IFC Privacy and Online Map Requests Are Separate' },
      {
        type: 'comparison',
        left: {
          label: 'IFC processing',
          color: 'accent',
          items: ['File bytes parsed in the browser', 'Geometry stays on the device', 'Local project coordinates preserved', 'Works without creating an account'],
        },
        right: {
          label: 'Map context',
          color: 'neutral',
          items: ['Downloads tiles or terrain from the selected provider', 'Requests OpenStreetMap surroundings when enabled', 'Requires provider attribution', 'Needs network access and provider availability'],
        },
      },
      { type: 'p', text: ['OpenStreetMap requires visible credit and notice of its ODbL terms. The viewer keeps that attribution inside map captures; the ', { text: 'official OpenStreetMap copyright page', href: 'https://www.openstreetmap.org/copyright' }, ' explains the requirement. Hiding the attribution to make a cleaner marketing image would make the image less trustworthy and non-compliant.'] },
      { type: 'h2', text: 'How to Put Your Own IFC on a 3D Map' },
      { type: 'ol', items: [
        'Open the IFC in the browser and inspect its site and coordinate metadata before enabling map layers.',
        'Open Map mode. If the file contains a resolvable projected CRS and map conversion, review the detected location, rotation and confidence.',
        'If the file only contains site latitude/longitude, treat the result as approximate and compare it with known site control.',
        'If no usable georeference exists, place the model manually and label that placement as user-provided rather than surveyed.',
        'Enable terrain and surroundings one layer at a time, then verify the street axis, footprint, height and nearby landmarks.',
        'Keep the attribution visible in screenshots, reports and client presentations.',
      ]},
      { type: 'h2', text: 'The Visual Promise — and Its Limit' },
      {
        type: 'image',
        src: 'blog/images/ifc-3d-map-conceptual-editorial.jpg',
        alt: 'Conceptual editorial rendering of a translucent BIM building aligned over a Mediterranean city grid at sunset',
        caption: 'Conceptual editorial illustration generated for this article. It communicates the IFC + GIS idea; it is not a product screenshot, survey or representation of the Ciutadella Pavilion.',
        width: 1600,
        height: 900,
        credit: 'IFC Viewer Online · AI-generated conceptual illustration',
      },
      { type: 'pull-quote', text: 'A convincing 3D map is useful. A visible coordinate source, confidence level and reproducible model are what make it authoritative.', cite: 'IFC Viewer Online' },
      { type: 'p', text: ['For measured reality beside the model, continue with ', { text: 'IFC + point-cloud Scan-to-BIM alignment', to: 'ifc-point-cloud-browser-scan-to-bim' }, '. For time-based site evidence, see ', { text: 'IFC + video on 3D terrain', to: 'ifc-video-3d-terrain-construction-progress' }, '.'] },
    ],
  },

]

// ─── Posts en español ─────────────────────────────────────────────────────────

export const BLOG_POSTS_ES: BlogPost[] = [
  ...SHANGHAI_POSTS_ES,

  {
    slug: 'gemelo-digital-almacen-ifc-lidar-movimiento',
    title: 'Gemelo digital de almacén: IFC + LiDAR en movimiento',
    seoTitle: 'Almacén IFC + LiDAR en movimiento: demo en vivo',
    excerpt: 'Visualiza una carretilla y un carro autónomo dentro de una nube densa mientras el IFC mantiene racks, estructura y zonas de circulación como referencia.',
    seoDescription: 'Demo interactiva de almacén con IFC, nube LiDAR en movimiento, timeline, MCAP y ejemplos IFC + PLY descargables.',
    date: '2026-08-27',
    readTimeMin: 8,
    category: 'Gemelos digitales',
    categorySlug: 'digital-twins',
    author: 'IFC Viewer Team',
    lang: 'es',
    translationKey: 'warehouse-ifc-moving-lidar-digital-twin',
    heroImage: 'blog/images/warehouse-ifc-moving-lidar-real-viewer.jpg',
    heroAlt: 'Captura real de IFC Viewer Online con almacén IFC translúcido, puntos naranjas de una carretilla móvil y carro autónomo en cian',
    heroImageVariants: [
      { src: 'blog/images/gemelo-digital-almacen-ifc-lidar-movimiento-1600x900.jpg', width: 1600, height: 900 },
      { src: 'blog/images/gemelo-digital-almacen-ifc-lidar-movimiento-1200x900.jpg', width: 1200, height: 900 },
      { src: 'blog/images/gemelo-digital-almacen-ifc-lidar-movimiento-1200x1200.jpg', width: 1200, height: 1200 },
    ],
    keywords: ['gemelo digital almacén', 'IFC LiDAR almacén', 'nube de puntos en movimiento', 'visualizar carretilla LiDAR', 'MCAP visor IFC'],
    faqs: [
      { q: '¿El LiDAR del almacén procede de un sensor físico?', a: 'No. Los retornos y el movimiento son sintéticos y deterministas, y la interfaz lo indica. La carga IFC, alineación, transporte binario, buffer, timeline y actualización GPU sí utilizan la ruta real del visor.' },
      { q: '¿Se pueden descargar los archivos?', a: 'Sí. El IFC4 y un PLY binario representativo están publicados; además la demo genera localmente una grabación MCAP indexada.' },
      { q: '¿Por qué usar puntos y no un vídeo?', a: 'Los puntos conservan XYZ, intensidad y clasificación. Se puede cambiar el punto de vista y comparar el movimiento con racks y estructura, algo que un vídeo de cámara fija no permite.' },
    ],
    content: [
      { type: 'p', text: 'Las operaciones de almacén combinan una referencia fija y evidencia que cambia. IFC describe losas, pilares y racks; una fuente temporal representa vehículos, carriles ocupados y condiciones variables. Mantener ambas capas en el mismo marco permite hacer preguntas espaciales sin reducirlo todo a píxeles.' },
      { type: 'p', text: 'Este ejemplo está preparado para feria: arranca con un botón, funciona sin depender del Wi-Fi del recinto y comunica movimiento desde el primer segundo. Los datos son sintéticos y están etiquetados como tales; demuestran el flujo y el rendimiento, no una conexión física.' },
      { type: 'h2', text: 'Prueba el almacén en movimiento' },
      {
        type: 'spatial-demo',
        demo: 'warehouse-lidar-replay',
        title: 'Operaciones de almacén — IFC + LiDAR móvil',
        description: 'Replay interactivo de 18 segundos con unos 39.000 puntos visibles, una carretilla, un carro autónomo y su IFC4 correspondiente.',
        poster: 'blog/images/warehouse-ifc-moving-lidar-real-viewer.jpg',
        posterAlt: 'Interfaz real del producto con replay LiDAR de almacén alineado con racks, pilares y losas IFC',
        launchLabel: 'Iniciar replay de almacén',
        readyLabel: 'Replay activo — arrastra para orbitar',
      },
      { type: 'h2', text: 'Movimiento sin crear geometría cada frame' },
      { type: 'p', text: 'La envolvente, el suelo y los racks permanecen estables. La carretilla, el mástil, el carro autónomo, los anillos LiDAR y las estelas se reescriben dentro de los mismos arrays tipados. Durante el replay no se reserva un nuevo buffer GPU ni se crea una nueva malla Three.js.' },
      {
        type: 'table',
        headers: ['Capa', 'Función', 'Ciclo de vida'],
        rows: [
          ['Modelo IFC4', 'Contexto diseñado y objetos inspeccionables', 'Se carga una vez y queda translúcido'],
          ['Retornos estáticos', 'Suelo, cerramiento, pilares y racks', 'Catálogo determinista único'],
          ['Retornos móviles', 'Carretilla, carro, anillos y estelas', 'Actualización a 12 FPS en un buffer acotado'],
          ['MCAP', 'Secuencia portable para adaptadores', 'Se genera localmente bajo demanda'],
        ],
      },
      { type: 'related', to: 'lidar-tiempo-real-web-gemelo-digital-mcap', section: 'Backpressure: gana el frame válido más nuevo', why: 'Por qué una vista en vivo muestra el frame válido más reciente y no todos.' },
      { type: 'h2', text: 'Descarga la pareja reproducible' },
      { type: 'p', text: ['Combina el ', { text: 'IFC4 del almacén', href: '/models/realtime-lidar/IVO-Warehouse-Operations.ifc' }, ' con el ', { text: 'snapshot PLY representativo', href: '/models/realtime-lidar/warehouse-operations-snapshot.ply' }, '. Los dos parten de las mismas dimensiones declaradas y el encabezado PLY identifica su carácter sintético.'] },
      { type: 'h2', text: 'Rendimiento y paso a una fuente real' },
      { type: 'ul', items: ['Capacidad fija para impedir que una GPU lenta provoque crecimiento de memoria.', 'Política newest-valid-frame-wins para evitar colas de frames obsoletos.', 'Filtrado y voxelización en edge antes de enviar al navegador.', 'Pausa al ocultar y reutilización de buffers, materiales y geometría.', 'Transformación sensor-a-sitio calibrada y timestamps conocidos antes de retirar la etiqueta de simulación.'] },
      { type: 'p', text: ['La arquitectura de paquetes, CRC y buffer está documentada en ', { text: 'LiDAR en tiempo real para gemelos digitales web', to: 'lidar-tiempo-real-web-gemelo-digital-mcap' }, '. Para levantamientos estáticos consulta ', { text: 'IFC + nube de puntos Scan-to-BIM', to: 'ifc-nube-de-puntos-scan-to-bim-navegador' }, '.'] },
      { type: 'tool', id: 'viewer' },
    ],
  },

  {
    slug: 'progreso-obra-4d-ifc-nube-puntos-temporal',
    title: 'Progreso de obra 4D: IFC + nube de puntos temporal',
    seoTitle: 'Progreso de obra 4D con IFC + nube de puntos',
    excerpt: 'Recorre fases estructurales, sigue un panel elevado y revela un pilar deliberadamente desplazado respecto al IFC.',
    seoDescription: 'Demo en vivo de progreso de obra 4D con IFC, nube temporal, visualización de desviaciones y archivos IFC, PLY y MCAP.',
    date: '2026-08-27',
    readTimeMin: 9,
    category: 'Gemelos digitales',
    categorySlug: 'digital-twins',
    author: 'IFC Viewer Team',
    lang: 'es',
    translationKey: 'construction-progress-ifc-temporal-point-cloud',
    heroImage: 'blog/images/construction-progress-ifc-lidar-real-viewer.jpg',
    heroAlt: 'Captura real del visor con estructura IFC, nube que aparece por fases, panel elevado y retornos rojos de un pilar desplazado',
    heroImageVariants: [
      { src: 'blog/images/progreso-obra-4d-ifc-nube-puntos-temporal-1600x900.jpg', width: 1600, height: 900 },
      { src: 'blog/images/progreso-obra-4d-ifc-nube-puntos-temporal-1200x900.jpg', width: 1200, height: 900 },
      { src: 'blog/images/progreso-obra-4d-ifc-nube-puntos-temporal-1200x1200.jpg', width: 1200, height: 1200 },
    ],
    keywords: ['progreso de obra 4D', 'IFC nube de puntos temporal', 'Scan to BIM seguimiento obra', 'desviaciones obra LiDAR', 'timeline IFC LiDAR'],
    faqs: [
      { q: '¿El pilar rojo demuestra un defecto medido?', a: 'No. Es un conjunto sintético desplazado a propósito para enseñar cómo comunicar una desviación. Una no conformidad real necesita registro topográfico, método de tolerancia y revisión.' },
      { q: '¿Qué diferencia hay con una animación de obra?', a: 'La capa temporal continúa siendo XYZ con atributos y tiempo. Se puede orbitar, recorrer la línea temporal, comparar con objetos IFC e incluso exportar la secuencia MCAP.' },
      { q: '¿Puede representar escaneos semanales?', a: 'Sí. El mismo contrato puede transportar épocas discretas. En un proyecto real hay que publicar fecha, transformación, cobertura y muestreo de cada captura.' },
    ],
    content: [
      { type: 'p', text: 'Una vista 4D aporta valor cuando el tiempo revela una decisión: qué existe, qué debería existir y dónde la geometría observada deja de coincidir con la referencia. Una animación cinematográfica no basta si cada estado no conserva coordenadas y trazabilidad.' },
      { type: 'p', text: 'En la demo aparecen losa, pilares, muros y vigas por fases. Un panel recorre una trayectoria de elevación y al final se activa un clúster rojo desplazado. El escenario es sintético; la reproducción, el buffer GPU acotado y la alineación son la ruta real del producto.' },
      { type: 'h2', text: 'Ejecuta el progreso 4D' },
      {
        type: 'spatial-demo',
        demo: 'construction-lidar-replay',
        title: 'Progreso estructural — IFC + nube temporal',
        description: 'Secuencia interactiva de 20 segundos con unos 41.000 puntos, estructura por fases, panel elevado y desviación deliberada.',
        poster: 'blog/images/construction-progress-ifc-lidar-real-viewer.jpg',
        posterAlt: 'Interfaz real con nube de obra por fases y pilar rojo desplazado respecto a la estructura IFC translúcida',
        launchLabel: 'Iniciar progreso 4D',
        readyLabel: 'Timeline activo — desplázalo para revisar fases',
      },
      { type: 'h2', text: 'Diseñado, observado e inferido no son lo mismo' },
      {
        type: 'table',
        headers: ['Capa', 'Significado', 'No implica'],
        rows: [
          ['IFC', 'Referencia planificada e identidad de elementos', 'Que el elemento esté ejecutado'],
          ['Puntos temporales', 'Retornos espaciales en una fecha', 'Aceptación o cumplimiento automático'],
          ['Color de desviación', 'Comparación con supuestos declarados', 'Precisión topográfica sin evidencia de registro'],
          ['Estado del timeline', 'Posición de reproducción o época', 'Conexión en vivo si no existe una fuente real'],
        ],
      },
      { type: 'related', to: 'ifc-nube-de-puntos-scan-to-bim-navegador', section: 'La escalera de confianza de alineación', why: 'El progreso observado solo vale si escaneo y modelo están alineados: qué hace falta.' },
      { type: 'h2', text: 'Descarga y valida el ejemplo' },
      { type: 'p', text: ['Carga el ', { text: 'IFC4 de progreso estructural', href: '/models/realtime-lidar/IVO-Construction-Progress.ifc' }, ' junto al ', { text: 'PLY representativo de obra', href: '/models/realtime-lidar/construction-progress-snapshot.ply' }, '. El generador y los tests mantienen dimensiones, límites y capacidad reproducibles.'] },
      { type: 'h2', text: 'Cinco condiciones para una comparación real' },
      { type: 'ol', items: ['Conservar el escaneo original y su fecha.', 'Registrar cada época en un marco común con control o trayectoria SLAM validada.', 'Documentar cobertura para no confundir ausencia de puntos con ausencia de obra.', 'Comparar elementos relevantes y publicar tolerancias.', 'Mantener revisión humana antes de aprobar, certificar o pagar.'] },
      { type: 'callout', variant: 'warning', text: 'La distancia visual entre un punto y una superficie IFC solo es tan fiable como la transformación de registro. Un heatmap atractivo no corrige unidades, ejes o control desconocidos.' },
      { type: 'tool', id: 'viewer' },
    ],
  },

  {
    slug: 'inspeccion-tunel-ifc-lidar-movil',
    title: 'Inspección de túnel: IFC + replay LiDAR móvil',
    seoTitle: 'Inspección de túnel IFC + LiDAR móvil en vivo',
    excerpt: 'Mueve un carro de inspección entre servicios densos, visualiza el abanico de escaneo y localiza una zona cambiante del muro.',
    seoDescription: 'Inspección interactiva de túnel técnico con IFC, LiDAR móvil, nube densa, localización de incidencias, MCAP e IFC + PLY descargables.',
    date: '2026-08-27',
    readTimeMin: 8,
    category: 'Gemelos digitales',
    categorySlug: 'digital-twins',
    author: 'IFC Viewer Team',
    lang: 'es',
    translationKey: 'utility-tunnel-ifc-mobile-lidar-inspection',
    heroImage: 'blog/images/utility-tunnel-ifc-lidar-real-viewer.jpg',
    heroAlt: 'Captura real del túnel técnico IFC con servicios densos, carro móvil, abanico cian y retornos rojos localizados en el muro',
    heroImageVariants: [
      { src: 'blog/images/inspeccion-tunel-ifc-lidar-movil-1600x900.jpg', width: 1600, height: 900 },
      { src: 'blog/images/inspeccion-tunel-ifc-lidar-movil-1200x900.jpg', width: 1200, height: 900 },
      { src: 'blog/images/inspeccion-tunel-ifc-lidar-movil-1200x1200.jpg', width: 1200, height: 1200 },
    ],
    keywords: ['inspección túnel gemelo digital', 'LiDAR móvil IFC', 'nube de puntos túnel técnico', 'inspección infraestructura web', 'localizar incidencias LiDAR'],
    faqs: [
      { q: '¿La zona del muro es un diagnóstico automático?', a: 'No. Es un clúster sintético que sirve para demostrar localización y comunicación. Un diagnóstico real requiere sensor calibrado, método definido y revisión experta.' },
      { q: '¿Por qué esta nube es más densa?', a: 'Los corredores lineales contienen servicios repetidos y superficies largas. Aun así la capacidad queda limitada a 51.134 puntos y el replay reutiliza un único buffer.' },
      { q: '¿Puede conectarse a un carro de mobile mapping?', a: 'Sí, si un adaptador edge proporciona frames normalizados, timestamps y una pose calibrada en el sistema del sitio. El navegador debe recibir datos acotados, no todo el ancho de banda bruto.' },
    ],
    content: [
      { type: 'p', text: 'La infraestructura lineal es difícil de explicar con fotos aisladas. Una imagen puede mostrar humedad o deformación, pero no necesariamente qué tramo, cruce de servicios o activo la rodea. Un replay de puntos conserva la geometría; IFC aporta identidad y contexto.' },
      { type: 'p', text: 'La demo combina cerramiento y servicios densos con un carro móvil, un abanico cian y una zona roja en el muro. Todo lo temporal es sintético y está etiquetado. Así se puede demostrar el visor en una feria sin fingir una conexión física.' },
      { type: 'h2', text: 'Inspecciona el túnel técnico' },
      {
        type: 'spatial-demo',
        demo: 'tunnel-lidar-replay',
        title: 'Túnel técnico — IFC + LiDAR móvil',
        description: 'Replay interactivo de 22 segundos con unos 49.000 puntos, carro móvil, abanico LiDAR y zona localizada en el muro.',
        poster: 'blog/images/utility-tunnel-ifc-lidar-real-viewer.jpg',
        posterAlt: 'Interfaz real mostrando el carro LiDAR y el abanico de escaneo dentro del túnel IFC correspondiente',
        launchLabel: 'Iniciar inspección del túnel',
        readyLabel: 'Inspección activa — sigue el carro',
      },
      { type: 'h2', text: 'Tres preguntas que debe responder la escena' },
      { type: 'ol', items: ['¿Dónde está la observación en el sistema del activo?', '¿Qué geometría y objetos IFC le dan contexto?', '¿Qué es evidencia medida, resultado algorítmico o anotación?'] },
      { type: 'p', text: 'Por eso la secuencia no se sustituye por un MP4 renderizado. El vídeo comunica textura y narrativa, pero los puntos permiten cambiar el punto de vista, consultar atributos y comparar con el modelo.' },
      { type: 'related', to: 'ifc-nube-de-puntos-scan-to-bim-navegador', section: 'Rendimiento sin perder trazabilidad', why: 'Cómo mantener fluido en el navegador un escaneo largo y denso.' },
      { type: 'h2', text: 'Descarga la pareja del túnel' },
      { type: 'p', text: ['Utiliza el ', { text: 'modelo IFC4 del túnel técnico', href: '/models/realtime-lidar/IVO-Utility-Tunnel.ifc' }, ' y el ', { text: 'PLY representativo del LiDAR móvil', href: '/models/realtime-lidar/utility-tunnel-snapshot.ply' }, ' para probar alineación y estilos. El movimiento está en la demo o en el MCAP exportado.'] },
      {
        type: 'table',
        headers: ['Navegador', 'Edge', 'Proyecto'],
        rows: [
          ['Validar paquetes, acotar memoria, renderizar e informar estado', 'Sincronizar pose, filtrar, voxelizar y comprimir', 'Definir sistema, control, tolerancias y revisión'],
          ['Mostrar procedencia e incertidumbre', 'Descartar frames corruptos u obsoletos', 'Decidir qué crea una incidencia u orden de trabajo'],
        ],
      },
      { type: 'h2', text: 'Rendimiento en un corredor repetitivo' },
      { type: 'p', text: 'Los servicios estáticos se generan una sola vez. Solo el carro, los anillos, el abanico y la zona del muro se reescriben por frame dentro de una capacidad fija. El usuario puede pausar, buscar o saltar al último frame sin acumular geometría histórica.' },
      { type: 'callout', variant: 'tip', text: 'En un sistema móvil real, envía niveles de detalle listos para visualizar desde el edge. El navegador es el lugar de interacción y comparación, no el destino de cada retorno bruto del láser.' },
      { type: 'tool', id: 'viewer' },
    ],
  },

  {
    slug: 'como-exportar-ifc-desde-revit',
    // Written in this language, not translated: it IS the clean-ifc-export-revit article here.
    translationKey: 'clean-ifc-export-revit',
    title: 'Cómo exportar un IFC limpio desde Revit: la guía definitiva',
    excerpt: 'La configuración de exportación IFC que viene por defecto en Revit genera decenas de avisos evitables. Esta guía muestra los ajustes exactos que eliminan los errores más comunes antes de que el archivo llegue al ECD.',
    seoDescription: 'La exportación IFC que trae Revit por defecto genera decenas de avisos evitables. Los ajustes exactos que eliminan los errores más comunes antes del ECD.',
    date: '2026-06-01',
    readTimeMin: 8,
    category: 'Corregir exportaciones',
    categorySlug: 'export-fixes',
    author: 'IFC Viewer Team',
    lang: 'es',
    featured: true,
    heroImage: 'como-exportar-ifc-desde-revit',
    content: [
      { type: 'p', text: 'Revit lleva exportando IFC desde 2012. El problema no es el soporte — es que la configuración predeterminada está optimizada para la compatibilidad máxima con el mayor número de herramientas receptoras, no para la calidad del modelo. El resultado: archivos que generan decenas de avisos de validación que se podrían haber evitado con cuatro ajustes.' },
      {
        type: 'stat-row',
        stats: [
          { value: 4,   suffix: '', label: 'ajustes clave' },
          { value: 45,  suffix: '', label: 'reglas de validación' },
          { value: 30,  suffix: 's', label: 'para validar un modelo' },
          { value: 0,   suffix: ' MB', label: 'subidos al servidor' },
        ],
      },
      { type: 'h2', text: 'Paso 1: Instalar el exportador IFC de código abierto' },
      { type: 'p', text: 'El exportador IFC integrado en Revit funciona, pero va por detrás del mantenido por la comunidad. El exportador open source (gratuito en el Autodesk App Store) genera GUIDs más fiables, jerarquías espaciales más limpias y soporta IFC4 correctamente. Instálalo antes de cambiar cualquier otra configuración.' },
      { type: 'h2', text: 'Paso 2: Elegir IFC4 Reference View' },
      { type: 'p', text: 'Salvo que el pliego de condiciones exija explícitamente IFC2x3, exporta a IFC4 Reference View. IFC4 es el estándar ISO actual (ISO 16739-1:2018), produce archivos más pequeños gracias a la geometría teselada y resuelve varias ambigüedades estructurales del esquema anterior.' },
      { type: 'h2', text: 'Paso 3: Los cuatro ajustes críticos' },
      { type: 'ul', items: [
        '"Store the IFC GUID in an element parameter after export": activado. Las exportaciones siguientes reutilizan el GlobalId guardado y las referencias BCF siguen apuntando al mismo elemento.',
        '"Colocación en emplazamiento": activa "Coordenadas compartidas". Evita que los elementos se coloquen a 10 km del origen WCS.',
        '"Incluir conexiones de acero": desactivado (a menos que entregues un modelo estructural de acero).',
        '"Dividir muros y pilares por nivel": activado. Garantiza que los muros queden asociados a las plantas correctas.',
      ]},
      { type: 'callout', variant: 'warning', text: 'Nunca exportes directamente al ECD. Una entrega fallida que requiere volver a subir el archivo crea una nueva revisión en el historial del ECD y genera notificaciones a todo el equipo del proyecto. Valida siempre en local primero.' },
      { type: 'h2', text: 'Paso 4: Validar antes de subir' },
      { type: 'p', text: 'Exporta a una carpeta local. Abre el archivo IFC en un validador y comprueba: desfase de coordenadas (las coordenadas compartidas no se han aplicado), exceso de proxies (más del 5% de los elementos son IfcBuildingElementProxy — familias Revit sin mapear) y tipos faltantes.' },
      {
        type: 'ifc-demo',
        modelId: 'duplex-architecture',
        title: 'Valida el modelo Duplex de referencia',
        description: 'Abre el modelo buildingSMART en el visor para ver cómo es un informe de validación limpio. Luego prueba con tu propio archivo de Revit.',
        schema: 'IFC2x3',
        size: '2.4 MB',
      },
      { type: 'tool', id: 'validator' },
      { type: 'h2', text: 'Problemas habituales en archivos IFC exportados desde Revit' },
      { type: 'ul', items: [
        'Exceso de proxies: Las familias Revit sin asignación IFC se exportan como IfcBuildingElementProxy. Revisa la tabla de mapeo IFC y asigna las familias más usadas a sus tipos IFC correctos.',
        'Desfase de coordenadas: Comprueba que el proyecto tiene coordenadas compartidas con el punto de agrimensura antes de exportar.',
        'Property sets faltantes: Los parámetros de Revit se exportan por defecto como Psets personalizados. Revisa el mapeo de Psets para incluir los estándar (Pset_WallCommon, etc.).',
      ]},
      { type: 'related', to: 'errores-ifc-mas-comunes', why: 'Los errores que más aparecen al validar una exportación, y cómo corregir cada uno.' },
    ],
  },

  {
    slug: 'health-score-ifc-que-es',
    // Written in this language, not translated: it IS the ifc-health-score-explained article here.
    translationKey: 'ifc-health-score-explained',
    title: 'Health Score en IFC: el número que necesita tu proyecto BIM',
    excerpt: 'Un Health Score de 0 a 100 resume la calidad estructural y de datos de un modelo IFC en un solo número. Te explicamos cómo se calcula, qué significa cada umbral y por qué debería estar en el PEB de todos tus proyectos.',
    seoDescription: 'Un Health Score de 0 a 100 resume la calidad de un modelo IFC en un número. Cómo se calcula, qué significa cada umbral y por qué debe estar en el PEB.',
    date: '2026-05-22',
    readTimeMin: 6,
    category: 'Validación',
    categorySlug: 'validation',
    author: 'IFC Viewer Team',
    lang: 'es',
    content: [
      { type: 'p', text: 'En todos los proyectos BIM en los que he trabajado, el Plan de Ejecución BIM menciona "entrega de un IFC de calidad". En ninguno se ha definido con precisión qué significa eso. La validación ocurre de forma manual, inconsistente, o directamente no ocurre — hasta que el modelo federado produce absurdos y alguien empieza a investigar.' },
      { type: 'p', text: 'Un Health Score cambia eso. Es un número de 0 a 100 calculado automáticamente contra 45 reglas de validación. Siempre el mismo número, en cualquier máquina, en cualquier versión del modelo. Debería estar en el PEB como requisito de entrega.' },
      { type: 'pull-quote', text: 'Un Health Score convierte un requisito de calidad vago en un criterio de entrega medible y exigible contractualmente.', cite: 'IFC Viewer Blog' },
      productFilm('film-repair', 'es'),
      { type: 'h2', text: 'Cómo se calcula' },
      { type: 'p', text: 'La puntuación parte de 100. Cada problema de validación resta puntos usando un modelo de penalización logarítmica: el error número 1.000 de GUIDs duplicados resta muchos menos que el número 10, porque la degradación de calidad no es lineal. Un modelo fundamentalmente roto colapsa cerca de cero; uno con inconsistencias menores de nomenclatura se mantiene por encima de 85.' },
      {
        type: 'health-score',
        items: [
          { score: 34, label: 'Entrega rechazada' },
          { score: 71, label: 'Revisión interna' },
          { score: 84, label: 'Listo para el ECD' },
          { score: 94, label: 'Calidad excelente' },
        ],
      },
      { type: 'tool', id: 'validator' },
      { type: 'h2', text: 'Qué significa cada umbral' },
      {
        type: 'feature-grid',
        items: [
          { icon: '🔴', title: '0–59: Crítico', body: 'Problemas estructurales que romperán las herramientas de aguas abajo. IfcProject faltante, elementos huérfanos, referencias circulares. No entregar.' },
          { icon: '🟡', title: '60–79: Necesita trabajo', body: 'Problemas de calidad de datos significativos. Aceptable para revisión interna; no aceptable para el ECD ni para sesiones de coordinación multidisciplinar.' },
          { icon: '🟢', title: '80–89: Listo para entrega', body: 'Problemas menores que no afectan la validez estructural. Válido para entrega estándar al ECD y coordinación de diseño.' },
          { icon: '✅', title: '90–100: Excelencia', body: 'Modelo limpio. Válido para entregas LOD 300+, documentación ISO 19650 y fase de licitación/construcción.' },
        ],
      },
      { type: 'callout', variant: 'info', text: 'Añade un umbral mínimo de Health Score al PEB de tu proyecto. Una cláusula del tipo "Las entregas IFC deben alcanzar un Health Score ≥ 80 antes de la subida al ECD" no cuesta nada escribirla y evita semanas de retrasos de coordinación.' },
      { type: 'related', to: 'como-exportar-ifc-desde-revit', section: 'Paso 4: Validar antes de subir', why: 'Dónde encaja la comprobación dentro del flujo de exportación desde Revit.' },
      { type: 'h2', text: 'Puntuación vs. número de problemas: la diferencia clave' },
      { type: 'p', text: 'Un modelo con 800 problemas puede tener una puntuación de 81. Uno con 12 puede tener 34. La diferencia está en la severidad. Ochocientos avisos de nombres vacíos (nivel informativo, penalización mínima) frente a doce errores de IfcProject faltante + agregaciones rotas + referencias espaciales circulares (errores de esquema, peso 3×). Optimiza la puntuación, no el recuento de problemas.' },
    ],
  },

  {
    slug: 'errores-ifc-mas-comunes',
    // Written in this language, not translated: it IS the common-ifc-validation-errors article here.
    translationKey: 'common-ifc-validation-errors',
    title: 'Los 7 errores IFC más comunes (y cómo corregirlos antes de la entrega)',
    excerpt: 'GUIDs duplicados, elementos huérfanos y jerarquías espaciales rotas pueden hacer que el ECD rechace tu entrega IFC. Aquí tienes cómo detectar y corregir cada error antes de que el modelo llegue al coordinador.',
    seoTitle: 'Los 7 errores IFC más comunes y cómo corregirlos',
    seoDescription: 'GUIDs duplicados, elementos huérfanos y jerarquías rotas pueden hacer que el ECD rechace tu entrega IFC. Cómo detectar y corregir cada error a tiempo.',
    date: '2026-05-12',
    readTimeMin: 7,
    category: 'Validación',
    categorySlug: 'validation',
    author: 'IFC Viewer Team',
    lang: 'es',
    content: [
      { type: 'p', text: 'Todo coordinador BIM lo ha vivido: exportas un archivo IFC, lo subes al Entorno Común de Datos y el sistema lo rechaza por errores estructurales que no sabías que existían. Estos siete errores son los primeros que conviene revisar, porque todos se pueden encontrar y corregir antes de la entrega.' },
      { type: 'h2', text: '1. GlobalIds duplicados (GUIDs duplicados)' },
      { type: 'p', text: 'El GlobalId es la identidad permanente de un elemento IFC. Sobrevive a fusiones de modelos, actualizaciones de versión y migraciones de software. Cuando dos elementos comparten el mismo GUID, todas las herramientas que dependen de referencias estables (flujos BCF, seguimiento de links en Revit, versionado en el ECD) fallan silenciosamente.' },
      { type: 'callout', variant: 'tip', text: 'En Revit: Archivo → Exportar → IFC → Modificar configuración → Avanzado → activa "Store the IFC GUID in an element parameter after export". El GlobalId queda guardado en el elemento y las exportaciones siguientes lo reutilizan.' },
      { type: 'tool', id: 'fix-guides' },
      { type: 'h2', text: '2. Elementos huérfanos' },
      { type: 'p', text: 'Un elemento huérfano es un elemento físico sin contenedor espacial en la jerarquía IFC: existe en el archivo pero no aparece en Proyecto → Emplazamiento → Edificio → Planta. La mayoría de los visualizadores ignoran los huérfanos por completo — son invisibles en el modelo de coordinación.' },
      { type: 'h2', text: '3. Contenedor incorrecto' },
      { type: 'p', text: 'El elemento tiene contenedor, pero es el incorrecto: está situado directamente dentro de IfcSite en lugar de una planta. El esquema lo permite, y es correcto para tuberías, urbanización o un muro de jardín. Los muros o pilares del edificio dentro de IfcSite confundirán a todas las herramientas de aguas abajo.' },
      { type: 'h2', text: '4. Agregaciones rotas' },
      { type: 'p', text: 'IfcRelAggregates es la relación que construye el árbol espacial. Una agregación rota significa que una de estas relaciones apunta a una entidad inexistente — normalmente porque la entidad fue eliminada después de que se escribiera la relación, o durante una fusión de modelos mal ejecutada.' },
      { type: 'h2', text: '5. Violaciones de jerarquía espacial' },
      { type: 'p', text: 'IFC exige un orden estricto: IfcProject → IfcSite → IfcBuilding → IfcBuildingStorey → elementos físicos. Cuando este orden se rompe — un Edificio directamente bajo Proyecto sin Emplazamiento, o elementos en IfcBuilding sin pasar por una planta — muchas herramientas no construyen el árbol correctamente.' },
      { type: 'h2', text: '6. IfcProject faltante' },
      { type: 'p', text: 'Todos los archivos IFC válidos deben contener exactamente un IfcProject. Algunos flujos de exportación de sub-modelos lo omiten. El resultado es un archivo que parsea sin errores pero no tiene raíz espacial.' },
      { type: 'h2', text: '7. Nombres de elemento vacíos' },
      { type: 'p', text: 'Los elementos con Name = "" o nulo no son una violación de esquema, pero rompen casi todos los flujos de trabajo de aguas abajo: los comentarios BCF no pueden referenciarlos con claridad, las tablas de mediciones muestran filas en blanco, y los informes de colisiones se vuelven ilegibles.' },
      {
        type: 'ifc-demo',
        modelId: 'duplex-architecture',
        title: 'Valida un modelo real ahora',
        description: 'Abre el modelo Duplex buildingSMART para ver cómo es un informe de validación limpio. Después prueba con tu propio archivo IFC.',
        schema: 'IFC2x3',
        size: '2.4 MB',
      },
      { type: 'h2', text: 'Lista de comprobación pre-entrega' },
      { type: 'ol', items: [
        'Ejecuta la validación antes de cada subida al ECD — no después.',
        'Objetivo: Health Score ≥ 80 para entregas de coordinación.',
        'Cero GUIDs duplicados — innegociable para flujos de trabajo BCF.',
        'Todos los elementos físicos dentro de una planta, no directamente en Emplazamiento o Edificio.',
        'Un único IfcProject en la raíz — siempre.',
        'Da nombre a todos los elementos, aunque sea genérico ("Muro-001" es mejor que vacío).',
      ]},
      { type: 'related', to: 'health-score-ifc-que-es', section: 'Puntuación vs. número de problemas: la diferencia clave', why: 'Por qué la puntuación dice más que el número de errores.' },
    ],
  },

  {
    slug: 'ifc-vs-rvt-que-entregar',
    // Written in this language, not translated: it IS the ifc-vs-rvt-vs-nwd article here.
    translationKey: 'ifc-vs-rvt-vs-nwd',
    title: 'IFC vs RVT: ¿qué formato BIM debes entregar en tus proyectos?',
    excerpt: 'El estructurista entrega RVT. El instalador usa NWD. El cliente pide IFC. El jefe de proyecto pide DWG. Aquí tienes cómo navegar el laberinto de formatos y por qué el BIM abierto importa de verdad para la entrega.',
    seoTitle: 'IFC vs RVT: qué formato BIM debes entregar',
    seoDescription: 'El estructurista entrega RVT, el instalador NWD, el cliente pide IFC y el jefe de proyecto DWG. Cómo navegar el laberinto y por qué importa el BIM abierto.',
    date: '2026-05-02',
    readTimeMin: 7,
    category: 'Herramientas y comparativas',
    categorySlug: 'tools',
    author: 'IFC Viewer Team',
    lang: 'es',
    content: [
      { type: 'p', text: 'Los proyectos BIM generan modelos en una docena de formatos. La mayoría son propietarios. La mayoría requieren licencias costosas para abrirse. Cuando el cliente necesita inspeccionar el modelo, hacer mediciones o entregarlo al facility manager para los próximos 30 años, ninguna de esas licencias estará disponible.' },
      { type: 'p', text: 'Ese es el argumento práctico para IFC. No es ideología — es logística.' },
      { type: 'h2', text: 'Los cuatro formatos que encontrarás en obra' },
      {
        type: 'feature-grid',
        items: [
          { icon: '📦', title: 'IFC (.ifc)', body: 'ISO 16739-1. Abierto, neutral, basado en esquema. Todas las herramientas BIM certificadas pueden exportarlo. El único formato que el cliente podrá abrir en 2045.' },
          { icon: '🔒', title: 'RVT (.rvt)', body: 'Nativo de Autodesk Revit. Datos paramétricos ricos y bibliotecas de familias. Requiere Revit para abrirse — y la versión correcta de Revit. No compatible hacia adelante.' },
          { icon: '🔗', title: 'NWD / NWF (.nwd)', body: 'Navisworks. Formato solo de coordinación: agrega geometría para detección de colisiones y Timeliner. Solo lectura; no hay forma de devolver cambios al modelo fuente.' },
          { icon: '📐', title: 'DWG (.dwg)', body: 'AutoCAD / Autodesk. Planos 2D y algo de geometría 3D. No es un formato BIM — sin datos semánticos, sin jerarquía espacial, sin property sets.' },
        ],
      },
      {
        type: 'comparison',
        left: {
          label: 'IFC — BIM Abierto',
          color: 'accent',
          items: [
            'Legible por cualquier herramienta BIM certificada',
            'Activo permanente — sin dependencia de proveedor',
            'Incluye property sets completos y jerarquía espacial',
            'Compatible con flujos de trabajo de coordinación BCF',
            'Validable contra reglas de esquema',
            'ISO 16739-1 normalizado internacionalmente',
            'Requerido para entregas de cumplimiento ISO 19650',
          ],
        },
        right: {
          label: 'RVT / NWD — Propietario',
          color: 'muted',
          items: [
            'Requiere software del proveedor para abrirse',
            'Los cambios de formato rompen la compatibilidad',
            'Datos paramétricos más ricos en la herramienta nativa',
            'Más rápido para el flujo de diseño interno',
            'Detección de colisiones NWD más precisa que IFC',
            'Sin esquema acordado universalmente para validación',
            'Difícil de entregar a FM sin licencia',
          ],
        },
      },
      { type: 'callout', variant: 'info', text: 'La respuesta a "¿IFC o RVT para la entrega?" es casi siempre IFC. La pregunta real es: "¿Qué esquema IFC?" — IFC4 para proyectos nuevos, IFC2x3 solo si el ECD o la herramienta receptora lo exige explícitamente.' },
      { type: 'tool', id: 'viewer' },
      { type: 'h2', text: 'Cuándo usar cada formato' },
      { type: 'h3', text: 'Usa IFC para:' },
      { type: 'ul', items: [
        'Todas las entregas formales al ECD e intercambios de información entre organizaciones.',
        'Paquetes de entrega a clientes, facility managers y propietarios de activos.',
        'Cualquier entrega gobernada por ISO 19650 o el EIR del proyecto.',
        'Coordinación multidisciplinar donde los participantes usan herramientas de autor distintas.',
      ]},
      { type: 'h3', text: 'Usa RVT para:' },
      { type: 'ul', items: [
        'Trabajo de diseño interno dentro de un equipo completamente Revit.',
        'Intercambios con consultores que también usan Revit y la misma versión.',
        'Exploración de diseño paramétrico donde el round-tripping IFC destruiría las relaciones de familia.',
      ]},
      {
        type: 'ifc-demo',
        modelId: 'ifc4-revit-arc',
        title: 'Modelo de oficina IFC4 desde Revit',
        description: 'Abre este modelo real de Revit exportado como IFC4 para ver cómo se ve la validación en un archivo de tamaño real (14 MB, arquitectura completa).',
        schema: 'IFC4',
        size: '14 MB',
      },
      { type: 'related', to: 'como-exportar-ifc-desde-revit', section: 'Paso 2: Elegir IFC4 Reference View', why: 'Qué versión de IFC elegir al exportar, y por qué.' },
    ],
  },

  {
    slug: 'ifc-nube-de-puntos-scan-to-bim-navegador',
    translationKey: 'ifc-point-cloud-scan-to-bim',
    title: 'Visor IFC + nube de puntos: caso Scan-to-BIM real y demo web',
    excerpt: 'Observa la alineación TLS–IFC real de CRAS, compara secciones y abre una demo interactiva IFC + LAS sin subir el modelo a ningún servidor.',
    date: '2026-08-21',
    dateModified: '2026-08-21',
    readTimeMin: 11,
    category: 'Gemelos digitales',
    categorySlug: 'digital-twins',
    author: 'IFC Viewer Team',
    lang: 'es',
    heroImage: 'blog/images/ifc-nube-de-puntos-scan-to-bim-navegador-1600x900.jpg',
    heroAlt: 'Escaneo láser real del edificio CRAS Labs en azul, alineado con su modelo IFC',
    heroImageVariants: [
      { src: 'blog/images/ifc-nube-de-puntos-scan-to-bim-navegador-1600x900.jpg', width: 1600, height: 900 },
      { src: 'blog/images/ifc-nube-de-puntos-scan-to-bim-navegador-1200x900.jpg', width: 1200, height: 900 },
      { src: 'blog/images/ifc-nube-de-puntos-scan-to-bim-navegador-1200x1200.jpg', width: 1200, height: 1200 },
    ],
    keywords: ['IFC nube de puntos', 'Scan to BIM navegador', 'visor LAS IFC', 'LiDAR BIM web', 'comparar nube de puntos IFC'],
    faqs: [
      { q: '¿Se pueden visualizar IFC y LAS juntos en el navegador?', a: 'Sí. WebGL permite renderizar la geometría IFC y formatos de nube como LAS, LAZ, COPC, PLY, PCD o XYZ en una misma escena. La dificultad real es justificar unidades, ejes y transformación.' },
      { q: '¿Hacer coincidir las cajas envolventes demuestra la alineación?', a: 'No. Sirve como colocación inicial, pero una alineación fiable necesita un CRS compartido o una transformación documentada y verificada con control o superficies del modelo.' },
      { q: '¿La demo interactiva procede de un levantamiento real?', a: 'La demo usa una nube sintética georreferenciada de Poblenou para que la carga sea rápida y repetible. Las capturas del artículo también muestran el conjunto real CRAS Labs y citan su procedencia.' },
    ],
    content: [
      { type: 'p', text: 'Dibujar IFC y puntos en una misma escena es sencillo comparado con demostrar que ocupan el mismo sistema de referencia. Un visor Scan-to-BIM útil debe conservar las unidades de origen, resolver el eje vertical, documentar el CRS o la transformación manual y limitar los puntos residentes sin ocultar que se ha aplicado muestreo.' },
      { type: 'p', text: 'Este artículo separa la demostración visual de la evidencia métrica. El ejemplo en vivo utiliza un conjunto sintético ligero; las imágenes de validación proceden de un escaneado láser terrestre real.' },
      productFilm('film-scan', 'es'),
      { type: 'h2', text: 'Prueba IFC + nube de puntos en vivo' },
      {
        type: 'spatial-demo',
        demo: 'poblenou-scan-ifc',
        title: 'Pabellón Poblenou — superposición IFC + LAS',
        description: 'Ejemplo interactivo con un pabellón IFC4 y una nube sintética de 150.000 puntos que comparten ETRS89 / UTM 31N.',
        poster: 'blog/images/ifc-nube-de-puntos-scan-to-bim-navegador-800x450.jpg',
        posterAlt: 'Nube TLS real de CRAS alineada con su IFC, utilizada como vista previa del flujo interactivo',
        launchLabel: 'Cargar IFC + nube de puntos',
        readyLabel: 'IFC y LAS listos — arrastra para orbitar',
      },
      { type: 'h2', text: 'La escalera de confianza de alineación' },
      { type: 'p', text: ['IFC puede declarar una referencia proyectada mediante IfcMapConversion. Una nube puede contener un EPSG, coordenadas locales de levantamiento o ninguna referencia. La ', { text: 'definición oficial de buildingSMART para IfcMapConversion', href: 'https://standards.buildingsmart.org/IFC/RELEASE/IFC4_3/HTML/lexical/IfcMapConversion.htm' }, ' describe la operación del lado IFC.'] },
      {
        type: 'table',
        headers: ['Nivel', 'Evidencia', 'Mensaje correcto'],
        rows: [
          ['Exacto', 'CRS común declarado y map conversion válida', 'Alineado mediante referencia compartida'],
          ['Inferido', 'Unidades, ejes y límites compatibles', 'Colocación probable; verificar con control'],
          ['Manual', 'Traslación, rotación y escala del usuario', 'Colocado manualmente; no es control topográfico'],
        ],
      },
      {
        type: 'image',
        src: 'blog/images/scan-to-bim-ifc-point-cloud-alignment.jpg',
        alt: 'Perspectiva de la nube de puntos CRAS Labs alineada con muros, puertas y ventanas IFC translúcidos',
        caption: 'Alineación Scan-vs-BIM real: muestra TLS de CRAS Labs sobre el IFC sin modificar.',
        width: 1200,
        height: 800,
        credit: 'Abreu et al. · CRAS Labs @ FEUP',
        license: 'https://creativecommons.org/licenses/by/4.0/',
      },
      { type: 'related', to: 'progreso-obra-4d-ifc-nube-puntos-temporal', section: 'Diseñado, observado e inferido no son lo mismo', why: 'Diseñado, observado e inferido: por qué separarlos al seguir una obra.' },
      { type: 'h2', text: 'Rendimiento sin perder trazabilidad' },
      { type: 'p', text: 'El tamaño del archivo y el tamaño residente en GPU no son el mismo dato. El visor inspecciona cabeceras antes de reservar, aplica presupuesto, decodifica en workers y reutiliza buffers para RGB, intensidad, clasificación y desviación. En COPC o contenido teselado, la cámara solicita solo los nodos visibles.' },
      { type: 'p', text: ['OGC define 3D Tiles como una jerarquía para transmitir contenido geoespacial masivo, incluyendo BIM/CAD y nubes de puntos. Consulta la ', { text: 'descripción oficial de OGC 3D Tiles', href: 'https://www.ogc.org/standards/3dtiles/' }, '.'] },
      {
        type: 'image',
        src: 'blog/images/ifc-point-cloud-section-comparison.jpg',
        alt: 'Sección transversal de un IFC y su nube registrada para comparar superficies de muro y techo',
        caption: 'La sección revela desplazamientos que una perspectiva atractiva puede ocultar.',
        width: 1200,
        height: 800,
        credit: 'Abreu et al. · CRAS Labs @ FEUP',
        license: 'https://creativecommons.org/licenses/by/4.0/',
      },
      { type: 'tool', id: 'viewer' },
      { type: 'h2', text: 'Guion corto para una feria' },
      { type: 'ol', items: ['Muestra primero el IFC diseñado.', 'Revela la nube y explica el nivel de confianza.', 'Pasa a sección o mapa de desviación.', 'Inspecciona un punto y enseña coordenadas, clase e intensidad.', 'Reinicia la demo local para demostrar que no depende del Wi-Fi.'] },
      { type: 'callout', variant: 'warning', text: 'Una nube que se solapa visualmente con IFC no es automáticamente precisa. Exactitud del instrumento, registro, muestreo, tolerancia BIM y error residual son cantidades diferentes.' },
      { type: 'p', text: ['Continúa con ', { text: 'LiDAR temporal y replay MCAP', to: 'lidar-tiempo-real-web-gemelo-digital-mcap' }, ' o con ', { text: 'vídeo IFC colocado sobre terreno 3D', to: 'ifc-video-terreno-3d-seguimiento-obra' }, '.'] },
      { type: 'p', text: ['Para abrir tu propio escaneo en el navegador, mira el ', { text: 'visor LAS y LAZ', href: 'https://www.ifcvieweronline.eu/es/visor-las-laz/' }, ' o el ', { text: 'visor E57', href: 'https://www.ifcvieweronline.eu/es/visor-e57/' }, '.'] },
    ],
  },

  {
    slug: 'lidar-tiempo-real-web-gemelo-digital-mcap',
    translationKey: 'real-time-lidar-web-mcap',
    title: 'LiDAR en tiempo real + IFC: demo web con replay MCAP',
    excerpt: 'Abre la interfaz real de replay y entiende los frames binarios, buffers acotados y telemetría de un flujo IFC + LiDAR claramente marcado como simulado.',
    date: '2026-08-21',
    dateModified: '2026-08-21',
    readTimeMin: 12,
    category: 'Gemelos digitales',
    categorySlug: 'digital-twins',
    author: 'IFC Viewer Team',
    lang: 'es',
    heroImage: 'blog/images/ifc-lidar-temporal-replay-real-viewer.jpg',
    heroAlt: 'Interfaz real de IFC Viewer Online mostrando el replay LiDAR temporal simulado y alineado con el IFC del pabellón',
    heroImageVariants: [
      { src: 'blog/images/lidar-tiempo-real-web-gemelo-digital-mcap-1600x900.jpg', width: 1600, height: 900 },
      { src: 'blog/images/lidar-tiempo-real-web-gemelo-digital-mcap-1200x900.jpg', width: 1200, height: 900 },
      { src: 'blog/images/lidar-tiempo-real-web-gemelo-digital-mcap-1200x1200.jpg', width: 1200, height: 1200 },
    ],
    keywords: ['LiDAR tiempo real web', 'nube de puntos temporal', 'MCAP nube de puntos', 'gemelo digital IFC', 'streaming LiDAR navegador'],
    faqs: [
      { q: '¿La demo está conectada a un sensor físico?', a: 'No. Es una fuente determinista y claramente etiquetada como simulada. Valida reproducción, parser binario, actualización GPU y fallos sin afirmar una conexión real.' },
      { q: '¿Por qué se conservan solo dos o tres frames?', a: 'En una vista viva un frame reciente vale más que uno antiguo. Un buffer acotado evita que una cola transforme la latencia de red en un retraso creciente.' },
      { q: '¿El MCAP de la demo es ROS PointCloud2?', a: 'No. MCAP admite serializaciones arbitrarias. La demo usa un contrato binario propio; ROS PointCloud2 y Foxglove PointCloud necesitan adaptadores explícitos.' },
    ],
    content: [
      { type: 'p', text: 'Un vídeo de una nube y un stream de puntos no son equivalentes. El stream conserva XYZ, atributos, pose y tiempo para inspección y comparación con IFC, pero exige controlar memoria, retraso, corrupción y reordenamiento.' },
      {
        type: 'image',
        src: 'blog/images/real-time-lidar-web-pipeline.svg',
        localized: true,
        alt: 'Pipeline LiDAR web en cinco etapas desde el sensor y filtrado edge hasta transporte binario, buffer de dos o tres frames y superposición con IFC',
        caption: 'El edge normaliza y filtra; el navegador valida y conserva únicamente frames acotados.',
        width: 1600,
        height: 900,
        credit: 'IFC Viewer Online',
      },
      { type: 'h2', text: 'Prueba el replay temporal IFC + LiDAR' },
      {
        type: 'spatial-demo',
        demo: 'pavilion-lidar-replay',
        title: 'Pabellón de operaciones — LiDAR temporal simulado',
        description: 'Escaneo simulado de 16 segundos a 12 FPS alineado con un IFC4. Demuestra el pipeline; no representa un sensor físico.',
        poster: 'blog/images/ifc-lidar-temporal-replay-real-viewer.jpg',
        posterAlt: 'Interfaz real de IFC Viewer Online mostrando el replay LiDAR temporal simulado y alineado con el IFC del pabellón',
        launchLabel: 'Iniciar replay LiDAR simulado',
        readyLabel: 'LiDAR simulado en reproducción — arrastra para orbitar',
      },
      {
        type: 'image',
        src: 'blog/images/ifc-lidar-temporal-replay-real-viewer.jpg',
        localized: true,
        alt: 'IFC Viewer Online mostrando un escaneo LiDAR temporal simulado sobre el IFC del pabellón con telemetría de replay y alineación',
        caption: 'Captura real del producto: la fuente temporal es simulada y determinista; parser, buffer, actualización GPU y alineación IFC funcionan en el visor real.',
        width: 1600,
        height: 982,
        credit: 'IFC Viewer Online · captura real de la aplicación',
      },
      { type: 'h2', text: 'Contrato mínimo del frame' },
      {
        type: 'table',
        headers: ['Campo', 'Función', 'Problema detectado'],
        rows: [
          ['sequence', 'Identidad monotónica', 'Pérdida, duplicado o reorder'],
          ['timestampNs', 'Referencia temporal común', 'Desfase con vídeo o pose'],
          ['origin + bounds', 'Precisión local y culling', 'Jitter o reserva absurda'],
          ['pointCount + stride', 'Presupuesto del payload', 'Paquete truncado o malicioso'],
          ['flags', 'Semántica explícita', 'RGB, intensidad o clase inventados'],
          ['CRC32', 'Integridad', 'Corrupción'],
        ],
      },
      { type: 'tool', id: 'viewer' },
      { type: 'h2', text: 'Backpressure: gana el frame válido más nuevo' },
      { type: 'p', text: 'Si llegan frames cada 80 ms y decodificar tarda 120 ms, una cola normal crece indefinidamente. El visor termina mostrando el pasado aunque la conexión siga activa. El enfoque vivo conserva dos o tres slots reutilizables, descarta trabajo obsoleto y muestra edad, pérdidas, inválidos y reconexiones.' },
      { type: 'h2', text: 'MCAP para grabar antes de conectar hardware' },
      { type: 'p', text: ['MCAP es un contenedor modular para mensajes pub/sub con timestamp y serialización arbitraria. Sus chunks e índices permiten buscar por tiempo y topic; consulta la ', { text: 'especificación oficial de MCAP', href: 'https://mcap.dev/spec' }, '.'] },
      { type: 'p', text: ['Compatibilidad de contenedor no significa compatibilidad de mensaje. ', { text: 'ROS sensor_msgs/PointCloud2', href: 'https://github.com/ros2/common_interfaces/blob/rolling/sensor_msgs/msg/PointCloud2.msg' }, ' y ', { text: 'Foxglove PointCloud', href: 'https://docs.foxglove.dev/docs/sdk/schemas/point-cloud' }, ' requieren adaptadores definidos.'] },
      { type: 'callout', variant: 'info', text: 'Para llamarlo LIVE todavía hacen falta gateway real, sensor identificado, calibración y pose, además de medir la latencia completa desde captura hasta pantalla.' },
      { type: 'p', text: ['Para contexto estático vuelve al ', { text: 'flujo Scan-to-BIM con IFC y nube', to: 'ifc-nube-de-puntos-scan-to-bim-navegador' }, '. Para recursos comprimidos en píxeles, consulta ', { text: 'IFC + vídeo sobre terreno 3D', to: 'ifc-video-terreno-3d-seguimiento-obra' }, '.'] },
      { type: 'related', to: 'gemelo-digital-almacen-ifc-lidar-movimiento', section: 'Movimiento sin crear geometría cada frame', why: 'El mismo contrato de frames aplicado a un almacén en movimiento.' },
    ],
  },

  {
    slug: 'ifc-video-terreno-3d-seguimiento-obra',
    translationKey: 'ifc-video-3d-terrain',
    title: 'IFC + vídeo sobre terreno 3D: demo de seguimiento de obra',
    excerpt: 'Mira el visor real colocando vídeo como pantalla, terreno o billboard junto al IFC y prueba posición métrica, tamaño y opacidad en la demo web.',
    date: '2026-08-21',
    dateModified: '2026-08-21',
    readTimeMin: 10,
    category: 'Gemelos digitales',
    categorySlug: 'digital-twins',
    author: 'IFC Viewer Team',
    lang: 'es',
    heroImage: 'blog/images/ifc-video-3d-placement-controls-real-viewer.jpg',
    heroAlt: 'Interfaz real de IFC Viewer Online con el pabellón, el billboard de vídeo y controles métricos de posición, tamaño y opacidad',
    heroImageVariants: [
      { src: 'blog/images/ifc-video-terreno-3d-seguimiento-obra-1600x900.jpg', width: 1600, height: 900 },
      { src: 'blog/images/ifc-video-terreno-3d-seguimiento-obra-1200x900.jpg', width: 1200, height: 900 },
      { src: 'blog/images/ifc-video-terreno-3d-seguimiento-obra-1200x1200.jpg', width: 1200, height: 1200 },
    ],
    keywords: ['IFC vídeo 3D', 'seguimiento obra gemelo digital', 'vídeo terreno 3D', 'visor BIM vídeo', 'demo IFC feria'],
    videos: [{
      name: 'Demostración IFC + vídeo 3D del pabellón de operaciones',
      description: 'Loop sintético de ocho segundos creado para el IFC4 correspondiente y utilizado como textura de vídeo 3D.',
      thumbnailUrl: 'blog/images/ifc-video-terrain-operations-pavilion-poster.jpg',
      contentUrl: 'models/video-demo/operations-pavilion-progress.mp4',
      uploadDate: '2026-08-20',
      duration: 'PT8S',
    }],
    faqs: [
      { q: '¿Se puede colocar un MP4 dentro de una escena IFC?', a: 'Sí. Un HTMLVideoElement alimenta una VideoTexture aplicada a un plano de la misma escena Three.js. El sistema debe gestionar y liberar vídeo, textura, material y geometría.' },
      { q: '¿Qué modo funciona mejor en una feria?', a: 'El billboard orientado a cámara es el inicio más robusto porque permanece visible al mover la escena. El modo terreno comunica mejor la posición, pero exige controlar opacidad y superficie.' },
      { q: '¿El vídeo del pabellón es una obra real?', a: 'No. Es un loop sintético de ocho segundos, etiquetado como tal y creado para que la demostración offline sea reproducible.' },
    ],
    content: [
      { type: 'p', text: 'El vídeo explica tiempo; IFC explica espacio. Al situarlos en el mismo marco 3D, una persona puede señalar el elemento diseñado, el contexto del terreno y la evidencia visual sin cambiar de aplicación.' },
      { type: 'h2', text: 'Reproduce el clip offline' },
      {
        type: 'video',
        src: 'models/video-demo/operations-pavilion-progress.mp4',
        poster: 'blog/images/ifc-video-terrain-operations-pavilion-poster.jpg',
        title: 'Loop de progreso del pabellón de operaciones',
        description: 'Clip sintético de ocho segundos emparejado con el IFC4 incluido.',
        caption: 'Medio sintético creado para este repositorio; no representa una obra real.',
        width: 960,
        height: 540,
      },
      { type: 'h2', text: 'Prueba IFC + vídeo 3D en vivo' },
      {
        type: 'spatial-demo',
        demo: 'pavilion-video-terrain',
        title: 'Pabellón de operaciones — IFC + textura de vídeo',
        description: 'Ejemplo WebGL con un IFC4 incluido y su loop sintético colocado como recurso 3D orientado a cámara.',
        poster: 'blog/images/ifc-video-3d-placement-controls-real-viewer.jpg',
        posterAlt: 'Interfaz real de IFC Viewer Online con el pabellón, el billboard de vídeo y controles métricos de posición, tamaño y opacidad',
        launchLabel: 'Cargar IFC + vídeo 3D',
        readyLabel: 'IFC y vídeo listos — arrastra para orbitar',
      },
      {
        type: 'image',
        src: 'blog/images/ifc-video-3d-placement-controls-real-viewer.jpg',
        localized: true,
        alt: 'IFC Viewer Online mostrando el pabellón de operaciones, un billboard de vídeo y controles de pantalla, terreno, posición, anchura y opacidad',
        caption: 'Captura real del producto: el IFC y el MP4 incluidos están cargados juntos y la superficie de vídeo se puede colocar, escalar y transparentar.',
        width: 1600,
        height: 1000,
        credit: 'IFC Viewer Online · captura real de la aplicación',
      },
      { type: 'h2', text: 'Pantalla, terreno o billboard' },
      {
        type: 'image',
        src: 'blog/images/ifc-video-terrain-placement-modes.svg',
        localized: true,
        alt: 'Comparación de vídeo colocado como pantalla vertical, proyección sobre terreno y billboard orientado a cámara junto a un pabellón IFC',
        caption: 'Cada modo responde a una pregunta distinta; no son efectos intercambiables.',
        width: 1600,
        height: 900,
        credit: 'IFC Viewer Online',
      },
      {
        type: 'table',
        headers: ['Modo', 'Uso principal', 'Riesgo'],
        rows: [
          ['Pantalla', 'Cámara de inspección, fachada o equipo', 'Parece desconectada si la posición es arbitraria'],
          ['Terreno', 'Área de avance, dron o excavación', 'Z-fighting o falsa precisión'],
          ['Billboard', 'Feria, visita guiada y narrativa rápida', 'Menor autoridad espacial porque sigue a la cámara'],
        ],
      },
      { type: 'related', to: 'ver-ifc-mapa-3d-online', section: 'Qué aporta el mapa 3D a un visor IFC', why: 'Terreno y contexto de mapa para el mismo tipo de modelo, con datos abiertos reales.' },
      { type: 'h2', text: 'Opacidad y colocación métrica' },
      { type: 'p', text: 'La opacidad permite ver geometría diseñada bajo los píxeles grabados, pero valores extremos ocultan una de las dos evidencias. Un vídeo de suelo también necesita anchura en metros, XYZ local, yaw y un pequeño offset de superficie. El snap automático ayuda, pero no equivale a una transformación topográfica.' },
      {
        type: 'image',
        src: 'blog/images/ifc-video-terrain-operations-pavilion-poster.jpg',
        alt: 'Pabellón IFC con un fotograma cálido de progreso preparado como textura de vídeo 3D',
        caption: 'El poster estable se comparte entre el reproductor, los metadatos sociales y el marcado de vídeo.',
        width: 960,
        height: 540,
        credit: 'IFC Viewer Online · activo sintético Blender/Bonsai',
      },
      { type: 'h2', text: 'Reglas de rendimiento' },
      { type: 'ul', items: ['Crear el decoder y la VideoTexture solo tras interacción o entrada en viewport.', 'Reutilizar la textura al modificar opacidad o posición.', 'Pausar al ocultar y liberar elemento, textura, material, geometría y URL al eliminar.', 'Mantener un poster estático para personas y crawlers antes de iniciar WebGL.', 'Usar un MP4/WebM local para feria y tratar cámara o pantalla compartida como fuente LIVE explícita.'] },
      { type: 'callout', variant: 'tip', text: 'Mantén MP4 y poster en URLs estables y describe el vídeo de forma coherente en el pie visible, VideoObject y sitemap.' },
      { type: 'p', text: ['Si necesitas conservar XYZ y atributos utiliza ', { text: 'LiDAR temporal con MCAP', to: 'lidar-tiempo-real-web-gemelo-digital-mcap' }, '. Para una comparación estática medida, consulta ', { text: 'IFC + nube de puntos Scan-to-BIM', to: 'ifc-nube-de-puntos-scan-to-bim-navegador' }, '.'] },
      { type: 'tool', id: 'embed', why: 'Comparte el modelo en una página web después de la presentación.' },
    ],
  },

  {
    slug: 'ver-ifc-mapa-3d-online',
    translationKey: 'ifc-3d-map-georeferenced',
    title: 'Cómo ver un IFC en un mapa 3D: BIM georreferenciado en el navegador',
    seoTitle: 'Ver un IFC en un mapa 3D online | BIM georreferenciado',
    excerpt: 'Abre un pabellón IFC4 real dentro de su contexto 3D de Barcelona, prueba la demo y descubre cómo IfcProjectedCRS e IfcMapConversion colocan el BIM.',
    seoDescription: 'Mira un IFC en un mapa 3D online. Prueba una demo BIM georreferenciada y aprende cómo IfcMapConversion alinea modelo, terreno y contexto GIS.',
    date: '2026-08-27',
    dateModified: '2026-08-27',
    readTimeMin: 10,
    category: 'Gemelos digitales',
    categorySlug: 'digital-twins',
    author: 'IFC Viewer Team',
    lang: 'es',
    heroImage: 'blog/images/ifc-3d-map-ciutadella-real-viewer.jpg',
    heroAlt: 'Captura real de IFC Viewer Online con el Pabellón Ciutadella georreferenciado dentro de un mapa 3D detallado de Barcelona',
    heroCredit: 'IFC Viewer Online · colaboradores de OpenStreetMap (ODbL) · atribución del terreno visible en el visor',
    keywords: ['ver IFC en mapa 3D', 'visor IFC GIS', 'IFC georreferenciado', 'IfcMapConversion', 'BIM mapa 3D online', 'visor IFC terreno'],
    faqs: [
      { q: '¿Puedo ver mi propio archivo IFC sobre un mapa 3D?', a: 'Sí. Abre el IFC en el navegador y activa el modo Mapa. Un IFC georreferenciado puede colocarse automáticamente; si no contiene una ubicación útil, puedes situarlo manualmente con un pin.' },
      { q: '¿Qué datos IFC permiten una colocación precisa?', a: 'En IFC4, la ruta más sólida combina IfcProjectedCRS para identificar el sistema de referencia y los valores de IfcMapConversion para este, norte, altura, rotación y escala.' },
      { q: '¿Basta con la latitud y longitud de IfcSite?', a: 'Sirven como aproximación, pero normalmente no ofrecen la misma precisión proyectada, rotación y referencia vertical que una conversión de mapa completa.' },
      { q: '¿El modo Mapa sube el IFC a un servidor?', a: 'El IFC se procesa localmente en el navegador. El mapa sí realiza peticiones de red para descargar la cartografía, el terreno y el contexto OpenStreetMap seleccionados.' },
      { q: '¿Qué sistema de coordenadas usa el ejemplo de Ciutadella?', a: 'El IFC4 incluido declara EPSG:25831, ETRS89 / UTM zona 31N, y contiene un IfcMapConversion real alineado con el eje del Passeig de Lluís Companys.' },
    ],
    content: [
      { type: 'p', text: 'Sí: puedes ver un IFC en un mapa 3D directamente en el navegador. Pero la versión útil no consiste en dejar un edificio cerca de un pin. Consiste en leer su sistema de referencia, conservar la geometría de ingeniería y alinear alrededor el terreno y el contexto GIS. La demo de este artículo hace exactamente eso con un pequeño IFC4 situado en Barcelona.' },
      {
        type: 'stat-row',
        stats: [
          { value: 4, suffix: '', label: 'esquema IFC' },
          { value: 240, suffix: ' KB', label: 'archivo de ejemplo' },
          { value: 137, suffix: '', label: 'elementos del modelo' },
          { value: 25831, prefix: 'EPSG:', label: 'CRS proyectado' },
        ],
      },
      {
        type: 'image',
        src: 'blog/images/ifc-3d-map-ciutadella-real-viewer.jpg',
        alt: 'Modo mapa real de IFC Viewer Online con el pequeño Pabellón Ciutadella destacado entre edificios 3D, avenidas arboladas y terreno de Barcelona',
        caption: 'Captura real del producto obtenida con el enlace profundo reproducible. El pabellón es el IFC; la ciudad, el terreno y los árboles son contexto cartográfico.',
        width: 1600,
        height: 900,
        credit: 'IFC Viewer Online · colaboradores de OpenStreetMap (ODbL) · atribución del terreno visible en el visor',
      },
      productFilm('film-shanghai', 'es'),
      { type: 'h2', text: 'Prueba la demo IFC + mapa 3D' },
      { type: 'p', text: 'Inicia el ejemplo para cargar el IFC incluido localmente y solicitar después su contexto 3D. Puedes orbitar, acercarte y abrir el visor completo. El terreno y los elementos del entorno dependen de servicios externos y pueden tardar unos segundos.' },
      {
        type: 'spatial-demo',
        demo: 'ciutadella-map-3d',
        title: 'Pabellón Ciutadella — IFC georreferenciado en un mapa 3D',
        description: 'Modelo IFC4 de 240 KB colocado automáticamente en Barcelona mediante EPSG:25831 e IfcMapConversion, con terreno y entorno OpenStreetMap opcionales.',
        poster: 'blog/images/ifc-3d-map-ciutadella-real-viewer.jpg',
        posterAlt: 'Captura real del Pabellón Ciutadella cargado en el modo mapa de IFC Viewer Online',
        launchLabel: 'Cargar IFC + mapa 3D en vivo',
        readyLabel: 'IFC y mapa listos — arrastra para orbitar',
        height: 560,
      },
      { type: 'h2', text: 'Qué hace fiable una colocación sobre el mapa' },
      { type: 'p', text: ['Según la definición oficial de buildingSMART, ', { text: 'IfcMapConversion', href: 'https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcMapConversion.htm' }, ' transforma el sistema local de ingeniería al sistema de referencia del mapa mediante escala, rotación y traslación. ', { text: 'IfcProjectedCRS', href: 'https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcProjectedCRS.htm' }, ' identifica ese sistema cartográfico. Son dos piezas distintas y complementarias.'] },
      {
        type: 'table',
        headers: ['Información IFC', 'Pregunta que responde', 'Confianza en este flujo'],
        rows: [
          ['IfcProjectedCRS', '¿Qué cuadrícula proyectada y qué datum?', 'Alta si la definición EPSG se puede resolver'],
          ['IfcMapConversion', '¿Dónde están el origen, la rotación, la altura y la escala?', 'Alta para colocación automática'],
          ['IfcSite RefLatitude / RefLongitude', '¿Dónde está aproximadamente el emplazamiento?', 'Aproximada'],
          ['Pin manual', '¿Dónde quiere mostrar el usuario un modelo sin georreferencia?', 'Aportada por el usuario, no topográfica'],
        ],
        caption: 'Que el archivo se abra no demuestra que esté bien situado. El visor debe mostrar la fuente y la confianza de la colocación.',
      },
      {
        type: 'image',
        src: 'blog/images/ifc-map-georeferencing-flow.svg',
        localized: true,
        alt: 'Diagrama del paso de coordenadas IFC locales por IfcProjectedCRS e IfcMapConversion hasta un terreno y mapa 3D alineados',
        caption: 'El mapa se alinea alrededor del modelo local. Mantener la geometría cerca del origen del proyecto evita perder precisión de render por usar coordenadas globales enormes.',
        width: 1600,
        height: 900,
        credit: 'IFC Viewer Online',
      },
      { type: 'related', to: 'ifc-video-terreno-3d-seguimiento-obra', section: 'Pantalla, terreno o billboard', why: 'Otra forma de dar contexto al modelo: vídeo de obra colocado en 3D.' },
      { type: 'h2', text: 'El IFC de Ciutadella es una prueba reproducible, no un mock-up' },
      { type: 'p', text: 'El ejemplo es deliberadamente pequeño: un pabellón de exposiciones de 24 × 12 m sobre una retícula de 4 × 6 m, con vestíbulo, entreplanta, sala a doble altura, fachadas acristaladas y cubierta inclinada. Su función es hacer visibles los errores de orientación frente a un eje urbano reconocible.' },
      { type: 'ul', items: [
        'Archivo IFC4 BCN-IVO-ZZ-XX-M3-Z-0003.ifc: 240 KB y 137 elementos del modelo.',
        'CRS de destino: EPSG:25831 — ETRS89 / UTM zona 31N.',
        'Origen cartográfico: E 431543,18; N 4582439,59; altura ortogonal 18,5 m.',
        'Eje X del proyecto: (0,700909; −0,713250), que gira el pabellón aproximadamente −45,5° respecto al este de la cuadrícula.',
        'Emplazamiento: Passeig de Lluís Companys, a unos 80 m del Arc de Triomf y alineado con el paseo, no con el norte de la pantalla.',
      ]},
      {
        type: 'code',
        lang: 'step',
        text: "#63=IFCPROJECTEDCRS('EPSG:25831', ...);\n#64=IFCMAPCONVERSION(#10,#63,\n  431543.18,4582439.59,18.5,\n  0.7009092643,-0.7132504492,1.0);",
      },
      { type: 'p', text: ['El modelo y su ', { text: 'script de generación con Blender/Bonsai', href: 'https://github.com/j03rul4nd/ifc-viewer-online/blob/main/scripts/blender/build-ciutadella.py' }, ' son públicos. La escena y la captura pueden reconstruirse en lugar de aceptarse como una promesa de marketing.'] },
      { type: 'h2', text: 'Qué aporta el mapa 3D a un visor IFC' },
      {
        type: 'feature-grid',
        items: [
          { icon: '🧭', title: 'Orientación verificable', body: 'Los ejes de las calles y la geometría vecina delatan enseguida un norte equivocado.' },
          { icon: '⛰️', title: 'Contexto de terreno', body: 'El relieve da una referencia de suelo y el offset de altura hace explícitas las diferencias de datum.' },
          { icon: '🏙️', title: 'Volumetría del entorno', body: 'Edificios, agua, parques, árboles y puentes de OpenStreetMap explican el emplazamiento sin convertirse en elementos IFC.' },
          { icon: '📐', title: 'Coordenadas de ingeniería intactas', body: 'El modelo conserva su marco local en metros; el mapa entra en la escena sin reescribir la geometría IFC.' },
        ],
      },
      { type: 'callout', variant: 'info', text: 'El entorno cartográfico es contexto, no levantamiento. Muchas alturas de OpenStreetMap son estimadas, los árboles procedimentales son orientativos y el terreno tiene límites de resolución y datum vertical.' },
      { type: 'tool', id: 'viewer' },
      { type: 'h2', text: 'Privacidad local del IFC y peticiones online del mapa son cosas distintas' },
      {
        type: 'comparison',
        left: {
          label: 'Procesamiento IFC',
          color: 'accent',
          items: ['El archivo se analiza en el navegador', 'La geometría permanece en el dispositivo', 'Se conservan las coordenadas locales', 'No hace falta crear una cuenta'],
        },
        right: {
          label: 'Contexto del mapa',
          color: 'neutral',
          items: ['Descarga cartografía o terreno del proveedor elegido', 'Solicita el entorno OpenStreetMap al activarlo', 'Debe mostrar las atribuciones', 'Necesita red y disponibilidad del proveedor'],
        },
      },
      { type: 'p', text: ['OpenStreetMap exige crédito visible y una referencia a sus condiciones ODbL. El visor mantiene la atribución dentro de las capturas; la ', { text: 'página oficial de copyright de OpenStreetMap', href: 'https://www.openstreetmap.org/copyright' }, ' explica el requisito. Ocultarla para conseguir una imagen más limpia reduciría la confianza y no cumpliría la licencia.'] },
      { type: 'h2', text: 'Cómo colocar tu propio IFC en un mapa 3D' },
      { type: 'ol', items: [
        'Abre el IFC en el navegador y revisa sus metadatos de emplazamiento y coordenadas antes de activar capas.',
        'Abre el modo Mapa. Si hay CRS proyectado y conversión resolubles, revisa la ubicación, el giro y el nivel de confianza detectados.',
        'Si solo existe latitud/longitud en IfcSite, trata el resultado como aproximado y compáralo con el control conocido del proyecto.',
        'Si no hay georreferencia útil, coloca el modelo manualmente e identifica esa posición como aportada por el usuario, no como topográfica.',
        'Activa terreno y entorno capa por capa; verifica eje de calle, huella, altura y elementos cercanos.',
        'Mantén las atribuciones visibles en capturas, informes y presentaciones para clientes.',
      ]},
      { type: 'h2', text: 'La promesa visual y su límite' },
      {
        type: 'image',
        src: 'blog/images/ifc-3d-map-conceptual-editorial.jpg',
        alt: 'Ilustración editorial conceptual de un edificio BIM translúcido alineado sobre una cuadrícula urbana mediterránea al atardecer',
        caption: 'Ilustración editorial conceptual generada para este artículo. Comunica la idea IFC + GIS; no es una captura del producto, un levantamiento ni una representación del Pabellón Ciutadella.',
        width: 1600,
        height: 900,
        credit: 'IFC Viewer Online · ilustración conceptual generada con IA',
      },
      { type: 'pull-quote', text: 'Un mapa 3D convincente es útil. La fuente de coordenadas, el nivel de confianza y un modelo reproducible son lo que le da autoridad.', cite: 'IFC Viewer Online' },
      { type: 'p', text: ['Si necesitas realidad medida junto al modelo, continúa con ', { text: 'IFC + nube de puntos Scan-to-BIM', to: 'ifc-nube-de-puntos-scan-to-bim-navegador' }, '. Para evidencia temporal de obra, consulta ', { text: 'IFC + vídeo sobre terreno 3D', to: 'ifc-video-terreno-3d-seguimiento-obra' }, '.'] },
    ],
  },

]

// ─── Posts en alemán ──────────────────────────────────────────────────────────

export const BLOG_POSTS_DE: BlogPost[] = [

  {
    slug: 'ifc-datei-im-browser-oeffnen',
    // Written in this language, not translated: it IS the view-ifc-online-free article here.
    translationKey: 'view-ifc-online-free',
    title: 'IFC-Dateien im Browser öffnen — kostenlos, ohne Installation',
    excerpt: 'Ihr Auftraggeber hat Ihnen eine 200 MB große IFC-Datei geschickt. Kein Revit, kein Navisworks installiert. So öffnen, prüfen und validieren Sie die Datei — direkt im Browser.',
    seoDescription: 'Ihr Auftraggeber hat Ihnen eine 200 MB große IFC-Datei geschickt. Kein Revit, kein Navisworks. So öffnen und validieren Sie die Datei direkt im Browser.',
    date: '2026-06-01',
    readTimeMin: 5,
    category: 'Werkzeuge & Vergleiche',
    categorySlug: 'tools',
    author: 'IFC Viewer Team',
    lang: 'de',
    featured: true,
    heroImage: 'ifc-datei-im-browser-oeffnen',
    content: [
      { type: 'p', text: 'IFC-Dateien sind der offene Standard für den BIM-Datenaustausch — aber sie lassen sich nur schwer öffnen, ohne eine teure Workstation und proprietäre Software. Die meisten Online-Viewer laden die Datei auf einen Server hoch (bei vertraulichen Projektdaten keine Option) oder versagen bei Dateien über 10 MB.' },
      { type: 'p', text: 'Dieser Viewer analysiert IFC-Dateien vollständig im Browser via WebAssembly. Ihre Datei wird nur hochgeladen, wenn Sie es wollen. Eine 200-MB-Datei kann im Flugzeug ohne WLAN geöffnet werden.' },
      {
        type: 'stat-row',
        stats: [
          { value: 45,  suffix: '', label: 'Prüfregeln' },
          { value: 0,   suffix: ' Byte', label: 'auf den Server hochgeladen' },
          { value: 100, suffix: '%', label: 'läuft im Browser' },
          { value: 13,  suffix: '', label: 'Demo-IFC-Modelle' },
        ],
      },
      { type: 'h2', text: 'IFC-Datei in 3 Schritten öffnen' },
      { type: 'ol', items: [
        'IFC Viewer im Browser öffnen — Chrome, Firefox, Safari, Edge. Kein Plugin erforderlich.',
        'IFC-Datei per Drag & Drop in den Viewer ziehen oder über "Datei öffnen" auswählen.',
        'Das Modell wird in Sekunden gerendert. Die Validierung läuft automatisch im Hintergrund — der Health Score erscheint in der oberen linken Ecke.',
      ]},
      {
        type: 'feature-grid',
        items: [
          { icon: '🔒', title: 'Privatsphäre by Design', body: 'Dateien werden client-seitig via web-ifc WASM analysiert. Kein Byte erreicht einen Server. Kein Konto erforderlich.' },
          { icon: '⚡', title: 'Einmal analysiert, dauerhaft gecacht', body: 'Die Geometrie wird im Origin Private File System des Browsers gespeichert. Wiederholte Ladevorgänge sind ~10× schneller.' },
          { icon: '📐', title: '45 Validierungsregeln', body: 'Von duplizierten GUIDs bis zu Verletzungen der räumlichen Hierarchie — alle wichtigen IFC-Qualitätsprobleme werden in unter 30 Sekunden erkannt.' },
          { icon: '🌐', title: 'Offline-fähig', body: 'Einmal geladen, läuft die App ohne Netzwerkverbindung. Ideal für Baustellen mit schlechter Verbindung.' },
        ],
      },
      {
        type: 'ifc-demo',
        modelId: 'duplex-architecture',
        title: 'Duplex-Apartment — Architektur',
        description: 'Das klassische buildingSMART-Duplex. Öffnen Sie dieses Modell, um zu sehen, wie ein sauberer Validierungsbericht aussieht — und testen Sie dann Ihre eigene IFC-Datei.',
        schema: 'IFC2x3',
        size: '2.4 MB',
      },
      { type: 'h2', text: 'Was ist der Health Score?' },
      { type: 'p', text: 'Jede IFC-Datei erhält einen Health Score von 0 bis 100. Er fasst die strukturelle und datentechnische Qualität des Modells in einer einzigen Zahl zusammen. Ein Wert von 87 bedeutet "geringfügige Probleme, bereit für die Koordination". Ein Wert von 43 bedeutet "schwerwiegende Probleme, nicht an das CDE liefern".' },
      { type: 'callout', variant: 'tip', text: 'Tastaturkürzel: F um das ausgewählte Element einzurahmen, H um es auszublenden, I um es zu isolieren, Umschalt+H um die volle Sichtbarkeit wiederherzustellen. Strg+Umschalt+V um die Validierung auszuführen.' },
      { type: 'related', to: 'ifc-validierung-haeufige-fehler', why: 'Die häufigsten Fehler, die die Prüfung meldet — und wie man sie behebt.' },
      { type: 'tool', id: 'validator' },
    ],
  },

  {
    slug: 'ifc-validierung-haeufige-fehler',
    // Written in this language, not translated: it IS the common-ifc-validation-errors article here.
    translationKey: 'common-ifc-validation-errors',
    title: 'Die 5 häufigsten IFC-Fehler vor der CDE-Lieferung',
    excerpt: 'Duplizierte GUIDs, verwaiste Elemente und fehlerhafte räumliche Hierarchien können dazu führen, dass eine IFC-Lieferung im Common Data Environment abgelehnt wird. So erkennen und beheben Sie diese Fehler.',
    seoDescription: 'Duplizierte GUIDs, verwaiste Elemente und fehlerhafte räumliche Hierarchien können zur Ablehnung im CDE führen. So erkennen und beheben Sie sie.',
    date: '2026-05-15',
    readTimeMin: 7,
    category: 'Validierung',
    categorySlug: 'validation',
    author: 'IFC Viewer Team',
    lang: 'de',
    content: [
      { type: 'p', text: 'Schon eine Handvoll struktureller Fehler kann dazu führen, dass eine IFC-Lieferung im CDE abgelehnt wird. Hier sind fünf, die Sie zuerst prüfen sollten, und wie Sie sie beheben, bevor die Datei den Koordinator erreicht.' },
      { type: 'h2', text: '1. Duplizierte GlobalIds (GUIDs)' },
      { type: 'p', text: 'Ein GlobalId ist die dauerhafte Identität eines IFC-Elements über Modellzusammenführungen, Versionsaktualisierungen und Softwaremigrationen hinweg. Wenn zwei Elemente dieselbe GUID teilen, versagt jedes Werkzeug, das auf stabile Referenzen angewiesen ist — BCF-Workflows, Revit-Links, CDE-Versionierung — lautlos.' },
      { type: 'callout', variant: 'tip', text: 'In Revit: Datei → Exportieren → IFC → Setup ändern → Erweitert → "Store the IFC GUID in an element parameter after export" aktivieren. Die GlobalId bleibt im Element gespeichert und spätere Exporte verwenden sie wieder.' },
      { type: 'tool', id: 'fix-guides' },
      { type: 'h2', text: '2. Verwaiste Elemente' },
      { type: 'p', text: 'Ein verwaistes Element ist ein physisches Element ohne räumlichen Container in der IFC-Hierarchie. Es existiert in der Datei, erscheint aber nicht im Baum Projekt → Gelände → Gebäude → Geschoss. Die meisten Viewer überspringen verwaiste Elemente vollständig.' },
      { type: 'h2', text: '3. Falscher Container' },
      { type: 'p', text: 'Das Element hat einen Container, aber den falschen — es befindet sich direkt in IfcSite statt in einem Geschoss. Das Schema erlaubt das, und für Rohre, Außenanlagen oder eine Gartenmauer ist es richtig. Wände oder Stützen des Gebäudes in IfcSite werden jedes nachgelagerte Werkzeug verwirren.' },
      { type: 'h2', text: '4. Fehlendes IfcProject' },
      { type: 'p', text: 'Jede gültige IFC-Datei muss genau ein IfcProject enthalten — den Wurzelknoten der gesamten Modellhierarchie. Einige Export-Workflows, die Teilmodelle generieren, lassen es weg.' },
      { type: 'h2', text: '5. Fehler in der räumlichen Hierarchie' },
      { type: 'p', text: 'IFC schreibt eine strenge Reihenfolge vor: IfcProject → IfcSite → IfcBuilding → IfcBuildingStorey → physische Elemente. Wenn diese Reihenfolge durchbrochen wird, bauen viele Werkzeuge den Baum nicht korrekt auf.' },
      {
        type: 'ifc-demo',
        modelId: 'duplex-architecture',
        title: 'Live-Validierung starten',
        description: 'Öffnen Sie das buildingSMART-Duplex und sehen Sie, wie ein sauberer IFC-Validierungsbericht aussieht — dann testen Sie Ihre eigene Datei auf diese fünf Fehler.',
        schema: 'IFC2x3',
        size: '2.4 MB',
      },
      { type: 'related', to: 'ifc-datei-im-browser-oeffnen', section: 'Was ist der Health Score?', why: 'Wie die gefundenen Fehler in eine einzige Bewertung einfließen.' },
    ],
  },

]

// ─── Posts en francés ─────────────────────────────────────────────────────────

export const BLOG_POSTS_FR: BlogPost[] = [

  {
    slug: 'ouvrir-fichier-ifc-navigateur',
    // Written in this language, not translated: it IS the view-ifc-online-free article here.
    translationKey: 'view-ifc-online-free',
    title: 'Ouvrir un fichier IFC dans le navigateur — gratuit, sans installation',
    excerpt: "Votre client vient de vous envoyer un fichier IFC de 200 Mo. Pas de Revit, pas de Navisworks. Voici comment l'ouvrir, l'inspecter et le valider directement dans votre navigateur.",
    seoTitle: 'Ouvrir un fichier IFC dans le navigateur, gratuitement',
    seoDescription: 'Votre client vient de vous envoyer un IFC de 200 Mo. Pas de Revit, pas de Navisworks. Comment l’ouvrir, l’inspecter et le valider dans le navigateur.',
    date: '2026-06-01',
    readTimeMin: 5,
    category: 'Outils & comparatifs',
    categorySlug: 'tools',
    author: 'IFC Viewer Team',
    lang: 'fr',
    featured: true,
    heroImage: 'ouvrir-fichier-ifc-navigateur',
    content: [
      { type: 'p', text: "Les fichiers IFC sont la langue commune de l'open BIM — mais ils sont notoirement difficiles à ouvrir sans logiciel spécialisé et des licences coûteuses. La plupart des visionneuses en ligne téléchargent votre fichier sur un serveur (impossible pour les données de projet confidentielles) ou échouent sur les fichiers de plus de 10 Mo." },
      { type: 'p', text: "Ce visualiseur analyse les fichiers IFC entièrement dans le navigateur via WebAssembly. Votre fichier n'est pas envoyé, sauf si vous le choisissez. Vous pouvez ouvrir un fichier de 200 Mo dans un avion, en mode hors ligne." },
      {
        type: 'stat-row',
        stats: [
          { value: 45,  suffix: '', label: 'règles de validation' },
          { value: 0,   suffix: ' octet', label: 'envoyé au serveur' },
          { value: 100, suffix: '%', label: 'dans le navigateur' },
          { value: 13,  suffix: '', label: 'modèles IFC de démo' },
        ],
      },
      { type: 'h2', text: 'Ouvrir un fichier IFC en 3 étapes' },
      { type: 'ol', items: [
        "Ouvrez IFC Viewer dans n'importe quel navigateur — Chrome, Firefox, Safari, Edge. Aucune extension requise.",
        "Glissez-déposez votre fichier .ifc dans la visionneuse, ou cliquez sur \"Ouvrir un fichier\" pour le sélectionner.",
        "Le modèle s'affiche en quelques secondes. La validation démarre automatiquement en arrière-plan — le Health Score apparaît en haut à gauche.",
      ]},
      {
        type: 'feature-grid',
        items: [
          { icon: '🔒', title: 'Confidentialité by design', body: 'Les fichiers sont analysés côté client via web-ifc WASM. Aucun octet n\'atteint un serveur. Aucun compte requis.' },
          { icon: '⚡', title: 'Analysé une fois, mis en cache', body: 'La géométrie est stockée dans le système de fichiers privé du navigateur. Les chargements répétés sont ~10× plus rapides.' },
          { icon: '📐', title: '45 règles de validation', body: 'Des GUIDs dupliqués aux violations de hiérarchie spatiale — tous les problèmes majeurs de qualité IFC détectés en moins de 30 secondes.' },
          { icon: '🌐', title: 'Fonctionne hors ligne', body: 'Une fois chargée, l\'application fonctionne sans connexion réseau. Idéal pour les chantiers avec une mauvaise connectivité.' },
        ],
      },
      {
        type: 'ifc-demo',
        modelId: 'duplex-architecture',
        title: 'Duplex — Architecture (modèle de démonstration)',
        description: 'Ouvrez le duplex buildingSMART de référence pour voir ce qu\'un rapport de validation propre ressemble — puis testez votre propre fichier IFC.',
        schema: 'IFC2x3',
        size: '2.4 MB',
      },
      { type: 'h2', text: "Qu'est-ce que le Health Score ?" },
      { type: 'p', text: "Chaque fichier IFC reçoit un Health Score de 0 à 100. Il résume la qualité structurelle et des données du modèle en un seul chiffre. Un score de 87 signifie 'problèmes mineurs, prêt pour la coordination'. Un score de 43 signifie 'problèmes graves, ne pas livrer à la GED'." },
      { type: 'callout', variant: 'info', text: "Ajoutez un seuil minimum de Health Score dans votre PEB (Plan d'Exécution BIM). Une clause comme 'Les livraisons IFC doivent atteindre un Health Score ≥ 80 avant upload vers la GED' ne coûte rien à écrire et évite des semaines de retard en coordination." },
      { type: 'tool', id: 'validator' },
    ],
  },

]

// ─── All posts by language ────────────────────────────────────────────────────

// ─── Retired posts ────────────────────────────────────────────────────────────
// Posts merged into another one because they competed for the same query.
// Search Console showed several "IFC model checker" posts each stuck on page
// 3–5; none of them could win. A retired post stops being published in every
// language, internal links to it point at its replacement, and vercel.json
// 301s the old URLs. Its data stays here so the translations are not lost.

// A post merged into a landing page instead is in retired-landings.ts.

export const RETIRED_POSTS: Readonly<Record<string, string>> = {
  'ifc-model-checker-guide': 'ifc-model-checker',
  // Same FAQ and the same query as the pillar: 93 impressions in 3 months, page 5.
  'ifc-model-checker-vs-ifc-viewer': 'ifc-model-checker',
  // 2026-11-10 export: 1,409 impressions at position 51 for "ifc model
  // validation", the pillar's own query. Its checklist is the pillar's FAQ now.
  'how-to-validate-ifc-file': 'ifc-model-checker',
  // 843 impressions at position 35, the same "free IFC viewer" queries as
  // best-free-ifc-viewer (position 18), which is the one Google already prefers.
  'free-online-ifc-viewers-compared': 'best-free-ifc-viewer',
}

function relinkRetired(value: unknown, lang: string): unknown {
  if (Array.isArray(value)) return value.map((v) => relinkRetired(v, lang))
  if (!value || typeof value !== 'object') return value
  // A link in the text to a post that became a landing: the landing of the same language.
  const seg = value as { text?: unknown; to?: unknown }
  if (typeof seg.text === 'string' && typeof seg.to === 'string' && isRetiredToLanding(seg.to)) {
    return { text: seg.text, href: `https://www.ifcvieweronline.eu/${RETIRED_TO_LANDING[seg.to](lang)}` }
  }
  const retired = typeof (value as { to?: unknown }).to === 'string' && (value as { to: string }).to in RETIRED_POSTS
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(value)) {
    // A deep link names a heading of the retired post; the replacement has its own.
    if (retired && k === 'section') continue
    out[k] = retired && k === 'to' ? RETIRED_POSTS[v as string] : relinkRetired(v, lang)
  }
  return out
}

/** Drop retired posts and point links at their replacements. */
export function withoutRetired(posts: BlogPost[]): BlogPost[] {
  return posts
    .filter((p) => !(p.slug in RETIRED_POSTS) && !((p.translationKey ?? '') in RETIRED_POSTS)
      && !isRetiredToLanding(p.slug) && !isRetiredToLanding(p.translationKey))
    .map((p) => withScenes(resolvePriceTokensDeep(relinkRetired(p, p.lang ?? 'en') as BlogPost, p.lang ?? 'en')))
}

/** English library as published (retired posts removed). */
export const BLOG_POSTS: BlogPost[] = withoutRetired(EN_POSTS_SOURCE)

export const ALL_BLOG_POSTS: BlogPost[] = withoutRetired([
  ...BLOG_POSTS,
  ...BLOG_POSTS_ES,
  ...BLOG_POSTS_DE,
  ...BLOG_POSTS_FR,
])

// ─── Languages loaded on demand ───────────────────────────────────────────────
// Every other language's library is a translation of the English one
// (src/lib/blog-i18n/), each about as heavy again. Blog.tsx is imported
// eagerly by App, so a post imported here ships to every visitor, blog reader
// or not. These packs are fetched only when someone opens that language's
// blog; build scripts and tests import them all at once through
// blog-i18n/index.ts instead. Spanish, German and French keep their
// hand-written posts above; their packs hold the rest of the library.

const LAZY_PACKS: Record<string, () => Promise<BlogPost[]>> = {
  zh: () => import('./blog-i18n/zh').then((m) => m.BLOG_POSTS_ZH),
  ja: () => import('./blog-i18n/ja').then((m) => m.BLOG_POSTS_JA),
  th: () => import('./blog-i18n/th').then((m) => m.BLOG_POSTS_TH),
  es: () => import('./blog-i18n/es').then((m) => m.BLOG_POSTS_ES_PACK),
  de: () => import('./blog-i18n/de').then((m) => m.BLOG_POSTS_DE_PACK),
  fr: () => import('./blog-i18n/fr').then((m) => m.BLOG_POSTS_FR_PACK),
  pt: () => import('./blog-i18n/pt').then((m) => m.BLOG_POSTS_PT),
  it: () => import('./blog-i18n/it').then((m) => m.BLOG_POSTS_IT),
  ca: () => import('./blog-i18n/ca').then((m) => m.BLOG_POSTS_CA),
}

export const LAZY_BLOG_LANGS: readonly string[] = Object.keys(LAZY_PACKS)

const loadedPacks = new Map<string, BlogPost[]>()
const pendingPacks = new Map<string, Promise<void>>()

/** True when the posts of `lang` can be read synchronously. */
export function isBlogLanguageReady(lang: string): boolean {
  return !(lang in LAZY_PACKS) || loadedPacks.has(lang)
}

/** Fetch a lazy language pack. Concurrent calls share one request; a failed one can be retried. */
export function loadBlogLanguage(lang: string): Promise<void> {
  if (isBlogLanguageReady(lang)) return Promise.resolve()
  let pending = pendingPacks.get(lang)
  if (!pending) {
    pending = LAZY_PACKS[lang]()
      .then((posts) => { loadedPacks.set(lang, withoutRetired(posts)) })
      .finally(() => pendingPacks.delete(lang))
    pendingPacks.set(lang, pending)
  }
  return pending
}

/** Make a pack readable without fetching it — for code that imported it directly. */
export function registerBlogPosts(lang: string, posts: BlogPost[]): void {
  loadedPacks.set(lang, withoutRetired(posts))
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function getBlogPostsByLang(lang: string): BlogPost[] {
  const written = ALL_BLOG_POSTS.filter(p => (p.lang ?? 'en') === lang)
  const pack = loadedPacks.get(lang)
  // The words of a language's scenes arrive with its pack, after the hand-written posts were read.
  return pack ? [...written.map(withScenes), ...pack] : written
}

/** The posts that appear in lists (blog index, hubs, recommendations, sitemap). */
export function listedPosts(posts: BlogPost[]): BlogPost[] {
  return posts.filter((p) => !p.unlisted)
}

export function getBlogPost(slug: string, lang = 'en'): BlogPost | undefined {
  return getBlogPostsByLang(lang).find(p => p.slug === slug)
}

export function getFeaturedPost(lang = 'en'): BlogPost {
  const posts = listedPosts(getBlogPostsByLang(lang))
  return posts.find(p => p.featured) ?? posts[0] ?? BLOG_POSTS[0]
}
