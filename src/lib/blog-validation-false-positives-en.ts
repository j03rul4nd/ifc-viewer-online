import type { BlogPost } from './blog-posts'

// One post written on 2026-11-30 for BIM coordinators and civil/infra
// engineers (Civil 3D, Revit, Tekla) whose IFC 4.3 or civil exports get
// flooded with bogus errors: ifc-4-3-validation-false-positives.
//
// Every claim below describes what the validator does after the IFC 4.3 /
// infrastructure fixes (public GitHub issue #697, reported by a Civil 3D
// user). Do not add claims beyond the validator's behaviour.
//
// Same pattern as blog-mcp-tools-en.ts: structure here, words in a table; the
// nine translations are in blog-i18n/validation-false-positives-<lang>.ts.
// Topic CTAs and the end lead form come from Blog.tsx (categorySlug
// 'validation' → validator CTA).

const DATE = '2026-11-30'
const SLUG = 'ifc-4-3-validation-false-positives'
const ISSUE = 'https://github.com/j03rul4nd/ifc-viewer-online/issues/697'

const SITE_SNIPPET = `#10 = IFCPROJECT('2O2Fr$t4X7Zf8NOew3FLOH', $, 'Drainage network', ...);
#20 = IFCSITE('1hqIFTRjfV6AWq_bMtnZwI', $, 'Site', ...);
#30 = IFCRELAGGREGATES('0Kz...', $, $, $, #10, (#20));
#40 = IFCPIPESEGMENT('3Vb...', $, 'Gravity pipe P-104', ...);
#41 = IFCDISTRIBUTIONCHAMBERELEMENT('2Lq...', $, 'Manhole MH-12', ...);
/* No IfcBuilding: the elements are contained directly in the site */
#50 = IFCRELCONTAINEDINSPATIALSTRUCTURE('1Xy...', $, $, $, (#40, #41), #20);`

const FACILITY_SNIPPET = `#20 = IFCSITE(...);
#60 = IFCROAD('0aB...', $, 'Ring road', ...);
#61 = IFCROADPART('1cD...', $, 'Carriageway km 0+000 - 0+850', ...);
#70 = IFCRELAGGREGATES(..., #20, (#60));   /* facility under the site   */
#71 = IFCRELAGGREGATES(..., #60, (#61));   /* part under its facility   */
#72 = IFCRELCONTAINEDINSPATIALSTRUCTURE(..., (#80, #81), #61);`

const HEADER_SNIPPET = `FILE_SCHEMA(('IFC4X3_ADD2'));
FILE_SCHEMA(('IFC2X3_TC1'));
/* both read as IFC4X3 and IFC2X3, not as an unknown schema */`

const TYPE_SNIPPET = `#100 = IFCPIPESEGMENTTYPE('2Fg...', $, 'PVC DN300', $, $, (#110), ...);
#110 = IFCPROPERTYSET('0Hj...', $, 'Pset_PipeSegmentTypeCommon', $, (...));
#120 = IFCRELDEFINESBYTYPE('3Kl...', $, $, $, (#40, #42, #43), #100);
/* the occurrences #40, #42, #43 carry no Pset of their own:
   they inherit Pset_PipeSegmentTypeCommon from the type */`

type Faq = { q: string; a: string }
type Table = { headers: string[]; rows: string[][]; caption: string }

/** Every word of the post, in one language. */
export type FalsePositivesText = {
  lang?: string
  category: string
  title: string
  seoTitle: string
  seoDescription: string
  excerpt: string
  heroAlt: string
  keywords: string[]
  faqs: Faq[]
  intro1: string
  intro2: string
  takeaways: string[]
  whyH: string
  why1: string
  whyList: string[]
  why2: string
  siteH: string
  site1: string
  site2: string
  facilityH: string
  facility1: string
  facility2: string
  headerH: string
  header1: string
  orphanH: string
  orphan1: string
  orphan2: string
  mepH: string
  mep1: string
  mep2: string
  buildingH: string
  building1: string
  coordH: string
  coord1: string
  typeH: string
  type1: string
  type2: string
  summaryH: string
  summary: Table
  checklistH: string
  checklist: Array<{ title: string; body: string }>
  issueTitle: string
  issueBefore: string
  issueLink: string
  issueAfter: string
  ctaH: string
  cta1: string
  rel43: string
  relErrors: string
  relIds: string
  toolWhy: string
  /** Real viewer captures (T-396): the bridge sample's tree, then its validation. */
  fig1Alt: string
  fig1Caption: string
  fig2Alt: string
  fig2Caption: string
}

/** The post in the language of `t`. */
export function buildFalsePositivesPosts(t: FalsePositivesText): BlogPost[] {
  return [
    {
      slug: SLUG,
      title: t.title,
      seoTitle: t.seoTitle,
      seoDescription: t.seoDescription,
      excerpt: t.excerpt,
      date: DATE,
      dateModified: DATE,
      author: 'IFC Viewer Online',
      category: t.category,
      categorySlug: 'validation',
      readTimeMin: 8,
      heroImage: 'blog/images/ifc-validation-errors-list-fix-guide.jpg',
      heroAlt: t.heroAlt,
      heroCredit: 'IFC Viewer Online',
      keywords: t.keywords,
      faqs: t.faqs,
      ...(t.lang ? { lang: t.lang, translationKey: SLUG } : {}),
      references: [{ id: 'issue', title: 'GitHub issue #697', source: 'GitHub', year: '2026', url: ISSUE }],
      content: [
        { type: 'p', text: t.intro1 },
        { type: 'p', text: t.intro2 },
        { type: 'takeaways', items: t.takeaways },
        { type: 'h2', text: t.whyH },
        { type: 'p', text: t.why1 },
        { type: 'ul', items: t.whyList },
        { type: 'p', text: t.why2 },
        { type: 'h2', text: t.siteH },
        { type: 'p', text: t.site1 },
        { type: 'code', lang: 'text', text: SITE_SNIPPET },
        { type: 'p', text: t.site2 },
        { type: 'h2', text: t.facilityH },
        { type: 'p', text: t.facility1 },
        { type: 'code', lang: 'text', text: FACILITY_SNIPPET },
        { type: 'p', text: t.facility2 },
        { type: 'image', src: 'blog/images/ifc-4-3-validation-false-positives-1.jpg', alt: t.fig1Alt, caption: t.fig1Caption, width: 1200, height: 683, credit: 'IFC Viewer Online' },
        { type: 'h2', text: t.headerH },
        { type: 'p', text: t.header1 },
        { type: 'code', lang: 'text', text: HEADER_SNIPPET },
        { type: 'h2', text: t.orphanH },
        { type: 'p', text: t.orphan1 },
        { type: 'p', text: t.orphan2 },
        { type: 'h2', text: t.mepH },
        { type: 'p', text: t.mep1 },
        { type: 'p', text: t.mep2 },
        { type: 'h2', text: t.buildingH },
        { type: 'p', text: t.building1 },
        { type: 'h2', text: t.coordH },
        { type: 'p', text: t.coord1 },
        { type: 'h2', text: t.typeH },
        { type: 'p', text: t.type1 },
        { type: 'code', lang: 'text', text: TYPE_SNIPPET },
        { type: 'p', text: t.type2 },
        { type: 'h2', text: t.summaryH },
        { type: 'table', headers: t.summary.headers, rows: t.summary.rows, caption: t.summary.caption },
        { type: 'h2', text: t.checklistH },
        { type: 'steps', items: t.checklist },
        { type: 'image', src: 'blog/images/ifc-4-3-validation-false-positives-2.jpg', alt: t.fig2Alt, caption: t.fig2Caption, width: 1200, height: 713, credit: 'IFC Viewer Online' },
        { type: 'callout', variant: 'info', title: t.issueTitle, text: [t.issueBefore, { text: t.issueLink, href: ISSUE }, t.issueAfter] },
        { type: 'h2', text: t.ctaH },
        { type: 'p', text: t.cta1 },
        { type: 'tool', id: 'validator', why: t.toolWhy },
        { type: 'related', to: 'ifc-4-3-infrastructure-explained', why: t.rel43 },
        { type: 'related', to: 'common-ifc-model-errors', why: t.relErrors },
        { type: 'related', to: 'ids-information-delivery-specification-guide', why: t.relIds },
      ],
    },
  ]
}

const EN: FalsePositivesText = {
  category: 'Validation',
  title: 'Why IFC 4.3 and civil models get flooded with false validation errors',
  seoTitle: 'IFC 4.3 validation false positives: why they happen',
  seoDescription: 'Civil 3D, Revit and Tekla exports often fail validators that were written for buildings. Here is why, and how to read a report on an infrastructure model.',
  excerpt: 'You export a drainage network or a road to IFC 4.3, open a validator and get hundreds of "errors" on a file that is perfectly valid. Most of them come from checks written for buildings. This is where they come from and how our validator treats each case.',
  heroAlt: 'Validation report of an IFC model in the browser, with the list of issues next to the 3D view',
  keywords: ['IFC 4.3 validation', 'IFC false positives', 'Civil 3D IFC export errors', 'IfcRoad validation', 'IFC infrastructure validator', 'IfcSite elements', 'IFC4X3_ADD2'],
  faqs: [
    { q: 'Is it valid IFC to place elements directly in IfcSite?', a: 'Yes. IfcRelContainedInSpatialStructure accepts IfcSite as the container in every IFC version. In infrastructure models with no IfcBuilding it is the normal place for pipes, manholes or pavement.' },
    { q: 'Does an IFC 4.3 model need an IfcBuilding?', a: 'No. Roads, bridges, railways, drainage networks and landscape models can have no building at all. Our validator does not report a missing IfcBuilding for IFC 4.3 or infrastructure models.' },
    { q: 'Why does my validator say the schema is unknown?', a: 'Some exporters write addenda in FILE_SCHEMA, such as IFC4X3_ADD2 or IFC2X3_TC1. A validator that compares the exact string treats them as unknown. Ours normalises them to IFC4X3 and IFC2X3.' },
    { q: 'My properties are on the type, not on the element. Is that wrong?', a: 'No. Property sets, materials and classifications defined on an IfcTypeObject apply to its occurrences. Our validator counts them for every occurrence of that type.' },
  ],
  intro1: 'You export a drainage network from Civil 3D, a road from an infrastructure tool or a steel structure from Tekla to IFC 4.3. The file opens fine in every viewer. Then you run it through a validator and get a wall of red: elements outside any building, missing IfcBuilding, unknown schema, pipes without a system, hundreds of elements without properties.',
  intro2: 'Most of those messages are false positives. The file follows the schema; the checks were written with a building in mind. This post explains where each false positive comes from and what our validator does instead, so you can tell real problems from noise.',
  takeaways: [
    'Elements directly in IfcSite are schema-valid in every IFC version; in IFC 4.3 and in models without a building they are not flagged.',
    'IfcRoad, IfcBridge, IfcRailway, IfcMarineFacility, IfcFacility and their parts are read as spatial structure.',
    'Schema strings with addenda (IFC4X3_ADD2, IFC2X3_TC1) are normalised, not reported as unknown.',
    'Properties, materials and classifications on the type count for its occurrences.',
    'A model-wide condition gives one message for the model, not one per element.',
  ],
  whyH: 'Why validators get infrastructure models wrong',
  why1: 'Most IFC checks were written years ago against IFC2x3 building models. Three habits from that time produce most of the noise on civil and IFC 4.3 files:',
  whyList: [
    'Checks written for buildings: "every element must be in a storey", "the model needs an IfcBuilding". A road has no storeys.',
    'Exact-class matching: a rule that only knows IfcBuilding and IfcBuildingStorey does not recognise IfcRoad or IfcBridgePart as spatial structure, and a rule that only knows IfcSystem misses IfcDistributionSystem.',
    'Ignoring inheritance: data written once on the type is reported as missing on every occurrence.',
  ],
  why2: 'Each of these turns one design decision of the exporter into hundreds of identical messages. The cases below are the ones we found on real Civil 3D, Revit and Tekla exports, and how the validator handles them now.',
  siteH: '1. Elements contained directly in IfcSite',
  site1: 'IfcSite is a valid spatial container in every IFC version. A drainage model typically looks like this:',
  site2: 'In IFC 4.3, and in any model without an IfcBuilding (drainage, roads, landscape), these elements are not flagged. In IFC2x3 and IFC4 building models, only building-only classes lying loose on the site get a warning: walls, slabs, doors, windows, roofs, stairs, columns, beams, coverings and furniture. Pipes, railings, foundations and external works on the site are fine and are not reported.',
  facilityH: '2. IFC 4.3 facilities as spatial structure',
  facility1: 'IFC 4.3 adds IfcRoad, IfcBridge, IfcRailway, IfcMarineFacility and the generic IfcFacility, each with its parts (IfcRoadPart, IfcBridgePart and so on). The validator treats them as spatial structure, just like a building and its storeys:',
  facility2: 'The hierarchy rule checks that facilities sit under a site or the project, and that parts sit under their facility. If a model has, for example, an IfcRoad and some elements are still loose on the site, you get an info hint that names the facility, so you know where they probably belong. It is a hint, not an error.',
  headerH: '3. Schema strings with addenda and long headers',
  header1: 'The FILE_SCHEMA line can carry an addendum or technical corrigendum. These strings are normalised, so they no longer read as an unknown schema. The header is also read far enough to get past the long headers that Civil 3D and Tekla write.',
  orphanH: '4. Missing IfcBuilding and orphan elements',
  orphan1: 'A missing IfcBuilding is not reported for IFC 4.3 or infrastructure models. For orphan elements (elements not placed in the spatial structure), the validator follows IfcRelAggregates and IfcRelNests up to the spatial container: the plates of an assembly are placed if the assembly is placed. An element that is only referenced in a space (IfcRelReferencedInSpatialStructure) but not contained gets a warning, not an error.',
  orphan2: 'The orphan check covers the classes infrastructure models actually use: fittings, chambers, cables, pavement, kerbs, earthworks, rail, signs, bearings, civil and geographic elements, proxies and assemblies, not only walls and slabs.',
  mepH: '5. MEP systems and ports',
  mep1: 'The "element belongs to a system" check now counts the whole IfcSystem family: IfcDistributionSystem, IfcDistributionCircuit and IfcBuildingSystem. On a real sample MEP model this removed 108 false warnings.',
  mep2: 'When a condition applies to the whole model, it is reported once. A model with no system at all gets one model-level warning instead of one per pipe. A model with no port connectivity anywhere, which is typical of Civil 3D gravity networks, gets one info note instead of one per segment.',
  buildingH: '6. Elements directly in IfcBuilding',
  building1: 'Placing an element directly in IfcBuilding instead of a storey is schema-valid, so it gives a warning, not an error. If the building has no storeys at all, the check is skipped: there is nowhere else to put the element.',
  coordH: '7. Large coordinates on georeferenced models',
  coord1: 'Civil models are often modelled in projected coordinates, hundreds of kilometres from the origin. If the model is georeferenced (IfcMapConversion, or ePset_MapConversion in IFC2x3), large coordinates are expected and get an info note instead of a warning.',
  typeH: '8. Data defined on the type',
  type1: 'Many exporters write property sets, materials and classifications only once, on the IfcTypeObject, and link the occurrences with IfcRelDefinesByType:',
  type2: 'The validator counts property sets (HasPropertySets or relationships on the type), materials and classifications of the type for each of its occurrences. Without this, every pipe in the example would be reported as having no properties.',
  summaryH: 'Summary',
  summary: {
    headers: ['Case', 'Typical false positive', 'What our validator reports'],
    rows: [
      ['Elements in IfcSite (IFC 4.3 or no building)', 'Error on every element', 'Nothing'],
      ['Building-only classes in IfcSite (IFC2x3/IFC4 building)', 'Error', 'Warning'],
      ['IfcRoad / IfcBridge / IfcRailway and parts', 'Unknown container', 'Spatial structure; info hint naming the facility'],
      ['IFC4X3_ADD2, IFC2X3_TC1', 'Unknown schema', 'Normalised schema'],
      ['No IfcBuilding (IFC 4.3 / infra)', 'Error', 'Nothing'],
      ['Element only referenced in a space', 'Orphan error', 'Warning'],
      ['No system in the model', 'One warning per pipe', 'One model-level warning'],
      ['No port connectivity anywhere', 'One message per segment', 'One info note'],
      ['Element directly in IfcBuilding', 'Error', 'Warning (skipped without storeys)'],
      ['Large coordinates, georeferenced', 'Warning', 'Info note'],
      ['Psets / materials / classification on the type', 'Missing on every occurrence', 'Counted for the occurrences'],
    ],
    caption: 'How each case is reported after the IFC 4.3 and infrastructure fixes.',
  },
  checklistH: 'How to read a validation report on an infrastructure model',
  checklist: [
    { title: 'Check the schema line first', body: 'Confirm the report shows the schema you exported (IFC4X3, IFC4, IFC2X3). If a validator says "unknown", look at FILE_SCHEMA before anything else.' },
    { title: 'Look at the spatial tree', body: 'Project, site, facility, parts. If elements are loose on the site while a facility exists, decide whether to move them or leave them; both are valid.' },
    { title: 'Separate model-level from element-level messages', body: 'One message about "no systems" or "no ports" describes how the model was exported. Hundreds of identical element messages usually mean a check that does not fit the model.' },
    { title: 'Check the type before the occurrence', body: 'If properties look missing, open the type object. The data you need is often there.' },
    { title: 'Fix errors, read warnings, note infos', body: 'Errors break the schema or the delivery. Warnings are worth a look. Info notes explain a condition and need no action.' },
  ],
  issueTitle: 'Where these fixes came from',
  issueBefore: 'A Civil 3D user reported a flood of false errors on a valid IFC 4.3 drainage export in ',
  issueLink: 'a public GitHub issue (#697)',
  issueAfter: '. Every case in this post was checked against real exports before the rules changed.',
  ctaH: 'Check your own file',
  cta1: 'Open your IFC 4.3, civil or steel export in the validator. It runs in your browser: the file is not uploaded, and you get the Health Score and the list of issues with each one shown in 3D.',
  rel43: 'IFC 4.3 explained: alignments, facilities and what changed for infrastructure.',
  relErrors: 'The validation errors that are real, and how to fix each one.',
  relIds: 'IDS, to check your own project requirements on top of the schema.',
  toolWhy: 'Validate an IFC 4.3 or civil model in the browser, without uploading it.',
  fig1Alt: "The buildingSMART Infra-Bridge IFC 4.3 sample in the browser, with sites, bridges (IfcBridge) and bridge parts (IfcBridgePart) in the spatial tree instead of buildings and storeys",
  fig1Caption: "Facilities as spatial structure: in the buildingSMART bridge sample, IfcBridge and IfcBridgePart sit under the sites, with no IfcBuilding for the bridges.",
  fig2Alt: "Validation of the IFC4X3 bridge sample in the browser: score 96, no errors, 17 warnings for duplicate names, detected context Bridge and schema IFC4X3",
  fig2Caption: "Read on a real IFC 4.3 bridge: no errors, score 96. What remains is 17 duplicate names as warnings and 3 notes on containers as information.",
}

export const FALSE_POSITIVES_POSTS_EN: BlogPost[] = buildFalsePositivesPosts(EN)
