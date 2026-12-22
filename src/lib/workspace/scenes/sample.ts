// The sample studio's scenes. They open the demo models this site already
// publishes, so the preview shows a real viewer and not a picture of one.
// Their data sources are the sample connections' (connections-sample.ts).

import type { FileScene } from '../cde/file-scenes'
import type { SceneView } from './views'

const P = '/models/poblenou/'
const thumb = (id: string) => `/workspace/scenes/${id}.webp`
const view = (id: string, name: string, camera: SceneView['camera'], more: Partial<SceneView> = {}): SceneView => ({ id, name, camera, thumb: thumb(id), ...more })

/** Names and notes go through `tx`, so the preview reads in one language; file names stay as they are. */
export const sampleScenes = (tx: (s: string) => string = (s) => s): FileScene[] => [
  {
    id: 'sc1', name: tx('HQ — operations dashboard'), projectId: 'hospital', fileIds: [], map: false, terrain: false, sample: true,
    created: '2026-10-02', updated: '2026-10-25', overrides: [{ connectionId: 'cn4', enabled: true, filter: 'days_to_service < 30' }],
    links: [
      { id: 'hq-a', kind: 'model', name: 'HQ architecture.ifc', url: `${P}BCN-IVO-ZZ-XX-M3-A-0001.ifc` },
      { id: 'hq-s', kind: 'model', name: 'HQ structure.ifc', url: `${P}BCN-IVO-ZZ-XX-M3-S-0001.ifc` },
      { id: 'hq-m', kind: 'model', name: 'HQ services.ifc', url: `${P}BCN-IVO-ZZ-XX-M3-M-0001.ifc` },
    ],
    views: [
      view('sv-hq-1', tx('Whole building'), { position: [44.03, 19.89, 22.52], target: [18, 4.5, -10.8] }),
      view('sv-hq-2', tx('Level 01 from above'), { position: [29.14, 33.91, 13.09], target: [18, 2.5, -10.8] }, { cut: { axis: 'z', offset: 5.4 }, note: tx('The stair core is the only fixed point. Everything around it can move.') }),
      view('sv-hq-3', tx('Structure only'), { position: [44.35, 18.41, 22.92], target: [18, 4.5, -10.8] }, { hidden: ['hq-a'] }),
    ],
  },
  {
    id: 'sc2', name: tx('Client presentation — level 3'), projectId: 'hospital', fileIds: [], map: false, terrain: false, sample: true,
    created: '2026-10-12', updated: '2026-10-26', overrides: [{ connectionId: 'cn2', enabled: false }, { connectionId: 'cn1', filter: 'floor = 3' }],
    links: [{ id: 'tw', kind: 'model', name: 'Apartments.ifc', url: '/models/tuwien-vienna/vienna-apartment-building.ifc' }],
    views: [
      view('sv-tw-1', tx('From the garden'), { position: [8.69, 14.98, 34.93], target: [0.4, 7, 4] }),
      view('sv-tw-2', tx('Ground floor, open'), { position: [8.18, 28.27, 25.38], target: [0.4, 3, 4] }, { cut: { axis: 'z', offset: 3.83 }, note: tx('Two flats share this landing. The larger one opens to the garden.') }),
      view('sv-tw-3', tx('First floor, open'), { position: [8.18, 30.27, 25.38], target: [0.4, 5, 4] }, { cut: { axis: 'z', offset: 6.79 } }),
      view('sv-tw-4', tx('Street corner'), { position: [31.65, 14.07, 15.37], target: [0.4, 7, 4] }),
    ],
  },
  {
    id: 'sc4', name: tx('Site scan against the structure'), projectId: 'warehouse', fileIds: [], map: false, terrain: false, sample: true,
    created: '2026-10-14', updated: '2026-10-18', overrides: [{ connectionId: 'cn1', enabled: false }, { connectionId: 'cn2', enabled: false }],
    links: [
      { id: 'sc-s', kind: 'model', name: 'Structure.ifc', url: `${P}BCN-IVO-ZZ-XX-M3-S-0001.ifc` },
      { id: 'sc-p', kind: 'cloud', name: 'Site scan.las', url: `${P}poblenou-site-scan.las` },
    ],
    views: [
      view('sv-sc-1', tx('Scan and structure'), { position: [65.74, 45.31, 50.33], target: [17.9, 4, -10.9] }, { cloud: { colour: 'rgb', size: 2 } }),
      view('sv-sc-2', tx('Coloured by height'), { position: [-24.9, 50.63, 50.23], target: [17.9, 4, -10.9] }, { cloud: { colour: 'elevation', size: 2 } }),
      view('sv-sc-3', tx('Level 01 against the scan'), { position: [33.31, 74.08, 31.43], target: [17.9, 2, -10.9] }, { cut: { axis: 'z', offset: 4.5 }, cloud: { colour: 'rgb', size: 2 } }),
    ],
  },
  {
    id: 'sc3', name: tx('Barcelona mobility'), fileIds: [], map: false, terrain: false, sample: true,
    created: '2026-10-08', updated: '2026-10-11', overrides: [{ connectionId: 'cn3', enabled: true }, { connectionId: 'cn1', enabled: false }, { connectionId: 'cn2', enabled: false }],
    links: [{ id: 'mob', kind: 'model', name: 'Mobility hub.ifc', url: '/models/barcelona-catalunya/catalunya-mobility-hub.ifc' }],
    views: [
      view('sv-mb-1', tx('The whole stop'), { position: [29.64, 16.9, 25.49], target: [3.8, -1, -5.3] }),
      view('sv-mb-2', tx('Along the bikes'), { position: [-13.94, 8.23, 27.9], target: [0, 0, -2] }),
    ],
  },
]

export const SAMPLE_FILE_SCENES: FileScene[] = sampleScenes()
