import type { BlogPost, ContentBlock, RichText } from './blog-posts'

// Four posts written on 2026-12-04 for the people who RECEIVE IFC models
// (BIM managers and coordinators at contractors and engineering firms), built
// around the free delivery control page (/delivery/, T-372):
//
// One query, one page (existing posts keep their own query):
//   "IFC delivery control / check IFC submissions"     → ifc-delivery-control-walkthrough
//     (the paid reception workspace preview stays with review-subcontractor-ifc-models)
//   "IDS template / sample IDS for subcontractors"     → ids-template-for-subcontractors
//     (what IDS is stays with ids-information-delivery-specification-guide)
//   "IFC handover acceptance ISO 19650 (receiver)"     → ifc-handover-acceptance-iso-19650
//     (the sender's checklist stays with iso19650-ifc-checklist and
//      how-to-check-ifc-model-before-delivery; the table with ifc-acceptance-criteria)
//   "verifiable IFC quality report for a client"       → verifiable-ifc-quality-report
//
// Every claim describes what /delivery/ does today (src/lib/delivery/*):
// files never leave the browser; the report carries the SHA-256 of the IFC and
// a fingerprint of the report; it proves "not edited" and "this exact file",
// not who ran it. The hosted, signed certificate and the receiving portal are
// Project plan only. No prices.
//
// Structure here, words in a table; the nine translations are in
// blog-i18n/delivery-control-<lang>.ts. Topic CTAs and the end lead form come
// from Blog.tsx.

const SITE = 'https://www.ifcvieweronline.eu'
const DATE = '2026-12-04'
const IDS_SAMPLE = '/samples/ids/subcontractor-delivery-baseline.ids'

const SLUG_WALK = 'ifc-delivery-control-walkthrough'
const SLUG_IDS = 'ids-template-for-subcontractors'
const SLUG_HANDOVER = 'ifc-handover-acceptance-iso-19650'
const SLUG_REPORT = 'verifiable-ifc-quality-report'

/** Text with one link in it: before, link text, after. */
export type Linked = [string, string, string]
type Faq = { q: string; a: string }
type Step = { title: string; body: string }
type Table = { headers: string[]; rows: string[][]; caption: string }
type Shot = { alt: string; caption: string }

type PostHead = {
  title: string
  seoTitle: string
  seoDescription: string
  excerpt: string
  heroAlt: string
  keywords: string[]
  faqs: Faq[]
}

/** Every word of the four posts, in one language. */
export type DeliveryControlText = {
  lang?: string
  catDelivery: string
  catValidation: string
  walk: PostHead & {
    intro1: string
    intro2: string
    takeaways: string[]
    problemH: string
    problem1: string
    problemList: string[]
    problem2: string
    packageH: string
    package1: string
    packageSteps: Step[]
    shotPackage: Shot
    package2: string
    sendH: string
    send1: string
    send2: string
    shotSupplier: Shot
    checkH: string
    check1: string
    check2: string
    shotSummary: Shot
    check3: Linked
    decideH: string
    decide1: string
    decideList: string[]
    decide2: string
    honestH: string
    honest1: string
    honestList: string[]
    demoTitle: string
    demoText: Linked
    earlyH: string
    early1: string
    relReview: string
    relCriteria: string
    relIds: string
    toolWhy: string
  }
  ids: PostHead & {
    intro1: string
    intro2: string
    takeaways: string[]
    whyH: string
    why1: string
    whyList: string[]
    why2: string
    rulesH: string
    rules: Step[]
    sampleH: string
    sample1: Linked
    sampleTable: Table
    sample2: string
    xmlH: string
    xml1: string
    xml2: string
    tryH: string
    trySteps: Step[]
    shotIds: Shot
    try2: string
    growH: string
    grow1: string
    growList: string[]
    callTitle: string
    callText: string
    relGuide: string
    relLocal: string
    relWalk: string
    toolWhy: string
  }
  handover: PostHead & {
    intro1: string
    intro2: string
    takeaways: string[]
    rolesH: string
    roles1: string
    rolesTable: Table
    roles2: string
    gatesH: string
    gates1: string
    gatesSteps: Step[]
    checklistH: string
    checklist1: string
    checklistTitle: string
    checklist: Array<{ label: string; hint: string }>
    fixH: string
    fix1: Linked
    fixList: Linked[]
    recordH: string
    record1: string
    shotSummary: Shot
    record2: string
    pitfallsH: string
    pitfalls: string[]
    demoTitle: string
    demoText: Linked
    relCriteria: string
    relSender: string
    relDocs: string
    toolWhy: string
  }
  report: PostHead & {
    intro1: string
    intro2: string
    takeaways: string[]
    trustH: string
    trust1: string
    trustList: string[]
    contentH: string
    content1: string
    contentTable: Table
    shotReport: Shot
    hashH: string
    hash1: string
    hash2: string
    verifyH: string
    verifySteps: Step[]
    shotVerified: Shot
    limitsH: string
    limits1: string
    limitsList: string[]
    limits2: string
    clientH: string
    client1: string
    clientList: string[]
    demoTitle: string
    demoText: Linked
    relExport: string
    relHandover: string
    relWalk: string
    toolWhy: string
  }
}

const prefix = (lang?: string) => (lang ? `/${lang}` : '')
const deliveryHref = (lang?: string) => `${SITE}/delivery/?demo=1${lang ? `&lang=${lang}` : ''}`
const fixHref = (lang: string | undefined, rule: string) => `${SITE}${prefix(lang)}/fix/${rule}/`
// Empty pieces are dropped: the translation segmenter does not keep empty strings.
const link = ([before, text, after]: Linked, href: string): RichText =>
  [before, { text, href }, after].filter((part) => part !== '')

const shot = (name: string, w: number, h: number, s: Shot): ContentBlock => ({
  type: 'image',
  src: `blog/images/${name}.jpg`,
  alt: s.alt,
  caption: s.caption,
  width: w,
  height: h,
  localized: true,
  sizes: '(max-width: 860px) 100vw, 820px',
  credit: 'IFC Viewer Online',
})

// The /fix/ guides linked from the handover checklist, in fixList order.
const HANDOVER_FIX_RULES = ['iso19650-filename', 'iso19650-project-info', 'missing-property-set', 'orphan-element', 'missing-classification']

/** The four posts in the language of `t`. */
export function buildDeliveryControlPosts(t: DeliveryControlText): BlogPost[] {
  const L = t.lang
  const i18n = (slug: string) => (L ? { lang: L, translationKey: slug } : {})
  const base = (slug: string, head: PostHead, category: string, categorySlug: string, readTimeMin: number) => ({
    slug,
    title: head.title,
    seoTitle: head.seoTitle,
    seoDescription: head.seoDescription,
    excerpt: head.excerpt,
    date: DATE,
    dateModified: DATE,
    author: 'IFC Viewer Online',
    category,
    categorySlug,
    readTimeMin,
    heroImage: `blog/images/${slug}-1600x900.jpg`,
    heroAlt: head.heroAlt,
    heroCredit: 'IFC Viewer Online',
    keywords: head.keywords,
    faqs: head.faqs,
    ...i18n(slug),
  })

  const w = t.walk
  const d = t.ids
  const h = t.handover
  const r = t.report

  return [
    {
      ...base(SLUG_WALK, w, t.catDelivery, 'delivery', 8),
      heroImage: 'screens/proof/delivery-result-light.jpg',
      content: [
        { type: 'p', text: w.intro1 },
        { type: 'p', text: w.intro2 },
        { type: 'takeaways', items: w.takeaways },
        { type: 'h2', text: w.problemH },
        { type: 'p', text: w.problem1 },
        { type: 'ul', items: w.problemList },
        { type: 'p', text: w.problem2 },
        { type: 'h2', text: w.packageH },
        { type: 'p', text: w.package1 },
        { type: 'steps', items: w.packageSteps },
        shot('delivery-control-requirements-package', 1600, 1268, w.shotPackage),
        { type: 'p', text: w.package2 },
        { type: 'h2', text: w.sendH },
        { type: 'p', text: w.send1 },
        { type: 'p', text: w.send2 },
        shot('delivery-control-supplier-link', 1600, 550, w.shotSupplier),
        { type: 'h2', text: w.checkH },
        { type: 'p', text: w.check1 },
        { type: 'p', text: w.check2 },
        shot('delivery-control-receiver-summary', 1600, 1080, w.shotSummary),
        { type: 'p', text: link(w.check3, `${SITE}${prefix(L)}/fix/`) },
        { type: 'h2', text: w.decideH },
        { type: 'p', text: w.decide1 },
        { type: 'ul', items: w.decideList },
        { type: 'p', text: w.decide2 },
        { type: 'h2', text: w.honestH },
        { type: 'p', text: w.honest1 },
        { type: 'ul', items: w.honestList },
        { type: 'callout', variant: 'tip', title: w.demoTitle, text: link(w.demoText, deliveryHref(L)) },
        { type: 'h2', text: w.earlyH },
        { type: 'p', text: w.early1 },
        { type: 'related', to: 'review-subcontractor-ifc-models', why: w.relReview },
        { type: 'related', to: 'ifc-acceptance-criteria', why: w.relCriteria },
        { type: 'related', to: SLUG_IDS, why: w.relIds },
        { type: 'tool', id: 'validator', why: w.toolWhy },
      ],
    },
    {
      ...base(SLUG_IDS, d, t.catValidation, 'validation', 9),
      heroImage: 'blog/images/delivery-control-ids-sample-results.jpg',
      content: [
        { type: 'p', text: d.intro1 },
        { type: 'p', text: d.intro2 },
        { type: 'takeaways', items: d.takeaways },
        { type: 'h2', text: d.whyH },
        { type: 'p', text: d.why1 },
        { type: 'ul', items: d.whyList },
        { type: 'p', text: d.why2 },
        { type: 'h2', text: d.rulesH },
        { type: 'steps', items: d.rules },
        { type: 'h2', text: d.sampleH },
        { type: 'p', text: link(d.sample1, `${SITE}${IDS_SAMPLE}`) },
        { type: 'table', headers: d.sampleTable.headers, rows: d.sampleTable.rows, caption: d.sampleTable.caption },
        { type: 'p', text: d.sample2 },
        { type: 'h2', text: d.xmlH },
        { type: 'p', text: d.xml1 },
        { type: 'code', lang: 'xml', text: IDS_XML_EXCERPT },
        { type: 'p', text: d.xml2 },
        { type: 'h2', text: d.tryH },
        { type: 'steps', items: d.trySteps },
        shot('delivery-control-ids-sample-results', 1600, 810, d.shotIds),
        { type: 'p', text: d.try2 },
        { type: 'h2', text: d.growH },
        { type: 'p', text: d.grow1 },
        { type: 'ul', items: d.growList },
        { type: 'callout', variant: 'info', title: d.callTitle, text: d.callText },
        { type: 'related', to: 'ids-information-delivery-specification-guide', why: d.relGuide },
        { type: 'related', to: 'ids-check-local-workflow', why: d.relLocal },
        { type: 'related', to: SLUG_WALK, why: d.relWalk },
        { type: 'tool', id: 'validator', why: d.toolWhy },
      ],
    },
    {
      ...base(SLUG_HANDOVER, h, t.catDelivery, 'delivery', 9),
      heroImage: 'blog/images/delivery-control-receiver-summary.jpg',
      content: [
        { type: 'p', text: h.intro1 },
        { type: 'p', text: h.intro2 },
        { type: 'takeaways', items: h.takeaways },
        { type: 'h2', text: h.rolesH },
        { type: 'p', text: h.roles1 },
        { type: 'table', headers: h.rolesTable.headers, rows: h.rolesTable.rows, caption: h.rolesTable.caption },
        { type: 'p', text: h.roles2 },
        { type: 'h2', text: h.gatesH },
        { type: 'p', text: h.gates1 },
        { type: 'steps', items: h.gatesSteps },
        { type: 'h2', text: h.checklistH },
        { type: 'p', text: h.checklist1 },
        { type: 'bimo-checklist', id: `${SLUG_HANDOVER}${L ? `-${L}` : ''}`, title: h.checklistTitle, items: h.checklist.map((c) => ({ label: c.label, hint: c.hint })) },
        { type: 'h2', text: h.fixH },
        { type: 'p', text: link(h.fix1, `${SITE}${prefix(L)}/fix/`) },
        ...h.fixList.map((f, i): ContentBlock => ({ type: 'p', text: link(f, fixHref(L, HANDOVER_FIX_RULES[i])) })),
        { type: 'h2', text: h.recordH },
        { type: 'p', text: h.record1 },
        shot('delivery-control-receiver-summary', 1600, 1080, h.shotSummary),
        { type: 'p', text: h.record2 },
        { type: 'h2', text: h.pitfallsH },
        { type: 'ul', items: h.pitfalls },
        { type: 'callout', variant: 'tip', title: h.demoTitle, text: link(h.demoText, deliveryHref(L)) },
        { type: 'related', to: 'ifc-acceptance-criteria', why: h.relCriteria },
        { type: 'related', to: 'iso19650-ifc-checklist', why: h.relSender },
        { type: 'related', to: 'ifc-model-handover-documentation', why: h.relDocs },
        { type: 'tool', id: 'fix-guides', why: h.toolWhy },
      ],
    },
    {
      ...base(SLUG_REPORT, r, t.catValidation, 'validation', 8),
      heroImage: 'screens/proof/delivery-report.jpg',
      content: [
        { type: 'p', text: r.intro1 },
        { type: 'p', text: r.intro2 },
        { type: 'takeaways', items: r.takeaways },
        { type: 'h2', text: r.trustH },
        { type: 'p', text: r.trust1 },
        { type: 'ul', items: r.trustList },
        { type: 'h2', text: r.contentH },
        { type: 'p', text: r.content1 },
        { type: 'table', headers: r.contentTable.headers, rows: r.contentTable.rows, caption: r.contentTable.caption },
        shot('delivery-control-report-html', 1600, 1228, r.shotReport),
        { type: 'h2', text: r.hashH },
        { type: 'p', text: r.hash1 },
        { type: 'code', lang: 'text', text: HASH_EXAMPLE },
        { type: 'p', text: r.hash2 },
        { type: 'h2', text: r.verifyH },
        { type: 'steps', items: r.verifySteps },
        shot('delivery-control-report-verified', 1600, 846, r.shotVerified),
        { type: 'h2', text: r.limitsH },
        { type: 'p', text: r.limits1 },
        { type: 'ul', items: r.limitsList },
        { type: 'p', text: r.limits2 },
        { type: 'h2', text: r.clientH },
        { type: 'p', text: r.client1 },
        { type: 'ol', items: r.clientList },
        { type: 'callout', variant: 'tip', title: r.demoTitle, text: link(r.demoText, deliveryHref(L)) },
        { type: 'related', to: 'ifc-model-handover-documentation', why: r.relExport },
        { type: 'related', to: SLUG_HANDOVER, why: r.relHandover },
        { type: 'related', to: SLUG_WALK, why: r.relWalk },
        { type: 'tool', id: 'validator', why: r.toolWhy },
      ],
    },
  ]
}

const IDS_XML_EXCERPT = `<specification name="Walls state whether they are external and load-bearing"
               ifcVersion="IFC2X3 IFC4 IFC4X3_ADD2">
  <applicability minOccurs="0" maxOccurs="unbounded">
    <entity><name><simpleValue>IFCWALL</simpleValue></name></entity>
  </applicability>
  <requirements>
    <property dataType="IFCBOOLEAN" cardinality="required">
      <propertySet><simpleValue>Pset_WallCommon</simpleValue></propertySet>
      <baseName><simpleValue>IsExternal</simpleValue></baseName>
    </property>
    <property dataType="IFCBOOLEAN" cardinality="required">
      <propertySet><simpleValue>Pset_WallCommon</simpleValue></propertySet>
      <baseName><simpleValue>LoadBearing</simpleValue></baseName>
    </property>
  </requirements>
</specification>`

const HASH_EXAMPLE = `File            BCN-IVO-ZZ-XX-M3-S-0001.ifc
File SHA-256    b325…e8fcf   (changes if one byte of the IFC changes)
Checked         2026-12-04 10:42
Fingerprint     c4a3…39403   (SHA-256 of the report itself)`

const EN: DeliveryControlText = {
  catDelivery: 'Delivery & ISO 19650',
  catValidation: 'Validation',
  walk: {
    title: 'IFC Delivery Control: Set the Requirements Once, Check Every Submission',
    seoTitle: 'IFC Delivery Control: Check Submissions Before Accepting',
    seoDescription: 'Write the requirements for an IFC delivery once, send subcontractors a link and check every submission in the browser before you accept it. Free walkthrough.',
    excerpt: 'Most IFC deliveries are accepted on trust and rejected weeks later. A walkthrough of a free, browser-only way to fix that: one requirements package, a link for subcontractors, a batch check of what arrives and a report for every file.',
    heroAlt: 'Delivery control page with four submitted IFC models checked against one requirements package, one meeting it and three not',
    keywords: ['IFC delivery control', 'check IFC submissions', 'accept or reject IFC model', 'subcontractor IFC delivery requirements', 'IFC submission check', 'IFC requirements package'],
    faqs: [
      { q: 'Do subcontractors need an account to check their IFC?', a: 'No. They open the link you send them, drop their IFC files and get a report. The check runs in their browser and nothing is uploaded.' },
      { q: 'What can a requirements package contain?', a: 'A minimum Health Score with the rule profile behind it, an IDS file the model must pass, and an ISO 19650 file-name convention. You can use one, two or all three.' },
      { q: 'Is the accept or reject decision stored online?', a: 'Not today. It is kept in your browser, keyed to the package and the exact file. Export the summary as CSV or PDF to keep a record. A hosted history goes with the Project plan.' },
      { q: 'Can I send the failures back to the authoring tool?', a: 'Yes. Export BCF for one file or for all failing files: element issues and IDS failures open as topics in Revit, Archicad, Tekla or any BCF-aware tool.' },
    ],
    intro1: 'On most projects an IFC delivery is accepted the moment it lands in the shared folder. Somebody opens it two weeks later, finds the walls have no properties and the file name breaks the convention, and the argument starts: what exactly did we ask for, and when?',
    intro2: 'Delivery control is the boring fix: write down what each delivery must meet, give the sender a way to check before sending, and check what arrives against the same list. This post walks through doing that with the free delivery control page, step by step, with the decisions that matter at each step.',
    takeaways: [
      'One requirements package per delivery: minimum Health Score, IDS and ISO 19650 file name.',
      'Subcontractors check their own files from a link before sending them. Nothing is uploaded.',
      'You check several submissions at once and get pass or fail per requirement, per file.',
      'Every file gets a report with its SHA-256, so you can tell later whether a report or a model was changed.',
      'Accept or reject per file, then export CSV, PDF or BCF.',
    ],
    problemH: 'Why deliveries get accepted that should not be',
    problem1: 'The requirements usually exist. They are spread over a BIM execution plan, an EIR appendix and an email from three months ago. That causes three predictable problems:',
    problemList: [
      'The sender cannot check against them, so the first check happens at your desk, after the deadline.',
      'Each reviewer checks something different, so two coordinators reach two verdicts on the same file.',
      'Nothing records which version of the model was checked, so "we fixed it" and "it still fails" are both unprovable.',
    ],
    problem2: 'The cure is not a longer BEP. It is a short, checkable list that both sides run the same way.',
    packageH: 'Step 1: write the requirements package',
    package1: 'Open the delivery control page and stay on the first tab. A package describes one delivery, for example "Structural model, stage 2". Fill it in this order:',
    packageSteps: [
      { title: 'Name the delivery and the issuer', body: 'The title and your company appear on every report the subcontractor produces, so a report can never be mistaken for another package.' },
      { title: 'Set a minimum Health Score', body: 'Pick the rule profile that matches the stage. Early in design, a score around 70 on the quality rules is realistic; for handover you will want more. Start lower than you think: you can raise it once suppliers pass.' },
      { title: 'Attach an IDS', body: 'Import your own .ids or start from an example. Keep it short at first: three to five specifications that every authoring tool can export.' },
      { title: 'Add the ISO 19650 file name', body: 'Fields, allowed codes and separator. This catches the easiest failure of all before anyone opens the model.' },
    ],
    shotPackage: {
      alt: 'Requirements package form with title, issuer, minimum Health Score, an IDS and the ISO 19650 file-name fields',
      caption: 'The requirements package: score, IDS and file name in one place. Capture of the delivery control page with its demo data.',
    },
    package2: 'Download the package as a file and keep it with the BEP. It is plain JSON, so it can be versioned, attached to a contract appendix and reopened on this page at any time. A bare .ids file also opens as a package.',
    sendH: 'Step 2: send the link to the subcontractor',
    send1: 'Copy the subcontractor link. The whole package travels inside the link, after the # sign, so it is never sent to a server. Whoever opens it sees your requirements, locked, and a drop zone. They do not need an account or a licence.',
    send2: 'If your IDS is large, the link becomes too long to share safely and the page tells you so. Send the package file instead: the subcontractor opens it on the same page and gets exactly the same check.',
    shotSupplier: {
      alt: 'Supplier view opened from a link, with the locked requirements and a drop zone for IFC files',
      caption: 'What the subcontractor sees: your requirements, locked, and a place to drop their files.',
    },
    checkH: 'Step 3: check what arrives',
    check1: 'On the second tab, drop the IFC files you received, several at once. Each one is checked in turn in a background worker: Health Score rules, then the IDS, then the file name. The model is never loaded into the 3D scene, so a batch of large files does not freeze the page.',
    check2: 'You can also drop the reports that subcontractors sent you. The page checks that each report was not edited after the check and, when the IFC is dropped too, that the report belongs to that exact file.',
    shotSummary: {
      alt: 'Summary table with four IFC files, their Health Score, IDS and file-name results and accept or reject buttons',
      caption: 'Four submissions against one package: one meets it, two fail the IDS, one fails the file name.',
    },
    check3: ['Open the details of a failing file to see which rule or IDS specification failed and on how many elements. Each rule comes with the short fix for the authoring tool, the same text as the ', 'IFC fix guides', ', so you can paste it into your reply.'],
    decideH: 'Step 4: decide, and keep the record',
    decide1: 'Accept or reject each file. A good habit is to decide on the evidence only:',
    decideList: [
      'Meets every requirement: accept. If you still have doubts, the requirement is missing from the package; add it for the next round.',
      'Fails the file name only: reject, it takes the sender a minute to fix.',
      'Fails the IDS on a few elements: reject with the BCF, so the sender lands on those elements.',
      'Fails the score badly: reject and send the report; the fix list tells them where to start.',
    ],
    decide2: 'Export the summary as CSV for your log or as PDF for the meeting minutes, and BCF for the files you rejected. The CSV is safe to open in a spreadsheet: cells that could run as formulas are escaped.',
    honestH: 'What this does not do (yet)',
    honest1: 'Everything above is free and runs in your browser. It is deliberately limited:',
    honestList: [
      'Decisions are kept in this browser. Another coordinator on another machine does not see them unless you send the export.',
      'A report shows changes made by hand and says which file it describes. It does not prove who ran the check, and somebody with the technical skill could build another one: when it matters, drop the IFC yourself and the result is worked out again.',
      'There is no inbox: files still reach you by email or a shared folder.',
    ],
    demoTitle: 'Try it with sample data',
    demoText: ['The ', 'delivery control demo', ' opens with a filled-in package and four sample models already checked. Change a requirement and drop the files again to see the verdicts move.'],
    earlyH: 'If you receive models every week',
    early1: 'A receiving portal, a hosted history of every submission and decision, and notifications when a delivery arrives go with the Project plan, which starts with a free pilot. Ask for a place at the bottom of the delivery control page. What is free today stays free.',
    relReview: 'The receiving workspace in preview: an inbox, decisions and a log for the whole team.',
    relCriteria: 'How to write acceptance criteria both sides agree to before the first delivery.',
    relIds: 'A short IDS you can send subcontractors today, with a sample file.',
    toolWhy: 'Check a single model with all 45 rules and see each issue in 3D.',
  },
  ids: {
    title: 'An IDS Your Subcontractors Can Actually Meet (Sample File Included)',
    seoTitle: 'IDS Template for Subcontractors: A Sample File That Works',
    seoDescription: 'Most project IDS files fail every delivery on day one. Five rules for writing one subcontractors can meet, and a free sample IDS file to start from.',
    excerpt: 'An IDS that fails every model on the first delivery teaches suppliers to ignore it. How to write a project IDS that every authoring tool can meet, with a sample file you can download, adapt and run before you send it.',
    heroAlt: 'IDS check results in the browser for a sample IDS with five specifications against several IFC models',
    keywords: ['IDS template', 'sample IDS file', 'IDS for subcontractors', 'information delivery specification example', 'write IDS file', 'IDS requirements project'],
    faqs: [
      { q: 'Which IFC versions does the sample IDS cover?', a: 'IFC2X3, IFC4 and IFC4X3_ADD2. Each specification declares all three, so it runs on models from older and newer exporters.' },
      { q: 'Can I edit the sample IDS?', a: 'Yes. It is plain XML under the buildingSMART IDS 1.0 schema. Change the classes, property sets and properties in a text editor or in any IDS editor, then run it again before sending it.' },
      { q: 'Why are the applicability minimums set to zero?', a: 'So a model with no slabs or no spaces does not fail just because that class is absent. A requirement should check the elements that exist, not demand elements a discipline does not model.' },
      { q: 'Does the check upload my model or my IDS?', a: 'No. The IDS check runs in your browser, on the validator page or on the delivery control page.' },
    ],
    intro1: 'The first IDS on a project is usually written from the EIR: every property anyone ever asked for, on every class. The first delivery fails on thousands of elements, the subcontractor says the tool cannot export it, and after two rounds nobody runs the IDS any more.',
    intro2: 'An IDS is only useful if the people who receive it can meet it. This post sets out five rules for a project IDS that works on the first delivery, explains a short sample file you can download, and shows how to run it on real models before you send it to anyone.',
    takeaways: [
      'Start with three to five specifications that every authoring tool can export.',
      'Use the standard property sets (Pset_WallCommon, Pset_SlabCommon) before custom ones.',
      'Set applicability minimums to zero, so a missing class is not a failure.',
      'Run the IDS on real models from each discipline before sending it.',
      'Grow it one stage at a time, and tell suppliers before each new specification.',
    ],
    whyH: 'Why most project IDS files fail on day one',
    why1: 'Look at a few project IDS files that suppliers gave up on and the same mistakes appear:',
    whyList: [
      'Custom property sets nobody has mapped: "ABC_Structural.FireClass" instead of the standard Pset_WallCommon.FireRating.',
      'Values the exporter writes differently: a requirement for "REI 60" when the model says "REI60" or "60".',
      'Applicability with a required minimum: "the model must contain at least one IfcSpace" sent to the structural engineer.',
      'One specification per EIR line, so a single missing property produces dozens of failing specifications.',
    ],
    why2: 'None of these is a modelling problem. They are writing problems, and the subcontractor cannot fix them from their side.',
    rulesH: 'Five rules for an IDS suppliers can meet',
    rules: [
      { title: 'Begin with what every tool exports', body: 'Names, the common property sets and a material. Revit, Archicad, Tekla, Allplan and Vectorworks all write these with their default IFC settings, so the first delivery can pass.' },
      { title: 'Prefer standard property sets', body: 'Pset_WallCommon, Pset_SlabCommon, Pset_DoorCommon. Custom sets need a mapping file in each tool; ask for them only when the standard sets cannot carry the information.' },
      { title: 'Check presence before values', body: 'Ask first that IsExternal exists as a boolean. Once everyone exports it, restrict the value. A value restriction on day one fails on spelling, not on content.' },
      { title: 'Keep applicability honest', body: 'Use minOccurs="0" unless the delivery really must contain that class. The architect does not deliver beams; the structural engineer does not deliver spaces.' },
      { title: 'Run it before you send it', body: 'Check the IDS against one real model from each discipline. If your own sample models fail, the IDS is wrong, not the suppliers.' },
    ],
    sampleH: 'A sample IDS to start from',
    sample1: ['The ', 'sample IDS file (subcontractor-delivery-baseline.ids)', ' follows those rules. It has five specifications, declares IFC2X3, IFC4 and IFC4X3_ADD2, and validates against the buildingSMART IDS 1.0 schema. Free to reuse and adapt.'],
    sampleTable: {
      headers: ['Specification', 'Applies to', 'Requires'],
      rows: [
        ['Building elements have a name', 'Walls, slabs, columns, beams, doors, windows', 'Name attribute'],
        ['Walls state whether they are external and load-bearing', 'Walls', 'Pset_WallCommon.IsExternal and LoadBearing, boolean'],
        ['Walls have a material', 'Walls', 'Any material assignment'],
        ['Slabs state whether they are load-bearing', 'Slabs', 'Pset_SlabCommon.LoadBearing, boolean'],
        ['Spaces have a long name', 'Spaces', 'LongName attribute'],
      ],
      caption: 'The five specifications of the sample IDS.',
    },
    sample2: 'It is deliberately modest. It will not prove a model is fit for quantity take-off or facility management. It proves the model is identifiable, structurally described and readable, which is what you need before any other check makes sense.',
    xmlH: 'What one specification looks like',
    xml1: 'Every specification has the same two parts: which elements it applies to, and what those elements must have. This is the wall specification from the sample:',
    xml2: 'Two details make it easy to meet. dataType="IFCBOOLEAN" accepts the true or false every exporter writes, and there is no value restriction, so it checks that the information is there, not how it is spelled. When every supplier passes, you can add a value restriction in the next stage.',
    tryH: 'Run it before you send it',
    trySteps: [
      { title: 'Download the sample IDS', body: 'Or your own adaptation of it.' },
      { title: 'Open the delivery control page', body: 'On the requirements tab, choose "Import .ids file" and pick the IDS.' },
      { title: 'Drop real models from each discipline', body: 'Your architect, structure and MEP models from a past project are ideal. Nothing is uploaded.' },
      { title: 'Read the failing specifications', body: 'If one fails on every model, rewrite it before anyone else sees it.' },
    ],
    shotIds: {
      alt: 'Delivery check with the sample IDS: four models, how many of the five specifications each one passes, and the result',
      caption: 'The sample IDS run on the demo models. Only specifications that found something to check count as passed: a model with no slabs does not pass the slab one, and does not fail it either.',
    },
    try2: 'When it passes on your own models, send it with the delivery control link. Subcontractors run exactly the same check before they deliver, so the first time you see their model, the IDS has already been met or the gaps are already known.',
    growH: 'Growing the IDS over the project',
    grow1: 'Add specifications as the project moves through stages, never all at once:',
    growList: [
      'Concept and scheme design: names, common property sets, materials.',
      'Technical design: classification codes, fire ratings, acoustic ratings on the elements that need them.',
      'Construction: product data and identifiers the site and the facility manager will use.',
      'Handover: the asset properties from the EIR, checked by value, not just presence.',
    ],
    callTitle: 'Tell suppliers before each new specification',
    callText: 'Publish the new IDS one stage ahead, with the date it applies from. A requirement that appears the day of the deadline is a requirement that will be argued, not met.',
    relGuide: 'What IDS is and how its six facets work, with the most common mistakes.',
    relLocal: 'Running an IDS on every delivery without uploading the model.',
    relWalk: 'Sending the IDS with a requirements package and checking what comes back.',
    toolWhy: 'The validator runs IDS files too, alongside the 45 quality rules.',
  },
  handover: {
    title: 'IFC Handover Acceptance Under ISO 19650: A Checklist for the Receiving Party',
    seoTitle: 'IFC Handover Acceptance (ISO 19650): Receiver Checklist',
    seoDescription: 'Who reviews, authorises and accepts IFC models under ISO 19650, and a practical checklist for the party that receives them at handover.',
    excerpt: 'ISO 19650 says information must be reviewed and accepted before it moves on. It does not tell you what to open first. A practical acceptance checklist for the party receiving IFC models, with the checks that can be automated and the ones that cannot.',
    heroAlt: 'Summary of an IFC handover check with the result per requirement for each model and the accept and reject decisions',
    keywords: ['IFC handover checklist', 'ISO 19650 acceptance', 'review and accept information model', 'IFC model acceptance', 'BIM handover check', 'information model acceptance criteria'],
    faqs: [
      { q: 'Who accepts the information model under ISO 19650?', a: 'The appointing party (the client) accepts it, after the lead appointed party has reviewed and authorised the information from its delivery team. Each task team checks its own work before sharing it.' },
      { q: 'What should IFC acceptance be checked against?', a: 'Against the information requirements and acceptance criteria agreed in the appointment, not against what the reviewer expects. If a criterion is not written down, it cannot be a reason for rejection.' },
      { q: 'Can acceptance be fully automated?', a: 'No. Schema, naming, properties and IDS checks can be automated and should be. Whether the design answers the brief still needs a person.' },
      { q: 'What should be kept as a record of acceptance?', a: 'The decision, the exact file it applies to (its hash), the requirements it was checked against and the report of the check, together.' },
    ],
    intro1: 'ISO 19650 is clear that information is reviewed before it is shared, authorised before it is delivered, and accepted by the party that receives it. It is much less clear about what a BIM coordinator should actually open, run and write down when twenty IFC files arrive the week before handover.',
    intro2: 'This post is for the receiving side: the lead appointed party collecting its suppliers\' models, or the client\'s information manager receiving the whole delivery. It maps the roles to concrete checks, gives a checklist you can tick, and shows how to keep a record that survives the inevitable dispute.',
    takeaways: [
      'Each party checks before passing information on; the receiver checks again against the agreed criteria.',
      'Check against written requirements only: if it is not in the EIR or the acceptance criteria, it is not a reason to reject.',
      'Automate the mechanical checks: file name, schema, Health Score, IDS.',
      'Keep the record: decision, file hash, requirements and report together.',
    ],
    rolesH: 'Who checks what',
    roles1: 'The standard describes the same information being checked several times on its way to the client. Each check has a different purpose:',
    rolesTable: {
      headers: ['Party', 'What they do with the IFC', 'Against what'],
      rows: [
        ['Task team (e.g. the structural subcontractor)', 'Quality check of their own model before sharing it', 'The task information requirements and the project standards'],
        ['Lead appointed party (e.g. the main contractor)', 'Review and authorise the combined delivery from its team', 'The exchange information requirements and acceptance criteria'],
        ['Appointing party (the client)', 'Review and accept the information model', 'The exchange information requirements, acceptance criteria and the information delivery plan'],
      ],
      caption: 'The checks along the delivery chain, simplified from the ISO 19650 information delivery process.',
    },
    roles2: 'In practice the most failures are caught, or missed, by the lead appointed party: it is the first receiver who did not make the model. That is where a repeatable check pays off.',
    gatesH: 'Three gates for every IFC',
    gates1: 'Run the checks in this order. Each gate is cheaper than the next, and a failure at one gate means you do not need the next:',
    gatesSteps: [
      { title: 'Gate 1: is it the right file?', body: 'File name against the naming convention, schema version, project and author information in the header. A minute per file, and fully automatic.' },
      { title: 'Gate 2: is it a sound model?', body: 'Spatial structure, orphan elements, duplicate GUIDs, missing property sets, a minimum Health Score. Automatic, with the failures shown in 3D.' },
      { title: 'Gate 3: does it carry what was asked?', body: 'The project IDS: classes, properties, classifications and values the information requirements specify. Automatic, as long as the requirements were written as an IDS.' },
    ],
    checklistH: 'The handover acceptance checklist',
    checklist1: 'Use this for each IFC at handover. Ticks are kept in your browser while you work.',
    checklistTitle: 'IFC handover acceptance',
    checklist: [
      { label: 'The file name follows the project naming convention', hint: 'Project, originator, volume, level, type, role and number, with the agreed codes and separator.' },
      { label: 'The schema is the one agreed in the appointment', hint: 'IFC2X3, IFC4 or IFC4X3, as the information requirements specify.' },
      { label: 'Project, author and organisation are filled in', hint: 'IfcProject name and long name, the file header author and organisation.' },
      { label: 'Every element sits in the spatial structure', hint: 'No orphans; site, building or facility, storeys or parts as appropriate.' },
      { label: 'GlobalIds are unique and stable', hint: 'Duplicates break issue tracking and comparisons between revisions.' },
      { label: 'The Health Score meets the agreed minimum', hint: 'With the rule profile named in the acceptance criteria.' },
      { label: 'The project IDS passes', hint: 'Or every failure is listed and agreed as an exception.' },
      { label: 'Classification is present where required', hint: 'Uniclass, OmniClass, CCS or the system the project uses.' },
      { label: 'Coordinates and georeferencing match the shared origin', hint: 'Overlay the model with the others before accepting it.' },
      { label: 'The decision is recorded with the file hash and the report', hint: 'So the decision refers to that exact file and nothing else.' },
    ],
    fixH: 'When an item fails: send the fix, not just the failure',
    fix1: ['A rejection that only says "fails" costs a round trip. Each validator rule has a public ', 'fix guide', ' with the steps for each authoring tool. The ones that come up most at handover:'],
    fixList: [
      ['File name rejected: ', 'ISO 19650 file name', ''],
      ['Project information missing: ', 'ISO 19650 project information', ''],
      ['Properties missing: ', 'missing property set', ''],
      ['Elements outside the structure: ', 'orphan elements', ''],
      ['No classification: ', 'missing classification', ''],
    ],
    recordH: 'Keep a record that survives the dispute',
    record1: 'Months later, someone will ask why a model was accepted. "It looked fine" is not an answer. A useful record has four parts, and they only work together: the decision, the exact file (its SHA-256), the requirements it was checked against, and the report of the check.',
    shotSummary: {
      alt: 'Delivery summary with the result of each requirement per file and the accept and reject decisions',
      caption: 'A summary per delivery: what each file was checked against, the result and the decision. Exportable as CSV or PDF.',
    },
    record2: 'The delivery control page produces all four. Export the summary as CSV for the delivery register, keep the per-file reports next to the models, and keep the requirements package file with the BEP. If a model is replaced, its hash changes, so an old decision can never be mistaken for a decision about the new file.',
    pitfallsH: 'Common mistakes at handover',
    pitfalls: [
      'Accepting on the strength of the sender\'s report alone, without checking it was not edited and that it describes the file you received.',
      'Rejecting for criteria that were never written down. Write them into the next package instead.',
      'Changing the requirements during the review. Any change applies to the next delivery, with notice.',
      'Checking only the federated model. Each file must pass on its own; federation hides the origin of a problem.',
    ],
    demoTitle: 'See the checklist automated',
    demoText: ['The ', 'delivery control demo', ' runs gates 1 to 3 on four sample models against one package and shows the summary you would keep for the record.'],
    relCriteria: 'The one-page acceptance table to agree before the first delivery.',
    relSender: 'The same standard from the sender\'s side: what to check before submitting.',
    relDocs: 'What to hand over with the IFC so the receiver can verify it.',
    toolWhy: 'Step-by-step fixes for every rule, per authoring tool.',
  },
  report: {
    title: 'How to Prove IFC Model Quality to Your Client With a Report They Can Verify',
    seoTitle: 'IFC Quality Report Your Client Can Verify',
    seoDescription: 'A screenshot of a green score proves nothing. How to give a client an IFC quality report they can check for themselves: file hash, fingerprint, requirements.',
    excerpt: 'Clients have learned not to trust a screenshot of a green score. A quality report is only evidence if the client can check two things on their own: that it describes the exact file they received, and that nobody edited it after the check.',
    heroAlt: 'IFC delivery check report with the verdict, the result of each requirement, the file SHA-256 and the report fingerprint',
    keywords: ['IFC quality report', 'prove BIM model quality', 'verifiable IFC report', 'IFC model quality certificate', 'IFC SHA-256 hash', 'BIM quality evidence client'],
    faqs: [
      { q: 'What is the report fingerprint?', a: 'The SHA-256 of the report\'s content. If anyone changes a result, a score or a date in the report, the fingerprint no longer matches and the page says the report was edited after the check.' },
      { q: 'How does the client know the report is about their file?', a: 'The report carries the SHA-256 of the IFC. When the client drops the report and the IFC together, the page confirms whether they are the same file.' },
      { q: 'Does the report prove who ran the check?', a: 'No. It shows whether the report was changed by hand and which file it describes. A hosted certificate signed by our server, which also proves when and where it was run, can be bought for one model.' },
      { q: 'Is the report an official certification?', a: 'No. It is an automatic check against the requirements you set. It says so on the report itself.' },
    ],
    intro1: 'Every BIM consultant has sent a client a screenshot of a green dashboard. Every client has learned that a screenshot proves very little: it might be another file, an older revision, or a nicer number typed in.',
    intro2: 'A quality report becomes evidence when the client can check it without trusting you. This post explains what such a report must contain, how a file hash and a report fingerprint make it checkable, how your client verifies it in a minute, and where the limits are.',
    takeaways: [
      'State the requirements the model was checked against, not just a score.',
      'Bind the report to the file with its SHA-256.',
      'Make edits detectable with a fingerprint of the report itself.',
      'Let the client verify both in their own browser, without an account.',
      'Be clear about what it does not prove: who ran it.',
    ],
    trustH: 'Why clients do not trust quality claims',
    trust1: 'A client receiving "the model scored 92" has no way to answer three questions:',
    trustList: [
      'Which file? IFC exports get renamed and re-exported constantly; the score may belong to last week\'s version.',
      'Against what? 92 on whose rules? A score without the requirements behind it cannot be compared with anything.',
      'Untouched? A PDF or a spreadsheet can be edited by anyone who has it.',
    ],
    contentH: 'What a verifiable report contains',
    content1: 'The report the delivery control page writes for every checked file answers each question with something the client can recompute:',
    contentTable: {
      headers: ['Part', 'What it says', 'Why it matters'],
      rows: [
        ['Requirements', 'Package title, issuer, minimum score, IDS, naming convention', 'The client sees what was asked, not just the outcome'],
        ['Verdict per requirement', 'Score against the minimum, IDS specifications passed, file name', 'A failure points at a requirement, not at a feeling'],
        ['What to fix', 'Failing rules with the number of elements and the fix', 'The report is useful to the modeller too'],
        ['File SHA-256', 'Hash of the exact IFC that was checked', 'Binds the report to one file'],
        ['Report fingerprint', 'SHA-256 of the report content', 'Any later edit is detectable'],
      ],
      caption: 'Contents of a delivery check report.',
    },
    shotReport: {
      alt: 'HTML delivery report with the verdict, requirements, file hash and report fingerprint',
      caption: 'The per-file report. It opens in any browser and prints to PDF; the JSON with the same data is embedded in it.',
    },
    hashH: 'File hash and report fingerprint, in plain words',
    hash1: 'A SHA-256 hash is a 64-character summary of a file. Change one byte and the hash is completely different, and nobody can make a different file with the same hash. The report holds two of them:',
    hash2: 'The first ties the report to one IFC. The second ties the report to its own content. Neither needs a server or a signature to check: anyone with the files can recompute them.',
    verifyH: 'How your client verifies it',
    verifySteps: [
      { title: 'Open the delivery control page', body: 'With the same requirements package: you send them the package file, or they already have it because they wrote it.' },
      { title: 'Drop the report and the IFC together', body: 'On the check tab. Both stay on their computer.' },
      { title: 'Read the two lines', body: '"No changes found in the report" means the fingerprint matches. "Same file as the report" means the IFC hash matches. If the report was made for another package, the page says that too.' },
    ],
    shotVerified: {
      alt: 'Receiver view showing a dropped report marked as not edited and as the same file as the IFC',
      caption: 'Verification on the receiving side: the report is intact and describes the file that was dropped with it.',
    },
    limitsH: 'What it proves and what it does not',
    limits1: 'Be precise with your client about this; overclaiming is the fastest way to lose the trust you are building.',
    limitsList: [
      'It shows whether the report was changed by hand after the check, and which file it describes. Somebody with the technical skill could build another report, so when it matters run the check on the IFC yourself.',
      'It proves which requirements were applied, because they are inside the report.',
      'It does not prove who ran the check or on which computer. A determined sender could run it, dislike the result, change the model and run it again; the final report would still be honest about the final file.',
      'It is not an official certification, and the report says so.',
    ],
    limits2: 'For most client relationships that is enough: the client is not trying to catch fraud, they want to stop re-checking your work. Where independence matters, the client can simply run the same package on the same file themselves. A server-signed certificate, which adds when and where it was checked, can be bought for one model.',
    clientH: 'A routine your client will appreciate',
    client1: 'Turn it into a habit at every milestone:',
    clientList: [
      'Agree the requirements package with the client before the stage starts.',
      'Check every model against it before sending.',
      'Send the IFC, the report and, the first time, the package file.',
      'Keep the reports with the models; they are your history of quality.',
    ],
    demoTitle: 'Make a report now',
    demoText: ['Open the ', 'delivery control demo', ', download the report of any sample file, edit one character in it and drop it back: the page says it was edited.'],
    relExport: 'What else to hand over with an IFC so the receiver can verify the delivery.',
    relHandover: 'The checklist the receiving party works through at handover.',
    relWalk: 'Setting up the requirements package and checking submissions, step by step.',
    toolWhy: 'Check one model with all 45 rules and export the full validation report.',
  },
}

export const DELIVERY_CONTROL_POSTS_EN: BlogPost[] = buildDeliveryControlPosts(EN)
