import type { BlogPost } from './blog-posts'
import { buildModelPost, OSM, type Layout, type LivingWords } from './blog-living-models-en'

// A gondola station from an IFC file on the mapped mountain of Reinswald, with the snow measured there.
//
// Honesty rules:
//   - Snow depths are MEASURED and always carry their date. They come from the Open Data Hub South Tyrol (CC0).
//   - Lifts, wind and the clock are SIMULATED (sim:ski-day). No resort feed with an open licence was found.
//   - The station, both gauges and the motor data are INVENTED. The resort has nothing to do with this page.
//   - Counts are read from public/models/ski/reinswald-*.ifc.
//
// Structure here, words in a table; the translations are in blog-i18n/snow-gondola-<lang>.ts.

export const SNOW_GONDOLA_SLUG = '3d-ski-map-measured-snow-gondola'
export const SNOW_GONDOLA_DATE = '2026-12-28'

export interface SnowGondolaText { lang?: string; category: string; post: LivingWords }

const LAYOUT: Layout = {
  hero: 'snow-gondola', scene: 'reinswald-gondola', minutes: 6,
  credit: 'IFC Viewer Online · Snow: LTS / Open Data Hub South Tyrol (CC0) · © OpenStreetMap contributors (ODbL)',
  parts: [
    { shots: [1], links: [{ cite: 'snow' }] },
    { shots: [2] },
    { shots: [3], links: [{ cite: 'sensor' }] },
    {},
    { shots: [4, 5], links: [{ to: 'ski-pistes-lifts-3d-open-data' }] },
    {},
    { links: [{ to: 'bus-terminal-digital-twin-mqtt' }] },
  ],
  refs: [
    { id: 'snow', title: 'Weather API, measuring points', source: 'Open Data Hub South Tyrol / LTS', url: 'https://tourism.opendatahub.com/v1/Weather/Measuringpoint' },
    { id: 'sensor', title: 'IfcSensorTypeEnum', source: 'buildingSMART, IFC 4.3', url: 'https://standards.buildingsmart.org/IFC/RELEASE/IFC4_3/HTML/lexical/IfcSensorTypeEnum.htm' },
    OSM,
  ],
  related: ['ski-pistes-lifts-3d-open-data', 'ski-resort-operations-snow-wind-sector', 'ifc-station-live-trains-tokyo'],
}

const EN: SnowGondolaText = {
  category: 'Digital twins',
  post: {
    title: '3D Ski Map With Measured Snow and an IFC Gondola',
    seoTitle: '3D Ski Map With Measured Snow and a Gondola',
    seoDescription: 'Open a 3D ski map in your browser: every mapped run and lift, snow depths somebody measured, and an IFC gondola station with cabins passing through.',
    excerpt: 'A small ski area in South Tyrol, drawn from the open map. Its snow depth was measured by people on the mountain. Its gondola station is an IFC file, and the cabins of the map drive through it.',
    heroAlt: 'IFC gondola station at blue hour with its lights on, cabins on the rope and a red run climbing the snowy mountain behind',
    keywords: ['3d ski map', 'ski map 3d', 'ski resort 3d map', '3d piste map', 'snow depth map', 'ski lift status api', 'gondola station', 'IfcSensor', 'digital twin'],
    faqs: [
      { q: 'Is the lift status on this ski map live?', a: 'No. The lifts follow a simulated day, and the screen says so. Of the values that change, only the snow depth comes from a real source.' },
      { q: 'Where does the snow depth come from?', a: 'From three measuring points at Reinswald, published by the Open Data Hub South Tyrol under CC0. Each value is shown with the date it was measured.' },
      { q: 'Is there an open API for ski lift status?', a: 'We did not find one with a clear open licence. If you run a ski area, your own system can feed the same scene.' },
      { q: 'Can I put my own station on the map?', a: 'Yes, with an IFC that knows its place. If it has an element called “Drive wheel”, the mapped rope runs onto it.' },
    ],
    refNotes: ['Snow depth, new snow and temperature at points across South Tyrol, marked CC0. Some records are years old, so check the date.', 'The list of sensor types in IFC. Snow depth is one of them.', 'Lifts, runs, buildings and roads of the area, by their contributors (ODbL).'],
    intro: [
      'A ski map tells you where the runs are. It seldom tells you how much snow lies on them, or lets you walk into the station where the day begins.',
      'This one does both. It is Reinswald, a small ski area in South Tyrol. The runs and lifts come from the open map, the snow was measured there, and the gondola station is an IFC file.',
    ],
    open: ['You can ', 'open the mountain', ' in your browser, with no account. The snow depths are real and dated. The station is invented and the day of the lifts is simulated.'],
    takeaways: [
      'Snow depth is only worth something with its date. After 48 hours this map stops showing it as current.',
      'In IFC a snow gauge is an IfcSensor. The reading stays outside the file and finds it by its GlobalId.',
      'The cabins of the map run through the building of the file, round its own drive wheel.',
      'We found no open feed for lift status, so the lifts here follow a simulated day.',
    ],
    parts: [
      {
        h: 'Snow you can check',
        p: [
          ['On the morning of 27 December 2026 somebody measured the snow at three points of this mountain. ', 'The region publishes it as open data', ', free to use, and the scene asks for it when you open it.'],
        ],
        table: {
          headers: ['Point', 'Height', 'Snow', 'New snow', 'Measured'],
          rows: [
            ['Valley station', '1,570 m', '30 cm', '20 cm', '27 Dec 2026, 07:54'],
            ['Top of the gondola', '2,130 m', '40 cm', '25 cm', '27 Dec 2026, 07:54'],
            ['Top of the Sattele chairlift', '2,460 m', '40 cm', '25 cm', '27 Dec 2026, 07:54'],
          ],
        },
        after: 'When you open it you get the latest measurement, so your numbers can differ. The blue part of the scale is the depth, and the date is always beside it.',
      },
      {
        h: 'Why the date matters more than the number',
        p: [
          'The same open source also holds a record from 2017. It looks exactly like the new ones. A map that shows it without a date tells you there is snow when there may be none.',
          'So the rule here is simple: a depth older than 48 hours is not shown as current. The gauge then says nothing, and that is the right answer.',
          'The white on the ground follows the three points too. Between them it is worked out from the height, and below the lowest one we assume 5 cm less for every 100 metres down. It is a drawing, not a survey.',
        ],
      },
      {
        h: 'A rope that goes through a building',
        p: [
          'The map knows where the gondola runs, but not the building it starts from. We drew that building: 208 objects, with its hall, its five pass gates, a control room and a timber roof.',
          ['The mapped rope then runs onto the drive wheel of the file, and the cabins go round it. Next to the station stands the snow gauge, ', 'a sensor of the standard type for snow depth', '. A second file puts the same gauge at the top.'],
        ],
      },
      {
        h: 'One day on the lifts',
        p: ['The clock runs through a whole day in 24 seconds. It is simulated, and a label on the screen says so all the time.'],
        steps: [
          { title: 'The lifts open', body: 'The lights over the hall turn green, the wheel turns and the first cabins leave.' },
          { title: 'The wind picks up', body: 'Before one o’clock two lifts are put on hold. Their lights turn orange and the cabins wait.' },
          { title: 'Everything closes', body: 'In the late afternoon the lights turn red and the runs get their closed stripes.' },
        ],
      },
      {
        h: 'From the hall to the whole mountain',
        p: [
          'The tour rides up with the cabins, from 1,570 to 2,130 metres. The towers stand where the map has them; how high they are and how far the rope hangs are estimates.',
          ['At the end you see every mapped run by its colour. How runs and lifts get from the open map to 3D ', 'has its own article', '.'],
        ],
      },
      {
        h: 'What the person who runs the station would ask',
        p: ['Click the motor in the hall. The answer is in the file, not in a folder somewhere else:'],
        table: {
          headers: ['Object', 'What it says', 'Kind of value'],
          rows: [
            ['Main drive motor', '520 kW, 690 V', 'Demo value'],
            ['Drive wheel', 'Rope at 6 m/s, liner worn 18 %', 'Demo value'],
            ['Next inspection', '10 May 2027', 'Demo value'],
            ['Snow gauge', 'Depth and date', 'Measured'],
            ['Lights over the hall', 'Running, on hold, closed', 'Simulated'],
          ],
        },
        after: 'Three kinds of value in one building. Each says which kind it is, so nobody takes a demo number for a real one.',
      },
      {
        h: 'Do it with your own mountain',
        p: ['You need less than it seems:'],
        steps: [
          { title: 'Open the map at your ski area', body: 'Runs and lifts appear wherever OpenStreetMap has them.' },
          { title: 'Add the IFC of your station', body: 'With its coordinates in the file it lands in place. Without them, search for the address and put it there.' },
          { title: 'Join your readings', body: 'A list on the web or a message broker is enough. Tell the viewer which reading belongs to which sensor.' },
        ],
        after: ['The third step works the same for a building. ', 'This bus terminal is wired that way', ', one step at a time.'],
      },
    ],
    shots: [
      { alt: 'The gondola station at 17:19 of the simulated day, with red lights and closed runs in red stripes', caption: 'Drag the edge: the simulated day at 11:29, with four lifts running, and at 17:19, with all of them closed.', before: { alt: 'The same station at 11:29 of the simulated day, with green lights and open runs', labels: ['11:29', '17:19'] } },
      { alt: 'IFC snow gauge beside the gondola station, its scale blue up to 30 centimetres, with the date of the reading', caption: 'The gauge in the valley: 30 cm, measured on 27 December 2026 at 07:54.' },
      { alt: 'The same gauge on the open snow near the top station, blue up to 40 centimetres', caption: 'The gauge at the top: 40 cm. It stands near the lift, not at the real measuring point.' },
      { alt: 'Hall of the IFC gondola station with red cabins going round the drive wheel under a timber roof', caption: 'The hall. The building comes from the file; the rope and its cabins come from the map.' },
      { alt: 'View from the ride up, with cabins on the rope, a tower and runs in red on the snow', caption: 'The ride up. Towers from the map, their height estimated.' },
      { alt: 'The whole ski area of Reinswald from the air, with runs in red and three snow depths with their dates', caption: 'The whole mountain, with the three measured points.' },
    ],
    honest: { title: 'Real snow, invented station', text: 'The resort, the region and the lift company have nothing to do with this page. The station is ours and does not look like the real one. Do not use this map to decide whether to ski: ask the resort, and read the avalanche bulletin.' },
    limitsH: 'What it does not do',
    limits: [
      'It does not tell you which lifts are open today.',
      'It gives no avalanche information and no snow quality.',
      'The mountain is drawn from a global relief, so small bumps and cuts are missing.',
    ],
    toolWhy: 'Open the IFC of your station or your building and put it on its mountain. Free, and nothing is uploaded.',
  },
}

export function buildSnowGondolaPost(t: SnowGondolaText): BlogPost {
  return buildModelPost(t.post, LAYOUT, { slug: SNOW_GONDOLA_SLUG, date: SNOW_GONDOLA_DATE, lang: t.lang, category: t.category, categorySlug: 'digital-twins' })
}

export const SNOW_GONDOLA_POST_EN: BlogPost = buildSnowGondolaPost(EN)
