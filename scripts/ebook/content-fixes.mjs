// ─── IFC Export Problems, Solved — book content ──────────────────────────────
//
// The third handbook, and the first paid one (D-400, list price 19 €). Where
// the IFC Delivery Handbook is a reference to every check, this one is a
// troubleshooting manual: ten problems that keep coming back on real projects,
// each written to the same pattern so a reader can jump straight in:
//
//   symptom → how to confirm it → root cause → fix per tool → checklist → sources
//
// Block vocabulary: see render.mjs → renderBlock (incl. `figure` and `svg`).
// Inline markup: **bold**, *italic*, `code`, [label](url).
//
// House rules, on top of the series' "no invented statistics":
//   · Every URL in a Sources block was opened while writing and says what the
//     text attributes to it. Paraphrase, never paste.
//   · Standards by name and part, never by clause number.
//   · Menu paths change between releases. Where a label is version-dependent
//     the text says what to look for, not a click-path that will be wrong next
//     year.
//   · Screenshots are the real viewer on sample IFCs that ship in the repo
//     (scripts/ebook/capture-shots.mjs). Captions say what the image shows,
//     never more.
//   · No case studies, no customer names, no numbers we did not measure.
//   · The book never says it is free or part of any plan.

const SHOT = (id) => `shots/ifc-export-fixes/${id}.png`

// ── Shared source list ───────────────────────────────────────────────────────
// Each entry was opened on 2026-12-15. `says` is what we rely on it for.

const SRC = {
  osarchClasses: {
    label: 'OSArch Wiki — Revit and IFC classes',
    url:   'https://wiki.osarch.org/revit-setup-for-openbim-revit-and-ifc-classes/',
  },
  osarchGeometry: {
    label: 'OSArch Wiki — Revit and IFC Geometry',
    url:   'https://wiki.osarch.org/revit-setup-for-openbim-revit-and-ifc-geometry/',
  },
  revitIssue160: {
    label: 'Autodesk/revit-ifc, issue #160 — Revit (type) properties not exporting to IFC',
    url:   'https://github.com/Autodesk/revit-ifc/issues/160',
  },
  revitIfc: {
    label: 'Autodesk/revit-ifc — the open-source IFC exporter for Revit',
    url:   'https://github.com/Autodesk/revit-ifc',
  },
  mapConversion: {
    label: 'buildingSMART IFC 4.x documentation source — IfcMapConversion',
    url:   'https://github.com/buildingSMART/IFC4.x-development/blob/master/docs/schemas/resource/IfcRepresentationResource/Entities/IfcMapConversion.md',
  },
  projectedCrs: {
    label: 'buildingSMART IFC 4.x documentation source — IfcProjectedCRS',
    url:   'https://github.com/buildingSMART/IFC4.x-development/blob/master/docs/schemas/resource/IfcRepresentationResource/Entities/IfcProjectedCRS.md',
  },
  proxy: {
    label: 'buildingSMART IFC 4.x documentation source — IfcBuildingElementProxy',
    url:   'https://github.com/buildingSMART/IFC4.x-development/blob/master/docs/schemas/shared/IfcSharedBldgElements/Entities/IfcBuildingElementProxy.md',
  },
  ids: {
    label: 'buildingSMART/IDS — Information Delivery Specification repository',
    url:   'https://github.com/buildingSMART/IDS',
  },
  idsManual: {
    label: 'IDS user manual (buildingSMART/IDS, Documentation/UserManual)',
    url:   'https://github.com/buildingSMART/IDS/blob/development/Documentation/UserManual/README.md',
  },
  idsProperty: {
    label: 'IDS user manual — the property facet',
    url:   'https://github.com/buildingSMART/IDS/blob/development/Documentation/UserManual/property-facet.md',
  },
  idsRestrictions: {
    label: 'IDS user manual — complex restrictions',
    url:   'https://github.com/buildingSMART/IDS/blob/development/Documentation/UserManual/restrictions.md',
  },
  idsAudit: {
    label: 'buildingSMART/IDS-Audit-tool — audits the validity of an .ids file',
    url:   'https://github.com/buildingSMART/IDS-Audit-tool',
  },
  cobie: {
    label: 'National Institute of Building Sciences — COBie (NBIMS-US V3)',
    url:   'https://www.nibs.org/nbims/v3/cobie',
  },
  ifcopenshell: {
    label: 'IfcOpenShell documentation',
    url:   'https://docs.ifcopenshell.org/ifcopenshell-python/hello_world.html',
  },
}

/** A "Sources" block for the end of a chapter. */
function sources(...keys) {
  return [
    { t: 'h3', text: 'Sources' },
    { t: 'ul', items: keys.map(k => `[${SRC[k].label}](${SRC[k].url})`) },
  ]
}

// ── Diagrams ─────────────────────────────────────────────────────────────────
// Plain inline SVG, drawn on a 600-wide viewBox, house colours only.

const INK = '#1C1B16', DIM = '#5B6478', LINE = '#C9CFDC', ACC = '#B4532A', ACC2 = '#00696A'
const FONT = `font-family="Geist, Segoe UI, sans-serif"`

const SVG_COORDS = `<svg viewBox="0 0 600 300" xmlns="http://www.w3.org/2000/svg" ${FONT}>
  <rect x="1" y="1" width="598" height="298" rx="6" fill="#FBF8F5" stroke="${LINE}"/>
  <!-- map grid -->
  <g stroke="#E7DED6" stroke-width="1">
    ${Array.from({ length: 11 }, (_, i) => `<line x1="${40 + i * 50}" y1="30" x2="${40 + i * 50}" y2="270"/>`).join('')}
    ${Array.from({ length: 6 }, (_, i) => `<line x1="40" y1="${30 + i * 48}" x2="540" y2="${30 + i * 48}"/>`).join('')}
  </g>
  <!-- map axes -->
  <line x1="40" y1="270" x2="560" y2="270" stroke="${INK}" stroke-width="1.6" marker-end="url(#a)"/>
  <line x1="40" y1="270" x2="40" y2="20" stroke="${INK}" stroke-width="1.6" marker-end="url(#a)"/>
  <text x="548" y="290" font-size="11" fill="${INK}">Eastings</text>
  <text x="48" y="22" font-size="11" fill="${INK}">Northings</text>
  <text x="48" y="262" font-size="10" fill="${DIM}">map CRS origin (far away, e.g. EPSG:25831)</text>
  <!-- translation arrow -->
  <line x1="40" y1="270" x2="352" y2="128" stroke="${ACC}" stroke-width="1.4" stroke-dasharray="5 4" marker-end="url(#b)"/>
  <text x="150" y="190" font-size="10.5" fill="${ACC}" transform="rotate(-24 150 190)">Eastings, Northings, OrthogonalHeight</text>
  <!-- local system, rotated -->
  <g transform="translate(360 124) rotate(-28)">
    <rect x="0" y="-70" width="120" height="70" fill="#FFFFFF" stroke="${ACC2}" stroke-width="1.4"/>
    <line x1="0" y1="0" x2="150" y2="0" stroke="${ACC2}" stroke-width="1.8" marker-end="url(#c)"/>
    <line x1="0" y1="0" x2="0" y2="-100" stroke="${ACC2}" stroke-width="1.8" marker-end="url(#c)"/>
    <text x="134" y="16" font-size="11" fill="${ACC2}">x</text>
    <text x="8" y="-92" font-size="11" fill="${ACC2}">y</text>
    <text x="10" y="-30" font-size="10" fill="${INK}">building, modelled</text>
    <text x="10" y="-17" font-size="10" fill="${INK}">near 0,0,0</text>
  </g>
  <path d="M 410 124 A 50 50 0 0 0 404 100" fill="none" stroke="${ACC}" stroke-width="1.2"/>
  <text x="414" y="108" font-size="10" fill="${ACC}">θ from XAxisAbscissa / XAxisOrdinate</text>
  <defs>
    <marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${INK}"/></marker>
    <marker id="b" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${ACC}"/></marker>
    <marker id="c" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${ACC2}"/></marker>
  </defs>
</svg>`

function box(x, y, w, h, title, lines, stroke = LINE, fill = '#FFFFFF') {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="${fill}" stroke="${stroke}" stroke-width="1.2"/>
  <text x="${x + 10}" y="${y + 19}" font-size="11.5" font-weight="600" fill="${INK}">${title}</text>
  ${lines.map((l, i) => `<text x="${x + 10}" y="${y + 36 + i * 14}" font-size="10" fill="${DIM}">${l}</text>`).join('')}`
}
function arrow(x1, y1, x2, y2, label = '') {
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${INK}" stroke-width="1.3" marker-end="url(#k)"/>
  ${label ? `<text x="${(x1 + x2) / 2}" y="${(y1 + y2) / 2 - 5}" font-size="9.5" fill="${ACC}" text-anchor="middle">${label}</text>` : ''}`
}
const ARROW_DEF = `<defs><marker id="k" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${INK}"/></marker></defs>`

const SVG_PSET_FLOW = `<svg viewBox="0 0 600 270" xmlns="http://www.w3.org/2000/svg" ${FONT}>
  <rect x="1" y="1" width="598" height="268" rx="6" fill="#FBF8F5" stroke="${LINE}"/>
  ${box(20, 24, 160, 84, 'Authoring parameter', ['FireRating on the type', 'or the instance', 'value may be empty'])}
  ${box(220, 24, 160, 84, 'Export mapping', ['built-in Pset_ mapping', 'user-defined mapping file', 'or schedules as psets'], ACC)}
  ${box(420, 24, 160, 84, 'IFC property', ['Pset_DoorCommon', '  .FireRating', 'IfcLabel value'], ACC2)}
  ${arrow(180, 66, 218, 66)}
  ${arrow(380, 66, 418, 66)}
  ${box(20, 150, 160, 96, 'Lost here if…', ['the value is empty', '(empty is not exported)', 'the parameter is not', 'in any mapping'], '#E7B8A4', '#FFF7F3')}
  ${box(220, 150, 160, 96, 'Lost here if…', ['name or pset misspelt', 'type vs instance mixed', 'wrong data type', 'Pset_ prefix on custom'], '#E7B8A4', '#FFF7F3')}
  ${box(420, 150, 160, 96, 'Confirm here', ['select the element', 'read the Properties', 'panel, pset by pset', 'or run an IDS check'], '#A8D5CF', '#F3FBF9')}
  ${arrow(100, 108, 100, 148)}
  ${arrow(300, 108, 300, 148)}
  ${arrow(500, 108, 500, 148)}
  ${ARROW_DEF}
</svg>`

const SVG_PROXY = `<svg viewBox="0 0 600 250" xmlns="http://www.w3.org/2000/svg" ${FONT}>
  <rect x="1" y="1" width="598" height="248" rx="6" fill="#FBF8F5" stroke="${LINE}"/>
  ${box(20, 20, 170, 70, '1. Hard-coded by tool', ['some categories always', 'map to one class'])}
  ${box(215, 20, 170, 70, '2. Explicit override', ['IfcExportAs / IFC type', 'on family, type or object'], ACC)}
  ${box(410, 20, 170, 70, '3. Category mapping', ['the export mapping table', 'category → IFC class'])}
  ${arrow(190, 55, 213, 55)}
  ${arrow(385, 55, 408, 55)}
  ${box(410, 150, 170, 80, 'Nothing matched', ['→ IfcBuildingElementProxy', 'the fallback, not', 'a decision'], '#E7B8A4', '#FFF7F3')}
  ${box(20, 150, 360, 80, 'What to change', ['Model with the right category where one exists;', 'otherwise set the override once on the TYPE;', 'keep the mapping table in the project template.'], '#A8D5CF', '#F3FBF9')}
  ${arrow(495, 90, 495, 148, 'no rule hit')}
  ${ARROW_DEF}
</svg>`

const SVG_TRIAGE = `<svg viewBox="0 0 600 160" xmlns="http://www.w3.org/2000/svg" ${FONT}>
  <rect x="1" y="1" width="598" height="158" rx="6" fill="#FBF8F5" stroke="${LINE}"/>
  ${box(14, 30, 106, 100, 'Symptom', ['what the', 'recipient sees'])}
  ${box(132, 30, 106, 100, 'Confirm', ['prove it in the', 'file, not in', 'the tool'], ACC2)}
  ${box(250, 30, 106, 100, 'Root cause', ['which setting', 'or modelling', 'habit'])}
  ${box(368, 30, 106, 100, 'Fix', ['per authoring', 'tool, at the', 'source'], ACC)}
  ${box(486, 30, 100, 100, 'Prevent', ['checklist,', 'template, IDS'], ACC2)}
  ${arrow(120, 80, 130, 80)}${arrow(238, 80, 248, 80)}${arrow(356, 80, 366, 80)}${arrow(474, 80, 484, 80)}
  ${ARROW_DEF}
</svg>`

const SVG_FEDERATION = `<svg viewBox="0 0 600 220" xmlns="http://www.w3.org/2000/svg" ${FONT}>
  <rect x="1" y="1" width="598" height="218" rx="6" fill="#FBF8F5" stroke="${LINE}"/>
  <text x="20" y="26" font-size="11.5" font-weight="600" fill="${INK}">Same building, three exports</text>
  <g transform="translate(40 50)">
    <rect x="0" y="40" width="150" height="90" fill="none" stroke="${ACC2}" stroke-width="1.6"/>
    <text x="6" y="56" font-size="10" fill="${ACC2}">Architecture</text>
    <rect x="0" y="40" width="150" height="90" fill="none" stroke="${INK}" stroke-width="1.2" stroke-dasharray="4 3"/>
    <text x="6" y="124" font-size="10" fill="${INK}">Structure — matches</text>
    <rect x="230" y="0" width="150" height="90" fill="none" stroke="${ACC}" stroke-width="1.6"/>
    <text x="236" y="16" font-size="10" fill="${ACC}">MEP — shifted and rotated</text>
    <line x1="150" y1="85" x2="228" y2="45" stroke="${ACC}" stroke-width="1.2" stroke-dasharray="4 3" marker-end="url(#k)"/>
    <text x="160" y="58" font-size="9.5" fill="${ACC}">wrong base point</text>
  </g>
  ${box(440, 50, 140, 140, 'The rule', ['one agreed origin', 'one agreed rotation', 'one survey point', 'written in the BEP', 'and tested on a', 'pilot export'], ACC2, '#F3FBF9')}
  ${ARROW_DEF}
</svg>`

// ── Book ─────────────────────────────────────────────────────────────────────

export const BOOK = {
  title:     'IFC Export Problems, Solved',
  subtitle:  'Step-by-step fixes for the ten IFC export problems that keep coming back — in Revit, Archicad, Tekla Structures and Civil 3D',
  eyebrow:   'For the people who press Export',
  // Oxblood + amber — the third colour in the series, apart from the indigo
  // IFC Delivery Handbook and the paper-teal BIM Information Handbook.
  coverTheme: 'ember',
  paid:      true,
  route:     'ifc-export-fixes',
  edition:   'First edition',
  year:      '2026',
  author:    'Joel Benitez',
  publisher: 'IFC Viewer Online',
  siteUrl:   'https://www.ifcvieweronline.eu',
  retail:    '€19',
  isbnNote:  'Single-organisation licence.',
  colophonNote:
    'Menu names in authoring tools move between releases. Where this book names a setting it describes what the setting does, so you can find it in the version in front of you. Standards are cited by name and part; buy them when you need their normative wording.',
  marks: [
    { k: '10', l: ['recurring export', 'problems, end to end'] },
    { k: '4',  l: ['authoring tools,', 'fix by fix'] },
    { k: '13', l: ['checks to run', 'before every delivery'] },
  ],
  ogMarks: [
    { k: '10', l: 'problems solved' },
    { k: '4',  l: 'authoring tools' },
  ],
}

export const CHAPTERS = [

  // ── Front matter ───────────────────────────────────────────────────────────
  {
    id: 'how-to-use',
    kicker: 'Front matter',
    num: null,
    title: 'How to use this handbook',
    blocks: [
      { t: 'lead', text: "Every chapter here starts from a complaint you have heard: *the model is in the wrong place*, *the fire ratings are missing*, *everything is a proxy*, *the file will not open*. And every chapter ends with something you can do before the next export so you do not hear it again." },
      { t: 'p', text: "It is written for the person who has to press Export and then answer for the result: a BIM coordinator, a modeller in an architecture, structure or MEP practice, a steel detailer, a civil designer delivering to a client who now asks for IFC. You do not need to know the IFC schema by heart. You do need to be willing to look inside the file instead of trusting the authoring tool's opinion of it." },
      { t: 'h3', text: 'Every chapter follows the same five steps' },
      { t: 'svg', svg: SVG_TRIAGE, caption: 'The method used in every chapter. The second step is the one most people skip, and the reason most fixes are guesses.' },
      {
        t: 'steps',
        items: [
          { title: 'Symptom', text: "What the person receiving the file actually reports. Symptoms are vague on purpose: the recipient sees the effect, not the cause." },
          { title: 'Confirm it in the file', text: "Open the IFC itself — not the native model — and prove the problem exists. Each chapter tells you exactly where to look in a viewer: the properties panel, the category legend, the validation results, an IDS check." },
          { title: 'Root cause', text: "The setting, mapping or modelling habit that produced it. Usually one of three: the information was never in the model, the exporter was not told to write it, or it was written somewhere nobody looks." },
          { title: 'Fix, per tool', text: "What to change in Revit, Archicad, Tekla Structures or Civil 3D. Fix at the source: patching an exported IFC by hand fixes this delivery and guarantees the next one fails the same way." },
          { title: 'Prevent', text: "A short checklist for the template and the export setup. The aim is for the fix to survive a change of staff." },
        ],
      },
      { t: 'h3', text: 'The tools used to confirm problems' },
      { t: 'p', text: "The confirmation steps use the browser viewer at **ifcvieweronline.eu**, because it opens any IFC without installing anything, the file never leaves your machine, and it shows the four things this book keeps asking you to check: the spatial tree, the properties of a selected element, the category legend and the validation results with a Health Score. Any IFC viewer that shows raw property sets will do the same job — the point is to look at the *file*, not at the model that produced it." },
      { t: 'figure', src: SHOT('validation'), caption: "Figure 0.1 — The viewer with an architectural sample model open and validated. Left: spatial tree. Right: the properties panel. Bottom: validation results ranked by how much fixing each one would raise the score." },
      {
        t: 'callout', kind: 'note', title: 'On versions',
        text: "Authoring tools rename menus between releases. This book describes what each setting *does* and what it is usually called, so you can find it in your version. Where behaviour differs between IFC2x3, IFC4 and IFC 4.3, that is said in place.",
      },
      {
        t: 'callout', kind: 'tip', title: 'If you only have ten minutes',
        text: "Go to the pre-delivery checklist at the end of the book, run it against your next export, and come back to the chapter for whichever line fails.",
      },
    ],
  },

  // ── 1. Georeferencing ─────────────────────────────────────────────────────
  {
    id: 'georeferencing',
    kicker: 'Problem 1',
    num: 1,
    title: 'The model is in the wrong place',
    blocks: [
      { t: 'lead', text: "The architect's model lands kilometres from the site in the GIS viewer. The structural model sits two hundred metres east of the architectural one. The infrastructure designer's alignment opens with its coordinates rounded into a jagged mess. Same family of problem: the file does not say clearly where it is in the world, or says it in a way the recipient's tool reads differently." },
      { t: 'h2', text: 'Symptom' },
      {
        t: 'ul',
        items: [
          "Models that should overlap in a federation are offset, rotated, or both.",
          "The model appears at the right place in one viewer and at the origin in another.",
          "Geometry far from the origin looks shaky, faceted or flickers — a sign of very large coordinates being written straight into the geometry.",
          "A GIS or map-based platform places the building in the ocean, or at latitude 0, longitude 0.",
        ],
      },
      { t: 'h2', text: 'Confirm it in the file' },
      {
        t: 'steps',
        items: [
          { title: 'Open the IFC on its own', text: "Load it in the viewer. If the building appears very far from the grid origin, or the camera has to travel to find it, the coordinates are written into the placements rather than carried by a map conversion." },
          { title: 'Run the validation', text: "The **Large coordinate offset** check flags geometry placed far from the origin. It is a warning, not an error: some workflows do it deliberately. It is the single quickest signal that georeferencing was done by moving the model instead of describing where it is." },
          { title: 'Look at the site', text: "Select the site in the spatial tree and read its attributes. In IFC2x3, `IfcSite.RefLatitude` and `RefLongitude` are the only georeference most exports carry. In IFC4 and later, look for an `IfcMapConversion` and an `IfcProjectedCRS` — they describe the transformation from the model's local system to a named map coordinate system." },
          { title: 'Load two models together', text: "Add the second discipline model to the same scene. If they do not line up, at least one of them was exported relative to a different base point." },
        ],
      },
      { t: 'figure', src: SHOT('georef'), caption: "Figure 1.1 — The FZK-Haus sample, an IFC4 file placed on a site in Vielha. It sits near the origin of its local system, as it should — but its only statement of where it is in the world is a latitude and longitude on IfcSite. There is no map conversion, so a GIS tool can place it only approximately and cannot rotate it to grid north." },
      { t: 'p', text: "Compare the Hotel Vela samples used later in this book. Each of their three discipline files carries the two lines FZK-Haus lacks:" },
      { t: 'code', text: "IFCMAPCONVERSION(#10,#63,432282.17,4580004.72,2.5,1.,0.,1.);\nIFCPROJECTEDCRS('EPSG:25831','ETRS89 / UTM zone 31N …','ETRS89','EVRF2000',$,$,#2);" },
      { t: 'p', text: "Eastings 432 282.17, northings 4 580 004.72, height 2.5, no rotation, scale 1, in ETRS89 / UTM zone 31N. That is a complete answer to *where is this?* — and because all three disciplines carry the same answer, they federate without anyone moving anything." },
      { t: 'h2', text: 'Root cause' },
      { t: 'p', text: "IFC has two separate ideas that authoring tools tend to blur: the **local engineering coordinate system** the model is built in, and the **map coordinate reference system** it belongs to. In IFC4 and IFC 4.3, `IfcMapConversion` connects them: a single scale for unit conversion, an anti-clockwise rotation about the vertical axis given by `XAxisAbscissa` and `XAxisOrdinate`, then a translation by `Eastings`, `Northings` and `OrthogonalHeight`. `IfcProjectedCRS` names the map system — typically by an EPSG code." },
      { t: 'svg', svg: SVG_COORDS, caption: "Figure 1.2 — What IfcMapConversion describes: the building is modelled near 0,0,0 in its own system; the conversion rotates it about the vertical axis and translates it to its map coordinates. The z-axes stay parallel." },
      { t: 'p', text: "IfcMapConversion is new in IFC4. An IFC2x3 file can carry a latitude and longitude on the site, but not a proper map transformation, which is why so many coordination problems disappear when a project moves to IFC4 export." },
      { t: 'p', text: "The common failures are therefore predictable:" },
      {
        t: 'ul',
        items: [
          "**Shared coordinates set up but not used for export.** The exporter writes relative to the project or internal origin, so each discipline lands somewhere different.",
          "**Survey point moved, base point moved, then moved again.** Each discipline reconciled against a different version of the site.",
          "**No map CRS at all.** The file has coordinates but no statement of which system they are in, so a GIS tool has to guess.",
          "**Huge coordinates in the geometry.** The model was moved to real-world coordinates instead of being described as being there. Numerical precision suffers in every downstream tool.",
          "**True north and project north confused.** The rotation is applied twice, or not at all.",
        ],
      },
      { t: 'h2', text: 'Fix, per tool' },
      { t: 'h3', text: 'Revit' },
      {
        t: 'steps',
        items: [
          { title: 'Agree one shared coordinate system first', text: "Pick the model that owns the site — usually a survey or site model — and have every discipline acquire coordinates from it, rather than each one positioning its own survey point." },
          { title: 'Check the survey point and project base point', text: "Make them visible in a site plan view and confirm they are where the survey says. Do not move them to make a view look tidy; that is how two disciplines end up in different places." },
          { title: 'Choose the coordinate base in the IFC export setup', text: "The open-source IFC exporter lets you choose what the file's coordinates are relative to (internal origin, project base point, survey point or shared coordinates, depending on version). For coordination, every discipline must choose the **same** option. Write the choice into the BEP." },
          { title: 'Export IFC4 when georeference matters', text: "Recent exporter versions can write the map conversion and a projected CRS; check the export setup for a georeference or site section where you set the EPSG code. If yours cannot, the IFC2x3 latitude and longitude on the site is the best the file will carry." },
          { title: 'Test with two disciplines', text: "Export both, load both into one viewer, and check that a shared grid intersection overlaps. Do this on day one of the project, not at the first delivery." },
        ],
      },
      { t: 'h3', text: 'Archicad' },
      {
        t: 'steps',
        items: [
          { title: 'Set the survey point and project location', text: "Place the survey point at the agreed reference and enter the project's geographic location. Lock it." },
          { title: 'Configure the IFC translator', text: "In the translator used for export, check how coordinates are written: relative to the project origin or to the survey point. Use the same convention as the other disciplines." },
          { title: 'Fill in the georeferencing data', text: "Recent versions expose the map conversion parameters and CRS name on export. Enter the EPSG code the project uses. If a field is left blank, the file will not carry it." },
        ],
      },
      { t: 'h3', text: 'Tekla Structures' },
      { t: 'p', text: "Tekla exports relative to a chosen origin. Use the project's base point or a work point that matches the architectural shared origin, and make the choice explicit in the export settings rather than relying on the current work plane. If steel and architecture do not overlap, this is the first setting to compare." },
      { t: 'h3', text: 'Civil 3D' },
      { t: 'p', text: "Civil drawings usually work directly in projected coordinates, so large values are normal. When exporting IFC 4.3, set the drawing's coordinate system so the export can carry it, and check that the exported file has a map conversion rather than raw survey coordinates in every vertex. Chapter 6 goes into the civil case in more depth." },
      { t: 'h2', text: 'Checklist' },
      {
        t: 'checklist',
        items: [
          "One coordinate owner named in the BEP, with the EPSG code of the map CRS.",
          "Every discipline exports relative to the same base, set in a saved export setup.",
          "Exported in IFC4 or IFC 4.3 when the recipient needs real-world placement.",
          "No **Large coordinate offset** warning unless it was agreed.",
          "Two discipline exports loaded together overlap on a shared grid point.",
          "True north checked against the survey, once, and recorded.",
        ],
      },
      ...sources('mapConversion', 'projectedCrs', 'revitIfc'),
    ],
  },

  // ── 2. Missing properties ─────────────────────────────────────────────────
  {
    id: 'missing-properties',
    kicker: 'Problem 2',
    num: 2,
    title: 'The properties never arrive',
    blocks: [
      { t: 'lead', text: "The fire ratings are in the model. Everyone has seen them in the schedule. The client opens the IFC and they are not there. Of all the recurring complaints, this is the one that costs the most re-work, because the information was produced, paid for and then dropped at the very last step." },
      { t: 'h2', text: 'Symptom' },
      {
        t: 'ul',
        items: [
          "A property visible in the authoring tool is missing from the IFC.",
          "The property is there but in a property set nobody expects, with a name nobody searches for.",
          "Some elements have the value, others of the same type do not.",
          "An IDS or client check fails with *property not found* although the modeller insists it is filled in.",
        ],
      },
      { t: 'h2', text: 'Confirm it in the file' },
      {
        t: 'steps',
        items: [
          { title: 'Select one element you know has the value', text: "Click it in the viewer. The properties panel lists every property set the file actually carries for that element, type properties included." },
          { title: 'Look for the property by name, then by meaning', text: "If it is not where you expected, scan every set. Exporters often write custom parameters into a set named after the tool or the parameter group rather than the standard `Pset_…Common`." },
          { title: 'Compare two elements of the same type', text: "If one has the value and one does not, the value lives on the instance in the model and is empty on some instances — empty values are not exported." },
          { title: 'Run the validation', text: "The **Missing property set** and **Empty property value** checks list every element where the expected set is absent or the value is blank. They tell you how widespread the problem is before you start fixing." },
        ],
      },
      { t: 'figure', src: SHOT('properties'), caption: "Figure 2.1 — One element selected in the architectural sample: its class (IfcPlate), name, location in the spatial hierarchy and IFC attributes. Property sets follow further down the same panel. This panel, not the authoring tool, is what the recipient sees." },
      { t: 'h2', text: 'Root cause' },
      { t: 'svg', svg: SVG_PSET_FLOW, caption: "Figure 2.2 — How a parameter becomes an IFC property, and where it is lost. Every missing property is lost at one of the three boxes on the bottom row." },
      { t: 'p', text: "Three causes cover nearly every case:" },
      {
        t: 'ol',
        items: [
          "**The value is empty.** Revit's exporter does not write parameters whose value is empty. A reply in the open-source exporter's issue tracker describes this as behaviour by design: it keeps files small and only includes populated properties. A parameter that exists but has never been filled in does not appear at all — not even as an empty field.",
          "**There is no mapping.** The exporter only writes what it is told to. Standard sets like `Pset_WallCommon` are mapped automatically for some built-in parameters; anything else needs a user-defined property set mapping, a schedule exported as a property set, or the equivalent in other tools.",
          "**The mapping is wrong.** A misspelt property name, a set name with the reserved `Pset_` prefix used for a custom property, a type parameter mapped as if it were an instance parameter, or a value written as text where the recipient expects a number.",
        ],
      },
      {
        t: 'callout', kind: 'warn', title: 'Never invent a Pset_ name',
        text: "The `Pset_` and `Qto_` prefixes are reserved for property sets defined by the IFC standard. The IDS documentation is explicit that custom property sets must not use them. Put project-specific properties in a set with your own prefix — the project, the client or the organisation — so nobody confuses them with standard ones.",
      },
      { t: 'h2', text: 'Fix, per tool' },
      { t: 'h3', text: 'Revit' },
      {
        t: 'steps',
        items: [
          { title: 'Turn on the property set options you need', text: "In the IFC export setup, enable the common property sets and base quantities where required, and the option to export user-defined property sets with a mapping file." },
          { title: 'Write a mapping file once, for the project', text: "The user-defined mapping is a plain text file listing each property set, which element classes it applies to, and which Revit parameter fills each property. Keep it with the project template so every export uses the same one." },
          { title: 'Decide type or instance for every property', text: "Mapping a type parameter where an instance one exists (or the other way round) is the most common silent failure. Fill the value where the mapping reads it." },
          { title: 'Fill, then export', text: "Schedule the parameters you are delivering, filter for blanks, and fill them. Blank parameters will not appear in the file at all." },
        ],
      },
      { t: 'h3', text: 'Archicad' },
      {
        t: 'steps',
        items: [
          { title: 'Map properties in the IFC translator', text: "Use the property mapping of the export translator to send Archicad properties to IFC property sets. Start from the standard set names where they exist." },
          { title: 'Use expression-based properties sparingly', text: "Values computed from other properties are useful, but test what they export as: a computed value that is empty on some elements will be missing on those elements." },
          { title: 'Keep the mapping in the template', text: "Save the translator with the template, under a name that says what it is for, so the next project does not start from a blank one." },
        ],
      },
      { t: 'h3', text: 'Tekla Structures' },
      { t: 'p', text: "Tekla writes extra property sets from definitions you configure for the export. Chapter 5 covers this in detail. The short version: the export type and the property set definitions together decide what lands in the file, so check both before blaming either." },
      { t: 'h3', text: 'Civil 3D' },
      { t: 'p', text: "Civil objects carry property set data separately from their geometry. Make sure the property set definitions you need are attached to the objects that are exported — especially to extracted corridor solids, which do not inherit the corridor's data automatically." },
      { t: 'h2', text: 'Checklist' },
      {
        t: 'checklist',
        items: [
          "Every required property is listed with its set, name, data type and whether it is type or instance.",
          "No custom set starts with `Pset_` or `Qto_`.",
          "The mapping file or translator is saved in the template, under version control.",
          "A schedule of every delivered parameter has been filtered for blanks before export.",
          "One element of every delivered class has been opened in a viewer and read property by property.",
          "No **Missing property set** or **Empty property value** finding left unexplained.",
        ],
      },
      ...sources('revitIssue160', 'idsProperty', 'revitIfc'),
    ],
  },

  // ── 3. Proxies ────────────────────────────────────────────────────────────
  {
    id: 'proxies',
    kicker: 'Problem 3',
    num: 3,
    title: 'Everything is an IfcBuildingElementProxy',
    blocks: [
      { t: 'lead', text: "The model looks right. Then someone tries to filter for doors, or schedule the columns, or run a clash between ducts and beams, and discovers that half the building is a generic *proxy*: an element with geometry and no meaning." },
      { t: 'h2', text: 'Symptom' },
      {
        t: 'ul',
        items: [
          "Filters by class return far fewer elements than the model contains.",
          "Clash rules written as *ducts against beams* miss obvious clashes.",
          "Quantity take-offs by class come out short.",
          "The client's check reports elements of an unexpected or generic type.",
        ],
      },
      { t: 'h2', text: 'Confirm it in the file' },
      {
        t: 'steps',
        items: [
          { title: 'Open the category legend', text: "It lists every IFC class in the file with a count. A long *Building element proxies* entry, or familiar categories missing altogether, is the problem in one glance." },
          { title: 'Isolate the proxies', text: "Click the swatch to isolate them in 3D. You will usually recognise what they should have been — furniture, sweeps, in-place elements, generic models." },
          { title: 'Run the validation', text: "The **Proxy overuse** check flags a model where proxies are a large share of the elements. A handful of proxies for genuinely unusual objects is acceptable; a building made of them is not." },
        ],
      },
      { t: 'figure', src: SHOT('legend'), caption: "Figure 3.1 — The category legend for the architectural sample: every IFC class in the file with its count. This model has no proxy entry at all. In a file that over-uses them, the proxy row is where you start." },
      { t: 'h2', text: 'Root cause' },
      { t: 'p', text: "The IFC standard defines `IfcBuildingElementProxy` for exchanging special types of building element the specification has no semantic class for, or that the sending application cannot classify. It is a legitimate escape hatch. The IFC 4.3 documentation adds that proxies should no longer be used as spatial placeholders or provisions (`IfcVirtualElement` exists for that), and advises against using a proxy to represent an ordinary built element." },
      { t: 'p', text: "Authoring tools reach for the proxy when no rule tells them what else to use. The OSArch Wiki's write-up of Revit's export logic describes a cascade: some Revit categories are hard-coded to particular IFC classes and cannot be overridden; then an explicit override parameter in the family is checked; then one on the instance or type; then the export mapping table by category. When none of these produce a class, the element falls through to a proxy." },
      { t: 'svg', svg: SVG_PROXY, caption: "Figure 3.2 — Simplified export class cascade. A proxy is the result of no rule matching, not a choice anyone made." },
      { t: 'p', text: "The same write-up records two traps worth knowing. Revit wall sweeps are hard-coded to export as proxies. And an override parameter defined inside a family takes precedence over the project-level one, which is why setting the override across a project sometimes appears to do nothing." },
      { t: 'h2', text: 'Fix, per tool' },
      { t: 'h3', text: 'Revit' },
      {
        t: 'steps',
        items: [
          { title: 'Model in the right category first', text: "A door modelled as a Generic Model will never be a good IfcDoor. Where a proper category exists, use it — it brings the right class, the right standard property set and the right relationships." },
          { title: 'Use the export override for the rest', text: "Set `IfcExportAs` to the class, optionally followed by a dot and the predefined type (for example `IfcWall.PLUMBINGWALL`). The value is case-insensitive, but follow the schema's spelling for readability. Spelling mistakes are not caught — the export just falls through." },
          { title: 'Prefer the type to the instance', text: "Set the override on the type where you can, so every instance agrees. The predefined type set on an instance is written to the IFC type object, so two instances of one Revit type with different predefined types become two IFC types." },
          { title: 'Audit families for hidden overrides', text: "If an override seems ignored, open the family: a parameter defined there wins over the project parameter." },
          { title: 'Fix the category mapping table', text: "Map categories you use — including generic ones you rely on — to the correct IFC classes in the export mapping, and keep that table in the template." },
        ],
      },
      { t: 'h3', text: 'Archicad' },
      {
        t: 'steps',
        items: [
          { title: 'Classify every element', text: "Archicad derives the IFC class from the element's classification and the translator's type mapping. Unclassified elements, or classifications with no mapping, are where proxies come from." },
          { title: 'Check objects and morphs', text: "Library objects and morphs used for real building elements need an explicit classification; their tool alone does not say what they are." },
          { title: 'Review the type mapping in the translator', text: "Make sure each classification used in the project maps to an IFC class, and save the translator in the template." },
        ],
      },
      { t: 'h3', text: 'Tekla Structures' },
      { t: 'p', text: "Tekla maps parts by their IFC entity setting. Parts left at the default or with an unexpected value may export as generic elements. Check the IFC entity on plates, items and custom components in particular, and set it on the component rather than per part where possible." },
      { t: 'h3', text: 'Civil 3D' },
      { t: 'p', text: "Infrastructure elements without an obvious building class are where proxies are most tempting. IFC 4.3 added infrastructure classes — courses, earthworks, kerbs and more. Export IFC 4.3 when the recipient can read it, and map extracted solids to the most specific class available." },
      { t: 'h2', text: 'Checklist' },
      {
        t: 'checklist',
        items: [
          "The legend shows no proxy row, or only a short one you can explain item by item.",
          "Overrides are set on types, not instances, and spelt as the schema spells them.",
          "No family carries an override parameter that contradicts the project one.",
          "The category-to-class mapping is in the template, and reviewed when a new category is used.",
          "No proxy is used as a placeholder for a space, opening or provision.",
        ],
      },
      ...sources('proxy', 'osarchClasses'),
    ],
  },

  // ── 4. Heavy files ────────────────────────────────────────────────────────
  {
    id: 'heavy-files',
    kicker: 'Problem 4',
    num: 4,
    title: 'The file is huge and slow',
    blocks: [
      { t: 'lead', text: "A model that opens in seconds in the authoring tool takes minutes in the recipient's viewer, or not at all. The usual reaction is to blame the file size. The usual cause is geometric complexity that the size only partly reflects." },
      { t: 'h2', text: 'Symptom' },
      {
        t: 'ul',
        items: [
          "The IFC takes far longer to open than its size suggests, or crashes a browser tab or a phone.",
          "Navigation is sluggish around particular objects: doors, railings, furniture, façade fixings.",
          "The file grows from one export to the next without any visible change in the model.",
          "Upload limits on the client's platform are exceeded.",
        ],
      },
      { t: 'h2', text: 'Confirm it in the file' },
      {
        t: 'steps',
        items: [
          { title: 'Open it and watch the stages', text: "The viewer's loading card breaks the load into stages. If geometry processing dominates, the problem is geometry, not property data." },
          { title: 'Run the validation', text: "The **File size anomaly** check flags files that are unusually heavy for the number of elements they contain. That is the signature of over-detailed geometry or duplicated types." },
          { title: 'Find the heavy objects', text: "Isolate categories one at a time from the legend. When navigation suddenly becomes smooth, the last category you hid is the heavy one." },
          { title: 'Look at the structure', text: "Expand the spatial tree. A building with clear storeys and disciplines can be split along those lines; a file with everything under one container cannot." },
        ],
      },
      { t: 'figure', src: SHOT('tree'), caption: "Figure 4.1 — The spatial tree of the architectural sample expanded to storey level. Storeys and disciplines are the natural lines along which to split a model that is too heavy to deliver in one file." },
      { t: 'h2', text: 'Root cause' },
      { t: 'p', text: "The OSArch Wiki's notes on Revit geometry export describe the main mechanisms, and they generalise to other tools:" },
      {
        t: 'ul',
        items: [
          "**Curved profiles in sweeps, revolves and blends** are triangulated on export. The wiki shows a swept profile that grows from about 10 kB to about 270 kB in IFC2x3 just by adding one fillet, and a door whose frame alone produced more than 8,000 vertices.",
          "**Mirrored or re-hosted types are silently duplicated.** Mirroring a family creates a hidden second type that is exported with its own geometry; doors and windows placed in walls of different thicknesses multiply again.",
          "**IFC2x3 stores meshes less efficiently than IFC4.** IFC4 added tessellated shape representations that describe meshes far more compactly; the wiki reports a single object shrinking substantially when re-exported in IFC4.",
          "**Everything in one file.** Furniture, fixings and fittings that nobody downstream needs are exported because the view showed them.",
        ],
      },
      {
        t: 'callout', kind: 'note', title: 'Small is not the same as fast',
        text: "A small file full of complex parametric shapes can be slower to open than a larger file of simple extrusions, because the viewer has to compute the geometry before it can draw it. Judge a file by how long it takes to open, not by its size on disk.",
      },
      { t: 'h2', text: 'Fix, per tool' },
      { t: 'h3', text: 'Revit' },
      {
        t: 'steps',
        items: [
          { title: 'Export from a view made for export', text: "Use a 3D view that shows only what the recipient needs, and tick the option to export only elements visible in the view." },
          { title: 'Export IFC4 where the recipient accepts it', text: "The geometry is smaller and closer to what was modelled." },
          { title: 'Simplify the worst families', text: "Replace filleted sweeps in frames, handrails and furniture with plain extrusions where the detail is not needed at the exchange's level of information need." },
          { title: 'Watch the export', text: "The exporter shows the element currently being processed. Elements that sit on screen for a long time are the ones to simplify." },
          { title: 'Split by discipline or zone', text: "Agree a split in the BEP — per discipline, per building, per storey group — rather than delivering one monolith." },
        ],
      },
      { t: 'h3', text: 'Archicad' },
      { t: 'p', text: "Use the translator's model filter to exclude element types and layers that are not part of the exchange, and check the geometry conversion settings: exporting complex elements as extrusions where possible keeps the file lighter than a full boundary representation. Library objects with high-resolution detail are the usual suspects." },
      { t: 'h3', text: 'Tekla Structures' },
      { t: 'p', text: "Bolts, welds and detailed connection parts multiply quickly. Decide whether the exchange needs them. Export by phase or by selection to keep each delivery to what was asked for." },
      { t: 'h3', text: 'Civil 3D' },
      { t: 'p', text: "Corridors and surfaces become very dense meshes. Export the region and the level of detail that was asked for; a terrain model sampled at survey density is rarely what a building team needs." },
      { t: 'h2', text: 'Checklist' },
      {
        t: 'checklist',
        items: [
          "Export view shows only what the exchange needs.",
          "IFC4 used where the recipient accepts it.",
          "No **File size anomaly** finding left unexplained.",
          "The three slowest objects identified and simplified at source.",
          "Split strategy agreed in the BEP; each file under the recipient's upload limit.",
          "The file opens on the device the recipient will actually use.",
        ],
      },
      ...sources('osarchGeometry'),
    ],
  },

  // ── 5. Tekla ──────────────────────────────────────────────────────────────
  {
    id: 'tekla-psets',
    kicker: 'Problem 5',
    num: 5,
    title: 'The steel model arrives without its data',
    blocks: [
      { t: 'lead', text: "Steel models are among the richest in a project: profiles, grades, weights, assembly marks, phases. Then the IFC goes to the architect or the general contractor and half of it is not there, or is there under names nobody recognises." },
      { t: 'h2', text: 'Symptom' },
      {
        t: 'ul',
        items: [
          "Profile names, material grades or weights are missing from the IFC.",
          "Assembly marks and part marks are missing or attached to the wrong level (part instead of assembly).",
          "A downstream take-off cannot find a length or weight and falls back to guessing from volume.",
          "Properties are present in an IFC2x3 export and missing in an IFC4 export, or the other way round.",
        ],
      },
      { t: 'h2', text: 'Confirm it in the file' },
      {
        t: 'steps',
        items: [
          { title: 'Select a beam, a column and a plate', text: "Read their property sets one by one. Look for profile, material, length, weight and the assembly mark." },
          { title: 'Check the assembly', text: "Select the parent assembly in the tree. Marks and phase often live there rather than on the part." },
          { title: 'Read the quantities', text: "Open the quantities view. Base quantities (`Qto_…BaseQuantities`) give length, area and volume when the exporter wrote them; if they are absent, every downstream quantity will be derived and approximate." },
        ],
      },
      { t: 'figure', src: SHOT('quantities'), caption: "Figure 5.1 — Quantities read from the structural sample's IFC quantity sets: columns, walls and slabs with their lengths, areas and volumes. When the exporter does not write quantity sets, this panel has nothing to read and a take-off falls back to geometry." },
      { t: 'h2', text: 'Root cause' },
      { t: 'p', text: "Tekla's IFC export has two levers that interact. The **export type** (or model view) decides which entities and which built-in property sets are written; the **property set definitions** you configure decide which additional Tekla properties are added and under which names. IFC2x3 and IFC4 exports have historically used different configurations, which is why a setup that worked in one schema may drop data in the other." },
      { t: 'h2', text: 'Fix' },
      {
        t: 'steps',
        items: [
          { title: 'Choose the export type deliberately', text: "Pick the one that matches what the recipient does with the file — coordination, design transfer, fabrication — and record it in the export settings you save." },
          { title: 'Define the additional property sets you deliver', text: "List the Tekla properties the recipient needs (profile, grade, weight, marks, phase) and add them to the property set definitions used by the export, under a set name with your own prefix." },
          { title: 'Export base quantities', text: "Turn on base quantities so length, weight and area travel as data, not as something to be recomputed." },
          { title: 'Put marks where the recipient looks', text: "If they schedule by assembly, make sure assembly marks are written on the assembly; if by part, on the part." },
          { title: 'Save the setup and name it', text: "A saved, named export setting is the difference between a fix and a habit." },
        ],
      },
      { t: 'callout', kind: 'tip', title: 'Consistency beats completeness', text: "A short, agreed list of properties that is always present is worth more to a contractor than a long list that is present on some exports. Agree the list with the recipient before the first delivery." },
      { t: 'h3', text: 'The same problem in other tools' },
      { t: 'p', text: "Revit and Archicad structural models have the same failure with different names: structural parameters not mapped to property sets, quantities not exported. The fixes in Problem 2 apply directly." },
      { t: 'h2', text: 'Checklist' },
      {
        t: 'checklist',
        items: [
          "Export type chosen to match the recipient's use and saved.",
          "Profile, grade, weight, marks and phase listed and present on a sampled beam, column and plate.",
          "Base quantities exported.",
          "Assembly-level data checked on an assembly, not only on parts.",
          "The same export setting used for every delivery on the project.",
        ],
      },
      { t: 'p', text: "*Sources:* Tekla's own help describes the export types and property set configuration for your version; menu names change between releases, so read it for the release you use. The IFC entity and quantity-set conventions are those of ISO 16739-1." },
    ],
  },

  // ── 6. Civil 3D / IFC 4.3 ─────────────────────────────────────────────────
  {
    id: 'civil-ifc43',
    kicker: 'Problem 6',
    num: 6,
    title: 'The infrastructure model is empty or misplaced',
    blocks: [
      { t: 'lead', text: "Infrastructure projects now get asked for IFC too, and IFC 4.3 — published as ISO 16739-1:2024 — finally has the classes for alignments, roads, rails, bridges and earthworks. But the first exports from civil tools often arrive with nothing in them, or with everything in the wrong place." },
      { t: 'h2', text: 'Symptom' },
      {
        t: 'ul',
        items: [
          "The IFC opens with no visible geometry, or only a few objects.",
          "Corridors are missing while alignments and surfaces are present.",
          "The model is visible but kilometres away from the building it should connect to.",
          "The recipient's tool refuses the file or reads it as IFC4 and loses the infrastructure classes.",
        ],
      },
      { t: 'h2', text: 'Confirm it in the file' },
      {
        t: 'steps',
        items: [
          { title: 'Check the schema', text: "The file header names the schema. An infrastructure model needs IFC4X3 for the road, rail and alignment classes to mean anything; older tools may not read it." },
          { title: 'Open the spatial tree', text: "Look for a facility (road, railway, bridge) and its parts. An empty tree under the site means the objects were exported without a spatial container — and an **Orphan element** finding will confirm it." },
          { title: 'Run the validation', text: "**Large coordinate offset** is expected for civil work unless the map conversion was used — which is what you want. **Proxy overuse** tells you the infrastructure classes were not used." },
          { title: 'Load it with the building', text: "If the building and the civil model do not meet, compare their georeferencing exactly as in Problem 1." },
        ],
      },
      { t: 'figure', src: SHOT('georef'), caption: "Figure 6.1 — The FZK-Haus sample again: a building that states its location only as latitude and longitude. A civil model in real-world coordinates loaded next to it would land far away. Both sides need a map conversion to the same CRS before they can meet." },
      { t: 'h2', text: 'Root cause' },
      {
        t: 'ul',
        items: [
          "**Corridors are not solids.** A corridor is a dynamic object computed from an alignment, profile and assembly. Most exporters need it turned into solids first, so nothing is written if that step is skipped.",
          "**Projected coordinates in the geometry.** Civil drawings work in real-world coordinates. Exported as-is, every vertex carries a large number, which costs precision and pushes the model far from any building model exported near the origin.",
          "**No map conversion.** Without IfcMapConversion and a projected CRS, the recipient cannot place the model reliably next to anything else.",
          "**Schema mismatch.** An IFC 4.3 file sent to a tool that only reads IFC4 loses its infrastructure semantics, or fails to open.",
        ],
      },
      { t: 'h2', text: 'Fix' },
      {
        t: 'steps',
        items: [
          { title: 'Set the drawing coordinate system', text: "Assign the project's coordinate system to the drawing before export so the exporter can write it as the projected CRS." },
          { title: 'Extract corridor solids before export', text: "Turn the corridor into solids for the region and level of detail the exchange needs, and attach the property set data the recipient expects to those solids." },
          { title: 'Export IFC 4.3, and say so', text: "Agree in writing that the recipient's tools read IFC 4.3. If they do not, agree what is lost on an IFC4 export before you send it." },
          { title: 'Check placement against the building', text: "Load the civil model and the building model together. If the building team exported with a map conversion to the same CRS, they will meet. If not, Problem 1 applies to both." },
        ],
      },
      { t: 'svg', svg: SVG_COORDS, caption: "Figure 6.2 — The same transformation as in Problem 1, which is the point: civil and building models only meet if both describe their relationship to the same map CRS." },
      { t: 'h2', text: 'Checklist' },
      {
        t: 'checklist',
        items: [
          "Drawing coordinate system set; EPSG code matches the BEP.",
          "Corridors extracted to solids; property data attached to the solids.",
          "Schema IFC4X3 confirmed readable by the recipient.",
          "No orphan elements: every object sits in a facility and a part.",
          "Civil and building models overlap at an agreed check point.",
        ],
      },
      ...sources('mapConversion', 'projectedCrs'),
    ],
  },

  // ── 7. IDS ────────────────────────────────────────────────────────────────
  {
    id: 'ids-useless',
    kicker: 'Problem 7',
    num: 7,
    title: 'The IDS is valid, and still useless',
    blocks: [
      { t: 'lead', text: "An Information Delivery Specification is the best thing to happen to IFC requirements in years: a machine-readable list of what each element must carry, which every party can check the same way. But an IDS can be perfectly valid XML and still check nothing useful — or reject a correct model." },
      { t: 'h2', text: 'Symptom' },
      {
        t: 'ul',
        items: [
          "Every element passes, including ones that obviously lack the data.",
          "Every element fails, including ones that obviously have it.",
          "Two checking tools give different results on the same model and the same IDS.",
          "The author insists the IDS validates against the schema — which is true, and irrelevant.",
        ],
      },
      { t: 'h2', text: 'Confirm it in the file' },
      {
        t: 'steps',
        items: [
          { title: 'Audit the IDS itself', text: "buildingSMART publishes an audit tool that checks an .ids file beyond the XML schema: entity names and predefined types against the IFC schema, property and data type consistency. Run it first. An IDS that fails its audit cannot be trusted to check a model." },
          { title: 'Run the IDS against a model you know', text: "Load a model where you already know which elements are right and which are wrong, run the IDS in the viewer, and see whether the results agree with what you know. If they do not, fix the IDS before blaming the model." },
          { title: 'Read the applicability first', text: "Most *everything passes* results come from an applicability that matches nothing — a misspelt entity or a classification that does not exist in the model. Zero applicable elements is a pass." },
        ],
      },
      { t: 'figure', src: SHOT('health'), caption: "Figure 7.1 — Validation results for a deliberately broken sample: the problems the recipient would reject the file for, ranked by how much fixing each one recovers. IDS results are listed in their own strip in the same viewer, with the same Show in 3D behaviour." },
      { t: 'h2', text: 'Root cause' },
      { t: 'p', text: "The IDS user manual is precise about the property facet, and most mistakes are departures from it:" },
      {
        t: 'ul',
        items: [
          "**Property set and name are mandatory; value is optional.** A requirement without a value means *any non-empty value*. That is often what you want — and it means an IDS cannot tell you the value is correct, only that it exists.",
          "**If a value is given, a data type is required too.** And it is written in upper case as an IFC type (for example `IFCLABEL`, `IFCTHERMALTRANSMITTANCEMEASURE`).",
          "**Measures are compared in SI units.** The IDS states values in the units of its units table; the project may use others and checking tools convert before comparing. A value written as if in millimetres when the table expects metres will fail every element.",
          "**`Pset_` and `Qto_` are reserved.** A requirement for a custom property in a set starting with `Pset_` asks for something the standard does not define.",
          "**Restrictions are literal.** Patterns use regular expressions, not wildcards; an enumeration lists exact values. A pattern meant as `DT*` written without regular expression syntax matches nothing you intended.",
        ],
      },
      { t: 'h2', text: 'Fix' },
      {
        t: 'steps',
        items: [
          { title: 'Write requirements from a real exported model', text: "Look at what the tools actually write — set names, property names, data types — and write the IDS to match the agreed convention, not the one in someone's head." },
          { title: 'Specify data types for every value', text: "Use the IFC measure or label type the property is defined with. Do not leave it to the checking tool." },
          { title: 'Use restrictions deliberately', text: "Enumerations for closed lists, patterns for naming conventions, bounds for numeric ranges. Test each pattern against two good and two bad values before publishing." },
          { title: 'Publish a sample model that passes', text: "Ship the IDS with a small IFC that passes it. Every party can then confirm their checker reads the IDS the same way before checking real deliveries." },
          { title: 'Version the IDS like a contract document', text: "Because it is one. Change it with a revision, not silently." },
        ],
      },
      { t: 'callout', kind: 'note', title: 'Where authoring tools fit', text: "Once a project has an IDS, map it back into the authoring tools: Problem 2's mapping files and translators should write exactly the sets and names the IDS asks for. The IDS is then the test, and the mapping is the code it tests." },
      { t: 'h2', text: 'Checklist' },
      {
        t: 'checklist',
        items: [
          "IDS passes the buildingSMART audit tool.",
          "Every value has an upper-case IFC data type.",
          "No custom requirement uses a `Pset_` or `Qto_` set name.",
          "Each applicability matches at least one element in the sample model.",
          "A passing sample model is published with the IDS.",
          "IDS version recorded with each delivery it was checked against.",
        ],
      },
      ...sources('ids', 'idsManual', 'idsProperty', 'idsRestrictions', 'idsAudit'),
    ],
  },

  // ── 8. Federation ─────────────────────────────────────────────────────────
  {
    id: 'federation',
    kicker: 'Problem 8',
    num: 8,
    title: "The disciplines don't line up",
    blocks: [
      { t: 'lead', text: "Each model is right on its own. Together they are not. The coordination meeting spends its first half hour moving models into place instead of resolving clashes — and the clash report is full of false positives from storeys at different heights." },
      { t: 'h2', text: 'Symptom' },
      {
        t: 'ul',
        items: [
          "Discipline models are offset or rotated against each other.",
          "Storeys with the same name have different elevations in different models.",
          "A clash detection run reports thousands of clashes from a single misalignment.",
          "Models line up in one tool and not in another.",
        ],
      },
      { t: 'h2', text: 'Confirm it in the file' },
      {
        t: 'steps',
        items: [
          { title: 'Load all disciplines into one scene', text: "Add each model in turn. The tree shows them side by side; the 3D shows whether they meet." },
          { title: 'Compare storeys', text: "Expand each model's building. Storey names and elevations should match the agreed level schedule. The **Storey elevation missing**, **Duplicate storey elevation** and **Storey elevation out of order** checks catch the usual errors per file." },
          { title: 'Check units', text: "The **Imperial length unit** check flags files that are not in the project's unit. Mixed units look like a scale error of 25.4 or 304.8 — they are easy to spot once you think to look." },
        ],
      },
      { t: 'figure', src: SHOT('federation'), caption: "Figure 8.1 — Architecture, structure and MEP samples of one building loaded together. Each file keeps its own tree; the 3D shows them in one place because all three carry the same map conversion to EPSG:25831." },
      { t: 'h2', text: 'Root cause' },
      { t: 'svg', svg: SVG_FEDERATION, caption: "Figure 8.2 — Federation fails at the origin, not at the model. If one export uses a different base, it is that export's settings that need fixing — not the federation." },
      {
        t: 'ul',
        items: [
          "Each discipline exports relative to a different base point (Problem 1).",
          "Level schedules diverged: one discipline moved a level, the others did not.",
          "Different units, or a different true-north rotation, in one model.",
          "The federation tool was asked to re-position models by hand, and the correction was never fed back to the source.",
        ],
      },
      { t: 'h2', text: 'Fix' },
      {
        t: 'steps',
        items: [
          { title: 'Write the coordinate and level agreement into the BEP', text: "Origin, survey point, rotation, EPSG code, unit and the level schedule with elevations. One table, owned by one person." },
          { title: 'Run a pilot export on day one', text: "Every discipline exports a trivial model — a grid and the levels — and they are federated before any real modelling starts." },
          { title: 'Fix at source, never in the federation', text: "If a model is off, fix the export setup. Moving it in the federation tool hides the problem until the next export." },
          { title: 'Recheck at every milestone', text: "Load all models together before every delivery. It takes minutes and saves the meeting." },
        ],
      },
      { t: 'h2', text: 'Checklist' },
      {
        t: 'checklist',
        items: [
          "Coordinate and level table in the BEP, with one named owner.",
          "Pilot export federated and signed off before modelling.",
          "No storey elevation findings in any discipline model.",
          "All models in the same unit.",
          "Federation loaded without any manual move before each delivery.",
        ],
      },
      ...sources('mapConversion'),
    ],
  },

  // ── 9. Handover ───────────────────────────────────────────────────────────
  {
    id: 'handover',
    kicker: 'Problem 9',
    num: 9,
    title: 'The handover data is incomplete',
    blocks: [
      { t: 'lead', text: "At the end of a project the client's facilities team needs a list of maintainable assets with their types, locations, manufacturers and warranties. The model has most of it. The handover file has some of it. Nobody can say who was meant to fill in the rest." },
      { t: 'h2', text: 'Symptom' },
      {
        t: 'ul',
        items: [
          "Maintainable assets lack manufacturer, model, serial number or warranty data.",
          "Spaces are missing, unnamed or without area, so assets cannot be located.",
          "Systems are not defined, so the facilities team cannot see what serves what.",
          "The COBie or asset spreadsheet was filled in by hand after the model, and disagrees with it.",
        ],
      },
      { t: 'h2', text: 'Confirm it in the file' },
      {
        t: 'steps',
        items: [
          { title: 'Sample a maintainable asset', text: "Select an air handling unit, a pump, a door with access control. Read its properties: what is there, what is missing, what is a placeholder." },
          { title: 'Check spaces', text: "The **Space missing floor area** check lists spaces without an area. **Empty name** and **Empty long name** catch spaces without the identifiers a facilities system needs." },
          { title: 'Check systems', text: "The **MEP system missing** check flags distribution elements not assigned to a system." },
        ],
      },
      { t: 'figure', src: SHOT('mep'), caption: "Figure 9.1 — A duct segment selected in the MEP sample: class, name, storey and description. For handover, this is where manufacturer, type and maintenance data must appear — in the file, not in a separate spreadsheet." },
      { t: 'h2', text: 'Root cause' },
      { t: 'p', text: "COBie — the Construction Operations Building information exchange — defines what a handover should contain. The NIBS describes it as a way to deliver the information about maintainable assets, and notes it is not limited to buildings. The technical side is well understood. What fails is ownership: the data comes from designers, contractors and suppliers at different times, and nobody was told which party fills which field." },
      { t: 'h2', text: 'Fix' },
      {
        t: 'steps',
        items: [
          { title: 'Write an ownership matrix', text: "One row per field in the handover data, one column per stage. Each cell says who fills it: designer (type, location, space), contractor (installed product, serial, installation date), supplier (warranty, maintenance)." },
          { title: 'Create the fields early, fill them late', text: "Put the parameters in the template from the start, mapped to the agreed property sets (Problem 2), so contractors fill a field that already exists instead of adding a column to a spreadsheet." },
          { title: 'Check spaces and systems at every stage', text: "They are the backbone a facilities system hangs everything on. Missing spaces cannot be added at handover without remodelling." },
          { title: 'Generate the spreadsheet from the model', text: "If a COBie spreadsheet is required, derive it from the IFC, not the other way round. Then the two cannot disagree." },
        ],
      },
      {
        t: 'table',
        headers: ['Data', 'Usually filled by', 'Stage'],
        rows: [
          ['Space name, number, area', 'Designer', 'Design'],
          ['Asset type, location, system', 'Designer', 'Design'],
          ['Installed product, model', 'Contractor', 'Construction'],
          ['Serial number, install date', 'Contractor', 'Commissioning'],
          ['Warranty, maintenance interval', 'Supplier via contractor', 'Handover'],
        ],
        caption: 'Table 9.1 — A starting point for the ownership matrix. Adapt it to the contract; the point is that every field has exactly one owner.',
      },
      { t: 'h2', text: 'Checklist' },
      {
        t: 'checklist',
        items: [
          "Ownership matrix agreed and referenced in the contract or the BEP.",
          "Handover fields in the template from day one.",
          "No space without name and area; no distribution element without a system.",
          "A sampled asset of each type read property by property before handover.",
          "Any spreadsheet deliverable generated from the IFC.",
        ],
      },
      ...sources('cobie'),
    ],
  },

  // ── 10. Naming ────────────────────────────────────────────────────────────
  {
    id: 'naming',
    kicker: 'Problem 10',
    num: 10,
    title: 'The delivery is rejected for its names',
    blocks: [
      { t: 'lead', text: "The model is good. The file is rejected anyway — because its name does not follow the project's naming convention, or because elements inside it have empty, duplicated or meaningless names. It feels like bureaucracy. It is how a common data environment keeps thousands of files findable." },
      { t: 'h2', text: 'Symptom' },
      {
        t: 'ul',
        items: [
          "The CDE or the information manager rejects an upload for its file name.",
          "Elements have empty names, or are all called after their family or default type.",
          "Duplicate names make it impossible to refer to a specific element in an issue.",
          "Project and author information in the file is blank.",
        ],
      },
      { t: 'h2', text: 'Confirm it in the file' },
      {
        t: 'steps',
        items: [
          { title: 'Check the file name', text: "The **ISO 19650 filename** check tests the file name against the field structure most projects use: project, originator, volume or system, level or location, type, role and number." },
          { title: 'Check element names', text: "**Empty name**, **Duplicate name** and **Naming convention** list the elements that will cause trouble." },
          { title: 'Check the header and project data', text: "**No file author**, **No file description**, **ISO 19650 project info** and **ISO 19650 author info** cover the information the file should carry about itself." },
        ],
      },
      { t: 'figure', src: SHOT('validation'), caption: "Figure 10.1 — The architectural sample after validation: a high score with two kinds of naming and data findings left, each listed with its count and a Show in 3D action. Hotel Vela's file names follow the ISO 19650 field structure, so no filename finding appears." },
      { t: 'h2', text: 'Root cause' },
      { t: 'p', text: "ISO 19650-2 requires information containers to be identified with a unique ID built from a convention agreed for the project. The field structure most projects use — and the one the UK national annex popularised — is a sequence of codes separated by hyphens. The standard does not mandate one specific set of codes for every country; the project's information standard does. Rejections happen because the convention was never written down, or was written down and never put into the export." },
      {
        t: 'code',
        text: 'BCN-IVO-ZZ-XX-M3-A-0002.ifc\n│   │   │  │  │  │ └ number\n│   │   │  │  │  └ role (A = architecture)\n│   │   │  │  └ type (M3 = 3D model)\n│   │   │  └ level / location (XX = all)\n│   │   └ volume / system (ZZ = all)\n│   └ originator\n└ project',
      },
      { t: 'p', text: "Element names fail for a different reason: authoring tools default names to the family or type, and many workflows never set them. An empty name is perfectly valid IFC — and useless when someone has to refer to *that* door in an issue." },
      { t: 'h2', text: 'Fix' },
      {
        t: 'steps',
        items: [
          { title: 'Write the convention with its code lists', text: "Every field, every allowed code, with an example. Put it in the project information standard and give it to everyone who exports." },
          { title: 'Name files in the export setup', text: "Use the export's file-name setting or a saved setup per container so names are produced, not typed." },
          { title: 'Fill the project and author information', text: "Organisation, author, project name and description — in the authoring tool's project information, so every export carries it." },
          { title: 'Set element names where they matter', text: "Spaces, doors, equipment and anything a facilities team or an issue will refer to individually. A naming pattern in an IDS (Problem 7) checks it automatically." },
          { title: 'Check before upload, not after rejection', text: "Run the naming checks on the export. It takes seconds." },
        ],
      },
      { t: 'h2', text: 'Checklist' },
      {
        t: 'checklist',
        items: [
          "Naming convention with code lists in the project information standard.",
          "File name produced by the export setup and passing the filename check.",
          "Project, author and description filled in.",
          "No empty or duplicate names on spaces, doors and equipment.",
          "Naming pattern included in the project IDS.",
        ],
      },
      { t: 'p', text: "*Sources:* ISO 19650-2 sets the requirement for unique container identification under a project convention; the field structure above is the widely used one, adopted by many national annexes. Read your project's information standard for the actual codes." },
    ],
  },

  // ── Myths ─────────────────────────────────────────────────────────────────
  {
    id: 'myths',
    kicker: 'Interlude',
    num: null,
    title: 'Seven myths that cause re-exports',
    blocks: [
      { t: 'lead', text: "Each of these sounds reasonable. Each of them has cost a project a re-export." },
      { t: 'h3', text: '1. "If it looks right in the viewer, the file is right."' },
      { t: 'p', text: "A viewer shows geometry. The recipient uses data. A model can render perfectly with every element a proxy, every property missing and every storey at the wrong elevation. Look at the properties and the validation, not only the picture." },
      { t: 'h3', text: '2. "A smaller file is a faster file."' },
      { t: 'p', text: "Opening time depends on how much geometry has to be computed, not on the bytes on disk. A compact file of complex parametric shapes can be slower than a bigger one of simple extrusions. See Problem 4." },
      { t: 'h3', text: '3. "We set up shared coordinates, so the models will line up."' },
      { t: 'p', text: "Only if every discipline then exports relative to the same base, in a schema that can carry the map conversion. Shared coordinates in the authoring tool are a precondition, not a guarantee. See Problems 1 and 8." },
      { t: 'h3', text: '4. "A few proxies don\'t matter."' },
      { t: 'p', text: "A few, explained, don't. A proxy is an element without meaning; every filter, schedule, clash rule and IDS check written against a class will skip it. See Problem 3." },
      { t: 'h3', text: '5. "Our IDS validates, so it works."' },
      { t: 'p', text: "Validating against the XML schema proves the file is well formed. It does not prove the entity names exist, the data types match or the applicability matches anything. Audit it and test it on a known model. See Problem 7." },
      { t: 'h3', text: '6. "The parameter is in the model, so it\'s in the IFC."' },
      { t: 'p', text: "Only if it is mapped, and only if it has a value. Empty parameters are not exported at all. See Problem 2." },
      { t: 'h3', text: '7. "We\'ll fix the IFC after export."' },
      { t: 'p', text: "Patching an exported file fixes one delivery. The next export from the same model reintroduces every problem. Fix at the source; patch only as a last resort, and record it." },
    ],
  },

  // ── Checklist ─────────────────────────────────────────────────────────────
  {
    id: 'checklist',
    kicker: 'Reference',
    num: null,
    title: 'The pre-delivery checklist',
    blocks: [
      { t: 'lead', text: "Run this against the exported IFC — not the native model — before every delivery. Each line points back to the chapter that explains how to fix it." },
      {
        t: 'table',
        headers: ['Check', 'How', 'Chapter'],
        rows: [
          ['Opens in a neutral viewer, on the device the recipient uses', 'Open the IFC on its own', '4'],
          ['Sits where agreed; no unexplained Large coordinate offset', 'Validation + load with another discipline', '1, 8'],
          ['All disciplines overlap; storeys match the level table', 'Load all models together', '8'],
          ['Schema is what the recipient reads (IFC2x3 / IFC4 / IFC4X3)', 'File header', '1, 6'],
          ['No unexplained proxies', 'Category legend + Proxy overuse', '3'],
          ['Required properties present on a sample of each class', 'Properties panel', '2, 5'],
          ['No Missing property set / Empty property value left', 'Validation', '2'],
          ['Base quantities present where take-off is expected', 'Quantities panel', '5'],
          ['IDS audited, and the model passes it', 'IDS audit tool + IDS check', '7'],
          ['Spaces named with area; distribution elements in systems', 'Validation', '9'],
          ['File name follows the project convention', 'ISO 19650 filename check', '10'],
          ['Project, author and description filled in', 'Validation', '10'],
          ['No File size anomaly; under the CDE upload limit', 'Validation + file size', '4'],
        ],
        caption: 'Copy freely for your own projects.',
      },
      { t: 'callout', kind: 'tip', title: 'Record the result', text: "Keep the validation report with the delivery. If a file is questioned later, you can show what it looked like when it left your hands." },
    ],
  },

  // ── Bibliography ──────────────────────────────────────────────────────────
  {
    id: 'bibliography',
    kicker: 'Reference',
    num: null,
    title: 'Bibliography',
    blocks: [
      { t: 'p', text: "Every link below was opened while writing this edition and says what the text attributes to it. Links move; if one has, search for its title." },
      { t: 'h3', text: 'Standards' },
      {
        t: 'ul',
        items: [
          "ISO 16739-1:2024 — Industry Foundation Classes (IFC) for data sharing in the construction and facility management industries. Part 1: Data schema. (IFC 4.3.)",
          "ISO 19650-1 — Organization and digitization of information about buildings and civil engineering works, including BIM. Part 1: Concepts and principles.",
          "ISO 19650-2 — Part 2: Delivery phase of the assets.",
          "EN 17412-1 — Building Information Modelling. Level of Information Need. Part 1: Concepts and principles.",
          "buildingSMART Information Delivery Specification (IDS) 1.0.",
        ],
      },
      { t: 'h3', text: 'Schema documentation' },
      { t: 'ul', items: ['mapConversion', 'projectedCrs', 'proxy'].map(k => `[${SRC[k].label}](${SRC[k].url})`) },
      { t: 'h3', text: 'IDS' },
      { t: 'ul', items: ['ids', 'idsManual', 'idsProperty', 'idsRestrictions', 'idsAudit'].map(k => `[${SRC[k].label}](${SRC[k].url})`) },
      { t: 'h3', text: 'Authoring tools and community' },
      { t: 'ul', items: ['revitIfc', 'revitIssue160', 'osarchClasses', 'osarchGeometry', 'ifcopenshell'].map(k => `[${SRC[k].label}](${SRC[k].url})`) },
      { t: 'h3', text: 'Handover' },
      { t: 'ul', items: [`[${SRC.cobie.label}](${SRC.cobie.url})`] },
      { t: 'h3', text: 'Companion volumes' },
      {
        t: 'ul',
        items: [
          "*The IFC Delivery Handbook* — every validation check with its fix, the Health Score formula and contract clauses. www.ifcvieweronline.eu/ebook/",
          "*The BIM Information Handbook* — CDEs, the requirement chain and level of information need. www.ifcvieweronline.eu/ebook/bim-information-management/",
        ],
      },
    ],
  },
]
