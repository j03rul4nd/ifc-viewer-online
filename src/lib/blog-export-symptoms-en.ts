import type { BlogPost, BlogReference, ContentBlock, RichText } from './blog-posts'

// Three posts written on 2026-12-24, one per symptom a reader types:
//   ifc-file-opens-empty       "IFC opens empty / IFC not showing"
//     (why coordinates go wrong stays with ifc-coordinates-georeferencing,
//      a tab that dies on a big file with large-ifc-file-browser-crash)
//   ifc-elements-wrong-storey  "IFC elements on the wrong level"
//     (the tree itself stays with ifc-spatial-structure-explained)
//   tekla-ifc-weight-missing   "Tekla IFC weight missing"
//     (how to read the tonnage stays with steel-tonnage-from-ifc-model)
//
// Honesty rules:
//   - Every program setting comes from the vendor's own page in `references`.
//   - Every symptom was reproduced with public/samples/ifc/fault-*.ifc
//     (scripts/samples/build-fault-samples.mjs) and opened in the app.
//   - Each post says what our check does not catch.
//
// Structure here, words in a table; the nine translations are in
// blog-i18n/export-symptoms-<lang>.ts. In a text, [[words]] is the next link
// or citation of the list passed to `rich`.

const SITE = 'https://www.ifcvieweronline.eu'
const DATE = '2026-12-24'

type Shot = { alt: string; caption: string }
type Table = { headers: string[]; rows: string[][]; caption: string }
type Head = { title: string; seoTitle: string; seoDescription: string; excerpt: string; keywords: string[]; faqs: { q: string; a: string }[]; takeaways: string[] }

/** Every word of the three posts, in one language. */
export type ExportSymptomsText = {
  lang?: string
  category: string
  /** Notes of the sources, by reference id. */
  notes: Record<keyof typeof REF, string>
  empty: Head & {
    intro: string; tree: Shot
    minuteH: string; minute: string[]
    noShapeH: string; noShape: string[]
    hiddenH: string; hidden: string
    leftOutH: string; leftOut: string; leftOutTable: Table; leftOutAfter: string
    farH: string; far1: string; farShot: Shot; far2: string
    damagedH: string; damaged: string[]
    viewerH: string; viewer: string
    filesH: string; filesIntro: string; filesTable: Table; filesLinks: string
    toolWhy: string
  }
  storey: Head & {
    intro: string; shot: Shot
    whyH: string; why: string
    howH: string; howShot: Shot; revit: string; archicad: string; tekla: string
    spotH: string; spot: string[]; compare: string
    missH: string; miss: string[]
    fixH: string; fixTable: Table
    tallH: string; tall: string
    fileH: string; file: string
    toolWhy: string
  }
  weight: Head & {
    intro: string; shot: Shot
    checkH: string; check: string[]
    whyH: string; why: string[]
    fixH: string; fix: string[]; fixOld: string
    revitH: string; revit: string
    whichH: string; which: string
    calcH: string; calc1: string; calcShot: Shot; calc2: string
    missH: string; miss: string
    fileH: string; file: string
    toolWhy: string
  }
}

const REF = {
  'ifc-product': { title: 'IfcProduct', source: 'buildingSMART International, IFC 4.3 documentation', url: 'https://standards.buildingsmart.org/IFC/DEV/IFC4_3/HTML/lexical/IfcProduct.html' },
  contained: { title: 'IfcRelContainedInSpatialStructure', source: 'buildingSMART International, IFC 4.3 documentation', url: 'https://standards.buildingsmart.org/IFC/DEV/IFC4_3/HTML/lexical/IfcRelContainedInSpatialStructure.html' },
  'qto-beam': { title: 'Qto_BeamBaseQuantities', source: 'buildingSMART International, IFC 4.3 documentation', url: 'https://standards.buildingsmart.org/IFC/DEV/IFC4_3/HTML/lexical/Qto_BeamBaseQuantities.html' },
  'revit-manual': { title: 'Revit IFC Manual 2.0', source: 'Autodesk', url: 'https://static.au-uw2-prd.autodesk.com/Class_Handout_BES500080_Revit_IFC_Manual_v2.pdf' },
  'revit-options': { title: 'Revit 2026 Help: IFC export options', source: 'Autodesk', url: 'https://help.autodesk.com/cloudhelp/2026/ENU/Revit-DocumentPresent/files/GUID-E029E3AD-1639-4446-A935-C9796BC34C95.htm' },
  'revit-exporter': { title: 'revit-ifc, source code of the exporter', source: 'Autodesk, GitHub', url: 'https://github.com/Autodesk/revit-ifc' },
  'archicad-filter': { title: 'Archicad 29 Help: Filter Model at Export', source: 'Graphisoft', url: 'https://help.graphisoft.com/AC/29/INT/_AC29_Help/121_IFC/121_IFC-45.htm' },
  'archicad-home': { title: 'Archicad 29 Help: Home Story', source: 'Graphisoft', url: 'https://help.graphisoft.com/AC/29/INT/_AC29_Help/040_ElementsVB/040_ElementsVB-4.htm' },
  'archicad-manager': { title: 'Archicad 29 Help: IFC Project Manager', source: 'Graphisoft', url: 'https://help.graphisoft.com/AC/29/INT/_AC29_Help/121_IFC/121_IFC-12.htm' },
  'tekla-export': { title: 'Tekla Structures 2026: export to IFC', source: 'Trimble', url: 'https://help.trimble.com/doc/tekla-structures/2026/int_exporting_into_ifc' },
  'tekla-check': { title: 'Tekla Structures 2026: check the exported IFC model', source: 'Trimble', url: 'https://help.trimble.com/doc/tekla-structures/2026/int_checking_exported_ifc_model' },
  'tekla-hierarchy': { title: 'Tekla Structures 2026: Plan and track projects (PDF, section 2)', source: 'Trimble', url: 'https://support.tekla.com/dist/sxf/document/TS_PLA_2026_en_Plan_and_track_projects.pdf' },
  'tekla-sets': { title: 'Tekla Structures 2026: property sets for IFC export', source: 'Trimble', url: 'https://help.trimble.com/doc/tekla-structures/2026/int_admin_creating_property_sets_for_ifc' },
  'tekla-base': { title: 'Tekla Structures 2023: IFC base quantities', source: 'Trimble', url: 'https://help.trimble.com/doc/tekla-structures/2023/int_ifc_base_quantities' },
} satisfies Record<string, Omit<BlogReference, 'id'>>
type RefId = keyof typeof REF

/** What a [[…]] turns into: a post, a web address or a citation. */
type Target = { to: string } | { href: string } | { cite: RefId }
const file = (name: string): Target => ({ href: `${SITE}/samples/ifc/${name}.ifc` })
const open = (name: string): Target => ({ href: `${SITE}/?model=${encodeURIComponent(`${SITE}/samples/ifc/${name}.ifc`)}&name=${name}.ifc` })
const post = (to: string): Target => ({ to })
const cite = (id: RefId): Target => ({ cite: id })

/** Text whose [[words]] become the targets, in order. */
function rich(text: string, targets: Target[]): RichText {
  const parts = text.split(/\[\[(.+?)\]\]/)
  if (parts.length !== targets.length * 2 + 1) throw new Error(`${targets.length} links expected in "${text}"`)
  return parts.map((s, i) => (i % 2 ? { text: s, ...targets[(i - 1) / 2] } : s)).filter((s) => s !== '')
}

const figure = (name: string, s: Shot): ContentBlock => ({
  type: 'image', src: `blog/images/${name}.jpg`, alt: s.alt, caption: s.caption, width: 1600, height: 900, localized: true,
  srcSet: [{ src: `blog/images/${name}-800.webp`, width: 800 }, { src: `blog/images/${name}.webp`, width: 1600 }],
  sizes: '(max-width: 860px) 100vw, 820px',
})

export function buildExportSymptomPosts(t: ExportSymptomsText): BlogPost[] {
  const base = (slug: string, h: Head, readTimeMin: number, refs: RefId[]) => ({
    slug, title: h.title, seoTitle: h.seoTitle, seoDescription: h.seoDescription, excerpt: h.excerpt,
    date: DATE, dateModified: DATE, author: 'IFC Viewer Online', category: t.category, categorySlug: 'export-fixes', readTimeMin,
    keywords: h.keywords, faqs: h.faqs,
    references: refs.map((id) => ({ id, ...REF[id], note: t.notes[id] })),
    ...(t.lang ? { lang: t.lang, translationKey: slug } : {}),
  })
  const p = (text: string, ...targets: Target[]): ContentBlock => ({ type: 'p', text: rich(text, targets) })
  const h2 = (text: string): ContentBlock => ({ type: 'h2', text })
  const { empty: e, storey: s, weight: w } = t

  return [
    {
      ...base('ifc-file-opens-empty', e, 8, ['ifc-product', 'revit-options', 'revit-manual', 'archicad-filter', 'tekla-export', 'tekla-check']),
      content: [
        p(e.intro),
        { type: 'takeaways', items: e.takeaways },
        figure('ifc-file-opens-empty-decision-tree', e.tree),
        h2(e.minuteH), { type: 'ol', items: e.minute },
        h2(e.noShapeH), p(e.noShape[0], cite('ifc-product')), p(e.noShape[1], cite('tekla-check')), { type: 'callout', variant: 'info', text: e.noShape[2] },
        h2(e.hiddenH), p(e.hidden),
        h2(e.leftOutH), p(e.leftOut), { type: 'table', ...e.leftOutTable }, p(e.leftOutAfter, cite('revit-options'), cite('revit-manual'), cite('archicad-filter'), cite('tekla-export')),
        h2(e.farH), p(e.far1), figure('ifc-stray-element-empty-view', e.farShot), p(e.far2, post('ifc-coordinates-georeferencing')),
        h2(e.damagedH), p(e.damaged[0]), p(e.damaged[1], post('large-ifc-file-browser-crash')),
        h2(e.viewerH), p(e.viewer),
        h2(e.filesH), p(e.filesIntro), { type: 'table', ...e.filesTable },
        p(e.filesLinks, file('fault-no-geometry'), file('fault-only-spaces'), file('fault-stray-element'), file('fault-far-from-origin'), file('fault-cut-short')),
        { type: 'related', to: 'ifc-elements-wrong-storey' },
        { type: 'tool', id: 'viewer', why: e.toolWhy },
      ],
    },
    {
      ...base('ifc-elements-wrong-storey', s, 7, ['contained', 'revit-manual', 'revit-exporter', 'archicad-home', 'archicad-manager', 'tekla-hierarchy']),
      content: [
        p(s.intro),
        { type: 'takeaways', items: s.takeaways },
        figure('ifc-elements-listed-under-wrong-storey', s.shot),
        h2(s.whyH), p(s.why, cite('contained'), post('ifc-spatial-structure-explained')),
        h2(s.howH), figure('ifc-storey-rule-revit-archicad-tekla', s.howShot),
        { type: 'h3', text: 'Revit' }, p(s.revit, cite('revit-manual')),
        { type: 'h3', text: 'Archicad' }, p(s.archicad, cite('archicad-manager'), cite('archicad-home')),
        { type: 'h3', text: 'Tekla Structures' }, p(s.tekla, cite('tekla-hierarchy')),
        h2(s.spotH), { type: 'ol', items: s.spot }, p(s.compare, post('compare-ifc-versions-what-changed')),
        h2(s.missH), p(s.miss[0]), { type: 'callout', variant: 'warning', text: s.miss[1] },
        h2(s.fixH), { type: 'table', ...s.fixTable },
        h2(s.tallH), p(s.tall, cite('revit-manual')),
        h2(s.fileH), p(s.file, file('fault-wrong-storey'), open('fault-wrong-storey')),
        { type: 'related', to: 'ifc-file-opens-empty' },
        { type: 'tool', id: 'viewer', why: s.toolWhy },
      ],
    },
    {
      ...base('tekla-ifc-weight-missing', w, 7, ['tekla-base', 'tekla-export', 'tekla-sets', 'qto-beam', 'revit-exporter']),
      content: [
        p(w.intro),
        { type: 'takeaways', items: w.takeaways },
        figure('ifc-beam-with-and-without-weight', w.shot),
        h2(w.checkH), { type: 'ol', items: w.check },
        h2(w.whyH), { type: 'ul', items: w.why },
        h2(w.fixH), { type: 'ol', items: w.fix }, p(w.fixOld, cite('tekla-export'), cite('tekla-sets'), cite('tekla-base')),
        h2(w.revitH), p(w.revit, cite('revit-exporter')),
        h2(w.whichH), p(w.which, cite('qto-beam')),
        h2(w.calcH), p(w.calc1), figure('steel-weight-file-vs-calculated', w.calcShot), p(w.calc2, post('steel-tonnage-from-ifc-model')),
        h2(w.missH), p(w.miss, post('ids-information-delivery-specification-guide')),
        h2(w.fileH), p(w.file, file('fault-steel-no-weight'), file('steel-hall')),
        { type: 'related', to: 'steel-tonnage-from-ifc-model' },
        { type: 'tool', id: 'viewer', why: w.toolWhy },
      ],
    },
  ]
}

const EN: ExportSymptomsText = {
  category: 'Export fixes',
  notes: {
    'ifc-product': 'The shape of an element is an optional attribute in IFC.',
    contained: 'An element can be contained in one spatial element only.',
    'qto-beam': 'Defines GrossWeight and NetWeight of a beam.',
    'revit-manual': 'Building Story levels, phases, view and category filters.',
    'revit-options': 'Where each export option is in the dialog.',
    'revit-exporter': 'IfcSpatialContainer and the parameter behind NetWeight.',
    'archicad-filter': 'What decides which elements are exported.',
    'archicad-home': 'What the Home Story is and how to relink it.',
    'archicad-manager': 'The tree that ends up in the file.',
    'tekla-export': 'Selection, object types, property sets and location.',
    'tekla-check': 'How Trimble suggests checking the exported file.',
    'tekla-hierarchy': 'How objects are assigned to a floor.',
    'tekla-sets': 'How to include or add properties.',
    'tekla-base': 'Which weights belong to the base quantities.',
  },
  empty: {
    title: 'IFC File Opens Empty: How to Find the Cause in a Minute',
    seoTitle: 'IFC File Opens Empty? Find the Cause in a Minute',
    seoDescription: 'The IFC opens but nothing shows. Five questions separate missing geometry, hidden classes, export filters, far coordinates and a damaged file.',
    excerpt: 'The file opens, there is no error, and the view is empty. Five quick questions tell you whether the geometry is missing, hidden, left out on export or far away, and what to change in Revit, Archicad or Tekla.',
    keywords: ['IFC file opens empty', 'IFC not showing', 'IFC no geometry', 'empty IFC file', 'IFC model not visible', 'Revit IFC export empty'],
    faqs: [
      { q: 'Why is my IFC file empty when I open it?', a: 'There are five usual causes: the elements have no 3D shape, their class is hidden in the viewer, they were left out on export, something sits kilometres away, or the file is damaged. The model tree separates them: if it lists the elements, they are in the file.' },
      { q: 'How do I know if an IFC has geometry?', a: 'Select an element in the model tree and frame it. If nothing appears for any class, not even in a second viewer, the elements have no shape. In the text of the file, the Representation of those elements is $.' },
      { q: 'Can a file with a score of 100 be empty?', a: 'Not because its elements have no shape: if none has one, the check reports an error and the score is 40 or less. A good file can still look empty when its elements are hidden or far away.' },
      { q: 'Can a damaged IFC be repaired?', a: 'If the download was cut short, the missing part is not in the file and no viewer can bring it back. Download it again and compare the size with the original.' },
    ],
    takeaways: [
      'Look at the model tree first. Elements in the tree but not in the view means they are hidden, far away or have no shape.',
      'One element placed kilometres away is enough to make the whole building look like nothing.',
      'If the tree has storeys but no elements, the export left them out: check the view, the phase and the filters.',
      'If no element has a shape, our check says so and the score is 40 or less.',
    ],
    intro: 'If an IFC opens empty, look at the model tree. If the tree lists elements, they are in the file and are hidden, far away or have no 3D shape. If it lists none, the export left them out. If the file does not open at all, it is damaged or unsupported. We made one small file for each case, so you can see every symptom and compare it with yours.',
    tree: { alt: 'Decision tree with five questions for an IFC that opens empty and the cause each answer leads to', caption: 'Answer from top to bottom. The first “No” gives the cause.' },
    minuteH: 'The one-minute check',
    minute: [
      'Open the file and read any message. An error means a damaged or unsupported file, not an empty one.',
      'Open the model tree down to the storeys. Are there elements under them? In our viewer, the tree appears when the check finishes.',
      'Open the Legend tab. It lists the classes with their count. Turn on the ones that are grey.',
      'In the same tab, click the name of a class, such as Walls. The view goes to those elements. Try two or three classes.',
      'Still nothing? Open the file in a second viewer. If it is empty there too, the elements have no shape.',
    ],
    noShapeH: 'The elements are there, but without geometry',
    noShape: [
      'In IFC, an element can have a name, a type and all its properties and still have no shape: [[the Representation attribute is optional]]. The tree is full and the view is empty. Our first sample has 157 objects, counted in the file, and not one shape.',
      'The fix is in the export. Choose a model view meant for 3D, export again and compare the number of objects. In Tekla Structures, objects that fail are listed in the export log; [[Trimble suggests fewer cuts or exporting them as Brep]].',
      'Our check reports it: this sample gets a Health Score of 40 and the error “Element without 3D shape”. If only some elements lack a shape, each one is a warning; if more than half do, the file also gets an error and the score drops further the more are missing. You can ignore it when the file is meant to carry data only, as some COBie deliveries are. Rooms (IfcSpace), fasteners such as bolts, and parts of an element that has a shape are not checked.',
    ],
    hiddenH: 'The elements are only hidden',
    hidden: 'Many viewers hide some classes when they open a file. Ours hides spaces, because otherwise the rooms would cover the building. If a file contains only rooms, the view is empty until you open the Legend tab and press the eye next to Spaces. The same happens after you isolate or hide something: press Show all.',
    leftOutH: 'The export left them out',
    leftOut: 'If the tree has a project and storeys but no elements, or only a few, the program filtered them. These are the settings to check:',
    leftOutTable: {
      headers: ['Program', 'What can leave elements out'],
      rows: [
        ['Revit', '“Export only elements visible in view” exports what the active view shows. “Phase to export” leaves out other phases. Categories mapped to “Not Exported” are left out.'],
        ['Archicad', 'The Export field: selected elements, visible elements or the entire project. Visible elements depend on layers and on Partial Structure Display. The model filter of the translator can also remove whole types.'],
        ['Tekla Structures', 'Exporting selected objects with an incomplete selection, or object types that are not ticked in the export dialog.'],
      ],
      caption: 'Settings as described by each vendor for Revit 2026, Archicad 29 and Tekla Structures 2026.',
    },
    leftOutAfter: 'In Revit, the phase you choose is replaced by the phase of the view when you export only visible elements. Sources: [[Revit export options]], [[Revit IFC manual]], [[Archicad export filter]] and [[Tekla export to IFC]].',
    farH: 'Something is far away',
    far1: 'When a file opens, the viewer moves back until everything fits. If one door sits 50 km from the rest, everything fits only from very far, and the building is too small to see. Our sample does exactly that. A click on Walls in the Legend tab takes you to the building; a click on Doors does not, because the stray one is a door. That is how you find it.',
    farShot: { alt: 'The same IFC twice: an empty view when it opens, and the building after framing the walls', caption: 'The same file, without changing it. On the right, after framing “Walls” in the Legend tab and moving back a little. The check mentions it only as an informative note: “Large coordinate offset”.' },
    far2: 'Delete or move the stray element in the original model and export again. If the whole building is far away, because it was modelled in map coordinates, our viewer shows it and warns you, but other programs may show nothing or a trembling model. The deep dive is in [[why IFC coordinates go wrong]].',
    damagedH: 'The file is damaged or not supported',
    damaged: [
      'We cut one of our samples at 60% of its length, as an interrupted download would. It does not open: the viewer says that the IFC content could not be processed and offers to validate it without 3D. Compare the size of the file with the original and download it again. An IFC that is complete ends with the line END-ISO-10303-21;',
      'If the file is large, the device may have run out of memory instead. See [[why a large IFC closes the browser tab]]. After a failed load, the viewer may also offer to convert an IFC of up to 150 MB on our server. It needs an account, and nothing is uploaded unless you choose it. It cannot bring back the missing part of a damaged file.',
    ],
    viewerH: 'The viewer is at fault',
    viewer: 'If a second viewer shows the model and the first one does not, the file is probably fine. Tell the maker of the first viewer, with the file or a small part of it. If the one that fails is ours, we want to know. Your file opens in the browser and is not uploaded unless you choose to send or convert it.',
    filesH: 'Five files to compare with yours',
    filesIntro: 'Each file is one of our own models with a single change. Open one next to your file: if they behave the same way, you have the cause.',
    filesTable: {
      headers: ['File', 'What is wrong', 'What you should see'],
      rows: [
        ['fault-no-geometry.ifc', 'The elements have no shape', 'Empty view, full tree, score 40'],
        ['fault-only-spaces.ifc', 'Only three rooms have a shape', 'Empty view until you turn on Spaces, score 40'],
        ['fault-stray-element.ifc', 'One door is 50 km to the east', 'Empty view; the building appears when you frame Walls'],
        ['fault-far-from-origin.ifc', 'The whole model is in map coordinates', 'The building is visible, with the warning “Large coordinate offset”'],
        ['fault-cut-short.ifc', 'The last 40% of the file is missing', 'It does not open'],
      ],
      caption: 'Tried in IFC Viewer Online on 24 December 2026. All of them are under 300 KB and under the MIT licence.',
    },
    filesLinks: 'Download: [[no geometry]], [[only spaces]], [[stray element]], [[far from the origin]] and [[cut short]].',
    toolWhy: 'Open the empty file, check the tree and frame one class at a time.',
  },
  storey: {
    title: 'IFC Elements on the Wrong Storey: Why It Happens and How to Fix It',
    seoTitle: 'IFC Elements on the Wrong Storey: Causes and Fixes',
    seoDescription: 'Walls of level 2 listed under level 1? How Revit, Archicad and Tekla choose the storey of each element, how to spot the wrong ones and how to fix them.',
    excerpt: 'The building looks right in 3D, but the walls of level 2 are listed under level 1. Each program picks the storey with its own rule. Here are the three rules, how to find the wrong elements and where to correct them.',
    keywords: ['IFC wrong storey', 'IFC elements wrong level', 'IfcBuildingStorey', 'Revit IFC wrong level', 'Archicad home story IFC', 'IFC storey assignment'],
    faqs: [
      { q: 'Why are my IFC elements on the wrong level?', a: 'Because the program does not look only at the height. Revit uses the level the element is hosted on, Archicad its Home Story, and Tekla the centre point of the geometry. If that does not match the floor you expect, the element is listed elsewhere.' },
      { q: 'Does the wrong storey move the element?', a: 'No. The storey is a relation in the file. The element stays where it is in 3D, which is why the mistake is easy to miss.' },
      { q: 'Can an element belong to two storeys?', a: 'It can be contained in only one. IFC has a separate relation to say that it also passes through others.' },
      { q: 'Does IFC Viewer Online detect it?', a: 'Not automatically. The check finds elements without a storey, but not elements on the wrong one. Hide one storey at a time, or compare with a good earlier version: the comparison lists each change of storey.' },
    ],
    takeaways: [
      'The storey is a relation, not a height. The 3D view can be right and the tree wrong.',
      'Revit uses the level of the element, Archicad the Home Story and Tekla the centre of the geometry.',
      'To spot it, hide one storey and see what stays floating.',
      'Our check does not report an element on the wrong storey if that storey exists.',
    ],
    intro: 'An IFC element appears on the wrong storey because the program that exported it chose the storey with its own rule: Revit uses the level of the element, Archicad its Home Story and Tekla Structures the centre point of its geometry. The element itself has not moved. Correct the level, the Home Story or the assignment in the original program and export again.',
    shot: { alt: 'Pavilion with the core walls, door and stair of level 2 in red, listed under level 1', caption: 'Our practice file with level 2 and the roof hidden. The six red elements stand on level 2, but they are still there because the file lists them under level 1.' },
    whyH: 'What goes wrong when the storey is wrong',
    why: 'In IFC, [[an element can be contained in only one spatial element]], normally a storey. Quantities by floor, filters, floor plans and work packages read that relation, not the height. If it is wrong, the concrete of level 2 is counted on level 1. How the tree works is explained in [[IFC spatial structure]].',
    howH: 'How each program chooses the storey',
    howShot: { alt: 'How Revit, Archicad and Tekla Structures decide the storey of an IFC element', caption: 'Three programs, three rules. The same wall can end up on a different storey.' },
    revit: 'Revit exports only the levels that have “Building Story” ticked. An element on a level that is not a building story goes to the next building story below, or above if there is none below, according to [[the Revit IFC manual]]. So a wall hosted on level 1 with a large offset is still a wall of level 1, however high it stands.',
    archicad: 'Archicad lists each element under its Home Story, as you can see in the [[IFC Project Manager]]. An element placed in the 3D window gets as [[Home Story]] the closest story below its bottom edge. It can also be shown on other stories, but it belongs to one.',
    tekla: 'With Building hierarchy, Tekla Structures looks at [[the centre point of the geometry]] and finds the floor whose range contains it. For columns and panels it uses the centre of the bottom edge. A beam whose centre lies just below the elevation of its floor goes to the floor below; the bottom offset of the floor is there for that.',
    spotH: 'How to spot it in five minutes',
    spot: [
      'Open the IFC and expand the model tree down to the storeys.',
      'Hide the top storey with its eye. What stays floating at that height belongs to another storey.',
      'Hide the next one down and look again. Go through all of them.',
      'Click a floating element and look at its storey in the tree.',
      'Compare the number of elements per storey. On a building with repeated floors, a floor with far more elements than its neighbours deserves a look.',
    ],
    compare: 'If you have an earlier version that was right, compare the two. In our practice file, the comparison lists seven changes, all of them “Storey Level 02 → Level 01”: four walls, a door, a stair and its flight. More in [[comparing two IFC versions]].',
    missH: 'What our check does not catch',
    miss: [
      'The check reports elements without a storey, elements hanging directly from the site or the building, and empty storeys.',
      'It does not report an element that is on a storey that exists but is the wrong one. Our practice file has six of them and still scores 100. For this, use the steps above.',
    ],
    fixH: 'How to fix it in each program',
    fixTable: {
      headers: ['Program', 'Correct it here', 'If you cannot move the element'],
      rows: [
        ['Revit', 'Change the level the element is hosted on, and tick “Building Story” on the real floors only.', 'Add a text parameter called IfcSpatialContainer to the element, with the name of the level.'],
        ['Archicad', 'Edit > Element Settings > Relink Home Story. It changes the story and leaves the element in place.', 'Changing the Home Story in the settings of the element does move it.'],
        ['Tekla Structures', 'In the Building hierarchy side pane, check the elevation and the bottom offset of each floor.', 'Select the objects, right-click, choose Building hierarchy > “Assign selected objects to” and pick the floor. Export with “Spatial hierarchy from Organizer”.'],
      ],
      caption: 'From the vendors’ pages listed below. IfcSpatialContainer is read from the source code of Autodesk’s exporter.',
    },
    tallH: 'Columns and walls that cross several floors',
    tall: 'A column three floors high has to be listed under one of them, and that is not an error. If you need quantities by floor, split it before exporting. Revit can do it in the export with [[“Split Walls, Columns, Ducts by level”]], which cuts at the building stories. Agree on it with whoever receives the file.',
    fileH: 'A file to practise with',
    file: 'Download [[fault-wrong-storey.ifc]] (253 KB, MIT licence) or [[open it in the viewer]]. Expected result: the 3D view is correct, the score is 100, and when you hide Level 02 and Roof, the core walls, the door and the stair of Level 02 stay floating.',
    toolWhy: 'Hide one storey at a time and see what stays floating.',
  },
  weight: {
    title: 'Weight Missing in a Tekla IFC: Why It Happens and How to Export It',
    seoTitle: 'Tekla IFC Weight Missing: How to Export It',
    seoDescription: 'The Tekla IFC has beams and profiles but no weight. Which export setting leaves it out, how to add it, and what to do if you only have the file.',
    excerpt: 'The beams are there, the profiles too, and the weight column is empty. The weight is a property that the export has to write. Where to turn it on in Tekla Structures, how to check the file and what to do if you cannot get a new one.',
    keywords: ['Tekla IFC weight missing', 'Tekla IFC export weight', 'IFC NetWeight', 'IFC steel weight', 'Tekla IFC property sets', 'IFC base quantities weight'],
    faqs: [
      { q: 'Why does my Tekla IFC have no weight?', a: 'Because the property sets chosen in the export do not include it. In version 2023, an IFC2x3 export needs the base quantities switched on; in Tekla Structures 2026, check that the set with the weight is included in the property set definitions.' },
      { q: 'Where is the weight stored in an IFC?', a: 'In the base quantities, as NetWeight or GrossWeight, for example in Qto_BeamBaseQuantities. Many files also carry it in a set of the program, such as Weight in Tekla Quantity.' },
      { q: 'Can I calculate the weight if it is missing?', a: 'Yes, from the profile or the volume and a density of 7850 kg/m³. On our sample hall the calculation gives 4.4% less than the weight in the original file, because it ignores the rounded corners of the profiles.' },
      { q: 'Are bolts included in the weight?', a: 'Not always. In our sample, 72 bolts and 9 assemblies have no weight of their own. Ask how the sender counts them before comparing totals.' },
    ],
    takeaways: [
      'The weight is not part of the 3D shape. If the export does not write it, it is not in the file.',
      'Select one beam and look for NetWeight, GrossWeight or Weight. That tells you in seconds.',
      'In Tekla Structures, the answer is in the property sets of the IFC export.',
      'A calculated weight is a good estimate, not a replacement: 4.4% less on our sample.',
    ],
    intro: 'If a Tekla IFC has no weight, the export did not write it. The weight is a property, not something the 3D shape carries, and it depends on the property sets chosen in the export dialog. Turn on the base quantities or a set that includes the weight, export again and check one beam. If you cannot get a new file, you can calculate the weight from the profile and the length.',
    shot: { alt: 'Properties of the same IPE400 beam in two IFC files, one with weight and one without', caption: 'The same beam in the two versions of our sample hall. On the right, only the weight is missing.' },
    checkH: 'Check it on one beam',
    check: [
      'Open the IFC and click a beam.',
      'In the Properties tab, open the quantity sets and look for NetWeight or GrossWeight.',
      'Open the Tekla sets too, and look for Weight.',
      'Open Tools, choose Steel takeoff and press Calculate. The panel says how many pieces have no weight and where each number comes from.',
    ],
    whyH: 'Why the weight is missing',
    why: [
      'The export is IFC2x3 and the base quantities were not switched on.',
      'The set of properties chosen for the export is a short one, without the weight.',
      'The set exists, but it does not apply to that class: a set made for beams adds nothing to the plates.',
      'The pieces are bolts or assemblies. In our sample they have no weight of their own, even in the good file.',
      'Somebody opened the file in another program and exported it again without those properties.',
    ],
    fixH: 'How to export the weight from Tekla Structures',
    fix: [
      'Go to File > Export > IFC and look at Property sets.',
      'Press Edit to open the property set definitions. Check that the quantity sets (Qto_) of your classes are included.',
      'If you want your own set, create a new definition, add a property set, choose the IFC class and add a property with the weight. The name cannot start with Pset_ or Qto_.',
      'Export a few pieces first: a beam, a column and a plate.',
      'Open that small file, check the three weights and then export the whole model.',
    ],
    fixOld: 'These steps are for version 2026, from [[export to IFC]] and [[property sets]]. In version 2023, the IFC2x3 export has a “Base quantities” checkbox, and in IFC4 the quantities are fixed. The net weight is listed for beams, columns, slabs and walls: [[IFC base quantities]].',
    revitH: 'And if the file comes from Revit',
    revit: 'Turning on “Export base quantities” is not enough for the weight. [[Autodesk’s exporter]] reads the net weight from a parameter of the element, IfcQtyNetWeight or one that you map. If nobody fills it in, the IFC has no weight.',
    whichH: 'Net or gross weight',
    which: 'According to [[the definition of the beam quantities]], the net weight takes cuts and openings into account and the gross weight does not. Neither includes added parts. Agree on which one you use before you compare a tonnage with an invoice.',
    calcH: 'If you cannot get a new export',
    calc1: 'With the profile and the length you can calculate the weight. Our steel takeoff does it when the file has none. We tried it with the same hall: 32,763.8 kg with the weights in the file, 31,326.7 kg calculated. That is 4.4% less. The first total includes 452 kg of plates: the file does not state their weight, so the takeoff calculates it.',
    calcShot: { alt: 'Steel weight per profile, read from the file and calculated from the section, for the same hall', caption: 'Total: 32.8 t in the file and 31.3 t calculated. The rolled profiles lose the most, because the calculation ignores the rounded corners between web and flange. The plates are calculated in both cases.' },
    calc2: 'It is enough to check an order of magnitude or a first price. For a purchase or an invoice, ask for the export with weight. How to read and export the list by profile is in [[steel tonnage from an IFC model]].',
    missH: 'What our check does not catch',
    miss: 'The Health Score does not say that the weight is missing: both versions of the hall score 88, with the same findings. If you need the weight in every delivery, write it down as a requirement, for example in [[an IDS file]], and check the IFC against it.',
    fileH: 'A file to practise with',
    file: 'Download [[the hall without weight]] and [[the original with weight]] (both under 250 KB, MIT licence). We built the hall ourselves with property sets named like those of Tekla; it is not an export from Tekla Structures. Expected result in the takeoff: 31,326.7 kg and 32,763.8 kg, with 81 pieces without weight in both, 72 bolts and 9 assemblies.',
    toolWhy: 'Open the file, click a beam and see whether it has a weight.',
  },
}

export const EXPORT_SYMPTOM_POSTS_EN: BlogPost[] = buildExportSymptomPosts(EN)
