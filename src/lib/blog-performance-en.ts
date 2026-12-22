import type { BlogPost, RichText } from './blog-posts'

// One post written on 2026-12-22: fast-ifc-viewer-browser-performance.
//
// One query, one page: "fast IFC viewer / IFC viewer performance / slow viewer".
//   why a big file kills the tab stays with large-ifc-file-browser-crash,
//   making the file smaller with reduce-ifc-file-size,
//   picking a tool with best-free-ifc-viewer.
//
// Honesty rules:
//   - Every figure is ours, from docs/DEVICE_PERFORMANCE.md ("Measured") and
//     docs/MODEL_LOADING.md (§16). No figure for another viewer, no "fastest".
//   - The frame rate of the 66 MB model is not settled (two runs disagree): say so.
//   - Not tested on a physical iPhone. The Safari limits are developer reports.
//
// Structure here, words in a table; the nine translations are in
// blog-i18n/performance-<lang>.ts.

const DATE = '2026-12-22'
const SLUG = 'fast-ifc-viewer-browser-performance'
const MODEL = 'https://www.ifcvieweronline.eu/?embed=1&model=/models/hotel-vela/BCN-IVO-ZZ-XX-M3-A-0002.ifc'

/** Text with one link in it: before, link text, after. */
type Linked = [string, string, string]
type Step = { title: string; body: string }

/** Every word of the post, in one language. */
export type PerformanceText = {
  lang?: string
  category: string
  title: string
  seoTitle: string
  seoDescription: string
  excerpt: string
  heroAlt: string
  keywords: string[]
  faqs: { q: string; a: string }[]
  /** Why each source matters: soft limit, kill at 2 GB, no event, private storage. */
  refNotes: [string, string, string, string]
  intro: [string, string]
  takeaways: string[]
  partsH: string
  partsTable: { headers: string[]; rows: string[][] }
  openH: string
  /** Before, the cited words (the browser's private storage), after. */
  open1: Linked
  /** Labels: one model first/again, three models first/again. */
  openBars: { title: string; labels: [string, string, string, string]; caption: string }
  open2: string
  turnH: string
  turn1: string
  turnBars: { title: string; labels: [string, string, string]; caption: string }
  turn2: string
  turnNote: string
  restH: string
  rest1: string
  /** Labels: 5 MB without/with, 66 MB without/with. */
  restBars: { title: string; labels: [string, string, string, string]; caption: string }
  phoneH: string
  /** Text with three citations: odd positions are the cited words. */
  phone1: [string, string, string, string, string, string, string]
  phoneList: string[]
  shot: { alt: string; caption: string }
  testH: string
  test1: string
  steps: Step[]
  /** Text with two links: normal, and with our improvements off. */
  compare: [string, string, string, string, string]
  otherH: string
  otherList: string[]
  otherMore: Linked
  otherCompare: Linked
  limitsH: string
  limits: string[]
  toolWhy: string
}

const EN: PerformanceText = {
  category: 'Tools & comparisons',
  title: 'What Makes an IFC Viewer Fast in the Browser, With Our Own Measurements',
  seoTitle: 'Fast IFC Viewer in the Browser: What to Test',
  seoDescription: 'What makes an IFC viewer fast or slow in the browser: opening, turning, idling and memory on phones, with our measurements and a five-minute test.',
  excerpt: 'Every IFC viewer says it is fast. Here is what "fast" is made of, what we measured in ours, what we could not prove, and a five-minute test you can run on any viewer with your own model.',
  heroAlt: 'Hotel Vela IFC model open in the browser in IFC Viewer Online',
  keywords: ['fast IFC viewer', 'IFC viewer performance', 'IFC viewer slow', 'fast BIM viewer online', 'IFC viewer large models', 'IFC viewer iPhone', 'smooth IFC viewer', 'browser IFC viewer GPU'],
  faqs: [
    { q: 'What is the fastest IFC viewer?', a: 'We have not found an independent test that compares them on the same files and computers, so we do not claim the title. Run the five-minute test in this article on two or three viewers with your own largest model: that answer is worth more than any ranking.' },
    { q: 'Why is my IFC viewer slow?', a: 'It depends on when. Slow to open: the file is being converted into 3D geometry. Slow to turn: too many pixels or too many objects for the graphics chip. Slow all the time, with the fan on: the viewer may be drawing even when nothing moves.' },
    { q: 'Does a browser IFC viewer use my graphics card?', a: 'Yes, through WebGL. On a laptop with two graphics chips the browser may pick the weaker one; the graphics settings of the operating system let you choose. The first conversion of an IFC depends mostly on the processor and on memory.' },
    { q: 'Can I open a large IFC file on an iPhone?', a: 'Sometimes. Memory is the limit, not speed. Above 120 MB our viewer asks before converting a file on a phone or tablet, because the page could close. On a computer it does not ask.' },
    { q: 'Are my files uploaded to make the viewer faster?', a: 'No. The IFC is converted on your own device and the result is kept in private browser storage on that device. That is why the second opening is faster.' },
  ],
  refNotes: [
    'A WebKit engineer describes a soft limit of around 1.5 GB per page on iPhone, lower on models with less memory.',
    'A developer reports pages ended at 2 GB on an iPhone 17 Pro. Apple has not confirmed the figure.',
    'A developer reports pages that end without the warning a site would need to react.',
    'The private browser storage where the converted model is kept.',
  ],
  intro: [
    'A viewer can open a model quickly and then stutter when you turn it. Another turns smoothly but keeps the fan running while you read a property. "Fast" is several different things, and each one has its own cause.',
    'We have just reworked how our viewer uses the graphics chip, the processor and the memory of each device. This is what we learned, with the numbers that went well and the ones that did not settle anything.',
  ],
  takeaways: [
    'Opening, turning, idling and memory are separate problems. Test them separately.',
    'The second opening of the same model took 0.70 s instead of 3.39 s in our test, because the conversion is kept.',
    'On a phone the limit is memory, not speed. A good viewer warns you before the page closes.',
    'Do not trust a "fastest viewer" claim, ours included. Test with your own model: it takes five minutes.',
  ],
  partsH: 'Slow in what way? Five different problems',
  partsTable: {
    headers: ['What you notice', 'What is behind it', 'What a good viewer does'],
    rows: [
      ['The first opening takes long', 'The IFC is text and has to be converted into 3D geometry', 'Converts in the background, so the page still responds'],
      ['The second opening takes just as long', 'The conversion was thrown away', 'Keeps the converted model on your device'],
      ['It stutters when you turn the model', 'Too many pixels or objects per frame', 'Draws fewer pixels while moving and all of them at rest'],
      ['The fan runs with nothing moving', 'The same picture is drawn over and over', 'Stops drawing until something changes'],
      ['The page closes or reloads by itself', 'The browser ran out of memory for that page', 'Sets limits per device and asks before a risky file'],
    ],
  },
  openH: 'Opening: convert once, then reuse it',
  open1: ['An IFC file describes a building; it does not contain triangles ready to draw. Converting it is the expensive part. Our viewer does it once, in the background, and keeps the result in ', 'private browser storage', ' on your device. The next time you open the same file, that step is skipped.'],
  openBars: {
    title: 'Time until the model is on screen',
    labels: ['One model, first time', 'One model, second time', 'Three models, first time', 'Three models, second time'],
    caption: 'Hotel Vela sample: architecture 5.2 MB, structure 1.4 MB, MEP 0.2 MB. Median of three rounds in Chromium on a computer with 12 cores and 16 GB, 24 September 2026, development version. Lower is better.',
  },
  open2: 'These are small files, so read the difference between first and second time, not the seconds: a large model takes much longer the first time. If you clear your browser data, the first time comes back.',
  turnH: 'Turning the model: fewer pixels while it moves',
  turn1: 'A modern screen has several million pixels, and the graphics chip has to fill them on every frame. For 60 frames per second there are 16.7 milliseconds for each one. This is what a 66 MB model cost on an integrated Intel chip, with no dedicated graphics card:',
  turnBars: {
    title: 'Graphics time per frame, 66 MB model',
    labels: ['Full resolution (2×)', 'Reduced (1.4×)', 'Basic (1×)'],
    caption: 'Measured on the graphics chip at 1920×1080, 22 December 2026. The numbers in brackets are pixels drawn per screen point on each axis. Lower is better.',
  },
  turn2: 'So when frames are slow, our viewer lowers the resolution only while the model is moving, and draws it sharp again as soon as you stop. If a step down gains less than 8%, it is undone: a blurrier picture that is no faster helps nobody.',
  turnNote: 'This does not fix everything. With a very large model the processor also limits the speed, and fewer pixels do not help there. In our tests the 5 MB model clearly turned more smoothly; with the 66 MB one, two runs contradicted each other, so we do not claim an improvement.',
  restH: 'At rest: do not draw the same picture again',
  rest1: 'Most of the time with a model is spent reading: a property, a list, a comment. Many 3D programs keep redrawing the same picture during that time. Ours now draws when the camera or the model changes, plus a slow check in case something was missed.',
  restBars: {
    title: 'Pictures drawn per second with nothing moving',
    labels: ['5 MB model, before', '5 MB model, now', '66 MB model, before', '66 MB model, now'],
    caption: 'First of two runs on a laptop busy with other work, 22 December 2026. In the second run: 15 to 1, and 10 to 2.5. We did not measure battery life. Lower is better.',
  },
  phoneH: 'iPhone, iPad and Android: memory is the limit',
  phone1: ['On a phone the problem is usually not speed. A WebKit engineer describes ', 'a soft limit of around 1.5 GB per page', ' on iPhone, and a developer reports ', 'pages ended at 2 GB', ' on an iPhone 17 Pro. Another reports that the page can end ', 'without any warning to the site', '. Safari then loads it again, opens the same model, and it can happen again. So we changed what the viewer does on phones and tablets:'],
  phoneList: [
    'It keeps less geometry in memory than on a computer.',
    'From 60 MB it does not validate the file automatically: you press Validate when you want it.',
    'From 120 MB it asks before converting. You can go ahead with "Try anyway".',
    'If the page closed with a model open, it comes back in a lighter mode. If it happens again straight away, it stops and lets you decide.',
    'If the browser takes the graphics chip away, the model is rebuilt with the same camera, hidden elements and colours.',
  ],
  shot: {
    alt: 'Notice in IFC Viewer Online on a phone: the device may not have enough memory for a 130 MB IFC file, with a Try anyway button',
    caption: 'The question for a 130 MB file, with its "Try anyway" button. Real viewer with an emulated iPhone 14 Pro screen; test file padded to that size.',
  },
  testH: 'Test any IFC viewer in five minutes',
  test1: 'Use your own largest model, the same computer and the same browser, with other programs closed. It works for any viewer, not only ours.',
  steps: [
    { title: 'Open the model and time it', body: 'Count until you can turn the building, not until the progress bar ends. Include the upload if the viewer sends the file to a server.' },
    { title: 'Try to use the page meanwhile', body: 'Open a menu while the model loads. If nothing responds, the viewer is doing the work in the same place that draws the page.' },
    { title: 'Close the tab and open the model again', body: 'If the second time takes as long as the first, the conversion is not being kept.' },
    { title: 'Turn the whole model, then get close', body: 'The complete view has the most objects. Inside a room there are fewer, but they fill more of the screen. It should follow your hand in both.' },
    { title: 'Leave it still for a minute', body: 'Look at your system monitor, or at the browser\'s own task manager in Chrome and Edge. Activity should drop almost to zero.' },
    { title: 'Repeat it on your phone', body: 'Use the model you would really open on site. See whether the viewer warns you or the page just closes.' },
  ],
  compare: ['You can also compare our viewer with itself. Open the ', 'sample hotel as it works today', ' and the ', 'same model without these drawing improvements', '. On a powerful computer you may see no difference, and that is a fair result too.'],
  otherH: 'When another tool suits you better',
  otherList: [
    'Federated models of several hundred MB on a phone: use a computer, or a service that prepares the model on its server.',
    'A computer with little memory and very large files every day: a desktop program is not held back by the memory limits of a browser tab.',
    'A file that is heavier than it should be: make it lighter first. It helps in every viewer.',
  ],
  otherMore: ['If your file does not open at all, start with ', 'why large IFC files crash the browser', '.'],
  otherCompare: ['To choose by features and price, see the ', 'comparison of free IFC viewers', '.'],
  limitsH: 'What we have not proved',
  limits: [
    'We have not tested on a physical iPhone. We used Safari\'s engine with an iPhone profile on a computer, and that does not reproduce Apple\'s memory limit.',
    'We have not compared our times with those of other viewers.',
    'Our numbers come from a few models and Linux computers. Yours will be different.',
  ],
  toolWhy: 'Open your largest model and run the test. It is free, with no account, and the file stays on your device.',
}

const shot = 'blog/images/ifc-viewer-large-file-phone-notice'

export function buildPerformancePosts(t: PerformanceText): BlogPost[] {
  const link = (l: Linked, to: string): RichText => [l[0], { text: l[1], to }, l[2]]
  const bars = (b: { title: string; labels: readonly string[]; caption: string }, unit: string, values: number[], good: number) => ({
    type: 'bars' as const, title: b.title, unit, caption: b.caption,
    items: b.labels.map((label, i) => ({ label, value: values[i], ...(i === good ? { highlight: true } : {}) })),
  })
  return [{
    slug: SLUG,
    ...(t.lang ? { lang: t.lang, translationKey: SLUG } : {}),
    date: DATE,
    dateModified: DATE,
    author: 'IFC Viewer Team',
    category: t.category,
    categorySlug: 'tools',
    title: t.title,
    seoTitle: t.seoTitle,
    seoDescription: t.seoDescription,
    excerpt: t.excerpt,
    readTimeMin: 7,
    heroImage: `blog/images/${SLUG}-1600x900.jpg`,
    heroAlt: t.heroAlt,
    heroCredit: 'IFC Viewer Online',
    heroImageVariants: [[1600, 900], [1200, 900], [1200, 1200]].map(([width, height]) => ({ src: `blog/images/${SLUG}-${width}x${height}.jpg`, width, height })),
    keywords: t.keywords,
    faqs: t.faqs,
    references: [
      { id: 'soft', title: 'Bug 277848: memory limit of web pages on iPhone', source: 'WebKit Bugzilla', year: '2024', url: 'https://bugs.webkit.org/show_bug.cgi?id=277848', note: t.refNotes[0] },
      { id: 'kill', title: 'Killed by jetsam (2048 MB limit) on iPhone 17 Pro', source: 'Apple Developer Forums', url: 'https://developer.apple.com/forums/thread/823061', note: t.refNotes[1] },
      { id: 'silent', title: 'Bug 300782: page ends without a WebGL event', source: 'WebKit Bugzilla', url: 'https://bugs.webkit.org/show_bug.cgi?id=300782', note: t.refNotes[2] },
      { id: 'opfs', title: 'Origin private file system', source: 'MDN Web Docs', url: 'https://developer.mozilla.org/en-US/docs/Web/API/File_System_API/Origin_private_file_system', note: t.refNotes[3] },
    ],
    content: [
      { type: 'p', text: t.intro[0] },
      { type: 'p', text: t.intro[1] },
      { type: 'takeaways', items: t.takeaways },

      { type: 'h2', text: t.partsH },
      { type: 'table', headers: t.partsTable.headers, rows: t.partsTable.rows },

      { type: 'h2', text: t.openH },
      { type: 'p', text: [t.open1[0], { text: t.open1[1], cite: 'opfs' }, t.open1[2]] },
      bars(t.openBars, ' s', [3.39, 0.7, 4.21, 1.39], 1),
      { type: 'p', text: t.open2 },

      { type: 'h2', text: t.turnH },
      { type: 'p', text: t.turn1 },
      bars(t.turnBars, ' ms', [19.4, 7.3, 5.5], 1),
      { type: 'p', text: t.turn2 },
      { type: 'callout', variant: 'info', text: t.turnNote },

      { type: 'h2', text: t.restH },
      { type: 'p', text: t.rest1 },
      bars(t.restBars, '', [34, 1.8, 14, 3], 1),

      { type: 'h2', text: t.phoneH },
      { type: 'p', text: [t.phone1[0], { text: t.phone1[1], cite: 'soft' }, t.phone1[2], { text: t.phone1[3], cite: 'kill' }, t.phone1[4], { text: t.phone1[5], cite: 'silent' }, t.phone1[6]] },
      { type: 'ul', items: t.phoneList },
      {
        type: 'image', localized: true, src: `${shot}.jpg`, width: 1179, height: 600,
        srcSet: [{ src: `${shot}-800.jpg`, width: 800 }, { src: `${shot}.jpg`, width: 1179 }],
        sizes: '(max-width: 860px) 100vw, 820px',
        alt: t.shot.alt, caption: t.shot.caption, credit: 'IFC Viewer Online',
      },

      { type: 'h2', text: t.testH },
      { type: 'p', text: t.test1 },
      { type: 'steps', items: t.steps },
      { type: 'p', text: [t.compare[0], { text: t.compare[1], href: MODEL }, t.compare[2], { text: t.compare[3], href: `${MODEL}&governor=0` }, t.compare[4]] },

      { type: 'h2', text: t.otherH },
      { type: 'ul', items: t.otherList },
      { type: 'p', text: link(t.otherMore, 'large-ifc-file-browser-crash') },
      { type: 'p', text: link(t.otherCompare, 'best-free-ifc-viewer') },
      { type: 'related', to: 'reduce-ifc-file-size' },

      { type: 'h2', text: t.limitsH },
      { type: 'ul', items: t.limits },
      { type: 'tool', id: 'viewer', why: t.toolWhy },
    ],
  }]
}

export const PERFORMANCE_POSTS_EN: BlogPost[] = buildPerformancePosts(EN)
