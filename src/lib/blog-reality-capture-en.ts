import type { BlogPost, BlogReference, ContentBlock, RichText } from './blog-posts'
import { pricingPath } from './pricing/pricing-paths.ts'
import { LAS_SLUG, type ScanLandingLang } from './scan-landing-paths.ts'
import { REALITY_MUSIC_CREDIT, REALITY_SHOTS, REALITY_SLUGS, type RealityShotId } from './blog-reality-shots.ts'

// Three posts written on 2026-12-21 about reality capture next to IFC
// (splat layer, COLMAP frustums and the cinematic drone reveal, feat/reality-capture).
//
// One query, one page (existing posts keep their own query):
//   "drone video to 3D / photogrammetry next to BIM"        → drone-video-to-3d-next-to-ifc
//   "gaussian splat formats / open .spz .sog .ksplat"      → gaussian-splat-formats-open-in-browser
//   "free national LiDAR / ICGC PNOA AHN LiDAR HD 3DEP"     → open-national-lidar-around-your-building
//     (opening any scan next to an IFC stays with ifc-point-cloud-browser-scan-to-bim;
//      checking the build against a scan stays with as-built-vs-bim-point-cloud-conformance)
//
// Honesty rules, from the code and the research (.orchestra/tasks/T-360-*):
//   - Today the viewer opens COLMAP sparse models (text or binary), TUM/KITTI pose
//     files, Gaussian splats (.ply/.spz/.splat/.ksplat/.sog) and point clouds
//     (.las/.laz/…) in the browser, and records a cinematic clip.
//   - Turning photos or video into 3D on our server is NOT open: paid, early
//     access, waiting list. The splat training step runs in a separate tool.
//   - The test numbers are our own run of COLMAP on three Pexels drone orbits.
//   - Licences: Pexels License for the footage; ICGC CC BY 4.0 with its credit line;
//     other national providers as on their pages, with "check the page" where unverified.
//   - Pictures: only the Pexels silos capture. Clips still to record are
//     placeholders listed in blog-reality-shots.ts (TODO-CAPTURE ids).
//
// Structure here, words in a table; the nine translations are in
// blog-i18n/reality-capture-<lang>.ts.

const SITE = 'https://www.ifcvieweronline.eu'
const DATE = '2026-12-21'

/** Text with one link in it: before, link text, after. */
export type Linked = [string, string, string]
type Faq = { q: string; a: string }
type Table = { headers: string[]; rows: string[][]; caption: string }
type Shot = { alt: string; caption: string }
/**
 * A clip: `lead` is the paragraph that introduces it (what the footage
 * demonstrates, in the order it happens); `credit` overrides the Pexels line.
 */
type Clip = { title: string; lead: string; caption: string; credit?: string }
/** A section: heading, paragraphs, optional list. */
type Sec = { h: string; p: string[]; li?: string[] }

type PostHead = {
  title: string
  seoTitle: string
  seoDescription: string
  excerpt: string
  heroAlt: string
  keywords: string[]
  faqs: Faq[]
}

/** Every word of the three posts, in one language. */
export type RealityText = {
  lang?: string
  catTools: string
  earlyTitle: string
  /** Appended to the caption of a clip that is not recorded yet. */
  pending: string
  /** Credit line of the Pexels pictures. */
  pexelsCredit: string
  drone: PostHead & {
    early: string
    intro: string[]
    takeaways: string[]
    /** 7 sections: need, frames, colmap, open, splat, clip, free. */
    sections: Sec[]
    testTable: Table
    shotFrames: Shot
    shotSparse: Shot
    clipDrop: Clip
    clipReveal: Clip
    toFormats: Linked
    tryIt: Linked
    cta: Linked
  }
  formats: PostHead & {
    intro: string[]
    takeaways: string[]
    /** 6 sections: what, table, ply, place, phones, ifc. */
    sections: Sec[]
    formatTable: Table
    shotPoints: Shot
    clipSplat: Clip
    toDrone: Linked
    tryIt: Linked
  }
  lidar: PostHead & {
    intro: string[]
    takeaways: string[]
    /** 6 sections: why, providers, licences, steps, align, limits. */
    sections: Sec[]
    providerTable: Table
    icgcCredit: string
    clipIcgc: Clip
    toClasses: Linked
    toLasViewer: Linked
    tryIt: Linked
  }
}

const prefix = (lang: string) => (lang === 'en' ? '' : `/${lang}`)
const viewerHref = (lang: string) => `${SITE}${prefix(lang)}/`
const lasViewerHref = (lang: string) => `${SITE}/${LAS_SLUG[lang as ScanLandingLang]}/`
const pricingHref = (lang: string) => `${SITE}${pricingPath(lang)}`
const link = (l: Linked, href: string): RichText => [l[0], { text: l[1], href }, l[2]]
const linkTo = (l: Linked, to: string): RichText => [l[0], { text: l[1], to }, l[2]]

const PEXELS_IMAGES = {
  frames: { src: 'blog/images/reality/drone-video-frames-silos.jpg', width: 1920, height: 720 },
  sparse: { src: 'blog/images/reality/drone-cameras-sparse-points-silos.jpg', width: 1080, height: 1080 },
}

const REFS_DRONE: BlogReference[] = [
  { id: 'colmap', title: 'COLMAP: Structure-from-Motion and Multi-View Stereo', source: 'J. L. Schönberger, J.-M. Frahm', year: '2016', url: 'https://colmap.github.io/', note: 'The open-source reconstruction tool that writes cameras, images and points3D.' },
  { id: '3dgs', title: '3D Gaussian Splatting for Real-Time Radiance Field Rendering', source: 'Kerbl, Kopanas, Leimkühler, Drettakis (SIGGRAPH)', year: '2023', url: 'https://repo-sam.inria.fr/fungraph/3d-gaussian-splatting/', note: 'The method behind splats, and the original .ply layout.' },
  { id: 'pexels', title: 'Pexels License', source: 'Pexels', url: 'https://www.pexels.com/license/', note: 'Licence of the drone footage used in the test.' },
]

const REFS_FORMATS: BlogReference[] = [
  { id: '3dgs', title: '3D Gaussian Splatting for Real-Time Radiance Field Rendering', source: 'Kerbl, Kopanas, Leimkühler, Drettakis (SIGGRAPH)', year: '2023', url: 'https://repo-sam.inria.fr/fungraph/3d-gaussian-splatting/', note: 'Defines the per-splat properties stored in the original .ply.' },
  { id: 'spz', title: 'SPZ file format', source: 'Niantic', url: 'https://github.com/nianticlabs/spz', note: 'Open, compressed splat format.' },
  { id: 'sog', title: 'SOG (Spatially Ordered Gaussians)', source: 'PlayCanvas', url: 'https://github.com/playcanvas/splat-transform', note: 'Splat format built from images, read and written by splat-transform.' },
  { id: 'ksplat', title: 'GaussianSplats3D (.ksplat)', source: 'M. Kellogg', url: 'https://github.com/mkkellogg/GaussianSplats3D', note: 'Three.js splat viewer and its compressed .ksplat format.' },
]

const REFS_LIDAR: BlogReference[] = [
  { id: 'icgc', title: 'LiDAR Territorial de Catalunya', source: 'Institut Cartogràfic i Geològic de Catalunya', url: 'https://datacloud.icgc.cat/datacloud/lidar-territorial/', note: '© Institut Cartogràfic i Geològic de Catalunya, CC BY 4.0.' },
  { id: 'pnoa', title: 'LiDAR PNOA (Centro de Descargas del CNIG)', source: 'Instituto Geográfico Nacional', url: 'https://centrodedescargas.cnig.es/', note: 'Licence compatible with CC BY 4.0; cite origin and owner.' },
  { id: 'lidarhd', title: 'LiDAR HD', source: 'IGN France', url: 'https://geoservices.ign.fr/lidarhd', note: 'Licence Ouverte Etalab 2.0.' },
  { id: 'ahn', title: 'Actueel Hoogtebestand Nederland (AHN)', source: 'Rijkswaterstaat / Waterschappen', url: 'https://www.ahn.nl/', note: 'Open data; check the current licence on the page.' },
  { id: '3dep', title: '3D Elevation Program (3DEP)', source: 'U.S. Geological Survey', url: 'https://www.usgs.gov/3d-elevation-program', note: 'Public domain.' },
]

/** Posts written directly in a language stand in for the English one there (blog-i18n.test.ts). */
const WRITTEN: Record<string, Record<string, string>> = {
  es: { 'ifc-point-cloud-browser-scan-to-bim': 'ifc-nube-de-puntos-scan-to-bim-navegador' },
}

function sections(n: number, s: readonly Sec[], where: string): void {
  if (s.length !== n) throw new Error(`reality ${where}: ${s.length} sections, expected ${n}`)
}

/** The three posts in the language of `t`. */
export function buildRealityPosts(t: RealityText): BlogPost[] {
  const L = t.lang
  const lang = L ?? 'en'
  const to = (slug: string) => WRITTEN[lang]?.[slug] ?? slug
  const i18n = (slug: string) => (L ? { lang: L, translationKey: slug } : {})
  const base = (slug: string, head: PostHead, readTimeMin: number, heroImage?: string) => ({
    slug,
    title: head.title,
    seoTitle: head.seoTitle,
    seoDescription: head.seoDescription,
    excerpt: head.excerpt,
    date: DATE,
    dateModified: DATE,
    author: 'IFC Viewer Online',
    category: t.catTools,
    categorySlug: 'tools',
    readTimeMin,
    ...(heroImage ? { heroImage, heroAlt: head.heroAlt, heroCredit: t.pexelsCredit } : {}),
    keywords: head.keywords,
    faqs: head.faqs,
    ...i18n(slug),
  })
  const sec = (s: Sec): ContentBlock[] => [
    { type: 'h2', text: s.h },
    ...s.p.map((text): ContentBlock => ({ type: 'p', text })),
    ...(s.li ? [{ type: 'ul', items: s.li } as ContentBlock] : []),
  ]
  const pexels = (img: { src: string; width: number; height: number }, s: Shot): ContentBlock => ({
    type: 'image', src: img.src, alt: s.alt, caption: s.caption, width: img.width, height: img.height, credit: t.pexelsCredit, license: 'Pexels License',
  })
  /** The lead paragraph, then the clip: a silent loop with its credit. */
  const clip = (id: RealityShotId, c: Clip): ContentBlock[] => {
    const file = REALITY_SHOTS[id]
    return [
      { type: 'p', text: c.lead },
      {
        type: 'video',
        src: file.src,
        poster: file.poster,
        shotId: id,
        title: c.title,
        description: c.caption,
        caption: file.src ? c.caption : `${c.caption} ${t.pending}`,
        credit: file.music ? `${c.credit ?? t.pexelsCredit} · ${REALITY_MUSIC_CREDIT}` : c.credit ?? t.pexelsCredit,
        width: 1280,
        height: 720,
        preload: 'none',
        ambient: true,
        ...(file.music ? { music: true } : {}),
      },
    ]
  }
  const table = (x: Table): ContentBlock => ({ type: 'table', headers: x.headers, rows: x.rows, caption: x.caption })

  const d = t.drone
  const f = t.formats
  const l = t.lidar
  sections(7, d.sections, `${lang}/drone`)
  sections(6, f.sections, `${lang}/formats`)
  sections(6, l.sections, `${lang}/lidar`)
  const D = d.sections
  const F = f.sections
  const R = l.sections

  return [
    // ── From drone video to 3D next to your IFC ──────────────────────────────
    {
      ...base(REALITY_SLUGS.drone, d, 8, PEXELS_IMAGES.sparse.src),
      references: REFS_DRONE,
      content: [
        { type: 'callout', variant: 'info', title: t.earlyTitle, text: d.early },
        ...d.intro.map((text): ContentBlock => ({ type: 'p', text })),
        { type: 'takeaways', items: d.takeaways },
        ...sec(D[0]),
        ...sec(D[1]),
        pexels(PEXELS_IMAGES.frames, d.shotFrames),
        ...sec(D[2]),
        table(d.testTable),
        pexels(PEXELS_IMAGES.sparse, d.shotSparse),
        ...sec(D[3]),
        ...clip('reality-video:colmap-drop', d.clipDrop),
        { type: 'related', to: 'ifc-coordinates-georeferencing' },
        ...sec(D[4]),
        { type: 'p', text: linkTo(d.toFormats, REALITY_SLUGS.formats) },
        ...sec(D[5]),
        ...clip('reality-video:drone-reveal', d.clipReveal),
        ...sec(D[6]),
        { type: 'p', text: link(d.tryIt, viewerHref(lang)) },
        { type: 'p', text: link(d.cta, pricingHref(lang)) },
        { type: 'related', to: REALITY_SLUGS.lidar },
      ],
    },

    // ── Gaussian splat formats and how to open them ─────────────────────────
    {
      ...base(REALITY_SLUGS.formats, f, 7),
      references: REFS_FORMATS,
      content: [
        ...f.intro.map((text): ContentBlock => ({ type: 'p', text })),
        { type: 'takeaways', items: f.takeaways },
        ...sec(F[0]),
        ...sec(F[1]),
        table(f.formatTable),
        ...sec(F[2]),
        ...sec(F[3]),
        ...clip('reality-video:splat-next-to-ifc', f.clipSplat),
        ...sec(F[4]),
        ...sec(F[5]),
        pexels(PEXELS_IMAGES.sparse, f.shotPoints),
        { type: 'p', text: linkTo(f.toDrone, REALITY_SLUGS.drone) },
        { type: 'p', text: link(f.tryIt, viewerHref(lang)) },
        { type: 'related', to: to('ifc-point-cloud-browser-scan-to-bim') },
      ],
    },

    // ── Open national LiDAR around your building ─────────────────────────────
    {
      ...base(REALITY_SLUGS.lidar, l, 8),
      references: REFS_LIDAR,
      content: [
        ...l.intro.map((text): ContentBlock => ({ type: 'p', text })),
        { type: 'takeaways', items: l.takeaways },
        ...sec(R[0]),
        ...sec(R[1]),
        table(l.providerTable),
        ...sec(R[2]),
        { type: 'callout', variant: 'tip', text: l.icgcCredit },
        ...sec(R[3]),
        ...clip('reality-video:icgc-laz-around-ifc', l.clipIcgc),
        ...sec(R[4]),
        { type: 'p', text: linkTo(l.toClasses, 'las-point-cloud-classification-codes') },
        ...sec(R[5]),
        { type: 'p', text: link(l.toLasViewer, lasViewerHref(lang)) },
        { type: 'p', text: link(l.tryIt, viewerHref(lang)) },
        { type: 'related', to: to('ifc-point-cloud-browser-scan-to-bim') },
        { type: 'related', to: 'as-built-vs-bim-point-cloud-conformance' },
      ],
    },
  ]
}

// ── English ───────────────────────────────────────────────────────────────────

export const REALITY_TEXT_EN: RealityText = {
  catTools: 'Tools',
  earlyTitle: 'Early access',
  pending: '(Clip being recorded: a placeholder frame is shown until then.)',
  pexelsCredit: 'Footage: Dimitar on Pexels (Pexels License). Render: IFC Viewer Online',
  drone: {
    title: 'From drone video to 3D next to your IFC: cameras, point cloud and splat in the browser',
    seoTitle: 'Drone video to 3D next to your IFC model',
    seoDescription: 'Turn a drone orbit into COLMAP cameras, a point cloud and a Gaussian splat, then open them beside your IFC in the browser. Real test numbers, no install.',
    excerpt: 'A one-minute drone orbit is enough to rebuild a site in 3D. Here is the whole path, from video frames to COLMAP cameras, a point cloud and a splat, and how to open the result next to your IFC model in the browser today.',
    heroAlt: 'Camera positions of a drone orbit drawn as a white ring above the sparse point cloud of a group of silos',
    keywords: ['drone video to 3D', 'photogrammetry next to BIM', 'COLMAP in the browser', 'drone point cloud IFC', 'gaussian splat IFC', 'reality capture BIM', 'drone orbit 3D model'],
    faqs: [
      { q: 'Can I upload a video and get a 3D model back?', a: 'Not yet. Processing photos or video into 3D on our server is a paid feature in early access, with a waiting list. Today you run COLMAP (and a splat trainer if you want a splat) on your own computer and open the results in the viewer.' },
      { q: 'Which COLMAP files does the viewer read?', a: 'A sparse model: cameras, images and points3D, in text (.txt) or binary (.bin), usually the sparse/0 folder. TUM and KITTI pose files are read too.' },
      { q: 'Do I need a GPU?', a: 'Not for COLMAP on a short orbit. In our test the whole reconstruction of each video ran on a laptop CPU in 14 to 24 minutes. Training a splat does need a GPU.' },
      { q: 'Is anything uploaded when I open the files?', a: 'No. COLMAP models, splats and point clouds are read in your browser; nothing is sent to our servers.' },
    ],
    early: 'Opening COLMAP models, splats and point clouds next to your IFC works in the viewer today, free and in your browser. Turning photos or video into 3D on our server is a paid feature in early access: not open yet, with a waiting list.',
    intro: [
      'A drone orbit around a building is the cheapest 3D survey there is. One minute of video, a few hundred frames, and the site comes back as cameras, points and, with a little more work, a photorealistic splat.',
      'What usually goes wrong is the last step: the result lives in a separate tool and never sits next to the design model. This article follows one real orbit from the video to the browser, with the numbers of our own test, and shows what you can open beside your IFC today.',
    ],
    takeaways: [
      'Extract 2 to 6 frames per second from the video; around 200 sharp frames are enough for one orbit.',
      'COLMAP turns the frames into a sparse model: where every photo was taken, and a cloud of points.',
      'Drop the sparse/0 folder into the viewer: the cameras appear as frustums and the points next to your IFC.',
      'A splat is the photoreal step after COLMAP; the viewer opens .ply, .spz, .splat, .ksplat and .sog.',
      'Processing on our server is not open yet; it is a paid feature in early access.',
    ],
    sections: [
      { h: 'What you need', p: ['A video with plenty of overlap: a slow, steady orbit at constant height works best. Sharp frames matter more than resolution.'], li: ['A drone or phone video of 30 to 90 seconds around the object.', 'COLMAP (free and open source) on your computer.', 'Optionally, a splat trainer and a GPU for the photoreal step.', 'Your IFC model, ideally georeferenced.'] },
      { h: 'From video to frames', p: ['Extract frames at a fixed rate so that consecutive images overlap by more than half. For our three test videos that meant 6, 3 and 2.5 frames per second: about 190 to 200 frames each, scaled to 1,600 pixels wide.'] },
      { h: 'COLMAP: cameras and a sparse point cloud', p: ['COLMAP finds the same features in many photos, works out where each photo was taken, and triangulates those features into points. The output is the sparse model: cameras.bin, images.bin and points3D.bin in sparse/0.', 'We ran it on three drone orbits from Pexels: a hospital, a group of silos and some ruins. Every frame registered, and the average reprojection error stayed around half a pixel. All of it ran on a laptop CPU.'] },
      { h: 'Open the result next to your IFC', p: ['Open your IFC in the viewer, then drop the whole sparse/0 folder on the page. Each photo becomes a small camera frustum, the path of the drone becomes a line, and the points are drawn in the same scene.'], li: ['Text or binary COLMAP models both work.', 'Drop the frames too if you want the photos shown on the frustums.', 'Show, hide or remove the capture from the scene tree.', 'A COLMAP model has its own scale and origin: until it is placed, it sits beside the model, not on it.'] },
      { h: 'From points to a splat', p: ['A sparse cloud shows shape; a Gaussian splat shows what the place looks like. A splat trainer starts from the same COLMAP model and the frames, and runs on a GPU for minutes to hours.', 'The result is a .ply file, often converted to a smaller .spz or .sog. A georef.json next to it (EPSG code, origin and a 4×4 matrix) places the splat on the map with your IFC.'] },
      { h: 'A presentation clip', p: ['The cinematic panel has a drone reveal: it opens on one camera, pulls out to the ring of cameras, crosses to the points or the splat and lands on the building, with the IFC arriving last. Record it as a video for a client or a site meeting.'] },
      { h: 'What is free and what is coming', p: ['Everything above that runs in your browser is free.'], li: ['Free today: opening COLMAP models, pose files, splats and point clouds next to your IFC, and recording the clip.', 'Coming, paid: upload photos or a video and get the cameras, points and a georeferenced splat back from our server.', 'Not planned in the browser: training a splat on your phone.'] },
    ],
    testTable: {
      headers: ['Video (Pexels)', 'Length', 'Frames registered', 'Points', 'Reprojection error', 'Time on a laptop CPU'],
      rows: [
        ['Hospital', '32 s', '193 / 193', '29,710', '0.51 px', 'about 24 min'],
        ['Silos', '63 s', '192 / 192', '75,326', '0.49 px', 'about 19 min'],
        ['Ruins', '79 s', '199 / 199', '71,493', '0.57 px', 'about 14 min'],
      ],
      caption: 'Our COLMAP 4.2 run on three drone orbits, December 2026: feature extraction, sequential matching and global mapping, all on CPU.',
    },
    shotFrames: { alt: 'Contact sheet of frames extracted from a drone orbit around a group of silos', caption: 'Frames from the silos orbit: a steady orbit with strong overlap between neighbours.' },
    shotSparse: { alt: 'Ring of camera positions above the sparse point cloud of the silos', caption: 'The silos capture in the viewer: 192 camera positions as a ring, and the sparse points below.' },
    clipDrop: { title: 'Dropping a COLMAP model in the viewer', lead: 'What the next clip shows: the photo positions first. Each camera that COLMAP solved appears as a small frustum carrying its own frame, one after another along the drone orbit, with a thin line for the path. Then the sparse points rise into place and thicken into the shape of the church. Last, a clean model derived from the scan, the nave with its gable roof and the tower with its spire, builds up on the points.', caption: 'Village church orbit: camera frustums with their photos appear along the drone path, the sparse points rise and densify, then a model derived from the scan lands on them. No splat in this one.', credit: 'Footage: Pexels (Pexels License). Render: IFC Viewer Online' },
    clipReveal: { title: 'From photos to a splat', lead: 'The whole chain in one clip, on a drone orbit over abandoned buildings: one photo on its frustum, the ring of camera positions, each carrying its photo, the sparse cloud, the cloud densifying and, last, the cross-fade to the Gaussian splat.', caption: 'Photo positions → sparse points → dense points → splat.', credit: 'Footage: Dimitar on Pexels (Pexels License). Render: IFC Viewer Online' },
    toFormats: ['Which splat file to use, and how each one opens, is explained in ', 'Gaussian splat formats and how to open them', '.'],
    tryIt: ['Open your IFC and drop a COLMAP folder in the ', 'free viewer', ': nothing is uploaded.'],
    cta: ['Want photos in and a georeferenced 3D model out, without running COLMAP yourself? See the ', 'plans', ' and join the waiting list for processing.'],
  },
  formats: {
    title: 'Gaussian splats and IFC in the browser: .ply, .spz, .sog, .splat and .ksplat explained',
    seoTitle: 'Gaussian splat formats: .ply, .spz, .sog, .ksplat',
    seoDescription: 'What each Gaussian splat format stores, how big it gets and how to open it next to an IFC model in the browser, free and without uploading anything.',
    excerpt: 'Five file formats carry Gaussian splats today. This guide says what each one stores, which to send to a client, and how to open any of them next to your IFC model in the browser.',
    heroAlt: 'Camera positions and sparse points of a drone capture, the starting point of a Gaussian splat',
    keywords: ['gaussian splat formats', 'open spz file', 'sog splat format', 'ksplat file', 'gaussian splat ply', 'splat viewer online', 'gaussian splat IFC'],
    faqs: [
      { q: 'How does the viewer know a .ply is a splat?', a: 'It reads the header. A .ply with the splat properties (colour, scales, rotation, opacity) opens as a splat; any other .ply opens as a point cloud.' },
      { q: 'Which format should I send to a client?', a: 'A .spz or .sog: they are many times smaller than the original .ply and keep enough quality for review.' },
      { q: 'Why does my phone refuse a splat?', a: 'On phones and tablets with little memory the viewer refuses splats above one million, because the browser would close the tab without warning.' },
      { q: 'Is it free?', a: 'Yes. Opening splats next to an IFC runs in your browser and nothing is uploaded.' },
    ],
    intro: [
      'A Gaussian splat is a 3D capture made of millions of small, coloured, semi-transparent blobs. Seen from any angle it looks like a photograph, which makes it the most convincing way to show the real site next to a design model.',
      'The catch is that splats travel in five different file formats. This guide lists them, says what each one is for, and shows how to open any of them next to an IFC in the browser.',
    ],
    takeaways: [
      'The original .ply is the reference and the largest file.',
      '.spz and .sog are the compact formats to share.',
      '.splat and .ksplat come from early web viewers and still circulate.',
      'Drop any of the five into the viewer; a georef.json places the splat on the map with your IFC.',
    ],
    sections: [
      { h: 'What a splat file stores', p: ['Each splat has a position, a size along three axes, a rotation, an opacity and a colour that can change with the viewing angle. The formats differ in how precisely they store these values and how they compress them.'] },
      { h: 'The five formats side by side', p: ['Sizes are for the same capture; they vary with the number of splats and the colour detail kept.'] },
      { h: 'A .ply can be a splat or a point cloud', p: ['The .ply extension is shared with ordinary point clouds and meshes. The viewer reads the first bytes of the header: with the splat properties it opens a splat, otherwise a point cloud. Compressed .ply files from SuperSplat and PlayCanvas are recognised too.'] },
      { h: 'Placing a splat next to your IFC', p: ['A splat trained from photos has its own origin and scale. To put it in the right place, drop a georef.json with it, named georef.json or <name>.georef.json. It holds the EPSG code, the origin in that system and a 4×4 matrix from the splat to the map.', 'With a georeferenced IFC in the scene, both land in the same place. Without a georef.json the splat opens at the origin of the scene, and you can move, scale and fade it by hand.'] },
      { h: 'Phones and large splats', p: ['A splat of several million blobs is heavy for a phone. On devices with little memory the viewer refuses splats above one million and says why, instead of letting the browser close the tab.'], li: ['Crop the splat to the area you need before sharing it.', 'Prefer .spz or .sog for mobile.', 'On a laptop, larger files are fine.'] },
      { h: 'Splats, point clouds and IFC in one scene', p: ['A splat shows what the site looks like; a point cloud is what you measure on; the IFC is what is being built. The viewer opens all three together, with visibility per layer and an opacity control on the splat, so you can fade it to see the model inside it.'] },
    ],
    formatTable: {
      headers: ['Format', 'Origin', 'What it keeps', 'Typical use'],
      rows: [
        ['.ply', '3DGS paper (Inria, 2023)', 'Everything, in full precision', 'Training output, archive'],
        ['.spz', 'Niantic, open source', 'Everything, compressed', 'Sharing, mobile'],
        ['.sog', 'PlayCanvas', 'Everything, stored as compressed images', 'Web delivery'],
        ['.splat', 'Early web viewers', 'Position, size, rotation, base colour; no view-dependent colour', 'Older demos'],
        ['.ksplat', 'GaussianSplats3D', 'Compressed, with selectable precision', 'Three.js projects'],
      ],
      caption: 'The five splat formats the viewer opens by drag and drop.',
    },
    shotPoints: { alt: 'Sparse points and camera ring of a drone capture of silos', caption: 'Every splat starts as cameras and points like these, from a Pexels drone orbit.' },
    clipSplat: { title: 'A splat and the model derived from it', lead: 'The next clip starts from the finished splat, trained from a drone orbit over an old hospital, and orbits it. Halfway a clean model fades in on top: walls, courtyards and roof derived from the scan itself (ground removed, planes fitted, walls extruded along the footprint), in a neutral clay so it reads against the photo colours. It sits where the building is, and the camera pushes in.', caption: 'Splat orbit, then the model derived from the same scan lands on it, fitted to about 1 % of its size (RMS).', credit: 'Footage: Dimitar on Pexels (Pexels License). Render: IFC Viewer Online' },
    toDrone: ['Making your own splat from a drone video is covered in ', 'From drone video to 3D next to your IFC', '.'],
    tryIt: ['Drop a splat and your IFC into the ', 'free viewer', '. Nothing is uploaded.'],
  },
  lidar: {
    title: 'Open national LiDAR around your building: ICGC, PNOA, IGN LiDAR HD, AHN and USGS 3DEP',
    seoTitle: 'Free national LiDAR around your IFC building',
    seoDescription: 'Free LiDAR from Catalonia, Spain, France, the Netherlands and the US: where to get it, the credit to show, and how to open it beside your IFC.',
    excerpt: 'Several countries have flown laser scans over their whole territory and publish them for free. Here is where to find the tile under your building, what credit each licence asks for, and how to drop the .laz next to your IFC model.',
    heroAlt: 'LiDAR points of a city block next to a building model',
    keywords: ['free LiDAR download', 'national LiDAR point cloud', 'ICGC LiDAR', 'PNOA LiDAR', 'LiDAR HD IGN', 'AHN point cloud', 'USGS 3DEP LiDAR', 'LiDAR next to IFC'],
    faqs: [
      { q: 'Is national LiDAR good enough to check a building?', a: 'For context, terrain, neighbours and heights, yes. For as-built tolerances of a few millimetres, no: use a terrestrial or drone scan of the building itself.' },
      { q: 'Can I use the data in a commercial project?', a: 'The licences listed here allow commercial use with attribution (or without, for public-domain data). Always show the credit line the provider asks for.' },
      { q: 'Why is my LiDAR far from the model?', a: 'Usually the IFC is not georeferenced, or it uses a different coordinate system from the tile. Check the IFC georeferencing first.' },
      { q: 'Is the .laz uploaded?', a: 'No. The point cloud is read in your browser, like the IFC.' },
    ],
    intro: [
      'You do not always need to fly a drone to know what surrounds a building. Several national and regional mapping agencies have scanned their whole territory with airborne LiDAR and publish the point clouds as open data.',
      'This guide lists the main sources, the credit each licence asks for, and the steps to put the tile under your building next to your IFC in the browser.',
    ],
    takeaways: [
      'Catalonia (ICGC), Spain (PNOA), France (LiDAR HD), the Netherlands (AHN) and the US (3DEP) publish open LiDAR.',
      'Each licence asks for a credit line; ICGC: "© Institut Cartogràfic i Geològic de Catalunya, CC BY 4.0".',
      'Download the 1 km tile under your site as .laz and drop it next to your IFC.',
      'A georeferenced IFC in the same coordinate system lands on the points without manual alignment.',
    ],
    sections: [
      { h: 'Why open LiDAR next to an IFC', p: ['Airborne LiDAR gives you the terrain, the neighbouring buildings and the trees around the plot, measured, not modelled. Next to a design model it answers early questions: does the ground level match, how high are the neighbours, what is in the way.'] },
      { h: 'Where to download it', p: ['Density and coverage change by country and by year. Check the provider page for the latest survey before you download.'] },
      { h: 'Licences and the credit line', p: ['All the sources in the table allow reuse, including commercial use. What they ask in return is a credit line wherever the data is shown: in a report, a screenshot or a video.', 'For the Spanish PNOA the IGN licence is compatible with CC BY 4.0 and asks you to cite the origin and the owner, the Instituto Geográfico Nacional. Copy the exact wording from the provider page, as it can change.'] },
      { h: 'Step by step', p: ['The steps are the same for every provider.'], li: ['Find the coordinates of your site and open the provider tile index or download page.', 'Download the 1 km tile that covers the building, as .laz or .copc.laz.', 'Open your IFC in the viewer.', 'Drop the .laz on the page; it is read in your browser.', 'Hide the ground or vegetation classes you do not need.'] },
      { h: 'Making it line up', p: ['A tile comes in the national coordinate system of its country, for example ETRS89 / UTM 31N (EPSG:25831) in Catalonia. If your IFC is georeferenced in the same system, both land in the same place. If it is not, fix the georeferencing in the authoring tool first.'] },
      { h: 'Limits', p: ['A tile of 1 km can hold over 20 million points and 300 MB: fine on a laptop, heavy on a phone. National LiDAR is flown every few years, so it shows the site as it was, not as it is today, and its accuracy is in centimetres, not millimetres.'] },
    ],
    providerTable: {
      headers: ['Provider', 'Area', 'Density', 'Format', 'Licence and credit'],
      rows: [
        ['ICGC, LiDAR Territorial', 'Catalonia', '≥ 8 pts/m²', 'LAZ, 1 km tiles, RGB', 'CC BY 4.0, "© Institut Cartogràfic i Geològic de Catalunya, CC BY 4.0"'],
        ['IGN / CNIG, LiDAR PNOA', 'Spain', '0.5 to 5+ pts/m² by survey', 'LAZ, 1 km tiles', 'Compatible with CC BY 4.0, cite Instituto Geográfico Nacional'],
        ['IGN, LiDAR HD', 'France', '≥ 10 pts/m²', 'COPC LAZ, 1 km tiles', 'Licence Ouverte Etalab 2.0, "© IGN – LiDAR HD"'],
        ['AHN', 'Netherlands', 'About 10 to 20 pts/m² (AHN4)', 'LAZ / COPC', 'Open data; check the licence on ahn.nl'],
        ['USGS 3DEP', 'United States', '2 to 8+ pts/m²', 'LAZ, EPT', 'Public domain, credit "USGS 3DEP"'],
      ],
      caption: 'Main open LiDAR sources, December 2026. Check density and licence on each provider page before use.',
    },
    icgcCredit: 'Data from Catalonia: © Institut Cartogràfic i Geològic de Catalunya, CC BY 4.0. Keep this line on every screenshot, video or report that shows the points.',
    clipIcgc: { title: 'Open LiDAR: the Pont du Gard', lead: 'What open national LiDAR looks like once it is in the viewer: IGN LiDAR HD around the Pont du Gard, coloured from the BD ORTHO orthophoto, drawn with larger round points and a depth cue so the arches read. The camera orbits; halfway a clean model of the aqueduct derived from these points, its three tiers and their arches as simple solids, fades in on the scan and the camera closes in.', caption: 'IGN LiDAR HD around the Pont du Gard (France), with a model derived from the points (0.7 m RMS), in the browser.', credit: 'IGN – LiDAR HD, BD ORTHO (Licence Ouverte Etalab 2.0)' },
    toClasses: ['To hide ground, vegetation or buildings, see ', 'LAS point classification codes', '.'],
    toLasViewer: ['To open your own file, use the ', 'LAS and LAZ viewer', '; it reads COPC too.'],
    tryIt: ['Open your IFC and drop the tile into the ', 'free viewer', '. Nothing is uploaded.'],
  },
}

export const REALITY_POSTS_EN: BlogPost[] = buildRealityPosts(REALITY_TEXT_EN)
