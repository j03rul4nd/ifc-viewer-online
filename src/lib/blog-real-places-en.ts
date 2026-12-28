import type { BlogPost, RichText } from './blog-posts'

// Three posts written on 2026-12-27, one per kind of place: a road tunnel in its mountain, shops in
// a shopping centre, housing with its shared areas. Each has its own IFC files and its own scene.
//
// Honesty rules:
//   - Every model here is OURS and INVENTED, on mapped ground. No picture may read as the real
//     tunnel, centre or building: every caption and the callout of each post say so.
//   - Counts are read from the files (public/models/envalira, mall-shops, housing).
//   - IFC 4.3 has no IfcTunnel: the definition of IfcFacility names it as a future type. Cited.
//   - The map is context: OpenStreetMap outlines, estimated heights. Nothing is measured on it.
//
// Structure here, words in a table; the nine translations are in blog-i18n/real-places-<lang>.ts.

const DATE = '2026-12-27'
export const REAL_PLACE_SLUGS = ['ifc-road-tunnel-model-3d-map', 'ifc-shop-units-shopping-centre', 'ifc-housing-stairs-common-areas'] as const
/** Later articles that go on where each of these stops. */
const NEWER: Partial<Record<string, readonly string[]>> = {
  'ifc-road-tunnel-model-3d-map': ['tunnel-bim-model-ventilation-systems', 'ifc-bridge-model-example'],
  'ifc-shop-units-shopping-centre': ['ifc-station-live-trains-tokyo'],
  'ifc-housing-stairs-common-areas': ['ifc-renovation-existing-demolished-new', 'ifc-cut-and-fill-sloping-site'],
}
const SCENES = ['envalira-tunnel-toll', 'shopping-centre-shops', 'barcelona-eixample-house'] as const
const OTHER_SCENES = ['madrid-community-garden', 'tokyo-gallery-block'] as const
const PARTS_SCENE = 'envalira-tunnel-systems'
const DOCS = 'https://standards.buildingsmart.org/IFC/DEV/IFC4_3/HTML/lexical/'

/** Text with one link in it: before, link text, after. */
type Linked = [string, string, string]

/** Every word of one post, in one language. */
export interface PlaceWords {
  title: string
  seoTitle: string
  seoDescription: string
  excerpt: string
  heroAlt: string
  keywords: string[]
  faqs: { q: string; a: string }[]
  intro: [string, string]
  /** Before, the words of the link that opens the scene, after. */
  open: Linked
  takeaways: string[]
  modelH: string
  /** Text with one citation: the cited words are the middle ones. */
  model1: Linked
  /** Labels only: classes and counts are the same in every language, see COUNTS. */
  table: { headers: string[]; rows: string[] }
  shots: [Shot, Shot, Shot]
  placeH: string
  place1: string
  steps: { title: string; body: string }[]
  mapH: string
  map1: string
  mapList: string[]
  /** The same thing handed over in several files, with a scene of its own. */
  parts?: { h: string; p: Linked; list: string[]; after: string; shot: Shot }
  honest: { title: string; text: string }
  limitsH: string
  limits: string[]
  /** To the guide on placing an IFC on the map. */
  more: Linked
  toolWhy: string
}
interface Shot { alt: string; caption: string }

export interface RealPlacesText {
  lang?: string
  category: string
  /** What each source is for: facility, map conversion, OpenStreetMap. */
  refNotes: [string, string, string]
  /** Links to the two other housing scenes: before, first, between, second, after. */
  otherHomes: [string, string, string, string, string]
  posts: [PlaceWords, PlaceWords, PlaceWords]
}

const EN: RealPlacesText = {
  category: 'Digital twins',
  refNotes: [
    'The definition lists buildings, bridges, railways, roads and marine facilities, and names IfcTunnel as a type for the future.',
    'The entity that ties the coordinates of the model to a map projection.',
    'Streets, outlines and tunnels of the surroundings, by their contributors (ODbL).',
  ],
  otherHomes: ['There are two more to walk through: ', 'a block round a shared garden with a pool, in Madrid', ', and ', 'a block of flats with open galleries, in Tokyo', '.'],
  posts: [
    {
      title: 'A Road Tunnel in IFC: Portal, Lining and Toll Plaza, Seen Inside Their Mountain',
      seoTitle: 'IFC Tunnel Model: How to Build and View It',
      seoDescription: 'IFC 4.3 has no IfcTunnel yet. See how to model a road tunnel anyway, portal to lay-by, and check it inside its mountain on a 3D map. Demo included.',
      excerpt: 'IFC 4.3 has no tunnel class yet, and most viewers show a tunnel floating in grey. We built a tunnel mouth and a toll plaza as IFC and put them in a real mountain pass. This is how, and what it lets you check.',
      heroAlt: 'IFC model of a road tunnel mouth between stone walls in a snowy mountain pass, with the road of the map running into it',
      keywords: ['IFC tunnel', 'IFC tunnel model', 'IfcTunnel', 'IFC 4.3 tunnel', 'BIM road tunnel', 'tunnel portal BIM', 'IFC viewer infrastructure', 'tunnel 3D map'],
      faqs: [
        { q: 'Does IFC have a tunnel class?', a: 'Not in IFC 4.3. The definition of IfcFacility names IfcTunnel as a type that may come in the future. Until then a tunnel is an IfcFacility with its type written as text, divided into parts.' },
        { q: 'Can I open an IFC of a tunnel in the browser?', a: 'Yes. Open the file in the viewer like any other IFC. It is read on your own device and is not uploaded. If it carries a map conversion, turn on the map and it goes to its place.' },
        { q: 'What happens to the tunnel that the map already has?', a: 'Where your model stands, the mapped road, its mouth and the ground over it give way, so you do not see two tunnels in one place. The map goes on where your model ends.' },
        { q: 'Can I take measurements against the terrain?', a: 'Not for design. The relief comes from public terrain tiles. It is good for seeing whether a portal is buried or in the air, not for earthworks or for setting out.' },
      ],
      intro: [
        'A tunnel is hard to judge on its own. In an empty grey space, a portal that is four metres too low looks as good as one that is right. What you need to see is where the hillside meets the headwall, how the road arrives and what lies above the lining.',
        'So we made one. A tunnel mouth with its open cut, its lining and an emergency lay-by, and a toll plaza further down the road, both in IFC 4.3 and both placed in a mountain pass in Andorra.',
      ],
      open: ['You can ', 'open the tunnel and the toll plaza in their mountain', ', drive in and turn the mountain round. Nothing to install and no account.'],
      takeaways: [
        'IFC 4.3 has classes for roads, bridges, railways and harbours, but none for tunnels.',
        'A tunnel can still be well organised today: one facility, three parts, and real classes for signs, fans, lights and kerbs.',
        'On the map you see at once whether the portal is buried, floating or turned.',
        'The terrain is for understanding, not for measuring.',
      ],
      modelH: 'How to organise a tunnel when there is no tunnel class',
      model1: ['The standard says it openly: a facility can be a building, a bridge, a railway, a road or a marine facility, ', 'or another type defined in the future, such as IfcTunnel', '. We used what exists. The tunnel is an IfcFacility whose type says TUNNEL, with three parts: the open cut, the mouth and the tube. Everything inside has the class it deserves.'],
      table: {
        headers: ['What you see', 'Its class in IFC 4.3', 'In our file'],
        rows: [
          'Lamps along the vault',
          'Signs, delineators and lane markers',
          'Traffic lights and lane signals',
          'Jet fans, with their thrust',
          'Retaining walls, headwall and lining',
          'Road surface, outside and in the tube',
          'Gully gratings along the kerb',
          'The tube and the lay-by, as spaces',
        ],
      },
      shots: [
        { alt: 'Aerial view of a snowy pass with an IFC tunnel mouth in the slope and the road of the map leading into it', caption: 'The open cut and the mouth in the slope. The road is the one on the map; the tunnel is our model, invented.' },
        { alt: 'Inside an IFC road tunnel, with lamps along the vault, fans and signs, looking towards daylight', caption: 'Inside the tube. Lamps, fans and signs are separate objects that you can click and count.' },
        { alt: 'IFC toll plaza with lanes, canopy and gantry on a mountain road seen from the air', caption: 'The toll plaza, a second IFC file, on the same road. An invented model: no toll is claimed here.' },
      ],
      placeH: 'From your file to its mountain in four steps',
      place1: 'This works with your own tunnel, whichever program wrote it. The file stays on your device.',
      steps: [
        { title: 'Write the map conversion', body: 'Export the IFC with its projection and its reference point. The viewer reads both. Without them you can still place the model by hand.' },
        { title: 'Turn on the map and the relief', body: 'The model goes to its coordinates and its level. If it is kilometres away, the point or the projection is wrong, and it is better to learn that now.' },
        { title: 'Go to the portal', body: 'Look at it from the road, at a driver’s height. Then from above: do the wing walls reach the slope, and does the ground close over the lining?' },
        { title: 'Go inside, then under the ground', body: 'Walk the tube and read the properties of a fan or a sign. The view under the ground shows how deep the lining lies.' },
      ],
      mapH: 'What changes around a tunnel when it stands on the map',
      map1: 'A tunnel model and a map disagree by nature: the map has its own road, its own mouth and a hillside that closes over everything. We taught the map to give way to the model:',
      mapList: [
        'The mapped road ends where the road of your model begins, at the same level.',
        'The ground opens over an open cut and stays closed over the bored part.',
        'The mouth that the map would draw is not drawn where yours stands.',
        'If the mapped tunnel is longer than your model, it goes on behind it.',
        'The lamps of the model light its lining, so the inside is not a black hole.',
      ],
      parts: {
        h: 'When the tunnel comes in several files',
        p: ['Nobody hands over a tunnel in one file. The walls come from one office, the road from another, and the lamps, the fans and the pipes from three more. So we made it that way too: ', 'open the tunnel in six IFC files', ', 340 metres of it, all on the same map conversion.'],
        list: [
          'The files fall into place together, because they share one map conversion.',
          'A button for each system: structure, road, electrical, ventilation, safety and water. One stays in colour, the rest fades.',
          'You travel along the road with the station on screen, read from the IfcAlignment of the road file. If no file has one, you see metres from the mouth instead.',
          'From outside, the mountain is cut open and the lining turns transparent, so you see the equipment in its place.',
        ],
        after: 'It works with your own files too. If everything in them is an IfcBuildingElementProxy, the viewer goes by the file name: a file called ventilation goes to ventilation.',
        shot: { alt: 'A road tunnel in IFC seen from outside in its cut-open mountain, with the cables, trays and lamps in orange and the lining transparent', caption: 'Only the electrical system: trays, cables, boxes and lamps, over the road of another file.' },
      },
      honest: { title: 'This is not the real tunnel', text: 'The line of the road, its two lanes and its clearance come from OpenStreetMap. The portal, the walls, the equipment and the toll plaza are invented, with usual sizes. Do not take a single measurement from them.' },
      limitsH: 'What it does not do',
      limits: [
        'It does not calculate anything: no ventilation, no lighting classes, no rock support.',
        'The relief has the resolution of public terrain tiles. A small ditch or a retaining wall will not be in it.',
        'Mapped tunnels rarely carry heights, so the depth we draw for them is an estimate.',
      ],
      more: ['If your model lands in the wrong place, read ', 'how to put an IFC on a 3D map', '.'],
      toolWhy: 'Open the IFC of your tunnel or your road and look at it in its terrain. Free, and the file is not uploaded.',
    },
    {
      title: 'One IFC per Shop: Fit-Out Models in Their Place Inside a Shopping Centre',
      seoTitle: 'Shopping Centre IFC: One File per Shop Unit',
      seoDescription: 'How to give each shop of a shopping centre its own IFC, made to the measure of its unit, and check them all together in the building and its city.',
      excerpt: 'A shopping centre is never one project. It is a building and a hundred fit-outs, each by another team. We made a gallery and twelve shops as separate IFC files that fit together, and put them in a mapped centre in Barcelona.',
      heroAlt: 'Gallery of a shopping centre with shops on two levels, each one a separate IFC file, under a glass roof',
      keywords: ['shopping centre IFC', 'retail BIM', 'shop fit-out IFC', 'tenant fit-out BIM', 'IFC federated model retail', 'shopping mall BIM model', 'shop unit IFC', 'IFC viewer retail'],
      faqs: [
        { q: 'Why not one IFC for the whole centre?', a: 'Because shops change every few years and the building does not. With one file per unit, a new tenant replaces one small file and nobody touches the rest.' },
        { q: 'How do the files end up in the right place?', a: 'They all share the same projection and the same reference point. Then each file can be opened alone, or all together, and every shop falls in its unit.' },
        { q: 'Can a tenant see only their own shop?', a: 'Yes. Open just that file, or hide the others in the model list. The map can stay on around it.' },
        { q: 'Are these real shops?', a: 'No. The gallery, the shops, their names and their figures are invented for this demo. Only the outline of the hall and the streets are from the map.' },
      ],
      intro: [
        'Ask for "the model of the shopping centre" and you will get the building: structure, galleries, plant on the roof. The part that changes all the time, the shops, comes from dozens of teams who never meet.',
        'The answer is an old one: small files with a clear edge. We made a demo gallery on two levels and twelve shops, each a file of its own, and stood them in the outline of a real centre in Barcelona.',
      ],
      open: ['You can ', 'open the gallery with its twelve shops', ', walk in from the street and switch any of them off. Nothing to install and no account.'],
      takeaways: [
        'One file for the building and one for each shop: replacing a tenant means replacing one file.',
        'The same reference point in every file saves moving anything by hand.',
        'The line where the shop ends and the centre begins has to be in the model, not in an email.',
        'Seen in its place, a shop shows what its plan hides: columns, views and the way in.',
      ],
      modelH: 'What goes in the file of a shop',
      model1: ['Each unit is measured from the building: its width, its depth, its clear height and the points where it connects. The shared position is written with ', 'a map conversion', ', the same in all the files. Inside, the supermarket is a good example of how much a shop has:'],
      table: {
        headers: ['In the supermarket', 'Its IFC class', 'How many'],
        rows: [
          'Shelves, tills and counters',
          'Lamps',
          'Sprinklers and extinguishers',
          'Fridges and other machines',
          'Signs',
          'Detectors',
          'Sales area, store room and the rest',
        ],
      },
      shots: [
        { alt: 'Shop fronts on two levels of a gallery in IFC, with walkways, rails and a glass roof', caption: 'The gallery is one file and each shop is another. Invented shops and names.' },
        { alt: 'Inside a supermarket modelled in IFC, with shelves, fridges, lamps and sprinklers', caption: 'Inside the supermarket. Each lamp and each sprinkler is an object with its class.' },
        { alt: 'Roof of a shopping centre on the 3D map with the glass roof of the gallery and its machines, among the streets of Barcelona', caption: 'The same gallery from the air. The outline and the streets are from OpenStreetMap; the inside is ours.' },
      ],
      placeH: 'How to set up a centre in four steps',
      place1: 'It works the same with three shops or with a hundred, and with files from different programs.',
      steps: [
        { title: 'Fix one reference point', body: 'The building team gives it to every tenant: projection, point, level and rotation. It is the only thing they all have to share.' },
        { title: 'Give each unit its box', body: 'Width, depth, clear height and connections, as a small IFC or as numbers in the brief. The shop is designed inside it.' },
        { title: 'Open everything together', body: 'Drop the building and the shops in the viewer at once. Each shop falls in its unit. What sticks out is the first thing to talk about.' },
        { title: 'Look for the clashes that cost money', body: 'Run the clash check between the shop and the building: ducts through beams, a door over a column, a ceiling below the sprinklers.' },
      ],
      mapH: 'Why look at a shop with its city around it',
      map1: 'A shop lives from who walks past. On the map you can see things that no fit-out drawing shows:',
      mapList: [
        'Which street and which stop people come from, and which door they use.',
        'What a sign looks like from the pavement, at the height of a person.',
        'Where a lorry can stop for deliveries.',
        'The rest of the centre, which stays closed as the map has it: only your gallery is opened.',
      ],
      honest: { title: 'The real centre is not like this inside', text: 'We took the outline of the hall and the streets from OpenStreetMap. The gallery, the twelve shops, their names, areas and electric loads are invented. They are there to show how the files fit, not to describe any business.' },
      limitsH: 'What it does not do',
      limits: [
        'It does not say whether a fit-out meets the fire rules. It helps you find the objects; the check is yours or your engineer’s.',
        'Heights of the mapped buildings are often estimated.',
        'Many shops with a lot of furniture weigh a lot. On a phone, open the gallery and one or two of them.',
      ],
      more: ['To place your own building first, read ', 'how to put an IFC on a 3D map', '.'],
      toolWhy: 'Open the building and the shops together and see whether they fit. Free, and the files are not uploaded.',
    },
    {
      title: 'Housing in IFC: Stairs, Corridors and the Garden Everyone Shares',
      seoTitle: 'Housing IFC: Stairs, Corridors, Shared Areas',
      seoDescription: 'Flats get all the attention and shared areas all the arguments. How to model stairs, lobbies, corridors and gardens in IFC, with three demos on the map.',
      excerpt: 'In a block of flats, what people argue about is what they share: the stair, the lobby, the lift, the bins, the pool. We made three housing models that take those places seriously, and stood them in Barcelona, Madrid and Tokyo.',
      heroAlt: 'IFC model of a Barcelona house cut open to show its stair, its flats and its light wells, standing between its neighbours',
      keywords: ['housing IFC', 'residential BIM model', 'IFC stairs', 'common areas BIM', 'apartment building IFC', 'homeowners association BIM', 'IFC residential building example', 'IfcStair'],
      faqs: [
        { q: 'Which IFC class does a stair have?', a: 'IfcStair is the whole stair and IfcStairFlight each run of steps. Landings are slabs. If your export turns the stair into one block without flights, you lose the number of steps and their size.' },
        { q: 'How do I mark what is shared and what is private?', a: 'With spaces. Give each flat, corridor, lobby and store its own IfcSpace, with a clear name and its use. Then you can list the areas of the community in one filter.' },
        { q: 'Can the residents open the model without a program?', a: 'Yes. A link opens it in the browser, on a computer or a phone, with no account. They can walk in and see the work that is being proposed.' },
        { q: 'Are these real buildings?', a: 'No. The three buildings are ours, invented with the usual measures of each city. The plots and the streets around them are from the map.' },
      ],
      intro: [
        'A housing model usually has beautiful kitchens and a stair that is a grey box. Then the community meets to talk about the lift, the ramp, the letterboxes and the pool, and none of that is in the model.',
        'We did it the other way round. Three buildings where the shared part is finished: a Barcelona house with its stair and light wells, a block round a garden in Madrid and a block with open galleries in Tokyo.',
      ],
      open: ['Start with ', 'the Barcelona house, cut open through its stair', '. Nothing to install and no account.'],
      takeaways: [
        'Model the shared places with the same care as the flats: they are what gets decided at a meeting.',
        'A space for each shared area turns a model into a list of areas and costs.',
        'How a building shares its stair says where it is: a light well, a garden or an open gallery.',
        'Between its neighbours you see the party walls, the sun and the views that a lone model hides.',
      ],
      modelH: 'What the shared parts of a building are made of',
      model1: ['The three files have the objects that a caretaker would name on a walk round the building. Their position is written with ', 'a map conversion', ', so each one stands on its plot. This is what is in them:'],
      table: {
        headers: ['Shared part', 'IFC class', 'Barcelona', 'Madrid', 'Tokyo'],
        rows: [
          'Runs of steps',
          'Rails and handrails',
          'Lifts',
          'Lamps',
          'Extinguishers and hoses',
          'Rooms, flats and shared spaces',
          'Meters by the door',
        ],
      },
      shots: [
        { alt: 'Barcelona house in IFC cut open: stair and lift in the middle, flats on both sides, shops at street level', caption: 'The section shows what everybody shares: the stair, the lift and the light wells. An invented building.' },
        { alt: 'Shared garden with a pool, paths, trees and benches between blocks of flats in Madrid, in IFC', caption: 'Madrid: the garden is an IFC file of its own, with its pool, its paths and its trees.' },
        { alt: 'Open galleries of a block of flats in Tokyo with doors, meters, rails and stairs in IFC', caption: 'Tokyo: the corridor is outdoors, with a door and a meter for each home.' },
      ],
      placeH: 'Prepare a model for a residents’ meeting',
      place1: 'Nobody at that meeting wants to learn a program. These four steps are enough.',
      steps: [
        { title: 'Put the building on its plot', body: 'People recognise their street before their section. Turn on the map and start from there.' },
        { title: 'Cut where it matters', body: 'Open the section plane through the stair. Lobby, landings and lift can be seen at a glance.' },
        { title: 'Save the views', body: 'One for the entrance, one for the work proposed, one from a flat. The scene opens with them in order.' },
        { title: 'Send a link', body: 'It opens in the browser of each resident. They can turn the building round on their phone during the meeting.' },
      ],
      mapH: 'What you only see between the neighbours',
      map1: 'A building in a block has two or three faces that matter and the rest are walls. On the map:',
      mapList: [
        'The party walls touch the houses next door, and you see how much sticks out above them.',
        'The sun of a day and an hour falls on the real courtyard, with the shade of the houses in front.',
        'The front door is on its pavement, with its step or its ramp.',
        'The mapped house on that plot gives way to yours, and its neighbours stay.',
      ],
      honest: { title: 'Three invented buildings', text: 'They have the usual measures of their city, but they do not exist and no neighbour lives there. The outlines and the streets are from OpenStreetMap, and many of the heights around them are estimates.' },
      limitsH: 'What it does not do',
      limits: [
        'It does not check accessibility or fire rules. It lets you measure a landing; the rule has to come from you.',
        'The shade is a guide: it depends on the estimated heights of the houses around.',
        'With all their furniture the three models weigh between 3 and 6 MB. An export from your program may weigh much more.',
      ],
      more: ['To put your own building on its plot, read ', 'how to put an IFC on a 3D map', '.'],
      toolWhy: 'Open the IFC of your building and walk up its stair. Free, and the file is not uploaded.',
    },
  ],
}

/** Class and number of objects of each row, read from the files. */
const COUNTS: ReadonlyArray<ReadonlyArray<ReadonlyArray<string>>> = [
  [
    ['IfcLightFixture', '104'],
    ['IfcSign', '76'],
    ['IfcSignal', '10'],
    ['IfcFan', '6'],
    ['IfcWall', '26'],
    ['IfcPavement', '4'],
    ['IfcWasteTerminal', '10'],
    ['IfcSpace', '2'],
  ],
  [
    ['IfcFurniture', '70'],
    ['IfcLightFixture', '54'],
    ['IfcFireSuppressionTerminal', '36'],
    ['IfcElectricAppliance', '22'],
    ['IfcSign', '8'],
    ['IfcSensor', '6'],
    ['IfcSpace', '3'],
  ],
  [
    ['IfcStairFlight', '16', '28', '44'],
    ['IfcRailing', '58', '145', '238'],
    ['IfcTransportElement', '2', '4', '2'],
    ['IfcLightFixture', '36', '201', '123'],
    ['IfcFireSuppressionTerminal', '4', '32', '44'],
    ['IfcSpace', '37', '113', '132'],
    ['IfcFlowMeter', '—', '—', '119'],
  ],
]

const HERO: ReadonlyArray<string> = ['real-place-tunnel', 'real-place-shops', 'real-place-housing']
const CREDIT = 'IFC Viewer Online · © OpenStreetMap contributors (ODbL)'

export function buildRealPlacePosts(t: RealPlacesText): BlogPost[] {
  const link = (l: Linked, to: string): RichText => [l[0], { text: l[1], to }, l[2]]
  const scene = (name: string): string => `https://www.ifcvieweronline.eu/?scene=/scenes/${name}.scene.json`
  return t.posts.map((w, i): BlogPost => {
    const slug = REAL_PLACE_SLUGS[i], img = `blog/images/${HERO[i]}`
    const shot = (n: number, s: Shot = w.shots[n]): BlogPost['content'][number] => ({
      type: 'image', src: `${img}-${n + 1}.jpg`, width: 1600, height: 900,
      srcSet: [{ src: `${img}-${n + 1}-800.jpg`, width: 800 }, { src: `${img}-${n + 1}.jpg`, width: 1600 }],
      sizes: '(max-width: 860px) 100vw, 820px', alt: s.alt, caption: s.caption, credit: CREDIT,
    })
    return {
      slug, ...(t.lang ? { lang: t.lang, translationKey: slug } : {}),
      date: DATE, dateModified: DATE, author: 'IFC Viewer Team',
      category: t.category, categorySlug: 'digital-twins',
      title: w.title, seoTitle: w.seoTitle, seoDescription: w.seoDescription, excerpt: w.excerpt, readTimeMin: 5,
      heroImage: `${img}-1600x900.jpg`, heroAlt: w.heroAlt, heroCredit: CREDIT,
      heroImageVariants: [[1600, 900], [1200, 900], [1200, 1200]].map(([width, height]) => ({ src: `${img}-${width}x${height}.jpg`, width, height })),
      keywords: w.keywords, faqs: w.faqs,
      references: [
        i === 0
          ? { id: 'ifc', title: 'IfcFacility', source: 'buildingSMART, IFC 4.3', url: `${DOCS}IfcFacility.html`, note: t.refNotes[0] }
          : { id: 'ifc', title: 'IfcMapConversion', source: 'buildingSMART, IFC 4.3', url: `${DOCS}IfcMapConversion.html`, note: t.refNotes[1] },
        { id: 'osm', title: 'OpenStreetMap', source: 'OpenStreetMap', url: 'https://www.openstreetmap.org/copyright', note: t.refNotes[2] },
      ],
      content: [
        { type: 'p', text: w.intro[0] },
        { type: 'p', text: w.intro[1] },
        { type: 'p', text: [w.open[0], { text: w.open[1], href: scene(SCENES[i]) }, w.open[2]] },
        ...(i === 2 ? [{ type: 'p' as const, text: [t.otherHomes[0], { text: t.otherHomes[1], href: scene(OTHER_SCENES[0]) }, t.otherHomes[2], { text: t.otherHomes[3], href: scene(OTHER_SCENES[1]) }, t.otherHomes[4]] as RichText }] : []),
        { type: 'takeaways', items: w.takeaways },
        shot(0),
        { type: 'h2', text: w.modelH },
        { type: 'p', text: [w.model1[0], { text: w.model1[1], cite: 'ifc' }, w.model1[2]] },
        { type: 'table', headers: w.table.headers, rows: w.table.rows.map((r, k) => [r, ...COUNTS[i][k]]) },
        shot(1),
        { type: 'h2', text: w.placeH },
        { type: 'p', text: w.place1 },
        { type: 'steps', items: w.steps },
        { type: 'h2', text: w.mapH },
        { type: 'p', text: w.map1 },
        { type: 'ul', items: w.mapList },
        shot(2),
        ...(w.parts ? [
          { type: 'h2' as const, text: w.parts.h },
          { type: 'p' as const, text: [w.parts.p[0], { text: w.parts.p[1], href: scene(PARTS_SCENE) }, w.parts.p[2]] as RichText },
          shot(3, w.parts.shot),
          { type: 'ul' as const, items: w.parts.list },
          { type: 'p' as const, text: w.parts.after },
        ] : []),
        { type: 'callout', variant: 'warning', title: w.honest.title, text: w.honest.text },
        { type: 'h2', text: w.limitsH },
        { type: 'ul', items: w.limits },
        { type: 'p', text: link(w.more, t.lang === 'es' ? 'ver-ifc-mapa-3d-online' : 'view-ifc-on-3d-map-online') },
        ...REAL_PLACE_SLUGS.filter((s) => s !== slug).map((to) => ({ type: 'related' as const, to })),
        ...(NEWER[slug] ?? []).map((to) => ({ type: 'related' as const, to })),
        { type: 'tool', id: 'viewer', why: w.toolWhy },
      ],
    }
  })
}

export const REAL_PLACE_POSTS_EN: BlogPost[] = buildRealPlacePosts(EN)
