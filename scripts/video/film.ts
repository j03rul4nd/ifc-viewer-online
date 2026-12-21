// The launch film: files dropped into the workspace sort themselves, then the
// 3D scene shows what they become — a federated IFC with its site scan, a
// measurement, a live city twin and a building on real mountain terrain.
// Run with: npm run video -- --set wow   (record ad-files first: --set ads)
// Captions live in copy/<lang>.json under clips.<id>; the cards under personas.wow.
import type { Clip, Step } from './types.ts'

const POBLENOU = ['A', 'M', 'S'].map((d) => `/models/poblenou/BCN-IVO-ZZ-XX-M3-${d}-0001.ifc`).join(',')
const loaded: Step = { do: 'waitText', text: 'All models loaded', timeout: 240000, hold: 1500 }
const hidePanel: Step = { do: 'click', target: { role: ['button', 'Hide panel'] }, hold: 800, only: 'h' }

export const WOW: Clip[] = [
  {
    // Three disciplines and the LiDAR scan of the site, in one view.
    id: 'wow-federation',
    url: `/?model=${POBLENOU}&scan=/models/poblenou/poblenou-site-scan.las&autoframe=1&validate=0`,
    ready: '',
    before: [loaded, hidePanel, { do: 'click', target: { role: ['button', 'Collapse panel'] }, hold: 1200, only: 'h' },
      { do: 'wait', ms: 4000 }],
    film: ['together', 'orbit', 'measure'],
    steps: [
      { do: 'wait', ms: 1, say: 'together', hold: 1800 },
      { do: 'press', keys: 'm', badge: ['M'], say: 'measure', hold: 500 },
      { do: 'tap', at: [0.449, 0.382], hold: 600 },
      { do: 'tap', at: [0.578, 0.336], hold: 2400 },
      { do: 'press', keys: 'Escape', hold: 300 },
      { do: 'drag', from: [0.6, 0.5], to: [0.45, 0.46], ms: 2200, say: 'orbit', hold: 600 },
    ],
  },
  {
    // Eight IFC models of Plaça de Catalunya on the city, with live open data.
    id: 'wow-city',
    url: '/?scene=/scenes/barcelona-placa-catalunya.scene.json&ui=kiosk',
    ready: '',
    before: [{ do: 'click', target: { text: 'Load map and data', exact: true }, hold: 50000 },
      // The tour's own ×: a generic "Close" button also closes the map.
      { do: 'click', target: { text: '×', exact: true }, hold: 2000 }],
    film: ['city', 'live'],
    steps: [
      { do: 'wait', ms: 900 },
      { do: 'wait', ms: 1, say: 'city', hold: 1600 },
      { do: 'drag', from: [0.62, 0.5], to: [0.42, 0.48], ms: 2800, say: 'live', hold: 600 },
    ],
  },
  {
    // A house on the real terrain of Vielha, in the Pyrenees.
    id: 'wow-terrain',
    url: '/?model=/models/fzk-haus/AC20-FZK-Haus-vielha.ifc&map=terrain,buildings,showcase&look=golden&validate=0&camera=-24,17,33,6,3,-5&ui=kiosk',
    ready: '',
    before: [{ do: 'click', target: { text: 'Enable map', exact: true }, hold: 30000 }],
    film: ['terrain', 'around'],
    steps: [
      { do: 'wait', ms: 1, say: 'terrain', hold: 1600 },
      { do: 'drag', from: [0.35, 0.5], to: [0.6, 0.5], ms: 3200, say: 'around', hold: 600 },
    ],
  },
]

/** The film: the files ad's drop, then the scene. */
export const WOW_FILM = ['ad-files', 'wow-federation', 'wow-city', 'wow-terrain']
