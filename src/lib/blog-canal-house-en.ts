import type { BlogPost } from './blog-posts'
import { buildModelPost, OSM, type Layout, type LivingWords } from './blog-living-models-en'

// An invented house with a basement in Delft, and the public sewer that really lies in its street.
//
// Honesty rules:
//   - The house and its drains are INVENTED and not calculated. The sewer is the register's, as the town wrote it.
//   - Levels are read from public/models/canal-house/canal-house-drains.ifc (its generator prints them) and from
//     the register, 28 December 2026: 363 pipes in the box of the scene, 362 with a level; 235 manholes, 219 whole.
//   - "None we saw" for Utrecht and Leiden: one box in each was looked at, not the whole town.
//   - The register is not a notice before digging: say so.
//
// Structure here, words in a table; the translations are in blog-i18n/canal-house-<lang>.ts.

export const CANAL_HOUSE_SLUG = 'house-drains-sewer-level-ifc-wfs'
export const CANAL_HOUSE_DATE = '2026-12-28'

export interface CanalHouseText { lang?: string; category: string; post: LivingWords }

const DOCS = 'https://standards.buildingsmart.org/IFC/DEV/IFC4_3/HTML/lexical/'
const LAYOUT: Layout = {
  hero: 'canal-house', scene: 'delft-canal-house', minutes: 6,
  credit: 'IFC Viewer Online · Sewers: Stedelijk Water, Stichting RIONED / PDOK (CC0) · © OpenStreetMap contributors (ODbL)',
  parts: [
    {},
    { shots: [1], links: [{ cite: 'rule' }] },
    { shots: [2], links: [{ cite: 'loop' }] },
    { shots: [3] },
    { shots: [4], links: [{ cite: 'register' }] },
    { links: [{ cite: 'system' }] },
    { links: [{ to: 'ifc-coordinates-georeferencing' }] },
  ],
  refs: [
    { id: 'rule', title: 'Opleverings- en beproevingsrapport gebouwriolering', source: 'Techniek Nederland', url: 'https://technieknederland.nl/media/dtjbbvhw/opleverings-en-beproevingsrapport-gebouwriolering.pdf' },
    { id: 'loop', title: 'Pressure pipes in pump technology', source: 'KESSEL', url: 'https://www.kessel.com/planning-manual/detail/pressure-pipes-in-pump-technology' },
    { id: 'register', title: 'Stedelijk Water (Riolering)', source: 'PDOK, Stichting RIONED', url: 'https://www.pdok.nl/introductie/-/article/stedelijk-water-riolering-' },
    { id: 'system', title: 'IfcDistributionSystem', source: 'buildingSMART, IFC 4.3', url: `${DOCS}IfcDistributionSystem.html` },
    { id: 'klic', title: 'KLIC', source: 'Kadaster', url: 'https://www.kadaster.nl/zakelijk/registraties/landelijke-voorzieningen/klic' },
    OSM,
  ],
  related: ['ifc-cut-and-fill-sloping-site', 'tunnel-bim-model-ventilation-systems', 'ifc-coordinates-georeferencing'],
}

const EN: CanalHouseText = {
  category: 'Tools & comparisons',
  post: {
    title: 'Will It Drain? A House in IFC Over the Real Sewer of Its Street',
    seoTitle: 'House Drains Over the Real Sewer: IFC and WFS in 3D',
    seoDescription: 'Does your basement lie below the sewer? See a house in IFC over the real public sewer, with every pipe at its own level, live from a WFS.',
    excerpt: 'A house with a basement in Delft, as an IFC file, over the real sewer of its street. The ground floor drains by itself. The basement does not.',
    heroAlt: 'A brick canal house cut open over a street of glass, with green, red and blue drains and the orange public sewer beside it',
    keywords: ['basement below sewer level', 'sewer invert level', 'underground utilities 3D', 'sewer map 3D', 'WFS viewer 3D', 'WFS and IFC', 'underground pipes BIM', 'IfcPipeSegment', 'IfcDistributionSystem', 'sewage pump basement'],
    faqs: [
      { q: 'What is the invert level of a sewer?', a: 'The height of the inside bottom of the pipe, where the water runs. It is measured over the national zero level, not from the street.' },
      { q: 'How do I know if a basement can drain by itself?', a: 'Compare levels. Its drain has to reach the street above the sewer, and its fixtures have to lie above the level of the street. If not, it needs a pump or a protection against backflow, as your local rules say.' },
      { q: 'Can I open a WFS together with an IFC file?', a: 'Yes. Paste the address of the WFS in the data layers of the viewer. The layer lands in the same place as the model, with no account.' },
      { q: 'Can I use this map to dig?', a: 'No. Ask for the official notice of your country first. In the Netherlands it is called KLIC.' },
    ],
    refNotes: [
      'A checklist for house drains, in Dutch. It asks for a pump or a protection against backflow under 150 mm over the street, and names NEN 3215, article 4.1.4.',
      'A maker’s guide, with the loop of the pressure pipe over the backflow level.',
      'The register of sewers that Dutch towns share, with its web services.',
      'The class that ties pipes, pits and fixtures into one system with a purpose.',
      'The Dutch service that tells where cables and pipes lie before somebody digs.',
      'The buildings, streets and trees, by their contributors (ODbL).',
    ],
    intro: [
      'A basement with a bathroom sounds simple. Then somebody asks how deep the sewer is, and nobody in the room knows.',
      'In the Netherlands you can look it up. So we drew a house in Delft as an IFC file, put it on the map, and let the real sewer of the street come in beside it.',
    ],
    open: ['You can ', 'open the house with its sewer', ' in your browser, with no account. The house is invented. The sewer is not.'],
    takeaways: [
      'What counts is the level of the bottom of the sewer, not how deep it looks.',
      'The ground floor reaches the street 49 centimetres above the sewer and drains by itself.',
      'The drain of the basement ends 1.11 metres below it, so a pump has to lift the water.',
      'The pipes come from a public WFS. Your own network can be drawn the same way.',
    ],
    parts: [
      {
        h: 'Eight levels tell the whole story',
        p: ['Every height here is in metres over NAP, the Dutch zero level. Read the table from top to bottom, as the water would:'],
        table: {
          headers: ['What', 'Level', 'From'],
          rows: [
            ['Top of the pressure pipe', '+0.85', 'House'],
            ['Ground floor', '+0.60', 'House'],
            ['Street', '+0.30', 'Laser survey'],
            ['Green drain, where it meets the sewer', '−0.63', 'House'],
            ['Top of the sewer', '−1.13', 'Register'],
            ['Bottom of the sewer', '−1.53', 'Register'],
            ['Basement floor', '−2.00', 'House'],
            ['Red drain, where it meets the pit', '−2.64', 'House'],
          ],
        },
        after: 'All that is above the sewer can fall into it. All that is below cannot.',
      },
      {
        h: 'The ground floor drains by itself',
        p: [
          'Kitchen, toilet and the bathroom upstairs share the green pipe. It falls one centimetre for each metre and arrives with room to spare.',
          ['There is a second rule. After heavy rain a sewer can fill up to the street. In the Netherlands, ', 'what lies less than 15 centimetres above the street', ' needs a pump or a protection against backflow. This floor is 30 above it.'],
        ],
      },
      {
        h: 'The basement needs a pump',
        p: [
          'Shower, toilet and washing machine down there drain to a pit under the floor. A float switch starts the pump when the water rises.',
          ['The orange pipe does something that looks odd: it climbs ', 'over the level of the street', ' and comes down again. That loop is there so that a full sewer cannot run back into the house. A valve helps, and the loop does not depend on it.'],
        ],
      },
      {
        h: 'Rain has its own pipe, up to the street',
        p: ['Blue is rain. The register shows a single sewer in this street, for both kinds of water, so today the two pipes end in the same place. The house keeps them apart anyway. If the town lays a pipe for rain, nobody has to open the floor.'],
      },
      {
        h: 'Where the sewer comes from',
        p: [
          ['Dutch towns write their pipes in ', 'one shared register', ', and it is open to all. It answers through a WFS, a service that hands out map data with all its fields. The scene asks for it when you open it.'],
          'In this part of Delft it returned 363 pipes on 28 December 2026, and 362 had their level. That is not so everywhere. In the parts of Utrecht and Leiden we looked at, none had one. There the viewer draws the pipe flat on the street and invents nothing.',
        ],
        table: {
          headers: ['Field in the register', 'What it gives'],
          rows: [
            ['breedteLeiding', 'Width of the pipe, in millimetres'],
            ['bobBeginpuntLeiding', 'Level of the bottom, at the start'],
            ['bobEindpuntLeiding', 'Level of the bottom, at the end'],
            ['maaiveldhoogte', 'Level of the ground at a manhole'],
            ['hoogtePut', 'Depth of the manhole'],
          ],
        },
      },
      {
        h: 'How the drains are written in the IFC',
        p: [['A pipe on its own says little. ', 'A system', ' says what it is for, and there are three of them in this file:']],
        table: {
          headers: ['What', 'Class', 'Type'],
          rows: [
            ['Falls by itself', 'IfcDistributionSystem', 'WASTEWATER'],
            ['Lifted by the pump', 'IfcDistributionSystem', 'SEWAGE'],
            ['Rain', 'IfcDistributionSystem', 'RAINWATER'],
            ['Pipes', 'IfcPipeSegment', 'RIGIDSEGMENT'],
            ['Pit of the pump', 'IfcDistributionChamberElement', 'SUMP'],
            ['Pump', 'IfcPump', 'SUBMERSIBLEPUMP'],
            ['Float switch', 'IfcSensor', 'LEVELSENSOR'],
          ],
        },
        after: 'Each pipe that lies flat also carries its fall and its level at both ends. Click one to read them.',
      },
      {
        h: 'Do it with your own building',
        p: ['It works with any network that writes down its levels: sewers, water, gas or heating.'],
        steps: [
          { title: 'Open your IFC on the map', body: 'With coordinates in the file it lands in its place and at its height.' },
          { title: 'Add the network', body: 'In the Netherlands, choose the sewers from the list of public data. Elsewhere, paste a WFS address or drop a GeoJSON or a Shapefile.' },
          { title: 'Tick “Draw as pipes”', body: 'It is in the style of the layer. Say which field is the diameter and which ones are the levels.' },
          { title: 'Turn the ground to glass', body: 'Use the button with the arrow down, on the right edge of the map.' },
        ],
        after: ['If the pipes float or sink, two zero levels are mixed. ', 'Check the coordinates and heights first', '.'],
      },
    ],
    shots: [
      { alt: 'Brick house with a basement over a street of glass, with an orange sewer running along the canal', caption: 'Drag the edge: the street, and the same street turned to glass. Orange is the real sewer; the dark cylinders are its manholes.', before: { alt: 'The same brick house on its street by the canal, with trees and neighbours', labels: ['Street', 'Under it'] } },
      { alt: 'House cut in half, with a green drain that runs out to the orange sewer in the street', caption: 'The house cut in half. The green pipe falls by itself.' },
      { alt: 'Basement cut open, with a red drain under the floor that ends in a black pit with a blue pump', caption: 'The red pipe ends in the pit, lower than the sewer on the right. The orange pipe goes up from the pump.' },
      { alt: 'Trench in front of the house with a blue rain pipe and a green waste pipe that reach the public sewer', caption: 'The street dug open: rain in blue, waste water in green, the public sewer in orange.' },
      { alt: 'District of Delft seen through, with orange sewers under all the streets', caption: 'The whole district. Click a pipe to read its record.' },
    ],
    honest: { title: 'Invented house, real sewer', text: 'Nobody plans this house. It stands on a car park. Its pipes have usual sizes that nobody calculated, and the place where they join the sewer is our choice. The levels of the sewer are as the town wrote them, and we did not measure them.' },
    limitsH: 'What it does not do',
    limits: [
      'It does not work out how much water a pipe can carry.',
      'It does not know your local rules. The town decides how you connect.',
      'It is not a notice before digging. House connections, cables and gas are missing here.',
    ],
    toolWhy: 'Open your building and lay the pipes of its street under it. Free, and your IFC file is not uploaded.',
  },
}

export function buildCanalHousePost(t: CanalHouseText): BlogPost {
  return buildModelPost(t.post, LAYOUT, { slug: CANAL_HOUSE_SLUG, date: CANAL_HOUSE_DATE, lang: t.lang, category: t.category, categorySlug: 'tools' })
}

export const CANAL_HOUSE_POST_EN: BlogPost = buildCanalHousePost(EN)
