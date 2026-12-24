import type { TerrainCopy } from './types'

export const en: TerrainCopy = {
  title: 'IFC on 3D Terrain — Your Model in a Living Landscape',
  desc: 'Open an IFC in the browser and place it on real 3D terrain: meadows in flower, trees, rock on steep faces and haze on far ridges. Free, nothing uploaded.',
  nav: 'IFC on 3D terrain',
  kicker: 'Map · Presentation look',
  h1: ['Your IFC model on real 3D terrain', 'in a living mountain landscape, right in the browser'],
  lead: 'Drop an IFC file and the viewer sets it on the real relief of its site, with the village from OpenStreetMap around it. Switch the map to Presentation and the hillside comes alive: trees, flowering undergrowth, wildflower meadows, rock where the slope is steep and blue haze on the far ridges. Free, and your file is not uploaded unless you choose to.',
  cta: 'Open the live scene',
  cta2: 'Open the free IFC viewer',
  hero: {
    alt: 'KIT FZK-Haus IFC house on a flowering mountain meadow above Vielha, Pyrenees, on 3D terrain, with the village and the valley haze behind, in IFC Viewer Online',
    cap: 'FZK-Haus (KIT) on a slope above Vielha, in the Pyrenees: IGN elevation, OpenStreetMap village, Presentation look.',
  },
  compare: {
    label: 'Simple or Presentation',
    h2: 'The same valley, two looks',
    sub: 'Drag the handle. Simple keeps the map light and quick for work; Presentation draws the landscape for the picture you send to a client.',
    before: 'Simple',
    after: 'Presentation',
    range: 'Move the divider between the Simple and the Presentation look',
    alt: [
      'Valley of Vielha on 3D terrain in the Simple look: plain round trees and flat green slopes, the FZK-Haus IFC house on a slope',
      'The same valley in the Presentation look: leaf-card broadleaf and conifer trees, meadows and blue haze on the far ridges',
    ],
  },
  features: {
    label: 'What Presentation adds',
    h2: 'A landscape, not a green carpet',
    items: [
      { h: 'Trees with real crowns', p: 'Broadleaf and conifer crowns built from leaf cards, so light passes through them. On mountain sites the mix follows altitude and the way each slope faces.' },
      { h: 'Undergrowth and meadows in flower', p: 'Shrubs and grass at the feet of the trees, and wildflower meadows around your building, kept to the area near the model so the scene stays fast.' },
      { h: 'Rock where the slope is steep', p: 'Steep faces turn to bare rock and gentle ground stays green, read from the slope of the terrain itself.' },
      { h: 'Haze on the far ridges', p: 'Distant mountains fade into blue air, the way they do outdoors, so the eye finds the building first.' },
    ],
  },
  gallery: {
    label: 'Gallery',
    h2: 'Captured in the viewer, nothing painted over',
    shots: [
      { alt: 'Ridges above Vielha, Pyrenees, with rock on the steep faces, wooded slopes and blue haze on the far peaks, on 3D terrain in IFC Viewer Online', cap: 'From above the valley: wooded slopes, rock on the steep faces, haze on the far peaks.' },
      { alt: 'KIT FZK-Haus IFC house in a wildflower meadow on a Pyrenees slope, scattered trees behind, on 3D terrain in IFC Viewer Online', cap: 'The house in its meadow, with trees on the slope behind.' },
      { alt: 'KIT FZK-Haus IFC house on a Pyrenees slope at the edge of Vielha on IGN terrain, with the elevation source, licence and datum listed in the map panel', cap: 'The map panel names the elevation source, its licence and its datum.' },
    ],
  },
  live: {
    label: 'Try it',
    h2: 'Walk around the scene yourself',
    p: 'One click loads the viewer here with the FZK-Haus on its slope above Vielha. Orbit, zoom in to the meadow, or open it [full screen](live).',
    button: 'Load the live 3D scene',
    note: 'Loads about 3 MB of model plus terrain and map tiles. Smoothest on a computer with a graphics card; on a phone, Simple is the better look.',
    title: 'FZK-Haus IFC model on 3D terrain above Vielha, live in IFC Viewer Online',
  },
  steps: {
    label: 'How',
    h2: 'Three steps, about a minute',
    items: [
      { h: 'Open your IFC', p: 'Drop the file into the [viewer](viewer). It is read in your browser, not uploaded.' },
      { h: 'Turn on the map', p: 'The model is placed by its own [georeferencing](georef); if it has none, pick the spot on the map. Switch on terrain and buildings.' },
      { h: 'Choose Presentation', p: 'In the map panel, pick Presentation. Use Clip Studio to record a fly-over or take a still.' },
    ],
  },
  honest: {
    label: 'What is measured and what is drawn',
    h2: 'Real ground, illustrative greenery',
    ps: [
      'The relief, the streets and the buildings are data: elevation from public models (IGN in Spain, ICGC in Catalonia, GSI in Japan, a worldwide model elsewhere) and the village from OpenStreetMap.',
      'The greenery is drawn for the picture. Woods and trees appear where OpenStreetMap maps them, but each tree’s species, size and the flowers in the meadow are illustrative, not a survey. Use Simple when you need a plain working view.',
    ],
  },
  faqLabel: 'FAQ',
  faqTitle: 'Questions',
  faq: [
    ['Is it free?', 'Yes. Opening an IFC, the 3D map, the terrain and the Presentation look are part of the free [viewer](viewer). No account is needed.'],
    ['Is my IFC uploaded anywhere?', 'No. The file is read inside your browser. Only map tiles, elevation and OpenStreetMap data are downloaded to draw the site.'],
    ['Where does the terrain come from?', 'From public elevation models: IGN MDT in Spain, ICGC in Catalonia, GSI in Japan and a worldwide model everywhere else. The map panel names the source in use and its licence.'],
    ['My model has no coordinates. Can I still place it?', 'Yes. If the IFC carries no georeferencing, the viewer asks you to pick the spot on the map, and you can move and turn the model afterwards.'],
    ['Will it run on my laptop?', 'Presentation draws a few million triangles near the model. A recent laptop with a graphics card handles it; on phones and older machines use Simple, which looks plainer and runs much faster.'],
  ],
  credits: { label: 'Credits', p: 'FZK-Haus IFC model © IAI / Karlsruhe Institute of Technology (KIT), free for unrestricted use · elevation MDT © Instituto Geográfico Nacional (CC BY 4.0) · map data © OpenStreetMap contributors (ODbL).' },
  home: 'IFC Viewer Online',
  georef: 'How IFC georeferencing works',
  related: 'Related',
  bottom: ['Put your own project on its hillside', 'Open an IFC, turn on the map and pick Presentation. Free, in your browser.'],
}
