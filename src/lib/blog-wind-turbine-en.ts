import type { BlogPost } from './blog-posts'
import { buildModelPost, OSM, type Layout, type LivingWords } from './blog-living-models-en'

// An invented wind turbine of today's size beside the ones that stand on the Sierra del Perdón since the 1990s.
//
// Honesty rules:
//   - The new turbine is INVENTED. Nobody plans one there: say so in the text and in the callout.
//   - Name no maker, not of the old ones either: sources disagree.
//   - Counts and sizes are read from public/models/wind-turbine/*.ifc. Angles are worked out on flat ground.
//   - Nothing about noise, birds, or whether turbines are good or bad.
//
// Structure here, words in a table; the translations are in blog-i18n/wind-turbine-<lang>.ts.

export const WIND_TURBINE_SLUG = 'wind-turbine-ifc-model'
export const WIND_TURBINE_DATE = '2026-12-28'

export interface WindTurbineText { lang?: string; category: string; post: LivingWords }

const DOCS = 'https://standards.buildingsmart.org/IFC/DEV/IFC4_3/HTML/lexical/'
const LAYOUT: Layout = {
  hero: 'wind-turbine', scene: 'wind-turbine-navarre', minutes: 6,
  credit: 'IFC Viewer Online · Relief: Instituto Geográfico Nacional (CC BY 4.0) · © OpenStreetMap contributors (ODbL)',
  parts: [
    { shots: [1], links: [{ cite: 'perdon' }] },
    { links: [{ cite: 'forum' }, { cite: 'generator' }] },
    { shots: [2] },
    { shots: [3, 4, 5] },
    { shots: [6] },
    { shots: [7] },
    { links: [{ to: 'ifc-coordinates-georeferencing' }] },
  ],
  refs: [
    { id: 'perdon', title: 'Wind pioneers', source: 'ACCIONA', url: 'https://experience.acciona.com/renewable-energy/wind-pioneers' },
    { id: 'forum', title: 'Wind energy: wind turbines with IFC4.3', source: 'buildingSMART forum', url: 'https://forums.buildingsmart.org/t/wind-energy-wind-turbines-with-ifc4-3/4091' },
    { id: 'generator', title: 'IfcElectricGenerator', source: 'buildingSMART, IFC 4.3', url: `${DOCS}IfcElectricGenerator.html` },
    OSM,
  ],
  related: ['ifc-bridge-model-example', 'ifc-cut-and-fill-sloping-site', 'ifc-sun-shadow-study-online'],
}

const EN: WindTurbineText = {
  category: 'Tools & comparisons',
  post: {
    title: 'Wind Turbine in IFC: 40 Old Towers and One New',
    seoTitle: 'Wind Turbine IFC Model You Can Open and Cut',
    seoDescription: 'A wind turbine IFC model on a real ridge, beside the ones from the 1990s. See which IFC classes to use, cut it open and compare the sizes.',
    excerpt: 'On a ridge in Navarre stand 40 wind turbines from the 1990s. We put one of today’s size beside them, as an IFC file you can open, cut and look into.',
    heroAlt: 'A large modern wind turbine on a ridge in warm evening light, with a row of much smaller ones from the 1990s behind it',
    keywords: ['wind turbine IFC', 'wind turbine BIM model', 'wind turbine BIM object', 'BIM wind farm', 'wind turbine size comparison', 'wind farm visual impact', 'wind turbine foundation', 'IFC 4.3', 'IfcElectricGenerator'],
    faqs: [
      { q: 'Which IFC class is a wind turbine?', a: 'IFC 4.3 has none of its own. We use an IfcFacility for the whole and general classes for the parts, and each part says in its type what it is.' },
      { q: 'How tall is a modern wind turbine compared with one from the 1990s?', a: 'In this example 199.5 metres to the tip of the blade, against 59.5 metres.' },
      { q: 'Is a new turbine planned on the Sierra del Perdón?', a: 'We know of no such project. The model is invented and only stands there to compare sizes.' },
      { q: 'Can I use these pictures in a planning application?', a: 'No. That takes verified photomontages, made with the method your authority asks for.' },
    ],
    refNotes: ['The owner’s page on the wind farm: 40 turbines of 500 kW with the hub at 40 metres, the first six from December 1994.', 'A question from 2022 on which classes to use for a wind turbine, with different opinions.', 'The class for a machine that turns mechanical energy into electricity.', 'The old turbines, the road and the paths, by their contributors (ODbL).'],
    intro: [
      'It is hard to tell how big a wind turbine is. On a drawing it is a number, and on a ridge there is nothing beside it to compare with.',
      'Here there is. The Sierra del Perdón, near Pamplona, has had 40 turbines since the 1990s. We put one of today’s size next to them, as an IFC file.',
    ],
    open: ['You can ', 'open the ridge with the turbine', ' in your browser, with no account. The old ones come from the map. The new one is invented, and nobody plans it there.'],
    takeaways: [
      'IFC 4.3 has no class for a wind turbine. You build it from general classes and say what each part is.',
      'Three turbines of today’s size have as much rated power as the 40 old ones.',
      'From 3.4 kilometres the new one looks as tall as an old one from 1 kilometre.',
      'Most of what holds it up is under the grass: a footing 24 metres wide.',
    ],
    parts: [
      {
        h: 'Two sizes, thirty years apart',
        p: [['The first six turbines on this ridge started in December 1994. ', 'Their owner describes them', ' as the biggest in the world at the time. Next to one of today they look like models.']],
        table: {
          headers: ['', 'On the ridge', 'The new one'],
          rows: [
            ['Hub height', '40 m', '118 m'],
            ['Rotor', '39 m', '163 m'],
            ['Tip of the blade', '59.5 m', '199.5 m'],
            ['Rated power', '500 kW', '6,800 kW'],
          ],
        },
        after: 'The rotor of the old ones is our assumption, from the usual size of that class. Forty times 500 kilowatts is 20 megawatts. Three times 6.8 is 20.4.',
      },
      {
        h: 'IFC has no class for a wind turbine',
        p: [
          ['Bridges, roads and railways have their own classes in IFC 4.3. Wind turbines do not. ', 'People asked about it in the forum of the standard', ' in 2022, and they did not agree on one answer.'],
          ['So this is one reasonable way, not the only one. Do not call the whole turbine a generator: ', 'that class is for the machine', ' that makes the electricity, and it sits inside.'],
        ],
        table: {
          headers: ['Part', 'Class', 'Type'],
          rows: [
            ['The whole turbine', 'IfcFacility', 'Wind turbine'],
            ['Footing', 'IfcFooting', 'PAD_FOOTING'],
            ['128 anchor bolts', 'IfcMechanicalFastener', 'ANCHORBOLT'],
            ['Tower of five sections', 'IfcElementAssembly', 'MAST'],
            ['Rotor and its three blades', 'IfcElementAssembly, IfcMember', 'Our own names'],
            ['Generator', 'IfcElectricGenerator', 'Our own name'],
            ['Transformer', 'IfcTransformer', 'VOLTAGE'],
            ['Lift', 'IfcTransportElement', 'ELEVATOR'],
            ['Red lights', 'IfcAlarm', 'LIGHT'],
          ],
        },
        after: 'The numbers of the whole, such as hub height and swept area, are in a property set of our own. Another program can read it, but it will not know it by name.',
      },
      {
        h: 'Cut the machine room open',
        p: ['At 118 metres up there is a room as long as a bus. The tour cuts one side away, and you see how wind becomes electricity, from left to right:'],
        steps: [
          { title: 'Rotor and main shaft', body: 'The three blades turn slowly and with a lot of force.' },
          { title: 'Gearbox', body: 'It turns slow into fast, as on a bicycle.' },
          { title: 'Generator', body: 'It makes the electricity, at 690 volts.' },
          { title: 'Transformer', body: 'It raises it to 30,000 volts, so that it can travel through thinner cables.' },
        ],
      },
      {
        h: 'Down the tower and under the grass',
        p: [
          'The tower is a steel tube, 4.3 metres wide at the foot. Inside there is a ladder that climbs to 113 metres, a lift for two people, and the cables that come down.',
          'What nobody sees on a walk is the footing. In this model it is a round piece of concrete, 24 metres wide, with 582 cubic metres. The earth goes back on top and the grass grows again.',
          'We did not calculate it. A real footing depends on the ground, and somebody has to drill first.',
        ],
      },
      {
        h: 'How big does it look from far away?',
        p: ['That depends on the angle, and you can work it out. The full moon is about half a degree wide. Compare:'],
        table: {
          headers: ['From', 'Old one', 'New one'],
          rows: [['1 km', '3.4°', '11.3°'], ['5 km', '0.7°', '2.3°'], ['15 km', '0.2°', '0.8°']],
        },
        after: 'These are heights on flat ground, from the foot to the tip. Hills hide part of it, and haze hides more. The picture shows it at 5 kilometres, with a part enlarged.',
      },
      {
        h: 'The red light at night',
        p: ['On the roof there are two red lights that warn aircraft. In the file they are objects like any other, and the night view of the viewer lights them.'],
      },
      {
        h: 'Do it with your own turbine',
        p: ['The same works with the model of a manufacturer or with your own:'],
        steps: [
          { title: 'Export it as IFC', body: 'IFC 4.3 is best if you also model earthworks and other civil works. Older versions open too.' },
          { title: 'Give it its place', body: 'With coordinates in the file it lands on its ridge, on the height of the ground.' },
          { title: 'Look at it from where people live', body: 'Go to the nearest village on the map and turn around.' },
        ],
        after: ['If it lands in the wrong place, ', 'check its coordinates first', '.'],
      },
    ],
    shots: [
      { alt: 'The same ridge with one new wind turbine, far taller than the row of old ones behind', caption: 'Drag the edge: the ridge today, and with one turbine of today’s size.', before: { alt: 'The ridge of the Sierra del Perdón with its row of old wind turbines', labels: ['Today', 'With one new'] } },
      { alt: 'Front view of a tall new wind turbine beside a small old one, with an enlarged detail of a person at its foot', caption: 'New and old side by side. In the frame, enlarged: a person at the foot of the tower.' },
      { alt: 'Machine room of the wind turbine cut open, with shaft, gearbox, generator and transformer', caption: 'The machine room, cut open. Sizes and layout are assumed.' },
      { alt: 'Foot of the tower cut open, with cabinets, a yellow lift cabin, a ladder and cables', caption: 'The entry: cabinets, lift and ladder.' },
      { alt: 'The ground cut open under the tower, with the wide round footing in dark brown', caption: 'What stays under the grass. The cut surface of the concrete is drawn in dark brown.' },
      { alt: 'A person in a yellow jacket beside the stairs and the white tower', caption: 'A person of 1.75 metres at the door.' },
      { alt: 'Landscape seen from five kilometres, with the ridge enlarged in a frame where the new turbine stands above the old ones', caption: 'From 5 kilometres. The frame enlarges the middle of the picture three times.' },
      { alt: 'The top of the wind turbine at night with two red lights lit and the old turbines behind', caption: 'The red lights at night.' },
    ],
    honest: { title: 'Invented, and not calculated', text: 'The new turbine is not a project and copies no maker. We checked no wind, load, soil or grid. The map draws the old turbines near the model, not all 40, and at an estimated size, because OpenStreetMap gives only their power.' },
    limitsH: 'What it does not do',
    limits: [
      'The blades stand still. An IFC file holds no movement, and the scene has no wind data.',
      'It says nothing about noise or shadow flicker.',
      'It is no verified photomontage. An authority will ask for one.',
    ],
    toolWhy: 'Open the IFC of your turbine or your building and put it on its hill. Free, and nothing is uploaded.',
  },
}

export function buildWindTurbinePost(t: WindTurbineText): BlogPost {
  return buildModelPost(t.post, LAYOUT, { slug: WIND_TURBINE_SLUG, date: WIND_TURBINE_DATE, lang: t.lang, category: t.category, categorySlug: 'tools' })
}

export const WIND_TURBINE_POST_EN: BlogPost = buildWindTurbinePost(EN)
