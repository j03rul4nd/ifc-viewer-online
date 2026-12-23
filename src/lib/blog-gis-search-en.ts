import type { BlogPost, ContentBlock, RichText } from './blog-posts'

// Three posts written on 2026-12-16 with the GIS formats, the official map
// providers and the search box of the free viewer.
//
// One query, one page (existing posts keep their own query):
//   "open GeoPackage / Shapefile / CityJSON with IFC"  → geopackage-shapefile-cityjson-with-ifc
//     (scenes built from Files, WFS and terrain stay with bim-gis-scene-ifc-wfs-geojson)
//   "official aerial photo / WMS basemap for BIM"      → official-aerial-maps-wms-ifc-model
//     (one model on the map stays with view-ifc-on-3d-map-online)
//   "find a tool in a BIM viewer / ask in plain words" → search-bim-viewer-plain-language
//     (installing the MCP server stays with its own posts)
//
// Honesty rules, from the code:
//   - Everything here is in the free viewer, runs in the browser and needs no account.
//   - One layer draws at most 50,000 features (formats/types.ts MAX_FEATURES).
//   - The search is a local index with word rules, not a language model.
//   - The Spanish Cadastre is not offered: its terms do not allow tiled use.
//
// Structure here, words in a table; the nine translations are in
// blog-i18n/gis-search-<lang>.ts.

const SITE = 'https://www.ifcvieweronline.eu'
const DATE = '2026-12-16'
const SLUG_FORMATS = 'geopackage-shapefile-cityjson-with-ifc'
const SLUG_MAPS = 'official-aerial-maps-wms-ifc-model'
const SLUG_SEARCH = 'search-bim-viewer-plain-language'
const DEMO = `${SITE}/?scene=${encodeURIComponent('/scenes/aachen-campus.scene.json')}`

/** Text with one link in it: before, link text, after. */
type Linked = [string, string, string]
type Table = { headers: string[]; rows: string[][]; caption: string }
type Shot = { alt: string; caption: string }
type Clip = { title: string; description: string; caption: string }
type Head = {
  title: string
  seoTitle: string
  seoDescription: string
  excerpt: string
  heroAlt: string
  keywords: string[]
  faqs: Array<{ q: string; a: string }>
}
type Steps = Array<{ title: string; body: string }>

/** Every word of the three posts, in one language. */
export type GisSearchText = {
  lang?: string
  category: string
  formats: Head & {
    intro1: string
    intro2: string
    takeaways: string[]
    tableH: string
    table: Table
    dimH: string
    dim1: string
    dim2: string
    stepsH: string
    steps: Steps
    shot: Shot
    clip: Clip
    demoH: string
    demo1: Linked
    demo2: string
    limitsH: string
    limits: string[]
    related: Linked
  }
  maps: Head & {
    intro1: string
    intro2: string
    takeaways: string[]
    tableH: string
    table: Table
    chooseH: string
    choose: string[]
    shot: Shot
    ownH: string
    own1: string
    steps: Steps
    licenceH: string
    licence1: string
    licence2: string
    related: Linked
    cta: Linked
  }
  search: Head & {
    intro1: string
    intro2: string
    takeaways: string[]
    askH: string
    table: Table
    shot: Shot
    clip: Clip
    fixH: string
    fix1: string
    fix2: string
    howH: string
    how1: string
    how2: string
    claudeH: string
    claude1: Linked
    claudeList: string[]
    limitsH: string
    limits: string[]
    cta: Linked
  }
}

const viewerHref = (lang: string) => `${SITE}${lang === 'en' ? '' : `/${lang}`}/`
const link = (l: Linked, href: string): RichText => [l[0], { text: l[1], href }, l[2]]
const post = (l: Linked, to: string): RichText => [l[0], { text: l[1], to }, l[2]]
const shot = (name: string, s: Shot): ContentBlock => ({
  type: 'image', src: `blog/images/${name}.jpg`, alt: s.alt, caption: s.caption, width: 1600, height: 900, credit: 'IFC Viewer Online',
})
/** A screen captured once per language (blog-localized-shots.ts). */
const screen = (name: string, s: Shot): ContentBlock => ({
  type: 'image', src: `blog/images/${name}.jpg`, alt: s.alt, caption: s.caption, width: 1600, height: 900, credit: 'IFC Viewer Online',
  srcSet: [{ src: `blog/images/${name}-800.webp`, width: 800 }, { src: `blog/images/${name}.webp`, width: 1600 }],
  localized: true, sizes: '(max-width: 860px) 100vw, 820px',
})
/** A silent launch clip with its own cut in every language. */
const clip = (id: string, c: Clip): ContentBlock => ({
  type: 'video', src: `media/launch/en/${id}.mp4`, poster: `media/launch/en/${id}.jpg`, title: c.title, description: c.description, caption: c.caption,
  width: 1920, height: 1080, localized: ['es', 'ca', 'de', 'fr', 'it', 'pt', 'ja', 'zh', 'th'], preload: 'none',
})
const table = (t: Table): ContentBlock => ({ type: 'table', headers: t.headers, rows: t.rows, caption: t.caption })

const IMG_FORMATS = 'ifc-geopackage-geojson-official-aerial-map'
const IMG_MAPS = 'ifc-viewer-official-map-providers'
const IMG_SEARCH = 'ifc-viewer-smart-search-hide-windows'

/** The three posts in the language of `t`. */
export function buildGisSearchPosts(t: GisSearchText): BlogPost[] {
  const lang = t.lang ?? 'en'
  const base = (slug: string, h: Head, readTimeMin: number, hero: string) => ({
    slug, title: h.title, seoTitle: h.seoTitle, seoDescription: h.seoDescription, excerpt: h.excerpt,
    date: DATE, dateModified: DATE, author: 'IFC Viewer Online',
    category: t.category, categorySlug: 'tools', readTimeMin,
    heroImage: `blog/images/${hero}.jpg`, heroAlt: h.heroAlt, heroCredit: 'IFC Viewer Online',
    keywords: h.keywords, faqs: h.faqs,
    ...(t.lang ? { lang: t.lang, translationKey: slug } : {}),
  })
  const f = t.formats
  const m = t.maps
  const s = t.search
  return [
    {
      ...base(SLUG_FORMATS, f, 6, IMG_FORMATS),
      content: [
        { type: 'p', text: f.intro1 },
        { type: 'p', text: f.intro2 },
        { type: 'takeaways', items: f.takeaways },
        clip('gis-map', f.clip),
        { type: 'h2', text: f.tableH },
        table(f.table),
        { type: 'h2', text: f.dimH },
        { type: 'p', text: f.dim1 },
        { type: 'p', text: f.dim2 },
        { type: 'h2', text: f.stepsH },
        { type: 'steps', items: f.steps },
        shot(IMG_FORMATS, f.shot),
        { type: 'h2', text: f.demoH },
        { type: 'p', text: link(f.demo1, DEMO) },
        { type: 'p', text: f.demo2 },
        { type: 'h2', text: f.limitsH },
        { type: 'ul', items: f.limits },
        { type: 'p', text: post(f.related, SLUG_MAPS) },
        { type: 'related', to: 'bim-gis-scene-ifc-wfs-geojson' },
      ],
    },
    {
      ...base(SLUG_MAPS, m, 5, IMG_MAPS),
      content: [
        { type: 'p', text: m.intro1 },
        { type: 'p', text: m.intro2 },
        { type: 'takeaways', items: m.takeaways },
        { type: 'h2', text: m.tableH },
        table(m.table),
        { type: 'h2', text: m.chooseH },
        { type: 'ul', items: m.choose },
        screen(IMG_MAPS, m.shot),
        { type: 'h2', text: m.ownH },
        { type: 'p', text: m.own1 },
        { type: 'steps', items: m.steps },
        { type: 'h2', text: m.licenceH },
        { type: 'p', text: m.licence1 },
        { type: 'p', text: m.licence2 },
        { type: 'p', text: post(m.related, SLUG_FORMATS) },
        { type: 'p', text: link(m.cta, viewerHref(lang)) },
      ],
    },
    {
      ...base(SLUG_SEARCH, s, 5, IMG_SEARCH),
      content: [
        { type: 'p', text: s.intro1 },
        { type: 'p', text: s.intro2 },
        { type: 'takeaways', items: s.takeaways },
        clip('gis-find', s.clip),
        { type: 'h2', text: s.askH },
        table(s.table),
        screen(IMG_SEARCH, s.shot),
        { type: 'h2', text: s.fixH },
        { type: 'p', text: s.fix1 },
        { type: 'p', text: s.fix2 },
        { type: 'h2', text: s.howH },
        { type: 'p', text: s.how1 },
        { type: 'p', text: s.how2 },
        { type: 'h2', text: s.claudeH },
        { type: 'p', text: link(s.claude1, 'https://www.npmjs.com/package/ifc-viewer-mcp') },
        { type: 'ul', items: s.claudeList },
        { type: 'h2', text: s.limitsH },
        { type: 'ul', items: s.limits },
        { type: 'p', text: link(s.cta, viewerHref(lang)) },
      ],
    },
  ]
}

export const GIS_SEARCH_TEXT_EN: GisSearchText = {
  category: 'Tools & comparisons',
  formats: {
    title: 'Open GeoPackage, Shapefile and CityJSON next to your IFC models',
    seoTitle: 'Open GeoPackage, Shapefile and CityJSON with IFC',
    seoDescription: 'Drop a GeoPackage, Shapefile, GeoJSON, CityJSON or CityGML file on the map with one or several IFC models. 2D zones and 3D buildings, free, in the browser.',
    excerpt: 'The council sends a Shapefile, the surveyor a GeoPackage and the city publishes its buildings as CityGML. You can now drop all of them on the same map as your IFC models, in the browser and without converting anything first.',
    heroAlt: 'Three IFC office buildings among grey 3D city buildings, with land use and trees drawn over an aerial photo',
    keywords: ['open GeoPackage with IFC', 'Shapefile IFC viewer', 'CityJSON viewer with IFC', 'CityGML and IFC online', 'GeoJSON polygons on 3D map', 'BIM GIS viewer free', 'multiple IFC on map'],
    faqs: [
      { q: 'Are my files uploaded?', a: 'No. The file is read in your browser, on your computer. The map tiles do come from public servers, and the viewer asks before it loads them.' },
      { q: 'Do I need to know the coordinate system?', a: 'Usually not. GeoPackage, CityJSON and CityGML carry it inside, and a Shapefile brings it in its .prj file. If it is missing and the coordinates are not latitude and longitude, the viewer asks you.' },
      { q: 'Does a Shapefile need all its parts?', a: 'The .shp is enough to draw the shapes. Add the .dbf to get the attributes and the .prj to get the coordinate system. A .zip with all of them works too.' },
      { q: 'Is it free?', a: 'Yes. Opening these files on the map in the viewer is free and needs no account.' },
    ],
    intro1: 'GIS data rarely arrives in the format you were hoping for. The planning department exports a Shapefile. The surveyor hands over a GeoPackage with six layers inside. The city publishes its 3D buildings as CityGML. And somebody has drawn the plot boundary in a web map and sends you a GeoJSON.',
    intro2: 'Until now the usual answer was to open a GIS program, convert everything and come back. The viewer now reads those files directly and puts them on the same map as your IFC models, one or several, each at its own georeference.',
    takeaways: [
      'GeoPackage, Shapefile, GeoJSON, CityJSON, CityGML, KML, KMZ and GPX open by dropping them on the page.',
      'Flat zones and 3D buildings can share one map, with several IFC models.',
      'A GeoPackage with many layers lets you choose which ones to bring in.',
      'Everything is read in the browser. The files are not uploaded.',
    ],
    tableH: 'What each format brings',
    table: {
      headers: ['Format', 'Typical content', 'Good to know'],
      rows: [
        ['GeoPackage (.gpkg)', 'Several layers in one file: plots, land use, buildings', 'You pick the layers. 2D and 3D geometry are both read.'],
        ['Shapefile (.shp, .zip)', 'One layer with its table', 'Keep the .dbf and .prj beside it, or zip them together.'],
        ['GeoJSON', 'Points, lines and polygons from web maps', 'Latitude and longitude, or another system if the file says which.'],
        ['CityJSON, CityGML', 'City buildings in 3D, with roofs and walls', 'Drawn as solids at their real height.'],
        ['KML, KMZ, GPX', 'Google Earth drawings and GPS tracks', 'Handy for site visits and routes.'],
      ],
      caption: 'Vector formats the viewer reads directly. Each one becomes a layer you can colour, hide and query.',
    },
    dimH: '2D areas and 3D buildings on the same map',
    dim1: 'A land use plan is flat: it lies on the ground and you read it by colour. A LoD2 city model is not: every roof and wall has its own height. The viewer looks at the geometry of each layer and draws it accordingly, so a zone follows the terrain and a building stands up.',
    dim2: 'A flat layer can also stand up. If your polygons have a height field in metres, the viewer uses it and the footprints become volumes; if not, you can give the layer one height. That is often enough to check what a new building does to its surroundings.',
    stepsH: 'From files to a map in four steps',
    steps: [
      { title: 'Open your IFC models', body: 'Drop one or several. Each one lands where its own georeference says.' },
      { title: 'Turn on the map', body: 'The Map button shows the terrain and the surroundings. The viewer asks before it contacts any map server.' },
      { title: 'Drop the GIS files', body: 'Drop them on the page, or use Add data. With a GeoPackage, tick the layers you want.' },
      { title: 'Colour by what matters', body: 'Open Data layers and choose a field, such as land use. The colours and the legend come from your own data.' },
    ],
    clip: {
      title: 'An IFC model, GIS layers and an official aerial photo on one map',
      description: 'A four-storey office IFC stands alone. Land use arrives under it, then the city in 3D, then the trees. The official aerial photo replaces the flat colours, and two more IFC models land in their own place.',
      caption: 'Twenty-six seconds, no sound. Building, city, trees and photo are open data from Aachen; the picture is an animation, not a screen recording.',
    },
    shot: {
      alt: 'The viewer with three IFC models in the tree and, on the map, grey city buildings, coloured land use and green trees over an aerial photo',
      caption: 'Three IFC models, two GeoPackage layers and two GeoJSON files on the official aerial photo. Data: Geobasis NRW and Stadt Aachen.',
    },
    demoH: 'Try it with a real city',
    demo1: ['We prepared an example in Aachen, Germany: three IFC offices among 362 real buildings, with land use, street trees and the city districts. ', 'Open the Aachen example', ' and switch the layers on and off.'],
    demo2: 'The office models come from RWTH Aachen University and are typical buildings, not existing ones. The city around them is open data from the state and the city.',
    limitsH: 'What it does not do',
    limits: [
      'It draws up to 50,000 features per layer and tells you how many it left out. For a whole region, cut the file first.',
      'The map needs a georeferenced model, or one you have placed by hand, to know where to open.',
      'Raster tiles inside a GeoPackage are not drawn, only its vector layers.',
      'It is a viewer. To edit geometry or run spatial analysis you still want a GIS program.',
    ],
    related: ['Once the layers are in place, the background makes the difference. See ', 'which official aerial photos and maps you can put under your model', '.'],
  },
  maps: {
    title: 'Official aerial photos and maps under your IFC model',
    seoTitle: 'Official aerial photos and WMS under an IFC model',
    seoDescription: 'Put the official aerial photo or topographic map of Spain, France, Germany, Switzerland and more under your IFC model, or add your own WMS. Free, in-browser.',
    excerpt: 'A world satellite map is fine for finding the city. To see the kerb, the trees and the neighbour’s roof you want the aerial photo of the country’s own mapping agency. The viewer now offers them by place, and takes your own WMS too.',
    heroAlt: 'The map panel of the viewer with a list of official maps beside an IFC scene on an aerial photo',
    keywords: ['official orthophoto IFC', 'WMS basemap BIM viewer', 'PNOA IFC model', 'IGN orthophoto BIM', 'swisstopo IFC', 'aerial photo under BIM model', 'custom WMTS BIM'],
    faqs: [
      { q: 'Do I need an API key?', a: 'Not for the maps in the list. If your own service needs a key, it goes in the address you type and stays in your browser.' },
      { q: 'Why do I see different maps in different projects?', a: 'The viewer shows first the official maps that cover the place where your model stands. The full list is one click away.' },
      { q: 'Can I use a WMS from my city?', a: 'Yes, if the server allows requests from other websites (CORS). Choose Custom and paste the address.' },
      { q: 'Does the map server see my model?', a: 'No. It receives the tiles you ask for, which reveal the approximate place and your IP address. The model stays in the browser.' },
    ],
    intro1: 'You open a model on the map, zoom in to check the access, and the photo under it turns to soup. World satellite maps cover everything, and that is also their limit: in many places the detail stops well before the scale of a building.',
    intro2: 'Many countries fly their territory on a regular basis and publish the result as open data. Those photos are usually sharper, and their licence says clearly what you may do. The viewer now lists them for the place where your model stands.',
    takeaways: [
      'Official aerial photos and maps for nine countries, with no key and no account.',
      'The list starts with the maps that cover your site.',
      'Your own WMS, WMTS, XYZ or ArcGIS address works too.',
      'The credit each licence asks for is always shown on the map.',
    ],
    tableH: 'Which official maps are included',
    table: {
      headers: ['Place', 'Agency', 'What you get'],
      rows: [
        ['Spain', 'IGN (PNOA)', 'Aerial photo and topographic map'],
        ['Catalonia', 'ICGC', 'Aerial photo and topographic map'],
        ['France', 'IGN', 'Aerial photo and Plan IGN'],
        ['Switzerland', 'swisstopo', 'Aerial photo and national map'],
        ['Germany', 'basemap.de, Geobasis NRW', 'National map; aerial photo in North Rhine-Westphalia'],
        ['Netherlands', 'PDOK', 'Aerial photo and topographic map'],
        ['Austria', 'basemap.at', 'Aerial photo and map'],
        ['Norway', 'Kartverket', 'Topographic map'],
        ['United States', 'USGS', 'Aerial photo and topographic map'],
        ['Japan', 'GSI', 'Aerial photo and map'],
      ],
      caption: 'Maps offered by the viewer in December 2026. OpenStreetMap and worldwide satellite imagery are available everywhere.',
    },
    chooseH: 'Photo or map: which one helps',
    choose: [
      'Take the aerial photo to check accesses, trees, roofs and whatever has been built since the survey.',
      'Take the topographic map to explain the place: names, levels, roads and boundaries read better.',
      'Take a plain background when the data is the message. Coloured zones compete with a busy photo.',
    ],
    shot: {
      alt: 'The map panel open on the Basemap tab, with buttons for official maps such as ICGC, PNOA and IGN',
      caption: 'The Map panel in advanced mode. The official maps near the model come first; All countries opens the rest.',
    },
    ownH: 'Add a map of your own',
    own1: 'Your city or your client may have something better: a drone flight, a 5 cm photo, a planning map. If it is published as a map service, it takes a minute to add.',
    steps: [
      { title: 'Open Map and choose Custom', body: 'In the advanced view of the Map panel, under Basemap.' },
      { title: 'Paste the address', body: 'A WMS address, a WMTS or XYZ template, or an ArcGIS MapServer. The viewer recognises which one it is.' },
      { title: 'Write the credit', body: 'The text the licence asks for. It will be shown on the map.' },
      { title: 'Save it', body: 'The source stays in your browser, ready for the next project.' },
    ],
    licenceH: 'About the licences',
    licence1: 'Free to look at does not always mean free to publish. Most of these agencies ask for a credit, and the viewer shows it in the corner of the map. Keep it when you take a screenshot for a report.',
    licence2: 'Some public services have stricter terms. The Spanish Cadastre, for instance, does not allow its WMS to be requested in tiles, so it is not in the list.',
    related: ['With the background settled, add your zones and city buildings: ', 'open GeoPackage, Shapefile and CityJSON with your IFC', '.'],
    cta: ['Open a georeferenced model in ', 'the free viewer', ', press Map and see what your country offers.'],
  },
  search: {
    title: 'Ask your BIM viewer in plain words',
    seoTitle: 'Ask your BIM viewer in plain words',
    seoDescription: 'Press Ctrl+K and type what you want: hide the doors on level 2, sun at 18:00, fix duplicate names. A search box for tools, elements and fixes in your IFC.',
    excerpt: 'A BIM viewer has dozens of tools and you need one of them. Press Ctrl+K, type what you want to do in your own words, and the viewer finds the tool, the element or the fix. It works in ten languages and nothing you type leaves your computer.',
    heroAlt: 'The search box of the viewer with the words hide the windows and the result Hide: Windows, 36 elements',
    keywords: ['search IFC elements', 'BIM viewer command palette', 'find tool in IFC viewer', 'natural language BIM', 'hide IFC elements by storey', 'fix IFC errors online', 'Claude MCP IFC'],
    faqs: [
      { q: 'Is it an AI chat?', a: 'No. It is a search with rules that understand common words, spelling mistakes and simple sentences. It answers at once and sends nothing.' },
      { q: 'Which languages does it understand?', a: 'The ten languages of the viewer: English, Spanish, Catalan, German, French, Italian, Portuguese, Japanese, Chinese and Thai.' },
      { q: 'Can it change my model by mistake?', a: 'It opens the fix and shows what will change. You confirm it, and you can undo it.' },
      { q: 'Does it work on a phone?', a: 'Yes. Tap the magnifying glass instead of pressing Ctrl+K.' },
    ],
    intro1: 'Somebody asks to see the second floor without its doors. You know the viewer can do it. You do not know if it is under View, under Tools or in the tree on the left. Two minutes later you are still opening menus, with the client watching.',
    intro2: 'That is what the new search box is for. Press Ctrl+K, or Cmd+K on a Mac, write what you want and press Enter. It knows the tools of the viewer and also the model you have open.',
    takeaways: [
      'One box for tools, elements of the model, issues and settings.',
      'Full sentences work: hide the doors on level 2.',
      'It can start a fix and take you to the preview.',
      'Spelling mistakes are fine, and nothing you type is sent.',
    ],
    askH: 'Things you can type',
    table: {
      headers: ['You type', 'You get'],
      rows: [
        ['hide the doors on level 2', 'Those doors hidden, with the count before you press Enter'],
        ['show only walls', 'Everything else hidden'],
        ['sun at 18:00 on 21 June', 'The shadows of that moment at the real location'],
        ['cut the building to see inside', 'The section tool'],
        ['duplicate names', 'The elements with repeated names, ready to rename together'],
        ['the model is in the sea', 'The dialog that checks position and units'],
        ['a GlobalId', 'That element, selected and framed'],
        ['a web map address', 'That address as a background map'],
      ],
      caption: 'The same sentences work in the ten languages of the viewer.',
    },
    shot: {
      alt: 'Search box with hide the windows typed. The first result says Hide: Windows, 36 elements',
      caption: 'The result says how many elements it will touch before you press Enter. Model: TU Wien apartment building, CC BY 4.0.',
    },
    clip: {
      title: 'Hide the windows of an IFC model by asking for it',
      description: 'A four-storey office IFC. Someone types “hide the windows” in the search box, the viewer answers “Hide: Windows, 167 elements”, and on Enter every window leaves the façade and the rooms behind it show.',
      caption: 'Fifteen seconds, no sound. The building is a real IFC and 167 is its real number of windows; the picture is an animation, not a screen recording.',
    },
    fixH: 'From the problem to the fix',
    fix1: 'The people who most need to repair a model are often the ones who do not know what the repair is called. They know what they see: the building is in the wrong place, it is a thousand times too big, half the names say the same.',
    fix2: 'Write that. The search takes you to the tool that repairs it, with the affected elements already chosen and a preview of the result. The change is only applied when you confirm it, and it can be undone.',
    howH: 'How it works, and why nothing is sent',
    how1: 'The search is an index inside the page: the tools of the viewer, with the words people use for them, and the elements, storeys and issues of your model. It allows for typos and ignores the small words of a sentence.',
    how2: 'It is not a language model, and that has two advantages. It answers as you type, and neither your question nor the names in your model go anywhere.',
    claudeH: 'The same from Claude',
    claude1: ['If you work with Claude or another assistant that speaks MCP, our free package ', 'ifc-viewer-mcp', ' now shares the same catalogue. Version 1.2 adds four tools:'],
    claudeList: [
      'find_feature answers how to do something in the viewer, and can give you a link that opens your model with the search ready.',
      'read_gis_file says what is inside a GeoPackage, Shapefile, GeoJSON or city model.',
      'list_basemaps tells which official maps cover a place.',
      'open_gis_scene builds a link with several models and layers on one map.',
    ],
    limitsH: 'What it does not do',
    limits: [
      'It does not hold a conversation or explain a regulation.',
      'It understands one request at a time, not a chain of them.',
      'It does not guess at quantities or prices: for those there are the quantities and steel tools, and it will take you there.',
    ],
    cta: ['Open a model in ', 'the free viewer', ', press Ctrl+K and type what you were about to look for in the menus.'],
  },
}

export const GIS_SEARCH_POSTS_EN: BlogPost[] = buildGisSearchPosts(GIS_SEARCH_TEXT_EN)
