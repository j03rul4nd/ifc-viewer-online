import { productFilm } from './blog-films'
import type { BlogPost } from './blog-posts'

// The "next step" of measuring (src/lib/measure: takeoff.ts, checks.ts): a
// quantity takeoff of a selection from the IFC's own Qto, requirements with
// pass/fail on a measurement, and volumes from a traced area. Written for the
// people who need a number they can sign: estimators, accessibility reviewers,
// MEP engineers and site managers. Every behaviour described is the app's.

const base = {
  date: '2026-10-16',
  dateModified: '2026-10-16',
  author: 'IFC Viewer Team',
  category: 'Tools & comparisons',
  categorySlug: 'tools',
}

const DEMO = {
  type: 'tool-demo' as const,
  demo: 'measure' as const,
  poster: 'blog/images/measure-snap-targets-vertex-edge-face.png',
  posterAlt: 'Measuring an IFC model with vertex and edge snapping in IFC Viewer Online',
  launchLabel: 'Start measuring',
  actionLabel: 'Measure again',
}

export const MEASURE_POSTS_EN: BlogPost[] = [
  // ── Quantity takeoff ───────────────────────────────────────────────────────
  {
    ...base,
    slug: 'ifc-quantity-takeoff-online',
    title: 'Quantity Takeoff from an IFC Model, in the Browser: Net, Gross and the Elements That Have No Quantities',
    seoTitle: 'Free IFC Quantity Takeoff Online: Totals by Class',
    seoDescription: 'Get lengths, areas and volumes from an IFC in the browser, free: totals for each class, and an example where the net area in the file still includes the doors.',
    excerpt: 'An IFC usually carries its own quantities. How to add them up in the browser, with an example you can redo by hand in which the net area still includes the doors.',
    readTimeMin: 6,
    keywords: ['IFC quantity takeoff', 'quantity takeoff online', 'BIM quantity takeoff free', 'IFC Qto', 'IfcElementQuantity', 'BIM 5D takeoff', 'IFC to CSV quantities', 'net vs gross area IFC'],
    faqs: [
      {
        q: 'Can I do a quantity takeoff from an IFC without Revit or an estimating program?',
        a: 'Yes, for the quantities the IFC already carries. Open the file in IFC Viewer Online, go to the Quantities tab and compute them: you get the totals for each class. The file is read in your browser and is not uploaded unless you choose to.',
      },
      {
        q: 'Can I export the quantities to Excel?',
        a: 'The Quantities tab has no export. For the rows you select in the model tree you can download a CSV from the measuring panel, and the steel takeoff gives a CSV or an Excel file.',
      },
      {
        q: 'Is NetSideArea always the net area?',
        a: 'It should be, but it depends on the program that wrote the file. In our sample it still includes the door openings. Multiply the length by the height of one wall with a door: if you get the same number, the opening has not been deducted.',
      },
      {
        q: 'What if some elements have no quantities?',
        a: 'They are counted but add nothing to the totals. The missing quantities rule finds walls, slabs, beams and columns like that. Then export the IFC again with base quantities switched on.',
      },
    ],
    references: [
      { id: 'ifc-qto', title: 'IfcElementQuantity and the base quantity sets (Qto_)', source: 'buildingSMART International · IFC 4.3 documentation', url: 'https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcElementQuantity.htm', note: 'Where the quantities in an IFC live and what the standard sets are called.' },
      { id: 'nrm', title: 'NRM 2: Detailed measurement for building works', source: 'RICS', url: 'https://www.rics.org/profession-standards/rics-standards-and-guidance/sector-standards/construction-standards/nrm', note: 'An example of the measurement rules a priced bill follows, and a model quantity does not.' },
      { id: 'revit-qto', title: 'IFC Export Setup Options', source: 'Autodesk · Revit 2026 Help', url: 'https://help.autodesk.com/cloudhelp/2026/ENU/Revit-DocumentPresent/files/GUID-E029E3AD-1639-4446-A935-C9796BC34C95.htm', note: 'Where Revit has the option to export base quantities.' },
      { id: 'archicad-qto', title: 'Data Conversion for IFC Export', source: 'Graphisoft · Archicad 30 Help', url: 'https://help.graphisoft.com/AC/30/INT/Topics/121_IFC/121_IFC-42.html', note: 'What "IFC Base Quantities" exports, by type of element.' },
    ],
    dateModified: '2026-12-25',
    content: [
      { type: 'p', text: 'Open the IFC in the browser, go to the Quantities tab of the right panel and press "Compute quantities". You get, for each class, how many elements there are and the total of every quantity written in the file: lengths, areas and volumes. It is free.' },
      { type: 'p', text: 'The tab adds up the whole model. It does not split the totals by storey or by type, and it has no export. Further down you will find what to use in those cases.' },
      {
        type: 'takeaways',
        items: [
          'The Quantities tab gives totals for each class: walls, slabs, doors and so on.',
          'The totals are the numbers in the file. Nothing is measured from the shapes.',
          'Check a net quantity before you use it: in our example the file calls it net and the doors have not been deducted.',
          'Elements without quantities are counted, but they add nothing to the totals.',
        ],
      },
      productFilm('film-wukang', 'en'),
      { type: 'h2', text: 'Check it yourself: 16 walls, 462.3 m²' },
      {
        type: 'p',
        text: [
          'Try it first on a model whose answer you can work out by hand. ',
          {
            text: 'Open the sample pavilion',
            href: 'https://www.ifcvieweronline.eu/?model=https%3A%2F%2Fwww.ifcvieweronline.eu%2Fsamples%2Fifc%2FBCN-IVO-ZZ-XX-M3-A-0001.ifc&name=BCN-IVO-ZZ-XX-M3-A-0001.ifc',
          },
          ' or ',
          { text: 'download the file', href: 'https://www.ifcvieweronline.eu/samples/ifc/BCN-IVO-ZZ-XX-M3-A-0001.ifc' },
          '.',
        ],
      },
      {
        type: 'ol',
        items: [
          'In the right panel, open the Quantities tab.',
          'Press "Compute quantities".',
          'Find Walls: 16 elements, NetSideArea 462.3 m², NetVolume 92.5 m³ and Length 204.8 m.',
        ],
      },
      {
        type: 'table',
        headers: ['Walls', 'Count', 'Length (m)', 'Area in the file (m²)'],
        rows: [
          ['Core, long sides: 7.6 × 3.9 m', '6', '45.6', '177.84'],
          ['Core, short sides: 7.2 × 3.9 m', '6', '43.2', '168.48'],
          ['Parapet, long sides: 36.4 × 1.0 m', '2', '72.8', '72.80'],
          ['Parapet, short sides: 21.6 × 1.0 m', '2', '43.2', '43.20'],
          ['Total', '16', '204.8', '462.32'],
        ],
        caption: 'In this file the area of each wall is its length times its height, so you can add it up yourself.',
      },
      { type: 'h2', text: 'The file says net, but the doors are still in it' },
      { type: 'p', text: 'The file declares 462.32 m² as NetSideArea, the net side area. But three of those 16 walls have a door, one on each floor, in an opening of 1.2 × 2.4 m. We measured the shapes of the walls with their openings cut out: 453.68 m². The difference is 8.64 m², exactly the three openings.' },
      { type: 'p', text: 'The volume has the same problem: the file declares 92.46 m³ as NetVolume and the shapes measure 90.74 m³. The viewer shows what the file declares and does not compare it with the shape. We made this sample ourselves, so the mistake is ours, but a file from any program can have it.' },
      { type: 'p', text: 'To find out what your own model does, pick one wall with a door or a window and multiply its length by its height. If the result equals NetSideArea, the openings have not been deducted.' },
      { type: 'h2', text: 'Where the quantities in an IFC come from' },
      { type: 'p', text: ['Quantities are not computed by the viewer from the triangles. They are written into the file by the authoring tool, as property-set-like objects called IfcElementQuantity, usually named after the standard base quantity sets: Qto_WallBaseQuantities, Qto_SlabBaseQuantities, Qto_BeamBaseQuantities and so on ', { cite: 'ifc-qto' }, '. Revit, Archicad, Tekla and Allplan all export them, but usually only when an export option such as "Export base quantities" is ticked.'] },
      { type: 'p', text: 'That has two consequences. The numbers follow the authoring tool\'s own rules — openings deducted or not, layers joined or not — which is usually what you want. And a model exported without that option has no quantities at all, however good its geometry looks.' },
      {
        type: 'p',
        text: [
          'In Revit the option is "Export base quantities", in the property sets of the IFC export setup ',
          { cite: 'revit-qto' },
          '. In Archicad it is "IFC Base Quantities", among the data conversion settings of the IFC translator ',
          { cite: 'archicad-qto' },
          '.',
        ],
      },
      { type: 'table', headers: ['Element', 'Typical quantities'], rows: [
        ['Wall', 'Length, Height, Width, NetSideArea, GrossSideArea, NetVolume, GrossVolume'],
        ['Slab', 'Width, Perimeter, NetArea, GrossArea, NetVolume, GrossVolume'],
        ['Beam / column', 'Length, CrossSectionArea, OuterSurfaceArea, NetVolume, NetWeight'],
        ['Duct / pipe segment', 'Length, OuterSurfaceArea, GrossWeight'],
        ['Door / window', 'Width, Height, Area'],
      ] },
      { type: 'h2', text: 'The double-counting trap' },
      { type: 'p', text: 'A wall with NetSideArea 10 m² and GrossSideArea 12 m² is one wall with 10 m² of finish, not 22 m². Yet "sum every quantity of type Area" — what a quick script or a generic property export does — gives 22. On a floor of partitions the total is roughly doubled, and the error is invisible because each individual number is right.' },
      {
        type: 'image',
        src: 'blog/images/ifc-wall-net-gross-area.jpg',
        alt: "One wall in green pulled out of a building: net side area 28.02 m², gross side area 52.07 m²",
        caption: "Both values are in the file for the same wall. Net and gross are two readings of one wall: adding them gives 80.09 m² of wall that does not exist.",
        width: 1600, height: 900,
        localized: true,
        srcSet: [{ src: 'blog/images/ifc-wall-net-gross-area-800.webp', width: 800 }, { src: 'blog/images/ifc-wall-net-gross-area.webp', width: 1600 }],
        sizes: '(max-width: 860px) 100vw, 820px',
        credit: "IFC: S. Fischer, C. Schranz, H. Urban, D. Pfeiffer, L. Flamm, TU Wien, doi:10.48436/wzp90-dmf60 (CC BY 4.0)",
      },
      { type: 'p', text: 'The Quantities tab gives each name its own row, so net and gross are never added together. Decide which one you need and use only that row.' },
      {
        type: 'callout',
        variant: 'tip',
        text: 'The totals are in m, m², m³ and kg, converted from the units that the file declares. If the file declares none, the tab says “unit not declared”: ask the author before you use that total.',
      },
      { type: 'h2', text: 'Elements without quantities' },
      { type: 'p', text: 'The worst error is the one you do not see. If twelve of forty walls have no quantities, the tab still says 40 walls, and the area is that of the other twenty-eight. There is no warning.' },
      {
        type: 'p',
        text: [
          'To find them, switch on the rule ',
          { text: 'missing quantities', href: 'https://www.ifcvieweronline.eu/fix/lod-quantity-missing/' },
          ' in the validation. It is off by default and lists the walls, slabs, beams and columns with no quantities at all. The fix is to export the IFC again with base quantities switched on.',
        ],
      },
      { type: 'h2', text: 'By storey, by type or by element' },
      { type: 'p', text: 'The Quantities tab does not split the totals. Depending on what you need, you have these options:' },
      {
        type: 'ul',
        items: [
          'Some elements or a storey: select them in the model tree, with Ctrl or Shift for several rows, or pick the storey. Open the measuring panel and press "Take off N elements". You can group the result by class, type or storey, copy it or download it as CSV.',
          'Steel: open Tools and choose "Steel takeoff". It gives count, length and weight for each profile, with CSV and Excel.',
          'Any other breakdown: use a script or an estimating program.',
        ],
      },
      {
        type: 'p',
        text: [
          'The guide to ',
          { text: 'steel weight from an IFC', to: 'steel-tonnage-from-ifc-model' },
          ' covers the second case, and ',
          { text: 'reading property sets with Python', to: 'read-ifc-property-sets-python' },
          ' is a start for the third. If walls are missing from their class, look at the ',
          { text: 'common IFC model errors', to: 'common-ifc-model-errors' },
          '.',
        ],
      },
      { type: 'h2', text: 'From the table to the estimate' },
      {
        type: 'ol',
        items: [
          'Validate the file and look for elements without quantities.',
          'Compute the totals and check one wall by hand, net against gross.',
          'Write down next to each total which quantity it is and which version of the file it comes from.',
          'Apply your measurement rules, waste and prices in the estimating program. The model gives you the starting quantity, not the bill.',
        ],
      },
    ],
  },

  // ── Requirements: clearances with pass/fail ────────────────────────────────
  {
    ...base,
    slug: 'check-clearances-ifc-model',
    title: 'Check Clearances in an IFC Model: Corridors, Doors, Headroom and Ramps, with Pass or Fail',
    seoTitle: 'Check Clearances in an IFC Model: Pass/Fail Measurements',
    seoDescription: 'Measure corridor widths, door openings, headroom and ramp slopes on an IFC in the browser and mark each pass or fail against a requirement. Export the checks.',
    excerpt: 'A design review rarely asks "how wide is this corridor?". It asks "is it at least 1.20 m?". Attaching the requirement to the measurement — and seeing pass or fail on the label, in the screenshot and in the export — turns a dimension into a check somebody can act on.',
    readTimeMin: 10,
    keywords: ['check clearances IFC', 'accessibility check BIM', 'corridor width check', 'headroom clearance BIM', 'ramp slope check', 'IFC design review measurement', 'BIM compliance check free', 'door clear width IFC', 'clear height IFC', 'clearance between elements BIM'],
    faqs: [
      { q: 'How do I check a minimum corridor width on an IFC model?', a: 'Measure the clear width with the distance tool in perpendicular mode (square to the wall face), then add a requirement of at least the required width — or click the "Corridor ≥ 1.20" preset. The label in the 3D view gets a green tick or a red cross, and the panel says by how much it fails.' },
      { q: 'Which requirements can a measurement carry?', a: 'At least, at most or between, on the measured value, on the height difference (ΔZ), on the slope in percent, or on the volume of an extruded area. Presets cover the common ones: corridor 1.20 m, door 0.80 m, headroom 2.10 m, ramp at most 8 %, wheelchair turning 1.50 m and square angles.' },
      { q: 'Are the presets the legal values for my country?', a: 'No. They are common reference values, not your code. Accessibility and building regulations differ by country, building type and edition; edit the number to the one your regulation, client brief or EIR sets, and cite that source in the note.' },
      { q: 'Can I send the failed checks to the team?', a: 'Yes. The pass/fail marks are painted into screenshots and BCF snapshots, and the CSV export has requirement and check columns, so a failed clearance can become a BCF issue with the evidence already in the image.' },
      { q: 'How do I measure the clear height under a duct or a beam?', a: 'Choose Distance → Clear height and click the floor under it. A vertical ray finds the next surface above — slab, beam, duct or ceiling — and the measurement goes from the floor to its underside. Clicking a ceiling measures down to the floor; clicking a wall measures floor to ceiling at that spot.' },
      { q: 'How do I find the gap between a duct and a beam?', a: 'Choose Distance → Between elements and click the two elements. The shortest distance is computed from their actual geometry, not their bounding boxes, and drawn between the two closest points. If they touch or cross, it reads 0 and is marked as a clash.' },
    ],
    content: [
      { type: 'p', text: 'The dimension is rarely the point. A reviewer measuring a corridor wants to know whether it meets the brief; a site manager measuring headroom under a duct wants to know whether a person or a pallet truck gets through. Writing "1.14 m" in a comment leaves the comparison to whoever reads it — and they may not know the requirement.' },
      { type: 'p', text: 'So the measurement carries its requirement. You state "at least 1.20 m" once, the label in the model shows a tick or a cross, the panel says "fails by 6 cm", and the export has a column that says Fail. That is what a check looks like when it leaves your screen.' },
      { type: 'takeaways', items: [
        'Measure clear widths square to the face: distance tool, perpendicular mode.',
        'Clear height is one click on the floor; the gap between two elements is two clicks, computed from their geometry.',
        'Add a requirement — at least, at most or between — or click a preset: corridor, door, headroom, ramp, turning circle, right angle.',
        'Check the right quantity: the value, the height (ΔZ), the slope in percent or a volume.',
        'Pass or fail shows on the 3D label (with ✓ or ✗, not only colour), in screenshots, in BCF snapshots and in the CSV.',
        'Presets are reference values, not your code. Set the number your regulation or brief requires and note the source.',
      ] },
      { ...DEMO, title: 'Try it: measure a clearance and check it', description: 'Opens a sample IFC with the distance tool armed. Measure between two walls, select the measurement and click a preset such as "Corridor ≥ 1.20".', hint: 'Switch the distance tool to "perpendicular" to measure square to a wall.' },

      { type: 'h2', text: 'Measure the clear dimension, not a diagonal' },
      { type: 'p', text: 'A clearance measured corner to corner across a corridor is always a little longer than the corridor is wide — and always in the direction that makes a failing corridor look compliant. Use the perpendicular mode: click the face of one wall, then the other wall, and the distance is taken square to the first face. For a door, measure between the frames (or the leaf and the stop), not between the wall openings.' },
      { type: 'p', text: ['If the space you need is inside the building, cut it open first. A section box around one corridor, or a plan cut at working height on the storey, makes the walls you need clickable — and the picker respects the cut, so you do not measure the façade by accident. ', { text: 'How to measure an IFC model online', to: 'measure-ifc-model-online' }, ' covers snapping and sections in detail.'] },

      { type: 'h2', text: 'Clear height in one click' },
      { type: 'p', text: 'Headroom measured by hand means two clicks — one on the floor, one on whatever is above — and the second click is the one people get wrong: the side of the duct instead of its underside, a point slightly off the vertical. The Clear height mode removes it. Choose Distance → Clear height and click the floor: a vertical ray goes up to the next surface, whatever it is — the slab, a beam, a duct, a suspended ceiling — and the measurement is drawn floor to underside, exactly vertical.' },
      { type: 'ul', items: [
        'Click a floor: measures up to the first surface above.',
        'Click a ceiling or the underside of a duct: measures down to the floor below.',
        'Click a wall or a column: measures floor to ceiling at that spot.',
        'With a section cut in place, the ray ignores whatever the cut removed, like every other pick.',
      ] },
      { type: 'p', text: 'Because it takes the first surface above, it answers the question a site walk asks: how much room is left under the lowest thing here. Click under the duct and you get the height to the duct; click a metre away and you get the height to the slab.' },

      { type: 'h2', text: 'The gap between two elements' },
      { type: 'p', text: 'Some clearances are not between a point and a face but between two objects: a duct and the beam it passes under, a pipe and a wall, a door leaf and a column. Clicking the two closest points by eye is guesswork. Choose Distance → Between elements, click the first element, then the second, and the shortest distance between their actual geometry is computed and drawn between the two closest points.' },
      { type: 'ul', items: [
        'It uses the triangles of both elements, not their bounding boxes — two boxes overlap as soon as a duct runs under a sloping beam, and say nothing about the gap that is left.',
        'If the elements touch or cross, the result is 0 and it is marked as a clash, not as a clearance.',
        'Elements from different models work: a duct from the MEP model against a beam from the structural one.',
        'The result is an ordinary distance: add a requirement such as "at least 0.10 m" for a maintenance or insulation gap.',
      ] },
      { type: 'callout', variant: 'tip', text: 'Joined walls and slabs that meet at an edge read as 0: in the model they touch. That is correct, not a bug — measure between the elements that should have a gap.' },

      { type: 'h2', text: 'Add the requirement' },
      { type: 'p', text: 'Select the measurement in the panel. Under its breakdown there is a Requirement row with presets for the checks people repeat, and a "+ Requirement" button for anything else.' },
      { type: 'table', headers: ['Preset', 'Rule', 'What it checks'], rows: [
        ['Corridor', '≥ 1.20 m', 'The measured distance'],
        ['Door', '≥ 0.80 m', 'The measured distance (clear opening)'],
        ['Headroom', '≥ 2.10 m', 'The height difference ΔZ of a vertical measurement'],
        ['Ramp', '≤ 8 %', 'The slope between the two points, in percent'],
        ['Turning', '≥ 1.50 m', 'A turning circle diameter'],
        ['Square 90°', '89.5° – 90.5°', 'An angle measurement'],
      ] },
      { type: 'callout', variant: 'warning', text: 'These are common reference values, not your regulation. Minimum corridor widths, door clearances and maximum ramp gradients vary by country, building use and code edition — and a ramp limit usually depends on its length too. Type the value your code, client brief or EIR sets, and use the note field to cite the clause.' },
      { type: 'p', text: 'Values are typed in the unit you display (metres, centimetres, millimetres or feet) and stored in metres, so switching units later does not change the requirement. A tiny tolerance absorbs rounding: a corridor shown as 1.20 m does not fail a 1.20 m minimum because it is 1.1999 underneath.' },

      { type: 'h2', text: 'Height and slope: checking the right number' },
      { type: 'p', text: 'A measurement has more than one number. A distance from floor to the underside of a duct has a length and a vertical component; a distance along a ramp has a length, a rise and a slope. The requirement chooses which one it checks: the value itself, the height (ΔZ), or the slope in percent. For headroom, use the Clear height mode — or, when you measure by hand from floor to obstruction, check the height, so a slightly slanted click does not inflate it. For a ramp, click the bottom and the top of the run and check the slope.' },

      { type: 'h2', text: 'Reading pass and fail' },
      { type: 'ul', items: [
        'In the 3D view the label gets a green or red rim and a ✓ or ✗ after the value — readable without colour vision.',
        'In the list, a badge next to the value; the selected item says "Meets the requirement" or "Fails by 6 cm".',
        'At the bottom of the panel, a count: "Requirements met 7 / 9".',
        'If a requirement does not apply to the measurement — a slope on an angle — it says so instead of passing silently.',
      ] },
      {
        type: 'image',
        src: 'blog/images/ifc-clear-height-under-duct-requirement.jpg',
        alt: "Ground storey cut open: 2.65 m from the floor to a red duct, and the requirement of at least 2.7 m failing by 0.05 m",
        caption: "Clear height under the supply duct of our Poblenou reference model: 2.65 m against 2.70 m. The 2.70 m is an example typed for this picture, not a regulation.",
        width: 1600, height: 900,
        localized: true,
        srcSet: [{ src: 'blog/images/ifc-clear-height-under-duct-requirement-800.webp', width: 800 }, { src: 'blog/images/ifc-clear-height-under-duct-requirement.webp', width: 1600 }],
        sizes: '(max-width: 860px) 100vw, 820px',
      },

      { type: 'h2', text: "Clearances across the whole model (Pro preview)" },
      { type: 'p', text: "Measuring one corridor at a time answers one question. When the question is \"where does any duct come within 100 mm of the structure\", the clash tool checks every pair at once. A clearance test takes two sets — for example duct segments from the MEP model, and beams, columns and slabs from the structural one — and a distance in millimetres. Every pair closer than that is listed with the gap it actually has, its storey and both elements. The hospital template starts with two such tests: ducts to structure at 100 mm and cable trays to pipes at 150 mm. Clash detection is part of Pro; in the free preview every count is complete and the first 20 groups are listed." },
      {
        type: 'image',
        src: 'blog/images/ifc-clearance-tight-spots.jpg',
        alt: "Hotel structure with eight riser segments in red: four at Ground and four at Level 26",
        caption: "Hotel Vela sample, ducts against structure with a 100 mm clearance test: 8 results in the whole tower. All eight are riser ends that touch a slab, so the measured gap is 0 mm. Clash detection is a Pro preview.",
        width: 1600, height: 900,
        localized: true,
        srcSet: [{ src: 'blog/images/ifc-clearance-tight-spots-800.webp', width: 800 }, { src: 'blog/images/ifc-clearance-tight-spots.webp', width: 1600 }],
        sizes: '(max-width: 860px) 100vw, 820px',
      },
      { type: 'h2', text: 'Sending the result' },
      { type: 'p', text: ['Checks are only useful once somebody else sees them. The pass/fail marks are painted into screenshots and into the snapshot of a BCF topic, so an issue about a narrow corridor carries the evidence in its image. The CSV adds Requirement, Check and Note columns next to the values, ready for a review log. For the issue round-trip, see ', { text: 'BCF 2.1 vs 3.0', to: 'bcf-2-1-vs-3-0-viewpoints' }, '.'] },
      { type: 'callout', variant: 'info', text: 'A manual check is a sample, not a proof. It is the right tool for a design review, a site query or an accessibility walk-through of the critical routes. For rules that must hold on every element — every door, every stair — write them as IDS requirements and validate the whole model.' },
      { type: 'related', to: 'write-test-custom-bim-rules' },
    ],
  },

  // ── Volumes from areas ─────────────────────────────────────────────────────
  {
    ...base,
    slug: 'volume-from-ifc-model-concrete-excavation',
    title: 'Volumes from an IFC Model: Concrete, Screed, Excavation and Room Air Volume',
    seoTitle: 'Volumes from an IFC Model: Concrete, Excavation, Rooms',
    seoDescription: 'Get volumes from an IFC in the browser: trace or pick an area, give it a thickness or depth, and read m³ — for slabs, screeds, excavations and room air changes.',
    excerpt: 'Many volume questions on a project are one area times one height: the screed on a floor, the dig under a pit, the air in a room for an air-change rate. When the model has no quantity for it — or the thing is not modelled at all — tracing the area and giving it a height gets the number in seconds.',
    readTimeMin: 7,
    keywords: ['IFC volume calculation', 'concrete volume from BIM', 'excavation volume calculation', 'room volume air changes', 'screed volume calculation', 'BIM volume online', 'area times height volume', 'IFC measure volume'],
    faqs: [
      { q: 'How do I get the volume of a slab from an IFC?', a: 'If the slab carries base quantities, select it and run the takeoff: NetVolume is summed per element. If it does not, pick its top face with the area tool (face mode), give the area its thickness as a height, and the volume is shown on the label and in the export.' },
      { q: 'How do I calculate a room\'s air volume for an air-change rate?', a: 'Pick the floor face of the room (or trace its outline), then set the clear floor-to-ceiling height as the area\'s height. The volume in m³ multiplied by the air changes per hour gives the airflow in m³/h.' },
      { q: 'Is area × height accurate for an excavation?', a: 'For a vertical-sided pit or trench on flat ground, yes. For battered sides, sloping ground or a stepped formation, it is an approximation: split the dig into parts of roughly constant depth, or use a terrain model and a dedicated earthworks tool for the final quantity.' },
    ],
    content: [
      { type: 'p', text: 'A surprising number of volume questions on a project have the same shape: an area times a height. How much screed for this floor at 60 mm? How much spoil from a lift pit 1.4 m deep? How many cubic metres of air in this meeting room, to size its ventilation? None of them needs a solid model; they need an honest area and a height somebody chose.' },
      { type: 'takeaways', items: [
        'Get the area: pick a face in one click, or trace the outline point by point.',
        'Select the area and type a height — a thickness, a depth, a clear height. The volume appears on the label, in the list and in the export.',
        'Several extruded areas add up into a total volume at the bottom of the panel.',
        'When the element is modelled and carries quantities, the takeoff\'s NetVolume is the better number; area × height is for what is not modelled, or not modelled that way.',
        'A volume can carry a requirement too — "at most 2 m³ per pour" — with pass or fail.',
      ] },
      { ...DEMO, title: 'Try it: turn an area into a volume', description: 'Opens a sample IFC with the Measure panel. Switch to Area, pick a floor face, select the result and type a height under "Height → volume".', hint: 'Face mode measures one face in a single click; points mode traces any outline.' },

      { type: 'h2', text: 'When to measure a volume by hand' },
      { type: 'p', text: ['If the thing is modelled as an element with base quantities — a slab, a footing, a beam — select it and take off its NetVolume; it should already leave out the openings, but check it on one element first: not every program does it. ', { text: 'Quantity takeoff from an IFC model', to: 'ifc-quantity-takeoff-online' }, ' explains how. Area × height is for everything else:'] },
      { type: 'ul', items: [
        'Layers that are not modelled: screeds, toppings, insulation boards, a gravel bed.',
        'Spaces, when the model has no IfcSpace or its spaces have no volume: room air volume, a plant room, a fire compartment.',
        'Temporary works and earthworks: a pit, a trench, a blinding layer, a backfill.',
        'Checks of a model\'s own numbers: does a 250 mm slab of 120 m² really hold 30 m³?',
      ] },

      { type: 'h2', text: 'Step by step' },
      { type: 'ol', items: [
        'Open Measure (M) and choose Area. Face mode measures a whole planar face in one click — the top of a slab, the floor of a room. Points mode traces any outline, closing on the first point.',
        'Select the area in the list. Under its breakdown, type the height in "Height → volume", in the unit you display.',
        'Read the volume on the label in the model and in the list. Rename the item ("Screed L2 — 60 mm") so the export is self-explanatory.',
        'Repeat for each part. With two or more extruded areas the panel shows the total volume.',
        'Copy or export the CSV: it has a Volume column next to the area and perimeter.',
      ] },
      { type: 'callout', variant: 'tip', text: 'A depth typed as negative — digging down — still gives a positive volume. Use the note field to say which way it goes ("excavation below formation").' },

      { type: 'h2', text: 'Three worked examples' },
      { type: 'table', headers: ['Question', 'Area', 'Height', 'Volume'], rows: [
        ['Screed on a 118 m² floor at 60 mm', '118 m² (floor face)', '0.06 m', '7.08 m³'],
        ['Lift pit 2.4 × 2.6 m, 1.4 m deep', '6.24 m² (traced)', '1.4 m', '8.74 m³'],
        ['Meeting room for 6 air changes per hour', '32 m² (floor face)', '2.7 m clear', '86.4 m³ → 518 m³/h'],
      ] },
      { type: 'p', text: 'The last line is the reason MEP engineers ask for room volumes: airflow is volume times air changes per hour. Use the clear height (floor to ceiling), not the storey height, or the airflow is oversized by the depth of the ceiling void.' },

      { type: 'h2', text: 'Where area × height stops being honest' },
      { type: 'ul', items: [
        'Sloping ground or a sloping formation — the depth is not one number. Split the area into parts of similar depth.',
        'Battered excavation sides — the top is larger than the bottom. Average the two areas (a prismoid) or use an earthworks tool.',
        'Non-planar outlines — if the traced points are not on one plane, the panel says the area is projected; the volume inherits that.',
        'Concrete orders — add waste, over-break and the volume of reinforcement as your practice does. The model gives the net figure.',
      ] },
      { type: 'callout', variant: 'info', text: ['A requirement works on volumes too: select the extruded area, choose "Volume" as the checked value and set "at most 8 m³" for a single pour, for example. The pass or fail travels with the measurement, as described in ', { text: 'checking clearances with pass or fail', to: 'check-clearances-ifc-model' }, '.'] },
    ],
  },
]
