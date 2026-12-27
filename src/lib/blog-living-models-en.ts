import type { BlogPost, ContentBlock, RichText } from './blog-posts'

// Posts about IFC files that DO something, written on 2026-12-27: a road tunnel run by its sensors
// and a station whose platforms answer to the trains of Tokyo.
//
// Honesty rules:
//   - Four words, never mixed: Live, Recorded, Simulated, Demo value. "Worked out" is said where we
//     fill the gap between two answers of a feed.
//   - The tunnel and its day are INVENTED (src/lib/twin/tunnel-day.ts). No limit of carbon monoxide is
//     given as a rule: ours are made up and the text says so.
//   - Counts and sums are read from the files (public/models/envalira/tunnel-*.ifc).
//   - Trains: Toei through ODPT, CC BY 4.0. The feed gives a station or a stretch, never a platform or
//     a place on the track. No operator is presented as a partner.
//
// Structure here, words in a table; the translations are in blog-i18n/living-models-<lang>.ts.

const DATE = '2026-12-28'
export const LIVING_MODEL_SLUGS = ['tunnel-bim-model-ventilation-systems', 'ifc-station-live-trains-tokyo'] as const
const DOCS = 'https://standards.buildingsmart.org/IFC/DEV/IFC4_3/HTML/lexical/'
const SITE = 'https://www.ifcvieweronline.eu'

/** Text with one link in it: before, link text, after. */
export type Linked = [string, string, string]
/** `before`: the same view before, for the pictures the reader can compare. */
export interface Shot { alt: string; caption: string; before?: { alt: string; labels: [string, string] } }
export interface LivingPart {
  h: string
  p: ReadonlyArray<string | Linked>
  table?: { headers: string[]; rows: string[][] }
  list?: string[]
  steps?: { title: string; body: string }[]
  after?: string | Linked
}
/** Every word of one post, in one language. */
export interface LivingWords {
  title: string
  seoTitle: string
  seoDescription: string
  excerpt: string
  heroAlt: string
  keywords: string[]
  faqs: { q: string; a: string }[]
  refNotes: string[]
  intro: [string, string]
  /** Before, the words of the link that opens the scene, after. */
  open: Linked
  takeaways: string[]
  parts: LivingPart[]
  shots: Shot[]
  honest: { title: string; text: string }
  limitsH: string
  limits: string[]
  toolWhy: string
}
export interface LivingModelsText { lang?: string; category: string; posts: [LivingWords, LivingWords] }

export type Target = { cite: string } | { href: string } | { to: string }
/** What does not change with the language: pictures after each part, and where its links go, in order. */
export interface Layout {
  hero: string; scene: string; minutes: number
  credit: string
  parts: ReadonlyArray<{ shots?: number[]; links?: Target[] }>
  refs: ReadonlyArray<{ id: string; title: string; source: string; url: string }>
  related: string[]
}
export const OSM = { id: 'osm', title: 'OpenStreetMap', source: 'OpenStreetMap', url: 'https://www.openstreetmap.org/copyright' }
const LAYOUT: readonly [Layout, Layout] = [
  {
    hero: 'tunnel-at-work', scene: 'envalira-tunnel-day', minutes: 6,
    credit: 'IFC Viewer Online · © OpenStreetMap contributors (ODbL)',
    parts: [{}, { shots: [1], links: [{ cite: 'ports' }] }, { shots: [2] }, { shots: [3] }, { shots: [4] }, { links: [{ cite: 'history' }] }, {}],
    refs: [
      { id: 'ports', title: 'IfcRelConnectsPorts', source: 'buildingSMART, IFC 4.3', url: `${DOCS}IfcRelConnectsPorts.html` },
      { id: 'history', title: 'IfcPerformanceHistory', source: 'buildingSMART, IFC 4.3', url: `${DOCS}IfcPerformanceHistory.html` },
      OSM,
    ],
    related: ['ifc-road-tunnel-model-3d-map', 'bus-terminal-digital-twin-mqtt', 'utility-tunnel-ifc-mobile-lidar-inspection'],
  },
  {
    hero: 'station-live-trains', scene: 'tokyo-tochomae-station', minutes: 6,
    credit: 'IFC Viewer Online · Trains: Toei / ODPT (CC BY 4.0) · © OpenStreetMap contributors (ODbL)',
    parts: [{ shots: [1] }, { links: [{ cite: 'toei' }] }, { shots: [2, 3] }, { shots: [4] }, { links: [{ to: 'tokyo-transit-digital-twin-odpt' }] }],
    refs: [
      { id: 'toei', title: 'Train location information, Toei Subway', source: 'Open Data Center for Public Transportation (ODPT)', url: 'https://ckan.odpt.org/dataset/r_train_location-toei' },
      OSM,
    ],
    related: ['tokyo-transit-digital-twin-odpt', 'shanghai-railway-stations', 'urban-digital-twin-live-examples'],
  },
]
/** Posts whose Spanish version was written on its own, at an address of its own. */
const WRITTEN_IN_SPANISH: Partial<Record<string, string>> = { 'view-ifc-on-3d-map-online': 'ver-ifc-mapa-3d-online', 'shanghai-pedestrian-bridges': 'puentes-peatonales-3d-openstreetmap-shanghai', 'utility-tunnel-ifc-mobile-lidar-inspection': 'inspeccion-tunel-ifc-lidar-movil', 'shanghai-railway-stations': 'estaciones-tren-shanghai-modelo-3d' }

const EN: LivingModelsText = {
  category: 'Digital twins',
  posts: [
    {
      title: 'Tunnel BIM Model: Fans, Lamps and Sensors at Work',
      seoTitle: 'Tunnel BIM Model: Ventilation, Power, Sensors',
      seoDescription: 'Six IFC files of one road tunnel, working together: sensors notice bad air, jet fans start, lamps follow the day. Open it in your browser.',
      excerpt: 'A road tunnel is a machine. We took one apart into six IFC files, wired its sensors to its jet fans and let a simulated day run through all of it, from the morning jam to smoke in the lay-by.',
      heroAlt: 'Inside an IFC road tunnel, with running jet fans coloured blue under the vault, lamps, signs and a sensor with its reading',
      keywords: ['tunnel BIM model', 'tunnel BIM', 'BIM tunnel design', 'road tunnel ventilation', 'tunnel jet fans', 'tunnel digital twin', 'IfcSensor', 'IfcFan', 'BIM IoT'],
      faqs: [
        { q: 'Can an IFC file hold sensor readings?', a: 'It can hold a history of them. Live readings are better kept outside and joined to the sensor by its GlobalId. The file says what the sensor is and where it stands; the source says what it reads now.' },
        { q: 'Which IFC class is a jet fan?', a: 'IfcFan. In our file its type is TUBEAXIAL, and the property set Pset_FanTypeCommon holds its air flow, speed and power.' },
        { q: 'One file for the whole tunnel, or one per trade?', a: 'One per trade, all with the same map conversion. Each office answers for its own file, and they fall into place together when you open them.' },
        { q: 'Are these values from a real tunnel?', a: 'No. The tunnel, the traffic, the limits and the loads are invented. The line of the road and the mountain are real.' },
      ],
      refNotes: ['The relationship that joins two ports: here, a sensor to its controller and the controller to a fan.', 'The class for the record of how something performed over time, measured or simulated.', 'The line of the road and its surroundings, by their contributors (ODbL).'],
      intro: [
        'A road tunnel is a machine. When the air gets bad, sensors tell a controller, the controller starts the fans, and the fans push the air out. Most tunnel models show only the walls.',
        'This one shows the machine. Structure, road, power, ventilation, safety and drainage are six IFC files, and a simulated day runs through them in four minutes.',
      ],
      open: ['You can ', 'open the tunnel at work', ' in your browser, with no account. The day is simulated and the tunnel is invented; the mountain around it is real.'],
      takeaways: [
        'Every value belongs to an object: a reading to its sensor, a speed to its fan, a load to the transformer.',
        'The IFC says what is wired to what. The live value stays outside and is joined by the GlobalId.',
        'All 136 tunnel lamps together need less than half the power of one jet fan.',
        'You can put your own readings on your own model in the same way.',
      ],
      parts: [
        {
          h: 'Six files, one tunnel',
          p: ['Nobody hands over a tunnel in one piece. Each trade delivers its own file, and the machine only works when they agree. Ours are 340 metres of the same tube, on the same map conversion.'],
          table: {
            headers: ['File', 'What is in it', 'Elements'],
            rows: [
              ['Structure', 'Lining, headwall, doors, railings and the bolts of the panels', '91'],
              ['Road', 'Surface, kerbs, markings and signs', '94'],
              ['Electrical', '184 lamps, 9 boards, a transformer, trays and conduits', '471'],
              ['Ventilation', '10 jet fans, 16 sensors, 4 smoke dampers, a duct and a controller', '52'],
              ['Safety', 'Fire main, hydrants, lane signals, cameras and emergency points', '128'],
              ['Drainage', 'Gullies, manholes and pipes', '71'],
            ],
          },
        },
        {
          h: 'The air: who notices and who acts',
          p: [
            'Along the wall there are four groups of sensors. Each group measures carbon monoxide, nitrogen dioxide, visibility and the speed of the air. Traffic makes the air worse as it goes in, so the last group reads more than the first.',
            ['In the file they are not loose boxes. Each sensor has a port ', 'joined to a port of the controller', ', and the controller is joined to the ten fans and the four dampers. Thirty signals in all. If you select a fan, you can find out who gives it orders.'],
          ],
        },
        {
          h: 'A jam at eight in the morning',
          p: ['This is the part to watch. The clock starts at midnight and an hour lasts ten seconds.'],
          steps: [
            { title: 'Traffic slows down', body: 'Just before eight the cars crawl. The lane signals turn amber. A car that crawls stays longer in the tube and leaves more in the air.' },
            { title: 'The sensors rise, one after another', body: 'The one near the mouth stays green. Further in they turn amber, and the deepest one red. The reading floats beside each one.' },
            { title: 'The fans answer in steps', body: 'First four, then six, and all ten when it is not enough. They turn blue while they run, and the speed of the air rises with them.' },
            { title: 'The controller waits', body: 'When the air clears, the fans do not stop at once. If they did, they would start and stop all morning.' },
          ],
        },
        {
          h: 'Where the power goes',
          p: [
            'The transformer carries the sum of everything else, so you can check it. In the file, a tunnel lamp takes 60 watts and there are 136 of them: 8.2 kilowatts with all of them at full. A jet fan takes 22 kilowatts, and there are ten: 220.',
            'So the lamps are not what sizes this transformer. The fans are, in the few moments of the day when they all run. A list of equipment would tell you the same, but here you see it happen.',
            'The lamps have a day of their own. Near the mouth they follow the daylight, so that your eyes get used to the dark. Further in they do not need to.',
          ],
        },
        {
          h: 'Half past two: smoke in the lay-by',
          p: ['A van stops with smoke in its engine bay. Now four files have to agree at the same moment.'],
          list: [
            'Ventilation: all ten fans run and the dampers over the lay-by open.',
            'Safety: the lanes close and the signs of the emergency points light up in green.',
            'Electrical: every lamp goes to full, whatever the hour.',
            'Structure: the doors are where the signs say they are. That is worth checking before anybody builds it.',
          ],
          after: 'It is a sketch of the idea, not a fire study. It shows which objects have to react, not whether the smoke would clear.',
        },
        {
          h: 'Which object holds which value',
          p: ['The property sets are the ones of the standard, so another program can read them too.'],
          table: {
            headers: ['Object', 'Class', 'Fixed, in the file', 'Changes during the day'],
            rows: [
              ['Jet fan', 'IfcFan', 'Air flow, speed and power', 'Running or stopped'],
              ['Air sensors', 'IfcSensor', 'What it measures and where it stands', 'The reading'],
              ['Controller', 'IfcController', 'Its three limits, invented', 'Level 0 to 3'],
              ['Smoke damper', 'IfcDamper', 'When it opens', 'Open or closed'],
              ['Lamp', 'IfcLightFixture', 'Watts', 'Share of full light'],
              ['Transformer', 'IfcTransformer', 'Voltages and rating, 400 kVA', 'Load'],
            ],
          },
          after: ['The standard also has a class for ', 'the record of a performance over time', '. Our viewer does not read it yet, so the changing values come from outside the file.'],
        },
        {
          h: 'Do it with your own sensors',
          p: ['It takes one source, one rule and one element. The viewer does not send your model anywhere for this.'],
          steps: [
            { title: 'Open your IFC', body: 'Your sensors should have a class and a name. If they are all IfcBuildingElementProxy, you can still pick them by hand.' },
            { title: 'Add the source', body: 'An address that answers with your readings in JSON or CSV, or an MQTT broker. Say how often to ask.' },
            { title: 'Join a reading to an element', body: 'Choose the device in the source and the element in the model.' },
            { title: 'Write the rule', body: 'For example: over this value, amber. The colour changes by itself from then on, and the reading can float beside the element.' },
          ],
        },
      ],
      shots: [
        { alt: 'Inside the IFC tunnel at night, with lamps along the vault and the sensors green', caption: 'Midnight in the tunnel. Little traffic, good air, the lamps turned down. Simulated values.' },
        { alt: 'Sensors on the tunnel wall with their readings floating beside them: 14 ppm in green near the mouth, 26 ppm in amber further in', caption: 'The sensors during the jam, each with its reading. Simulated values on invented equipment.' },
        { alt: 'Jet fans in blue under the vault of the IFC tunnel while amber lane signals show slow traffic', caption: 'The fans that run are blue. Simulated values.' },
        { alt: 'Transformer and switchboards of the IFC tunnel in their room beside the tube, with the load floating over them', caption: 'The transformer room. The load is the sum of lamps, fans and the rest. Simulated values.' },
        { alt: 'Lay-by of the IFC tunnel with open smoke dampers in amber and lit emergency signs in green', caption: 'Smoke in the lay-by: open dampers, closed lanes, lit signs. A sketch of the idea, not a fire study.' },
      ],
      honest: { title: 'An invented tunnel and an invented day', text: 'There is a tunnel under this pass, and this is not it. We drew ours with usual dimensions and made up the traffic, the limits and the loads. Do not use any of these numbers for a design.' },
      limitsH: 'What it does not do',
      limits: [
        'It is not a ventilation study. The air is a simple sum for four stretches of tube.',
        'The fans change colour but do not turn.',
        'The viewer shows readings and does not send orders to any equipment.',
      ],
      toolWhy: 'Open your own tunnel, or one of its files. Free, and nothing is uploaded.',
    },
    {
      title: 'Live Trains in an IFC Station: Tokyo Under the Street',
      seoTitle: 'BIM Railway Station With Live Tokyo Trains',
      seoDescription: 'An IFC station under a Tokyo street, with trains that follow the real ones. See what is live, what is worked out, and how the platforms react.',
      excerpt: 'We cut a street in Shinjuku open and put an IFC station under it. The trains at its platforms follow the real ones, from open data, and the paving and the displays of the station react when one arrives.',
      heroAlt: 'A street in Shinjuku cut open to show an IFC model of a station below, with a train at the platform and towers above',
      keywords: ['BIM railway station', 'railway BIM model', 'digital twin railway', 'Tokyo subway map 3D', 'Tokyo train map live', 'real time train map', 'IFC station', 'ODPT'],
      faqs: [
        { q: 'Are the trains exactly where I see them?', a: 'Not to the metre. The feed says at which station a train is, or between which two. The viewer works out the movement in between, with the train speeding up and braking as trains do.' },
        { q: 'Why is the station empty?', a: 'It may be night in Tokyo, when the subway is closed. Press the button that plays the recorded morning. The label then says that it is a recording, and of which day.' },
        { q: 'Do I need a key for the data?', a: 'Not for this feed of Toei. Other operators in Japan ask you to register first.' },
        { q: 'Is this the real station?', a: 'The place, the tracks and the platforms are taken from the map. The rooms and the depths are typical values, drawn by us. It is not a survey.' },
      ],
      refNotes: ['Which station each train is at, or between which two. CC BY 4.0.', 'Streets, tracks, platforms and buildings, by their contributors (ODbL).'],
      intro: [
        'The trains in this station follow the real ones. Toei publishes where each train of its subway is, and the viewer moves it along the platform of our IFC model.',
        'Above it is a street in Shinjuku, at the foot of the Metropolitan Government towers. We cut it open so that you can look in.',
      ],
      open: ['You can ', 'open the station and wait for a train', '. It runs in the browser, with no account.'],
      takeaways: [
        'One line of open data is enough to move a train through a building.',
        'The feed gives a station or a stretch. The movement in between is worked out, and we say so.',
        'Paving and displays are IFC objects, so a rule can make them react to a train.',
        'When Tokyo sleeps you can play a recorded morning, with its date on screen.',
      ],
      parts: [
        {
          h: 'A station is a building under a street',
          p: [
            'On most maps a subway station is a dot with a name. Here it is four levels: the street, the passages, the concourse and the platforms. The model has about 1,300 objects, from the ticket gates to the lifts.',
            'The ground opens only where the station is, so you never lose the street. That is the useful part for anybody who designs below ground: you see what is on top of you.',
          ],
        },
        {
          h: 'What is live and what is worked out',
          p: [['Every 30 seconds the viewer asks ', 'the open feed of Toei', '. Four kinds of information meet on the screen, and they are not equally sure.']],
          table: {
            headers: ['What you see', 'Where it comes from'],
            rows: [
              ['Which trains run, on which line and which way', 'Live, from the feed'],
              ['How late a train is', 'Live, from the feed'],
              ['The station it is at, or the two it is between', 'Live, from the feed'],
              ['Its place on the track between two stations', 'Worked out by the viewer'],
              ['The platform it uses', 'Worked out from its direction and the mapped tracks'],
              ['The depth of the tracks and the shape of the rooms', 'Demo value, typical'],
            ],
          },
        },
        {
          h: 'The station answers',
          p: ['A train that passes is nice to watch. It becomes useful when the building knows about it. So we joined the tactile paving and the departure displays of each platform to the track beside it.'],
          list: [
            'Orange: a train is on its way to this platform.',
            'Green: a train is standing here.',
            'No colour: the track is free.',
          ],
          after: 'In a project of yours it could be the lift that carries people from that platform, the ventilation of the hall or the cleaning shift. The rule is the same.',
        },
        {
          h: 'When Tokyo sleeps',
          p: ['The subway closes at night, and an empty station explains nothing. So we recorded one morning, on Monday 28 December 2026, and you can play it whenever you like. It keeps its own clock and its own date, and the label says Recorded. It never passes for live.'],
        },
        {
          h: 'Do it with your own station',
          p: [['This article does not explain the feed itself. For that, read ', 'how we connected Tokyo’s transport data', '. With your own model there are four steps:']],
          steps: [
            { title: 'Put the station in its place', body: 'With its map conversion, or by hand. The mapped tracks should run along your platforms.' },
            { title: 'Turn on the trains', body: 'Choose a live source if there is one for your city. If there is none, simulated trains run on the mapped tracks, and the label says so.' },
            { title: 'Give the rails their height', body: 'A map does not know how deep a track is. Your model does.' },
            { title: 'Join a platform to its track', body: 'Pick the elements that should react and the colour for each state.' },
          ],
        },
      ],
      shots: [
        { alt: 'Shinjuku from the air, with the ground open over an IFC station and the towers around it', caption: 'The station under its street. Place and outlines from the map; rooms and depths are typical values.' },
        { alt: 'Platform of the IFC station with a subway train standing beside it', caption: 'At the platform. The train follows a real one; the station is our model.' },
        { alt: 'Tactile paving and departure displays of the IFC platform coloured orange as a train approaches', caption: 'Orange: a train is on its way to this platform.' },
        { alt: 'The same platform with paving and displays in green and a train standing at it', caption: 'Green: the train is here.' },
        { alt: 'The same station during the recorded morning, with the label that says so', caption: 'The recorded morning of 28 December 2026, with its label.' },
      ],
      honest: { title: 'Open data, our model', text: 'Toei and ODPT publish the train data and have nothing to do with this page. The station is a demo that we drew on mapped tracks. Do not use it to find your way, and do not catch a train by it.' },
      limitsH: 'What it does not do',
      limits: [
        'It is not a timetable. For your journey, use the operator’s own service.',
        'It shows only the trains that Toei publishes. Other companies run in Shinjuku too.',
        'Trains have no passenger numbers. The feed we use does not give them.',
      ],
      toolWhy: 'Open the IFC of your station or your building. Free, and nothing is uploaded.',
    },
  ],
}

export interface PostMeta { slug: string; date: string; lang?: string; category: string; categorySlug: string }

/** One article about a model that can be opened: words from `w`, everything else from `L`. */
export function buildModelPost(w: LivingWords, L: Layout, m: PostMeta): BlogPost {
  const { slug, lang } = m, img = `blog/images/${L.hero}`
  const linked = (l: string | Linked, to?: Target): RichText => typeof l === 'string' ? l : [l[0], { text: l[1], ...(to ?? { href: SITE }) }, l[2]]
  const home = (to: string): string => (lang === 'es' && WRITTEN_IN_SPANISH[to]) || to
  const files = (name: string) => ({ src: `${name}.jpg`, srcSet: [{ src: `${name}-800.jpg`, width: 800 }, { src: `${name}.jpg`, width: 1600 }] })
  const shot = (n: number): ContentBlock => {
    const { before, ...words } = w.shots[n]
    return {
      type: 'image', ...files(`${img}-${n + 1}`), width: 1600, height: 900,
      sizes: '(max-width: 860px) 100vw, 820px', ...words, credit: L.credit,
      ...(before ? { before: { ...files(`${img}-${n + 1}-before`), ...before } } : {}),
    }
  }
  return {
    slug, ...(lang ? { lang, translationKey: slug } : {}),
    date: m.date, dateModified: m.date, author: 'IFC Viewer Team',
    category: m.category, categorySlug: m.categorySlug,
    title: w.title, seoTitle: w.seoTitle, seoDescription: w.seoDescription, excerpt: w.excerpt, readTimeMin: L.minutes,
    heroImage: `${img}-1600x900.jpg`, heroAlt: w.heroAlt, heroCredit: L.credit,
    heroImageVariants: [[1600, 900], [1200, 900], [1200, 1200]].map(([width, height]) => ({ src: `${img}-${width}x${height}.jpg`, width, height })),
    keywords: w.keywords, faqs: w.faqs,
    references: L.refs.map((r, k) => ({ ...r, note: w.refNotes[k] })),
    content: [
      { type: 'p', text: w.intro[0] },
      { type: 'p', text: w.intro[1] },
      { type: 'p', text: linked(w.open, { href: `${SITE}/?scene=/scenes/${L.scene}.scene.json` }) },
      { type: 'takeaways', items: w.takeaways },
      shot(0),
      ...w.parts.flatMap((s, k): ContentBlock[] => {
        const links = [...(L.parts[k]?.links ?? [])], text = (l: string | Linked): RichText => { const at = typeof l === 'string' ? undefined : links.shift(); return linked(l, at && 'to' in at && at.to ? { ...at, to: home(at.to) } : at) }
        return [
          { type: 'h2', text: s.h },
          ...s.p.map((l): ContentBlock => ({ type: 'p', text: text(l) })),
          ...(s.steps ? [{ type: 'steps' as const, items: s.steps }] : []),
          ...(s.table ? [{ type: 'table' as const, headers: s.table.headers, rows: s.table.rows }] : []),
          ...(s.list ? [{ type: 'ul' as const, items: s.list }] : []),
          ...(s.after ? [{ type: 'p' as const, text: text(s.after) }] : []),
          ...(L.parts[k]?.shots ?? []).map(shot),
        ]
      }),
      { type: 'callout', variant: 'warning', title: w.honest.title, text: w.honest.text },
      { type: 'h2', text: w.limitsH },
      { type: 'ul', items: w.limits },
      ...L.related.map((to) => ({ type: 'related' as const, to: home(to) })),
      { type: 'tool', id: 'viewer', why: w.toolWhy },
    ],
  }
}

export function buildLivingModelPosts(t: LivingModelsText): BlogPost[] {
  return t.posts.map((w, i) => buildModelPost(w, LAYOUT[i], { slug: LIVING_MODEL_SLUGS[i], date: DATE, lang: t.lang, category: t.category, categorySlug: 'digital-twins' }))
}

export const LIVING_MODEL_POSTS_EN: BlogPost[] = buildLivingModelPosts(EN)
