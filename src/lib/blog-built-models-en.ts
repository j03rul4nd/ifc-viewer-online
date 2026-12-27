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
export const BUILT_MODEL_SLUGS = ['ifc-bridge-model-example'] as const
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
  ],
}

export function buildBuiltModelPosts(t: BuiltModelsText): BlogPost[] {
  return t.posts.map((w, i) => buildModelPost(w, LAYOUT[i], { slug: BUILT_MODEL_SLUGS[i], date: DATE, lang: t.lang, category: t.category, categorySlug: 'tools' }))
}
export const BUILT_MODEL_POSTS_EN: BlogPost[] = buildBuiltModelPosts(EN)
