import type { BlogPost } from './blog-posts'

// Four how-to posts written on 2026-12-09 for searches with a clear job behind
// them, each answered first with what the free viewer does today, then with
// where a paid plan comes in. Rules, as in the preview posts:
//   - What is free today is said to be free, and it is the main answer.
//   - Paid parts are named as planned or in preview, never as available, and
//     never priced here (prices live on /pricing/ only).
//   - The closing lead form comes from blog-cta (keywords → interest).
//
// One query, one page (checked against every slug on 2026-12-09):
//   "steel weight / tonnage from IFC (Tekla, Revit)" → steel-tonnage-from-ifc-model
//     (general quantities stay with ifc-quantity-takeoff-online)
//   "Excel to IDS / IFC requirements in Excel"        → excel-to-ids-ifc-requirements
//     (what IDS is stays with ids-information-delivery-specification-guide;
//      a sample IDS for subcontractors stays with the delivery-control post)
//   "site analysis from BIM / IFC location"           → site-analysis-report-from-ifc
//     (the flood simulation itself stays with flood-simulation-ifc-model-online,
//      sun and shadow with ifc-sun-shadow-study-online)
//   "snag list / punch list on the BIM model"         → snag-list-on-ifc-model

const SITE = 'https://www.ifcvieweronline.eu'
const DATE = '2026-12-09'
const MODIFIED = '2026-12-21'

const PRICING = { id: 'ivo-pricing', title: 'IFC Viewer Online plans', source: 'IFC Viewer Online', year: '2026', url: `${SITE}/pricing/`, note: 'Planned paid plans, which are not open yet.' }
const BSI_QTO = { id: 'bsi-qto-beam', title: 'Qto_BeamBaseQuantities', source: 'buildingSMART International, IFC 4.3 documentation', year: '2024', url: 'https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/Qto_BeamBaseQuantities.htm', note: 'Base quantities of a beam, including Length, NetVolume and NetWeight.' }
const BSI_IDS = { id: 'bsi-ids', title: 'Information Delivery Specification (IDS)', source: 'buildingSMART International', year: '2024', url: 'https://www.buildingsmart.org/standards/bsi-standards/information-delivery-specification-ids/', note: 'The buildingSMART standard for machine-readable information requirements.' }
const SNCZI = { id: 'snczi', title: 'Sistema Nacional de Cartografía de Zonas Inundables (SNCZI)', source: 'Ministerio para la Transición Ecológica y el Reto Demográfico (Spain)', year: '2024', url: 'https://www.miteco.gob.es/es/agua/temas/gestion-de-los-riesgos-de-inundacion/snczi.html', note: 'The official Spanish flood zone maps used by the report where they exist.' }

export const PAID_GUIDE_POSTS_EN: BlogPost[] = [
  // ── Steel tonnage ──────────────────────────────────────────────────────
  {
    slug: 'steel-tonnage-from-ifc-model',
    title: 'How to Get Steel Tonnage from an IFC Model (Tekla, Revit, Advance Steel)',
    seoTitle: 'Steel Tonnage from an IFC Model: Weight per Profile',
    seoDescription: 'Count, length and weight per profile from any steel IFC, in the browser. Where each number comes from, and what to do when the weight is missing.',
    excerpt: 'A fabricator gets an IFC and needs the tonnage by profile before quoting. Where the weight hides in Tekla, Revit and Advance Steel exports, what to do when it is missing, and how to get the list in a minute without installing anything.',
    date: DATE,
    dateModified: MODIFIED,
    author: 'IFC Viewer Online',
    category: 'Tools',
    categorySlug: 'tools',
    readTimeMin: 6,
    keywords: ['steel tonnage from IFC', 'steel weight IFC model', 'Tekla IFC weight per profile', 'steel takeoff IFC', 'IFC structural steel quantities', 'steel material list from BIM'],
    references: [BSI_QTO, PRICING],
    faqs: [
      { q: 'Is the steel takeoff free?', a: 'Yes. Count, length and weight per profile, isolating a profile in 3D and the CSV and Excel export all run in your browser, for free, on any IFC you open.' },
      { q: 'What if the IFC has no weight?', a: 'The takeoff falls back to the net volume times 7850 kg/m³, and says so in the source column. If there is no volume either, it says that the weight is missing instead of guessing.' },
      { q: 'Does my model get uploaded?', a: 'No. The file is read in your browser. Nothing is sent to a server.' },
      { q: 'What will be paid?', a: 'We plan to keep the takeoff of each revision so you can see how the tonnage changed, and to add lists per assembly and phase. Tell us what you would need through the form at the end.' },
    ],
    content: [
      { type: 'p', text: 'A steel fabricator receives an IFC from the engineer and has a day to price it. The first question is always the same: how many tonnes, of which profiles. The model has the answer, but every authoring tool writes it in a different place, and sometimes not at all.' },
      {
        type: 'takeaways',
        items: [
          'The weight can live in four places: the standard base quantities, or Tekla, Revit or Advance Steel property sets.',
          'When no weight is written, net volume × 7850 kg/m³ is a defensible fallback for steel.',
          'A list per profile is only useful if each number says where it came from.',
          'The free viewer does all of this in the browser, and exports CSV and Excel.',
        ],
      },
      { type: 'h2', text: 'Where the weight hides in an IFC' },
      { type: 'p', text: ['The standard place is the base quantity set of each element. For a beam it is Qto_BeamBaseQuantities, which defines Length, NetVolume and NetWeight among others. ', { cite: 'bsi-qto-beam' }, ' Columns, members and plates have their own sets with the same idea.'] },
      { type: 'p', text: 'In practice the exporters differ. Tekla usually writes its own property set with Profile, Length and Weight. Revit writes the section name and sometimes a weight under its own names. Advance Steel has its own set again. And many exports, especially from architecture tools, write no weight at all.' },
      {
        type: 'table',
        headers: ['What', 'First choice', 'Then', 'Last resort'],
        rows: [
          ['Profile', 'Tekla / Advance Steel profile', 'Revit section name, Reference', 'Object type or element type name'],
          ['Length', 'Qto Length', 'Tekla, Revit (Cut Length), Advance Steel', 'Measured from the geometry'],
          ['Weight', 'Qto NetWeight or GrossWeight', 'Tekla, Revit, Advance Steel weight', 'Net volume × 7850 kg/m³'],
        ],
        caption: 'The order the free steel takeoff reads each value in. The source of every value is kept and shown.',
      },
      { type: 'h2', text: 'Get the list in the browser' },
      {
        type: 'ol',
        items: [
          'Open the IFC in the viewer. It stays on your computer.',
          'Open the Tools menu, choose Steel takeoff and press Calculate. It reads every beam, column, member and plate.',
          'Read the table: one row per profile with the count, total length and total weight.',
          'Click a row to isolate those parts in 3D and check that they are what you think.',
          'Export CSV or Excel. The Excel file also lists every part with its GlobalId and the source of each number.',
        ],
      },
      { type: 'p', text: ['If you do not have a model at hand, ', { text: 'the steel demo', href: `${SITE}/?steel=demo&tour=steel` }, ' opens a generated steel hall with the panel already calculated and a short guided tour.'] },
      {
        type: 'image',
        src: 'blog/images/steel-tonnage-by-profile.jpg',
        alt: "Steel hall coloured by profile, with pieces and tonnes for IPE400, HEA300, IPE160 and UPE160",
        caption: "Our demo hall. The four labelled profiles add up to 31.7 t; the rest of the 32.8 t is L80x8 bracing and base plates. 81 pieces (72 bolts and 9 assemblies) have no weight in the file and are not counted.",
        width: 1600, height: 900,
        localized: true,
        srcSet: [{ src: 'blog/images/steel-tonnage-by-profile-800.webp', width: 800 }, { src: 'blog/images/steel-tonnage-by-profile.webp', width: 1600 }],
        sizes: '(max-width: 860px) 100vw, 820px',
      },
      { type: 'h2', text: 'Check the numbers before you quote' },
      { type: 'p', text: 'A tonnage is only as good as its weakest row. Three checks catch most problems:' },
      {
        type: 'ul',
        items: [
          'Rows with "no profile": parts the exporter did not name. Isolate them and look; they are often plates or bracing.',
          'Weights from volume: fine for rolled sections, but check plates with holes or cut-outs, where the volume may already be net.',
          'Lengths from geometry: a curved or cranked member is measured on its geometry, so compare it with the drawing.',
        ],
      },
      { type: 'p', text: ['For quantities of concrete, walls and slabs, the general guide is ', { text: 'quantity takeoff from an IFC online', to: 'ifc-quantity-takeoff-online' }, '.'] },
      {
        type: 'image',
        src: 'blog/images/steel-tonnage-from-ifc-model-2.jpg',
        alt: "The 18 HEA300 columns of the steel hall isolated in 3D after clicking their row in the steel takeoff table",
        caption: "Click a row and only those pieces stay in 3D: here the 18 HEA300 columns. The quickest way to check that a profile is what its name says.",
        width: 1122, height: 656,
        credit: 'IFC Viewer Online',
      },
      { type: 'h2', text: 'Where a paid plan would come in' },
      { type: 'p', text: 'The takeoff of one model, today, is free and stays free. What a fabricator asks for next is about time: what changed in tonnage between revision B and C, which assemblies go in which delivery phase, a list with the company name on it for the client. Those need the takeoff of each revision to be kept, which is where a paid plan comes in. They are planned, not built. If you price steel from IFC models, tell us what you would need in the form below; it decides what we build first.' },
      { type: 'related', to: 'tekla-ifc-weight-missing' },
      { type: 'related', to: 'ifc-quantity-takeoff-online' },
    ],
  },

  // ── Excel → IDS ────────────────────────────────────────────────────────
  {
    slug: 'excel-to-ids-ifc-requirements',
    title: 'Write IFC Requirements in Excel and Turn Them into IDS',
    seoTitle: 'Excel to IDS: Write IFC Requirements in a Spreadsheet',
    seoDescription: 'Fill one row per requirement in a free Excel template, import it, and get IDS requirements and a link your suppliers can check against.',
    excerpt: 'Information requirements live in spreadsheets, and IDS files are XML that few people write by hand. A free template with one requirement per row, how each column maps to IDS, and how suppliers check their models against it.',
    date: DATE,
    dateModified: MODIFIED,
    author: 'IFC Viewer Online',
    category: 'Delivery & ISO 19650',
    categorySlug: 'delivery',
    readTimeMin: 6,
    keywords: ['Excel to IDS', 'IDS from Excel', 'IFC requirements Excel template', 'information requirements spreadsheet BIM', 'create IDS file', 'EIR Excel template'],
    references: [BSI_IDS, PRICING],
    faqs: [
      { q: 'Is the Excel template free?', a: 'Yes. Download it, fill it, import it and run it as an IDS check, all in your browser and for free.' },
      { q: 'Does it cover all of IDS?', a: 'It covers the common cases: an element must exist, carry a property set or a property, have a value, a number in a range, one of a list, a pattern or a classification. For anything more specific, write it in the IDS editor of the delivery control page, which also downloads the .ids file.' },
      { q: 'Can I import an IDS back into Excel?', a: 'Yes. Import an .ids file as a profile and export the profile to Excel with the XLSX button, so the spreadsheet stays the place where people edit it.' },
      { q: 'What is paid?', a: 'Receiving every supplier\'s files against the requirements, with a receipt and a decision for every file, is part of the Project plan. It is built; paid plans are not open for payment yet.' },
    ],
    content: [
      { type: 'callout', variant: 'info', title: 'Free today', text: 'The Excel template, the import, the IDS export and the requirements link are free and run in your browser. Only receiving deliveries, at the end of this post, belongs to a paid plan.' },
      { type: 'p', text: ['Ask a BIM manager where the project requirements are and you will be sent a spreadsheet. IDS, the buildingSMART standard for requirements a computer can check, is XML. ', { cite: 'bsi-ids' }, ' Few people want to write XML, and nobody wants to keep the spreadsheet and the XML in step by hand.'] },
      {
        type: 'takeaways',
        items: [
          'One requirement per row, nine columns, drop-downs for the rule and the severity.',
          'Import the sheet and the rows become a requirements profile that runs as an IDS check.',
          'Rows that cannot become a rule are listed with the reason, not silently dropped.',
          'The same profile becomes a link your suppliers open to check their model before sending it.',
        ],
      },
      { type: 'feature-demo', step: 'rules', free: 'validator', role: 'receive', talk: 'contractors' },
      { type: 'h2', text: 'The template, column by column' },
      {
        type: 'table',
        headers: ['Column', 'What goes in it', 'Example'],
        rows: [
          ['Entity', 'The IFC class the rule applies to', 'IfcDoor'],
          ['Predefined type', 'Optional, to narrow the class', 'GATE'],
          ['Property set', 'Where the property lives', 'Pset_DoorCommon'],
          ['Property', 'The property name', 'FireRating'],
          ['Rule', 'exists, pset, required, not-empty, equals, numeric, one-of, pattern or classification', 'one-of'],
          ['Value', 'What the rule compares with', 'EI30, EI60, EI90'],
          ['Severity', 'error, warning, info or ignored', 'error'],
          ['Optional', 'Yes if the element may lack it', 'no'],
          ['Message', 'What the modeller reads when it fails', 'Fire doors need a rating from the fire strategy'],
        ],
        caption: 'The columns are read by position, so the header labels can be in any language.',
      },
      { type: 'h2', text: 'From the sheet to an IDS file' },
      {
        type: 'ol',
        items: [
          'In the viewer, open IDS check and click "EIR / BIM Validation profiles…".',
          'Click Excel template to download it, and fill one row per requirement.',
          'Click Import and choose the .xlsx. Each row becomes a rule; rows that cannot (an unknown class, a numeric rule without a number) are listed with the reason.',
          'Press Use & run: the profile runs as an IDS check on the open model, so you see it fail where you expect.',
          'Keep editing in Excel and import again, or export the profile back to Excel with the XLSX button.',
        ],
      },
      { type: 'p', text: ['If IDS itself is new to you, start with ', { text: 'the IDS guide', to: 'ids-information-delivery-specification-guide' }, '.'] },
      { type: 'h2', text: 'Send the requirements, not the spreadsheet' },
      { type: 'p', text: 'A spreadsheet in an appendix gets read once. From the same profile the viewer makes a requirements link: the supplier opens it, drops their IFC and sees, in their own browser, which rows their model fails, before they send anything. That link is free.' },
      { type: 'h2', text: 'Where the paid plan comes in' },
      { type: 'p', text: ['The requirements link checks a model. It does not receive it. Receiving every supplier\'s files against those requirements, with a receipt for each delivery, a decision sent back and a log you can show months later, is part of the Project plan. The delivery inbox and accept or reject with a reason are built; paid plans are not open for payment yet. ', { text: 'How a reception pilot runs', to: 'ifc-reception-pilot-step-by-step' }, ' shows it step by step; to try it on a project, ', { text: 'talk to us', href: `${SITE}/pricing/?role=receive` }, '.'] },
      { type: 'related', to: 'ids-information-delivery-specification-guide' },
    ],
  },

  // ── Site report from the IFC location ──────────────────────────────────
  {
    slug: 'site-analysis-report-from-ifc',
    title: 'A Site Analysis Report from the IFC Location: Terrain, Flood Zones and Sun',
    seoTitle: 'Site Analysis from an IFC Model: Terrain, Flood, Sun',
    seoDescription: 'Place the IFC on the map and get slope, cut and fill, official flood zones and the sun with the real horizon, each number with its source.',
    excerpt: 'Before a design meeting someone asks how steep the plot is, whether it floods and how much sun the roof gets. A site report built from the model\'s own location, where every number says which source and method it rests on.',
    date: DATE,
    dateModified: MODIFIED,
    author: 'IFC Viewer Online',
    category: 'Tools',
    categorySlug: 'tools',
    readTimeMin: 6,
    keywords: ['site analysis BIM', 'site analysis report', 'IFC site terrain slope', 'flood zone from building location', 'cut and fill from IFC', 'solar horizon site analysis'],
    references: [SNCZI, PRICING],
    faqs: [
      { q: 'Is the site report free?', a: 'Yes. It is built in your browser from public elevation and map services, and exported as PDF, JSON or CSV for free.' },
      { q: 'Which countries have official flood zones?', a: 'Where we read an official service, today Spain through SNCZI. Elsewhere the section says there is no official data and the simulated flood is labelled as a simulation.' },
      { q: 'How precise is the terrain?', a: 'As precise as the elevation source, which the report names with its resolution and date. In Catalonia that is a 5 m model; you can also drop your own elevation file.' },
      { q: 'What will be paid?', a: 'Elevation and solar data fetched on our server for the whole world, which browsers cannot read directly, are planned for the paid plans. They are not open.' },
    ],
    content: [
      { type: 'p', text: 'Early in a project the same three questions come up: how steep is the plot, does it flood, and how much sun will the roof get. The answers usually come from three different tools and a screenshot of a map, with no trace of where the numbers came from.' },
      {
        type: 'takeaways',
        items: [
          'The report starts from the IFC itself: its location, its footprint and the GlobalId of its site.',
          'Terrain, official flood zones, simulated flood and slope hazard, and sun with the real horizon, in one place.',
          'Every number carries a label: official, observed, derived from an elevation model, or simulated.',
          'PDF for the meeting, JSON and CSV for anyone who wants to check the numbers.',
        ],
      },
      { type: 'h2', text: 'Place the model, then build the report' },
      {
        type: 'ol',
        items: [
          'Open the IFC and click Map in the toolbar. If the file is georeferenced it lands in place; if not, place it in the Placement tab.',
          'Go to the Terrain tab and, under Site report, set the platform level if you want (empty means cut equals fill) and a profile line by bearing and length.',
          'Press Build site report. It reads the elevation around the footprint, the flood services and the sun path for that place.',
          'Export PDF, JSON or CSV. The report is also kept with the project on this device.',
        ],
      },
      { type: 'p', text: ['Georeferencing is what makes the rest work; if your model is in the wrong place, read ', { text: 'IFC coordinates and georeferencing', to: 'ifc-coordinates-georeferencing' }, ' first.'] },
      { type: 'h2', text: 'What is in it' },
      {
        type: 'table',
        headers: ['Section', 'What it gives', 'Label'],
        rows: [
          ['Terrain', 'Elevation, slope, cut and fill for the platform, a profile across the footprint', 'Derived from an elevation model'],
          ['Official flood zones', 'Whether the footprint falls in a mapped flood zone, where an official service exists', 'Official'],
          ['Flood simulation', 'Depth and velocity from a rainfall scenario on the terrain', 'Simulated'],
          ['Slope hazard', 'Where the terrain is steep enough to matter around the plot', 'Simulated'],
          ['Sun and horizon', 'Sun hours with the horizon of the real terrain, and per roof', 'Derived from an elevation model'],
        ],
        caption: 'Simulated sections can be switched off; the report then says they were not run.',
      },
      { type: 'p', text: ['In Spain the official flood section reads SNCZI, the national flood zone maps. ', { cite: 'snczi' }, ' Where no official service answers, the report says "no data" rather than filling the gap with a guess.'] },
      { type: 'h2', text: 'Why every number has a source' },
      { type: 'p', text: 'A slope of 12% means little without knowing whether it came from a 5 m model or a 30 m one, measured last year or ten years ago. Each row of the report points at a record with the source, its date, its resolution, the vertical datum, the method and its limitations. The CSV has one row per metric with those columns, so an engineer can check any number without asking.' },
      { type: 'p', text: ['The flood simulation is explained on its own in ', { text: 'flood simulation on an IFC model', to: 'flood-simulation-ifc-model-online' }, ', and sun and shadows in ', { text: 'sun and shadow study online', to: 'ifc-sun-shadow-study-online' }, '.'] },
      { type: 'h2', text: 'Where a paid plan would come in' },
      { type: 'p', text: 'Everything above is free and runs in your browser, which is also its limit: some of the best global sources, such as worldwide 30 m elevation and long-term solar data, cannot be read directly by a browser. Fetching them on our server, so the same report works anywhere in the world, is planned for the paid plans and not open yet. If you need it outside Spain, leave your email below and say where.' },
      { type: 'related', to: 'view-ifc-on-3d-map-online' },
    ],
  },

  // ── Snag list on the model ─────────────────────────────────────────────
  {
    slug: 'snag-list-on-ifc-model',
    title: 'A Snag List Pinned to the IFC Model, on Your Phone, Without an Account',
    seoTitle: 'Snag List on the IFC Model: Free, in the Browser',
    seoDescription: 'Pin each snag to an element of the IFC, add photos, filter by trade and export PDF or CSV. Free, in the browser, nothing uploaded.',
    excerpt: 'Snag lists live in spreadsheets and photo folders, and nobody can find the door in question a week later. A free snag list where each item points at the element in the IFC, with photos, filters, and PDF and CSV out.',
    date: DATE,
    dateModified: MODIFIED,
    author: 'IFC Viewer Online',
    category: 'Tools',
    categorySlug: 'tools',
    readTimeMin: 5,
    keywords: ['snag list BIM', 'punch list IFC model', 'snagging app BIM', 'site defects list IFC', 'construction snag list free', 'punch list on 3D model'],
    references: [PRICING],
    faqs: [
      { q: 'Is it free?', a: 'Yes. The snag list, photos, filters and the PDF and CSV export are free and run in your browser.' },
      { q: 'Where are the snags stored?', a: 'In the browser of the device you used, with the project. Nothing is uploaded. Export the CSV or PDF to share it or keep a copy.' },
      { q: 'Can my whole team share one list?', a: 'Not today: each device keeps its own list, with assignees and due dates. A list shared by the whole team, which tells the subcontractor when a snag is assigned, is planned for the Project plan.' },
      { q: 'Does it work on a phone?', a: 'Yes. The Site tab is the same on a phone, and photos can be taken with the camera.' },
    ],
    content: [
      { type: 'p', text: 'At the end of a job the snag list is a spreadsheet, a folder of photos called IMG_4031 to IMG_4310, and a site manager who remembers which door is "the one by the lift". A week later nobody does.' },
      {
        type: 'takeaways',
        items: [
          'Each snag points at an element of the model: its GlobalId, its storey, its type.',
          'Photos, trade, priority, assignee, due date and status per snag.',
          'Filter by status, trade, unit or overdue; export PDF for the meeting and CSV for the spreadsheet.',
          'It runs in the browser, on a phone too, and nothing is uploaded.',
        ],
      },
      { type: 'feature-demo', step: 'issues', free: 'viewer', role: 'team', talk: 'contractors' },
      { type: 'h2', text: 'How to record a snag' },
      {
        type: 'ol',
        items: [
          'Open the IFC in the viewer, on a laptop or a phone.',
          'Go to the Site tab and open Snags.',
          'Select the element in 3D (the door, the duct, the wall), click New snag and then Attach selected element. The snag keeps the element\'s GlobalId.',
          'Add a title, photos, the trade, priority, assignee and due date.',
          'When it is fixed, change the status. Clicking a snag takes you back to the element.',
        ],
      },
      { type: 'p', text: ['Because each snag carries the GlobalId of the element, it survives a new version of the model as long as the authoring tool keeps its GUIDs stable. If yours does not, read ', { text: 'why IFC GUIDs change on every export', to: 'ifc-guids-changing-every-export' }, '.'] },
      { type: 'h2', text: 'The rest of the Site tab' },
      { type: 'p', text: 'Snags sit next to four other tools that share the same project: units (flats or rooms and their status), progress per element, inspections, and a daily site report that pulls in the snags and progress of that day. All of them stay in the browser and export PDF and CSV.' },
      { type: 'h2', text: 'Where a paid plan comes in' },
      { type: 'p', text: ['A list in one browser works for one site manager. A site with five trades needs the same list on every phone, and the subcontractor told when a snag is assigned to them. That is the team issue list planned for the Project plan, not open yet, and its design is described in ', { text: 'shared BCF issues for small teams', to: 'shared-bcf-issues-small-teams' }, '. If you run snagging on a project and want the shared version, leave your email below.'] },
      { type: 'related', to: 'shared-bcf-issues-small-teams' },
    ],
  },
]
