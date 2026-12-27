import type { BlogPost } from './blog-posts'
import { buildModelPost, OSM, type Layout, type LivingWords } from './blog-living-models-en.ts'

// Posts about IFC files we drew for one real place, to be opened, taken apart and downloaded.
//
// Honesty rules:
//   - Every model is INVENTED and says so in the file, in the scene and in the text.
//   - Counts, lengths and weights are read from the finished file, never from the brief.
//   - What nobody calculated is listed (loads, flood, ground), and nothing is presented as a design.
//   - The history of a place has its source; we take no side in it.
//
// Structure here, words in a table; the translations are in blog-i18n/built-models-<lang>.ts.

const DATE = '2026-12-28'
export const BUILT_MODEL_SLUGS = ['ifc-bridge-model-example', 'ifc-renovation-existing-demolished-new'] as const
export interface BuiltModelsText { lang?: string; category: string; posts: LivingWords[] }

const DOCS = 'https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/'
const LAYOUT: readonly Layout[] = [
  {
    hero: 'kyoto-footbridge', scene: 'kyoto-footbridge', minutes: 7,
    credit: 'IFC Viewer Online · © OpenStreetMap contributors (ODbL) · Relief: GSI Japan',
    parts: [
      { links: [{ cite: 'kyoto' }] },
      { shots: [1], links: [{ cite: 'parts' }] },
      { shots: [2] },
      { shots: [3] },
      { shots: [4] },
      { links: [{ to: 'ifc-4-3-infrastructure-explained' }] },
    ],
    refs: [
      { id: 'kyoto', title: 'The conflicts over Kyoto’s townscape', source: 'Christoph Brumann, National Museum of Ethnology, Osaka', url: 'https://minpaku.repo.nii.ac.jp/record/2763/files/SES62_004.pdf' },
      { id: 'parts', title: 'IfcBridgePartTypeEnum', source: 'buildingSMART, IFC 4.3', url: `${DOCS}IfcBridgePartTypeEnum.htm` },
      OSM,
    ],
    related: ['ifc-4-3-infrastructure-explained', 'ifc-road-tunnel-model-3d-map', 'shanghai-pedestrian-bridges'],
  },
  {
    hero: 'flat-renovation', scene: 'barcelona-flat-renovation-works', minutes: 7,
    credit: 'IFC Viewer Online · © OpenStreetMap contributors (ODbL)',
    parts: [
      { shots: [1], links: [{ cite: 'status' }] },
      { shots: [2] },
      { shots: [3] },
      { shots: [4], links: [{ href: '/?scene=/scenes/barcelona-house-new-lift-works.scene.json&validate=0' }] },
      { links: [{ cite: 'phase' }] },
      { links: [{ to: 'compare-ifc-versions-what-changed' }] },
    ],
    refs: [
      { id: 'status', title: 'PEnum_ElementStatus', source: 'buildingSMART, IFC 4.3', url: `${DOCS}PEnum_ElementStatus.htm` },
      { id: 'phase', title: 'IFC Export Setup Options', source: 'Autodesk, Revit 2024 help', url: 'https://help.autodesk.com/cloudhelp/2024/ENU/Revit-DocumentPresent/files/GUID-E029E3AD-1639-4446-A935-C9796BC34C95.htm' },
      OSM,
    ],
    related: ['compare-ifc-versions-what-changed', 'ifc-housing-stairs-common-areas', 'ifc-bridge-model-example'],
  },
]

const EN: BuiltModelsText = {
  category: 'Tools & comparisons',
  posts: [
    {
      title: 'IFC Bridge Model: A Footbridge in Kyoto to Open and Take Apart',
      seoTitle: 'IFC Bridge Model Example: Open and Download',
      seoDescription: 'A complete footbridge in IFC 4.3: piles, bearings, girders, deck and railings. Open it over the Kamo River in your browser, take it apart, download it.',
      excerpt: 'Kyoto once announced a footbridge here and then said no. We drew another one, invented, to see two things: how a bridge is organised in IFC, and what a bridge does to a view.',
      heroAlt: 'IFC model of a slim steel footbridge over the Kamo River in Kyoto, with the hills behind and tiled roofs in front',
      keywords: ['ifc bridge model', 'ifc bridge example', 'bridge ifc file', 'ifc 4.3 bridge', 'ifc 4.3 sample file', 'IfcBridge', 'IfcBridgePart', 'bim bridge model', 'footbridge 3d model'],
      faqs: [
        { q: 'Which IFC version do I need for a bridge?', a: 'IFC 4.3. It has IfcBridge and its parts. Files in IFC2x3 or IFC4 usually keep a bridge as a building, or as generic objects.' },
        { q: 'What is the difference between IfcBridge and IfcBridgePart?', a: 'IfcBridge is the whole work. IfcBridgePart divides it: foundations, abutments, piers, superstructure and deck. Beams, slabs and railings belong to a part.' },
        { q: 'Where can I download a sample IFC bridge?', a: 'Here: open the scene and download the file, about 4 MB. buildingSMART also publishes example bridges on GitHub.' },
        { q: 'Is this the bridge planned in Kyoto in the 1990s?', a: 'No. It is an invented bridge at a public place, and it is not a copy of that design.' },
      ],
      refNotes: ['How the city announced a footbridge here in 1996 and withdrew it in 1998.', 'The names a part of a bridge can have: abutment, deck, foundation, pier, superstructure and more.', 'River, paths, streets and buildings, by its contributors (ODbL).'],
      intro: [
        'An IFC bridge model is an IfcBridge divided into parts: foundations, abutments, piers, superstructure and deck. Each part holds its own beams, bearings, slabs and railings.',
        'Here is a complete one, standing over the Kamo River in Kyoto. It is invented. The river, the streets and the houses around it come from the map.',
      ],
      open: ['You can ', 'open the footbridge over the river', ' in your browser, with no account, and download the file.'],
      takeaways: [
        'A bridge has no storeys. Its tree goes by parts, from the foundations up to the deck.',
        'More than half of the concrete is in the foundations, where nobody will see it.',
        'The file answers questions of quantity. The map answers questions of place.',
        'What nobody calculated is written in the file too.',
      ],
      parts: [
        {
          h: 'The bridge Kyoto said no to',
          p: [
            ['In 1996 the mayor of Kyoto announced a footbridge at this place, modelled on the Pont des Arts in Paris. Many people objected: to the copy, to the lost view of the hills, to more people in the narrow lanes. The plan ', 'was withdrawn in 1998', '.'],
            'We take no side, and our bridge is not that design. But the question is a good one. What would a bridge do to this view? A drawing on white paper cannot answer it. A model standing in the place at least shows it, and that is what the picture above is for: move the edge.',
          ],
        },
        {
          h: 'How a bridge is organised in IFC',
          p: [['A building goes by storeys. A bridge goes by parts, and IFC 4.3 ', 'has a list of names for them', '. Ours uses five kinds in seven parts:']],
          table: {
            headers: ['Part', 'What it holds', 'Elements'],
            rows: [
              ['Foundations', '20 bored piles, 4 pile caps and their bars', '64'],
              ['Two abutments', 'Stone walls, stairs, folded ramps, railings, 2 bearings each', '44'],
              ['Two piers', 'A stem, a cap and 2 bearings each', '8'],
              ['Superstructure', 'Two steel girders in segments, cross beams, brackets, bolted joints', '157'],
              ['Deck', 'Boards, railings, lamps, benches and expansion joints', '150'],
            ],
          },
          after: 'That makes 423 elements. Click any of them and the tree opens at its part, so you always know where you are.',
        },
        {
          h: 'From the pile to the handrail',
          p: [
            'Follow the weight of one person down. Boards, a steel beam under them, a girder, a rubber bearing, the pier, the pile cap, the piles, the ground. Every step is an object of its own class, and you can click on each one.',
            'Two things are worth a look. The girder grows deeper over the piers, from 0.65 to 1.15 metres, because that is where it works hardest. And it never touches the stone: it rests on eight bearings, four rows of two, so that steel can grow in summer.',
          ],
        },
        {
          h: 'What the quantities tell you',
          p: ['The file carries its own quantities, so nobody has to measure the model by hand:'],
          table: {
            headers: ['Question', 'Answer in the file'],
            rows: [
              ['Length, and how it is divided', '68 m: 18 + 32 + 18'],
              ['Steel in the structure', '61.3 tonnes'],
              ['Concrete', '582.5 m³'],
              ['Piles, all together', '252 m'],
              ['Area of the deck', '265 m²'],
              ['Slope of the deck and of the ramps', '1 in 20 and 1 in 12'],
            ],
          },
          after: 'Look at the concrete. For a bridge that seems so light, 332 of those cubic metres are piles and pile caps, under the ground, where no picture of a project shows them.',
        },
        {
          h: 'What only the map tells you',
          p: ['None of this is in the IFC file. It appears when the bridge stands in its place:'],
          list: [
            'The west end lands in a small park, a few steps from Pontochō. That lane is narrow, and more people would walk through it.',
            'The east end lands beside a street with a railway and a canal under it. The map knows where they run, not how deep. Our piles stop on the river side of both.',
            'The path along the river goes on under the bridge, so somebody will look up at it. The underside is a facade as well.',
          ],
        },
        {
          h: 'Check your own bridge file',
          p: [['If your bridge comes from another program, look at these six things first. What changed in the standard is in ', 'our guide to IFC 4.3', '.']],
          steps: [
            { title: 'The version', body: 'IFC4X3 in the header. In older versions there is no IfcBridge.' },
            { title: 'The parts', body: 'IfcBridgePart with a type: PIER, DECK and so on. One part called “Bridge” with everything in it helps nobody.' },
            { title: 'Real classes', body: 'Bearings as IfcBearing, piles as IfcPile. If all are IfcBuildingElementProxy, no quantity can be asked for by class.' },
            { title: 'Quantities', body: 'Lengths, volumes and weights in the file, not only in a separate sheet.' },
            { title: 'The place', body: 'A map conversion with the right code. For Kyoto it is EPSG:6674. Open the file on the map and look at both ends.' },
            { title: 'What is missing', body: 'Say what was not calculated or not surveyed. Ours has a property set just for that.' },
          ],
        },
      ],
      shots: [
        { alt: 'The Kamo River with the invented steel footbridge across it', caption: 'Drag the edge: the river as it is, and with our invented bridge.', before: { alt: 'The Kamo River between Sanjō and Shijō without a bridge', labels: ['Today', 'With the bridge'] } },
        { alt: 'The IFC footbridge coloured by part: piles in brown, abutments in yellow, piers in green, girders in red and deck in blue, over a cut block of ground', caption: 'The same file, one colour for each kind of part. The brown parts are the foundations, under the ground.' },
        { alt: 'Section of the ground at a pier of the footbridge: piles, pile cap, stem, bearing, girder, deck and railing', caption: 'Section at the west pier. The levels of the ground come from the relief; the length of the piles is assumed.' },
        { alt: 'The IFC footbridge alone, seen from the side, with its piles, piers, abutments and lamps', caption: 'The whole bridge from the side, with nothing around it.' },
        { alt: 'The footbridge seen from the path beside the Kamo River, at eye level, with trees on the bank', caption: 'From the river path, at the height of a person. This is the view people argued about.' },
      ],
      honest: { title: 'A model to look at, not a design', text: 'Nobody calculated loads, vibration, floods or scour, and there was no survey of the ground. We did not check Japanese rules either. The file says so in its own property set. Do not build from it.' },
      limitsH: 'What it does not do',
      limits: [
        'It has no alignment. Our viewer lists IfcAlignment but does not draw it, so the shapes are ordinary solids.',
        'It does not say whether the bridge would be a good idea. It only shows what would be seen.',
        'The depth of the railway and the canal is not in the map, so the model cannot check the distance to them.',
      ],
      toolWhy: 'Open your own bridge, in IFC 4.3 or older. Free, with nothing uploaded.',
    },
    {
      title: 'Renovation in IFC: Existing, Demolished and New in 3D',
      seoTitle: 'IFC Renovation: Existing, Demolished, New',
      seoDescription: 'One IFC file with what stays, what goes and what is new. See the renovation of a flat in Barcelona in 3D, in its own building, and download the file.',
      excerpt: 'A flat in the old town of Barcelona, before, during and after its renovation, in a single IFC file. And a house where the box rooms become a lift.',
      heroAlt: 'Flat in the old town of Barcelona seen from above after its renovation, with patterned tile floors, its upper storeys lifted away and its neighbours around it',
      keywords: ['ifc renovation', 'ifc demolition', 'revit phases demolition', 'demolition plan', 'bim renovation', 'ifc status existing new demolish', 'Pset_WallCommon Status', 'elevator in existing building', 'ifc sample renovation'],
      faqs: [
        { q: 'How does IFC mark a wall that will be demolished?', a: 'With the property Status, in the common property set of the element: Pset_WallCommon for walls. The value is DEMOLISH. The others are EXISTING, NEW, TEMPORARY, OTHER, NOTKNOWN and UNSET.' },
        { q: 'Can one IFC file hold the state before and after?', a: 'Yes. Everything is in the file, each element with its status, and the viewer shows or hides what belongs to each moment.' },
        { q: 'Which colours should I use for demolished and new?', a: 'It depends on the country. Yellow for what goes and red for what is new is common in Italy, Germany and Austria. Check the rule where you will submit the plan.' },
        { q: 'Do rooms have a status too?', a: 'Not in the standard set. We drew the old rooms and the new ones as separate spaces, and marked them in a property set of our own.' },
      ],
      refNotes: ['The values an element can have, from the standard: demolish, existing, new, temporary and others.', 'Revit exports one phase of the project, by default the last one.', 'Streets and buildings around the flat and the house, by its contributors (ODbL).'],
      intro: [
        'An IFC file can say of every wall whether it stays, goes or is new. The property is called Status, and its values are EXISTING, DEMOLISH and NEW.',
        'Here is a flat in the old town of Barcelona with all of it in one file, inside its own building, with the floors above lifted away. The flat is invented. The street and the neighbours come from the map.',
      ],
      open: ['You can ', 'open the works in the flat', ' in your browser and download the file, with no account.'],
      takeaways: [
        'One property, Status, tells existing, demolished, new and temporary apart.',
        'The file keeps the walls that go, so you can measure what will be taken down.',
        'Temporary props are objects too: they arrive and leave.',
        'If your demolished walls are missing, look at the export first.',
      ],
      parts: [
        {
          h: 'Four states, one file',
          p: [['The standard has ', 'a short list of values', ' for what happens to an element. In our flat, every object with a job in the works has one:']],
          table: {
            headers: ['Status', 'What it is here', 'Objects'],
            rows: [
              ['EXISTING', 'Bearing walls, beams, balconies, the front door', '55'],
              ['DEMOLISH', '7 partitions, 2 openings in the bearing wall, 7 doors, 5 windows, floors, kitchen and bath', '43'],
              ['NEW', '5 partitions, a bricked-up opening, a steel beam, 4 doors, 5 windows, floors, lamps, bathroom', '42'],
              ['TEMPORARY', '6 steel props and 4 planks, while the bearing wall is cut', '10'],
            ],
          },
          after: 'In the picture, yellow goes, red is new, blue is temporary and grey stays. Those colours are ours. The rules for plans change from country to country, but the values in the file do not.',
        },
        {
          h: 'What the renovation is for',
          p: [
            'Before, the flat has nine rooms, and three of them have no window: an alcove, the dining room and a bedroom. Together they are 30 square metres where nobody sees the day.',
            'After, it has seven. Living room and kitchen are one space of 32 square metres that reaches the balconies. What was dark is now part of the living room or of a bedroom, or else a dressing room and a passage. You can read that in a table, but standing in the new living room is quicker.',
          ],
        },
        {
          h: 'What the file lets you measure',
          p: ['The elements that go are still in the file, with their quantities. So the first questions of a builder have an answer:'],
          table: {
            headers: ['Question', 'Answer in the file'],
            rows: [
              ['Walls to take down', '76.5 m², 8.4 m³ before they are broken up'],
              ['Old finishes to remove', '81.7 m²'],
              ['New walls', '48.2 m²'],
              ['Beam over the new opening', 'HEB 200, on two concrete padstones'],
              ['Props to hire', '6'],
            ],
          },
          after: 'The props are the part most drawings forget. A bearing wall is opened in an order: props first, then the beam, then the hole. If they are in the model, somebody has thought about it.',
        },
        {
          h: 'A lift where there was none',
          p: [
            ['The second file is a house in the Eixample. Beside each landing there was a box room, one above another. ', 'In this scene they become a lift', '.'],
            'What goes is little and very exact: seven doors, seven pieces of wall, and eight pieces of slab, 24.5 square metres in all. What comes is a shaft, seven landing doors and a cabin that climbs 19.65 metres. The 546 objects marked as existing stay where they are.',
          ],
        },
        {
          h: 'Why your demolished walls disappear',
          p: [
            ['A common surprise: the design has the old walls, and the IFC does not. Many programs export one moment of the project. In Revit you choose ', 'the phase to export', ', and by default it is the last one. By then, the old walls are gone.'],
            'Two ways out. Export two files, one for each phase, and open them together. Or write the status on each element and export from a view where everything is visible, if your program allows it.',
          ],
        },
        {
          h: 'Check your own file',
          p: [['Before you send a renovation, open it and look at these five things. If you have two files instead of one, ', 'compare the two versions', '.']],
          steps: [
            { title: 'Does Status exist?', body: 'Click a wall and look in Pset_WallCommon. If it is only in a property of your program, other people will not find it.' },
            { title: 'Is anything DEMOLISH?', body: 'Search for the value. Zero results in a renovation means that the old walls were not exported.' },
            { title: 'Is everything NEW?', body: 'Some exports mark the whole building as new. Look at a wall you know is old.' },
            { title: 'Do old and new overlap?', body: 'A new wall in the place of an old one is normal. Two new ones in the same place are not.' },
            { title: 'Are the quantities there?', body: 'Without areas and volumes, the rubble has to be measured by hand.' },
          ],
        },
      ],
      shots: [
        { alt: 'The flat after its renovation, seen from above: large living room with patterned tiles, two bedrooms and a bathroom', caption: 'Drag the edge: the flat before and after, from the same place.', before: { alt: 'The flat before the renovation, seen from above, divided into nine small rooms', labels: ['Before', 'After'] } },
        { alt: 'The works in the flat, seen from above: partitions to demolish in yellow, new walls in red, props in blue and the rest in grey', caption: 'The works. Yellow goes, red is new, blue is temporary, grey stays.' },
        { alt: 'New living room of the flat with wooden beams, patterned tile floor, kitchen island and two balcony doors', caption: 'The new living room, towards the balconies.' },
        { alt: 'Close view of the works: blue props and a beam under a grey bearing wall, between yellow partitions and new red walls', caption: 'Blue props hold the bearing wall while it is opened.' },
        { alt: 'Section through an Eixample house with its stair and a new lift shaft in red from the ground floor to the top', caption: 'The new shaft, where the box rooms were.' },
      ],
      honest: { title: 'An invented flat, not a project', text: 'Nobody lives in this flat: we drew it inside the outline of a building on the map. The beams and props were not calculated, and the size of the lift is a demo value, not a rule. An engineer has to decide what holds a wall.' },
      limitsH: 'What it does not do',
      limits: [
        'It has no dates or tasks. The states are there, the calendar is not.',
        'It does not count waste by type, or the space rubble takes once it is broken.',
        'We did not check it against the building rules of Barcelona.',
      ],
      toolWhy: 'Open your own renovation and search for DEMOLISH. Free, with nothing uploaded.',
    },
  ],
}

export function buildBuiltModelPosts(t: BuiltModelsText): BlogPost[] {
  return t.posts.map((w, i) => buildModelPost(w, LAYOUT[i], { slug: BUILT_MODEL_SLUGS[i], date: DATE, lang: t.lang, category: t.category, categorySlug: 'tools' }))
}
export const BUILT_MODEL_POSTS_EN: BlogPost[] = buildBuiltModelPosts(EN)
