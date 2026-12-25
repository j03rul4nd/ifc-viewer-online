// ─── Curated demo IFC models ──────────────────────────────────────────────────
// Single source of truth for the demo gallery. Every demo model the app offers
// lives here — no IFC URLs are hardcoded anywhere else in the codebase.
//
// Sourcing policy (see also the PR / research notes):
//   • Most models use stable external raw URLs. Reference models and verified
//     open-data pairs may be bundled for a reliable, attributable demo.
//   • All external hosts serve `Access-Control-Allow-Origin: *`, so the browser
//     can fetch them directly (verified: raw.githubusercontent.com).
//   • Sources are long-lived public repos: buildingSMART official sample files,
//     ThatOpen engine resources, and well-known community sample collections.
//
// To add a model: append an entry below. Keep `fileName` unique (it seeds the
// OPFS cache key + the download name) and `category` one of DEMO_CATEGORIES.

import type { DemoCategory } from './categories'

export interface DemoModel {
  /** Stable id (kebab-case). Used for analytics + React keys. */
  id: string
  /** Short human title shown on the card. */
  name: string
  /** One-line description of what the model showcases. */
  description: string
  category: DemoCategory
  /** Filename used to construct the File object + OPFS cache key + downloads. */
  fileName: string
  /** Primary fetch URL (external, CORS-enabled). */
  ifcUrl: string
  /** Optional fallback fetch URL, tried if `ifcUrl` fails (e.g. bundled copy). */
  fallbackUrl?: string
  /** Human-facing attribution / "view source" link (repo or dataset page). */
  sourceUrl: string
  /** Short attribution label (repo / dataset name). */
  sourceLabel: string
  schema: 'IFC2x3' | 'IFC4' | 'IFC4x3'
  /** Human-readable approximate size, e.g. "2.4 MB". */
  approximateSize: string
  /** Exact byte size — used for the download progress bar + sorting. */
  sizeBytes: number
  /** Optional thumbnail URL (relative to BASE_URL or absolute). */
  thumbnail?: string
  /** Tall landmark previews can retain their complete silhouette. */
  thumbnailFit?: 'cover' | 'contain'
  /** Featured models are highlighted + sorted first in the gallery. */
  featured?: boolean
  /**
   * Files that belong to ONE project, delivered as several discipline models.
   *
   * A federated project is not three demos, it is one demo that happens to be
   * three files — and loading them one at a time is exactly the chore the
   * gallery exists to remove. Models sharing a `setId` are offered together and
   * can be loaded in a single action, which is also the only way to see what
   * federation is actually for: the structure standing inside the envelope.
   */
  setId?: string
  /** Display name of that set. Only the first member needs to carry it. */
  setName?: string
  /** Order within the set — disciplines read A, S, M rather than alphabetically. */
  setOrder?: number
}

// Raw-host roots, kept as constants so a host migration is a one-line change.
const YOUSHENG = 'https://raw.githubusercontent.com/youshengCode/IfcSampleFiles/main'
const BIM_WHALE = 'https://raw.githubusercontent.com/andrewisen/bim-whale-ifc-samples/master'
const THATOPEN = 'https://raw.githubusercontent.com/ThatOpen/engine_components/main/resources/ifc'
const BSMART =
  'https://raw.githubusercontent.com/buildingSMART/Sample-Test-Files/main/IFC%204.3.2.0%20(IFC%204.3%20ADD2)/Simple-Scene'

/** Bundled copy that ships in /public — the default demo's reliable fallback. */
const BUNDLED_DUPLEX = `${import.meta.env.BASE_URL}Ifc2x3_Duplex_Architecture.ifc`

/** The reference models. Authored here, so they ship here — see docs/REFERENCE_IFC.md. */
const BUNDLED_HELLO_WORLD = `${import.meta.env.BASE_URL}HelloWorld.ifc`
const BUNDLED_TEMPLE = `${import.meta.env.BASE_URL}JapaneseTemple.ifc`
/** The federated set — three disciplines of one building, ISO 19650 file names. */
const POBLENOU = `${import.meta.env.BASE_URL}models/poblenou`
const TORRE = `${import.meta.env.BASE_URL}models/torre-poblenou`
/** The map-mode model: on the Passeig de Lluís Companys, by the Arc de Triomf. */
const HOTEL_VELA = `${import.meta.env.BASE_URL}models/hotel-vela`
/** The underground model: a metro station box under La Rambla, for the subsurface view. */
const METRO_DRASSANES = `${import.meta.env.BASE_URL}models/metro-drassanes`
const CIUTADELLA = `${import.meta.env.BASE_URL}models/ciutadella`
const CRAS = `${import.meta.env.BASE_URL}models/cras`
const VIDEO_DEMO = `${import.meta.env.BASE_URL}models/video-demo`
const REALTIME_LIDAR = `${import.meta.env.BASE_URL}models/realtime-lidar`

export const DEMO_MODELS: DemoModel[] = [
  {
    id: 'shanghai-tower',
    name: 'Shanghai Tower - Torre de Shanghai',
    description:
      '632 m, twisting double skin, nine atrium zones, core, supercolumns and open crown. Approximate reconstruction from architectural drawings with 128 above-ground reference levels; not as-built.',
    category: 'Commercial',
    fileName: 'SHA-IVO-SHANGHAI-TOWER-A-0001.ifc',
    ifcUrl: `${import.meta.env.BASE_URL}models/shanghai-tower/SHA-IVO-SHANGHAI-TOWER-A-0001.ifc?v=20260929-r2`,
    sourceUrl: 'https://github.com/j03rul4nd/ifc-viewer-online/blob/main/docs/SHANGHAI_TOWER_RECONSTRUCTION.md',
    sourceLabel: 'IFC Viewer Online reconstruction - Gensler / Thornton Tomasetti',
    schema: 'IFC4',
    approximateSize: '89.9 MB',
    sizeBytes: 94_255_149,
    thumbnail: `${import.meta.env.BASE_URL}models/shanghai-tower/shanghai-tower-preview.png`,
    thumbnailFit: 'contain',
    featured: true,
  },
  {
    id: 'oriental-pearl-tower',
    name: 'Oriental Pearl Tower — Torre Perla Oriental',
    description:
      '468 m, 11 pearls, hollow support tubes, interior detail and mapped museum footprint. Approximate reconstruction with museum, hotel, observation decks and restaurant across 25 reference levels; not as-built.',
    category: 'Commercial',
    fileName: 'SHA-IVO-ORIENTAL-PEARL-A-0001.ifc',
    ifcUrl: `${import.meta.env.BASE_URL}models/oriental-pearl/SHA-IVO-ORIENTAL-PEARL-A-0001.ifc?v=20261110-r4`,
    sourceUrl: 'https://github.com/j03rul4nd/ifc-viewer-online/blob/main/docs/ORIENTAL_PEARL_RECONSTRUCTION.md',
    sourceLabel: 'IFC Viewer Online reconstruction · architecture by Jiang Huancheng',
    schema: 'IFC4',
    approximateSize: '21.2 MB',
    sizeBytes: 22_225_625,
    thumbnail: `${import.meta.env.BASE_URL}models/oriental-pearl/oriental-pearl-preview.png`,
    thumbnailFit: 'contain',
    featured: true,
  },
  {
    id: 'shanghai-world-financial-center',
    name: 'Shanghai World Financial Center',
    description:
      '492 m, 101 floors and the signature sky portal. Approximate reconstruction from architectural drawings, with facade, core, hotel floors and observation bridges; not an as-built model.',
    category: 'Commercial',
    fileName: 'SHA-IVO-SWFC-A-0001.ifc',
    ifcUrl: `${import.meta.env.BASE_URL}models/swfc/SHA-IVO-SWFC-A-0001.ifc?v=20260906-r2`,
    sourceUrl: 'https://github.com/j03rul4nd/ifc-viewer-online/blob/main/docs/SWFC_RECONSTRUCTION.md',
    sourceLabel: 'IFC Viewer Online reconstruction · architecture by KPF / ECADI',
    schema: 'IFC4',
    approximateSize: '12.8 MB',
    sizeBytes: 13_383_835,
    thumbnail: `${import.meta.env.BASE_URL}models/swfc/swfc-preview.png`,
    featured: true,
  },
  // ── Reference ────────────────────────────────────────────────────────────
  {
    id: 'cras-feup-as-built',
    name: 'CRAS Labs @ FEUP — As-Built',
    description:
      'The real IFC counterpart to the CRAS TLS point cloud: laboratories, workshop, offices and hallway. Load the matching scan from Point cloud for a measured Scan-vs-BIM overlay.',
    category: 'Reference',
    fileName: 'model.ifc',
    ifcUrl: `${CRAS}/model.ifc`,
    sourceUrl: 'https://doi.org/10.5281/zenodo.7948116',
    sourceLabel: 'Abreu et al. · CRAS Labs (CC BY 4.0)',
    schema: 'IFC2x3',
    approximateSize: '64.4 MB',
    sizeBytes: 67_553_572,
    featured: true,
  },
  {
    id: 'hello-world',
    name: 'IFC Hello World',
    description:
      'Our reference model: three walls, one slab, one storey. Small enough to read end to end, correct by construction.',
    category: 'Reference',
    fileName: 'HelloWorld.ifc',
    ifcUrl: BUNDLED_HELLO_WORLD,
    sourceUrl:
      'https://github.com/j03rul4nd/ifc-viewer-online/blob/main/scripts/blender/build-hello-world.py',
    sourceLabel: 'Authored with Blender + Bonsai',
    schema: 'IFC4',
    approximateSize: '9 KB',
    sizeBytes: 9_526,
    featured: true,
  },
  {
    id: 'operations-pavilion-video',
    name: 'Operations Pavilion — IFC + Video',
    description:
      'A compact IFC4 pavilion authored for the 3D video demo. Open Tools → Video to place its matching progress loop as a screen, terrain overlay or billboard.',
    category: 'Reference',
    fileName: 'IVO-Operations-Pavilion.ifc',
    ifcUrl: `${VIDEO_DEMO}/IVO-Operations-Pavilion.ifc`,
    sourceUrl:
      'https://github.com/j03rul4nd/ifc-viewer-online/blob/main/scripts/blender/build-video-demo.py',
    sourceLabel: 'Authored with Blender + Bonsai',
    schema: 'IFC4',
    approximateSize: '21 KB',
    sizeBytes: 21_034,
    thumbnail: `${VIDEO_DEMO}/operations-pavilion-poster.jpg`,
    featured: true,
  },
  {
    id: 'warehouse-operations-lidar',
    name: 'Warehouse Operations — IFC + LiDAR',
    description:
      'A warehouse reference model with racks and circulation lanes, paired with a moving forklift and autonomous-cart LiDAR replay.',
    category: 'Reference',
    fileName: 'IVO-Warehouse-Operations.ifc',
    ifcUrl: `${REALTIME_LIDAR}/IVO-Warehouse-Operations.ifc`,
    sourceUrl:
      'https://github.com/j03rul4nd/ifc-viewer-online/blob/main/scripts/blender/build-realtime-lidar-showcases.py',
    sourceLabel: 'Authored with Blender + Bonsai',
    schema: 'IFC4',
    approximateSize: '47 KB',
    sizeBytes: 48_349,
    featured: true,
  },
  {
    id: 'construction-progress-lidar',
    name: 'Construction Progress — IFC + LiDAR',
    description:
      'A structural frame for phased progress review, including a moving lifted panel and a deliberately shifted as-built return cluster.',
    category: 'Reference',
    fileName: 'IVO-Construction-Progress.ifc',
    ifcUrl: `${REALTIME_LIDAR}/IVO-Construction-Progress.ifc`,
    sourceUrl:
      'https://github.com/j03rul4nd/ifc-viewer-online/blob/main/scripts/blender/build-realtime-lidar-showcases.py',
    sourceLabel: 'Authored with Blender + Bonsai',
    schema: 'IFC4',
    approximateSize: '38 KB',
    sizeBytes: 39_025,
    featured: true,
  },
  {
    id: 'utility-tunnel-lidar',
    name: 'Utility Tunnel — IFC + Mobile LiDAR',
    description:
      'A dense linear-services reference for a moving inspection trolley, scan fan and localized wall-condition replay.',
    category: 'Reference',
    fileName: 'IVO-Utility-Tunnel.ifc',
    ifcUrl: `${REALTIME_LIDAR}/IVO-Utility-Tunnel.ifc`,
    sourceUrl:
      'https://github.com/j03rul4nd/ifc-viewer-online/blob/main/scripts/blender/build-realtime-lidar-showcases.py',
    sourceLabel: 'Authored with Blender + Bonsai',
    schema: 'IFC4',
    approximateSize: '20 KB',
    sizeBytes: 20_300,
    featured: true,
  },
  {
    id: 'japanese-temple',
    name: 'Japanese Temple — Main Hall',
    description:
      'The same promise at building scale: a timber-frame hondō on three levels, 92 elements, still a perfect score.',
    category: 'Reference',
    fileName: 'JapaneseTemple.ifc',
    ifcUrl: BUNDLED_TEMPLE,
    sourceUrl:
      'https://github.com/j03rul4nd/ifc-viewer-online/blob/main/scripts/blender/build-temple.py',
    sourceLabel: 'Authored with Blender + Bonsai',
    schema: 'IFC4',
    approximateSize: '159 KB',
    sizeBytes: 162_588,
    featured: true,
  },
  {
    id: 'poblenou-arc',
    setId: 'poblenou',
    setName: 'Poblenou Pavilion',
    setOrder: 1,
    name: 'Poblenou Pavilion — Architecture',
    description:
      'Georeferenced onto a real Barcelona plot (ETRS89 / UTM 31N) and rotated to the Cerdà grid. Load all three disciplines together.',
    category: 'Reference',
    fileName: 'BCN-IVO-ZZ-XX-M3-A-0001.ifc',
    ifcUrl: `${POBLENOU}/BCN-IVO-ZZ-XX-M3-A-0001.ifc`,
    sourceUrl:
      'https://github.com/j03rul4nd/ifc-viewer-online/blob/main/scripts/blender/build-district.py',
    sourceLabel: 'Authored with Blender + Bonsai',
    schema: 'IFC4',
    approximateSize: '253 KB',
    sizeBytes: 259_302,
    featured: true,
  },
  {
    id: 'poblenou-str',
    setId: 'poblenou',
    setOrder: 2,
    name: 'Poblenou Pavilion — Structure',
    description:
      'The frame of the same building: pad footings, a 7.2 m column grid, beams and slabs. Federates with the other two.',
    category: 'Reference',
    fileName: 'BCN-IVO-ZZ-XX-M3-S-0001.ifc',
    ifcUrl: `${POBLENOU}/BCN-IVO-ZZ-XX-M3-S-0001.ifc`,
    sourceUrl:
      'https://github.com/j03rul4nd/ifc-viewer-online/blob/main/scripts/blender/build-district.py',
    sourceLabel: 'Authored with Blender + Bonsai',
    schema: 'IFC4',
    approximateSize: '365 KB',
    sizeBytes: 373_446,
  },
  {
    id: 'torre-poblenou',
    name: 'Torre Poblenou',
    description:
      'A 16-storey tower on the block next to the Pavilion: stepped massing, expressed floor lines, brise-soleil, plaza and ~1,900 elements. Built to be looked at — load it in map mode.',
    category: 'Reference',
    fileName: 'BCN-IVO-ZZ-XX-M3-Z-0002.ifc',
    ifcUrl: `${TORRE}/BCN-IVO-ZZ-XX-M3-Z-0002.ifc`,
    sourceUrl:
      'https://github.com/j03rul4nd/ifc-viewer-online/blob/main/scripts/blender/build-tower.py',
    sourceLabel: 'Authored with Blender + Bonsai',
    schema: 'IFC4',
    approximateSize: '3.4 MB',
    sizeBytes: 3_433_606,
    featured: true,
  },
  {
    id: 'hotel-vela-arc',
    setId: 'hotel-vela',
    setName: 'Hotel Vela',
    setOrder: 1,
    name: 'Hotel Vela — Architecture',
    description:
      'Drawing-based reference: curved sail, courtyard wings and 54 indicative bedrooms with bathrooms on floors 2, 4, 12 and 24; selectable interiors and hosted door openings. Approximate reconstruction, not as-built.',
    category: 'Reference',
    fileName: 'BCN-IVO-ZZ-XX-M3-A-0002.ifc',
    ifcUrl: `${HOTEL_VELA}/BCN-IVO-ZZ-XX-M3-A-0002.ifc?v=20260905-r3`,
    sourceUrl:
      'https://github.com/j03rul4nd/ifc-viewer-online/blob/main/scripts/blender/build-hotel-vela.py',
    sourceLabel: 'Authored with Blender + Bonsai',
    schema: 'IFC4',
    approximateSize: '5.2 MB',
    sizeBytes: 5229416,
    featured: true,
  },
  {
    id: 'hotel-vela-str',
    setId: 'hotel-vela',
    setOrder: 2,
    name: 'Hotel Vela — Structure',
    description:
      'Reference structure with changing sail floor plates, courtyard wings, connecting floors and a storey-by-storey core. Coordinated with the architectural model; not a structural design.',
    category: 'Reference',
    fileName: 'BCN-IVO-ZZ-XX-M3-S-0002.ifc',
    ifcUrl: `${HOTEL_VELA}/BCN-IVO-ZZ-XX-M3-S-0002.ifc?v=20260905-r3`,
    sourceUrl:
      'https://github.com/j03rul4nd/ifc-viewer-online/blob/main/scripts/blender/build-hotel-vela.py',
    sourceLabel: 'Authored with Blender + Bonsai',
    schema: 'IFC4',
    approximateSize: '1.4 MB',
    sizeBytes: 1_444_603,
  },
  {
    id: 'hotel-vela-mep',
    setId: 'hotel-vela',
    setOrder: 3,
    name: 'Hotel Vela — Services',
    description:
      'Representative risers and plant beneath the curved crown, sharing the architectural and structural placement. Service layout is illustrative.',
    category: 'Reference',
    fileName: 'BCN-IVO-ZZ-XX-M3-M-0002.ifc',
    ifcUrl: `${HOTEL_VELA}/BCN-IVO-ZZ-XX-M3-M-0002.ifc?v=20260905-r3`,
    sourceUrl:
      'https://github.com/j03rul4nd/ifc-viewer-online/blob/main/scripts/blender/build-hotel-vela.py',
    sourceLabel: 'Authored with Blender + Bonsai',
    schema: 'IFC4',
    approximateSize: '234 KB',
    sizeBytes: 233_578,
  },
  {
    id: 'metro-drassanes',
    name: 'Drassanes metro station (L3) — underground',
    description:
      'Cut-and-cover station box under La Rambla, about 11 m deep: the real OpenStreetMap platforms, access stairs from the mapped entrances, slab track and vestibule. Levels and structure are assumed. Open it in Map mode and switch on the underground view.',
    category: 'Infrastructure',
    fileName: 'BCN-IVO-DRS-XX-M3-A-0001.ifc',
    ifcUrl: `${METRO_DRASSANES}/BCN-IVO-DRS-XX-M3-A-0001.ifc?v=20261017`,
    sourceUrl:
      'https://github.com/j03rul4nd/ifc-viewer-online/blob/main/scripts/blender/build-metro-drassanes.py',
    sourceLabel: 'Authored with Blender + Bonsai · plan © OpenStreetMap contributors',
    schema: 'IFC4',
    approximateSize: '37 KB',
    sizeBytes: 37_837,
  },
  {
    id: 'ciutadella-pavilion',
    name: 'Ciutadella Pavilion',
    description:
      'Built for map mode: an exhibition pavilion 80 m from the Arc de Triomf, turned onto the promenade axis by a real map conversion. Switch the map on and it lands between the avenue of trees, the park and the lake.',
    category: 'Reference',
    fileName: 'BCN-IVO-ZZ-XX-M3-Z-0003.ifc',
    ifcUrl: `${CIUTADELLA}/BCN-IVO-ZZ-XX-M3-Z-0003.ifc`,
    sourceUrl:
      'https://github.com/j03rul4nd/ifc-viewer-online/blob/main/scripts/blender/build-ciutadella.py',
    sourceLabel: 'Authored with Blender + Bonsai',
    schema: 'IFC4',
    approximateSize: '239 KB',
    sizeBytes: 245_678,
    featured: true,
  },
  {
    id: 'poblenou-mep',
    setId: 'poblenou',
    setOrder: 3,
    name: 'Poblenou Pavilion — Services',
    description:
      'Supply ductwork for the same building, in one IfcSystem with connected distribution ports.',
    category: 'Reference',
    fileName: 'BCN-IVO-ZZ-XX-M3-M-0001.ifc',
    ifcUrl: `${POBLENOU}/BCN-IVO-ZZ-XX-M3-M-0001.ifc`,
    sourceUrl:
      'https://github.com/j03rul4nd/ifc-viewer-online/blob/main/scripts/blender/build-district.py',
    sourceLabel: 'Authored with Blender + Bonsai',
    schema: 'IFC4',
    approximateSize: '51 KB',
    sizeBytes: 51_283,
  },

  // ── Residential ──────────────────────────────────────────────────────────
  {
    id: 'duplex-architecture',
    name: 'Duplex Apartment — Architecture',
    description: 'The classic buildingSMART duplex. Small, clean, loads instantly — the best place to start.',
    category: 'Residential',
    fileName: 'Ifc2x3_Duplex_Architecture.ifc',
    // Prefer the bundled copy (offline-safe, zero network), fall back to raw host.
    ifcUrl: BUNDLED_DUPLEX,
    fallbackUrl: `${YOUSHENG}/Ifc2x3_Duplex_Architecture.ifc`,
    sourceUrl: 'https://github.com/youshengCode/IfcSampleFiles',
    sourceLabel: 'youshengCode / IfcSampleFiles',
    schema: 'IFC2x3',
    approximateSize: '2.4 MB',
    sizeBytes: 2_380_763,
    featured: true,
  },
  {
    id: 'sample-house',
    name: 'Sample House',
    description: 'A compact single-family house authored in IFC4 — good geometry and a full property set.',
    category: 'Residential',
    fileName: 'Ifc4_SampleHouse.ifc',
    ifcUrl: `${YOUSHENG}/Ifc4_SampleHouse.ifc`,
    sourceUrl: 'https://github.com/youshengCode/IfcSampleFiles',
    sourceLabel: 'youshengCode / IfcSampleFiles',
    schema: 'IFC4',
    approximateSize: '2.3 MB',
    sizeBytes: 2_273_870,
  },

  // ── Commercial ───────────────────────────────────────────────────────────
  {
    id: 'office-architecture',
    name: 'Office Building — Architecture',
    description: 'A multi-storey office exported from Revit. Rich architectural detail and metadata.',
    category: 'Commercial',
    fileName: 'Ifc4_Revit_ARC.ifc',
    ifcUrl: `${YOUSHENG}/Ifc4_Revit_ARC.ifc`,
    sourceUrl: 'https://github.com/youshengCode/IfcSampleFiles',
    sourceLabel: 'youshengCode / IfcSampleFiles',
    schema: 'IFC4',
    approximateSize: '14 MB',
    sizeBytes: 13_646_137,
    featured: true,
  },
  {
    id: 'tall-building',
    name: 'Tall Building',
    description: 'A slender high-rise — tiny file, great for testing storey navigation and floor plans.',
    category: 'Commercial',
    fileName: 'TallBuilding.ifc',
    ifcUrl: `${BIM_WHALE}/TallBuilding/IFC/TallBuilding.ifc`,
    sourceUrl: 'https://github.com/andrewisen/bim-whale-ifc-samples',
    sourceLabel: 'bim-whale-ifc-samples (MIT)',
    schema: 'IFC2x3',
    approximateSize: '0.6 MB',
    sizeBytes: 616_509,
  },
  {
    id: 'large-building',
    name: 'Large Building',
    description: 'A broad multi-wing building with many elements — a good mid-weight performance check.',
    category: 'Commercial',
    fileName: 'LargeBuilding.ifc',
    ifcUrl: `${BIM_WHALE}/LargeBuilding/IFC/LargeBuilding.ifc`,
    sourceUrl: 'https://github.com/andrewisen/bim-whale-ifc-samples',
    sourceLabel: 'bim-whale-ifc-samples (MIT)',
    schema: 'IFC2x3',
    approximateSize: '1.3 MB',
    sizeBytes: 1_292_595,
  },

  // ── MEP ──────────────────────────────────────────────────────────────────
  {
    id: 'duplex-electrical',
    name: 'Duplex — Electrical',
    description: 'The duplex apartment’s electrical services layer — fixtures, circuits and distribution.',
    category: 'MEP',
    fileName: 'Ifc2s3_Duplex_Electrical.ifc',
    ifcUrl: `${YOUSHENG}/Ifc2s3_Duplex_Electrical.ifc`,
    sourceUrl: 'https://github.com/youshengCode/IfcSampleFiles',
    sourceLabel: 'youshengCode / IfcSampleFiles',
    schema: 'IFC2x3',
    approximateSize: '1.6 MB',
    sizeBytes: 1_602_758,
  },
  {
    id: 'duplex-mechanical',
    name: 'Duplex — Mechanical (HVAC)',
    description: 'Ducts, terminals and air-handling for the duplex apartment — a dense MEP geometry set.',
    category: 'MEP',
    fileName: 'Ifc2x3_Duplex_Mechanical.ifc',
    ifcUrl: `${YOUSHENG}/Ifc2x3_Duplex_Mechanical.ifc`,
    sourceUrl: 'https://github.com/youshengCode/IfcSampleFiles',
    sourceLabel: 'youshengCode / IfcSampleFiles',
    schema: 'IFC2x3',
    approximateSize: '8.8 MB',
    sizeBytes: 8_781_887,
  },
  {
    id: 'office-mep',
    name: 'Office Building — MEP',
    description: 'Full mechanical/electrical/plumbing services for an office — the heaviest demo, a real stress test.',
    category: 'MEP',
    fileName: 'Ifc4_Revit_MEP.ifc',
    ifcUrl: `${YOUSHENG}/Ifc4_Revit_MEP.ifc`,
    sourceUrl: 'https://github.com/youshengCode/IfcSampleFiles',
    sourceLabel: 'youshengCode / IfcSampleFiles',
    schema: 'IFC4',
    approximateSize: '29 MB',
    sizeBytes: 29_165_277,
  },

  // ── Structural ───────────────────────────────────────────────────────────
  {
    id: 'office-structure',
    name: 'Office Building — Structure',
    description: 'The structural frame of the office — columns, beams, slabs and foundations in IFC4.',
    category: 'Structural',
    fileName: 'Ifc4_Revit_STR.ifc',
    ifcUrl: `${YOUSHENG}/Ifc4_Revit_STR.ifc`,
    sourceUrl: 'https://github.com/youshengCode/IfcSampleFiles',
    sourceLabel: 'youshengCode / IfcSampleFiles',
    schema: 'IFC4',
    approximateSize: '11 MB',
    sizeBytes: 11_285_247,
    featured: true,
  },
  {
    id: 'school-structure',
    name: 'School — Structural Frame',
    description: 'A school’s structural model from the ThatOpen engine resources — clean steel/concrete framing.',
    category: 'Structural',
    fileName: 'school_str.ifc',
    ifcUrl: `${THATOPEN}/school_str.ifc`,
    sourceUrl: 'https://github.com/ThatOpen/engine_components',
    sourceLabel: 'ThatOpen / engine_components',
    schema: 'IFC4',
    approximateSize: '8.6 MB',
    sizeBytes: 8_593_426,
  },

  // ── Infrastructure ───────────────────────────────────────────────────────
  {
    id: 'infra-bridge',
    name: 'Concrete Bridge',
    description: 'Three bridges in IFC4.3, split into decks, piers and approaches, from the official buildingSMART sample scene.',
    category: 'Infrastructure',
    fileName: 'Infra-Bridge.ifc',
    ifcUrl: `${BSMART}/Infra-Bridge.ifc`,
    sourceUrl: 'https://github.com/buildingSMART/Sample-Test-Files',
    sourceLabel: 'buildingSMART / Sample-Test-Files',
    schema: 'IFC4x3',
    approximateSize: '1.7 MB',
    sizeBytes: 1_739_554,
  },
]

/** The model auto-loaded by the "Load demo model" quick action. */
export const DEFAULT_DEMO_MODEL: DemoModel =
  DEMO_MODELS.find((m) => m.id === 'duplex-architecture') ?? DEMO_MODELS[0]

/** Set of demo filenames — lets analytics tag any of them as `source: 'demo'`. */
export const DEMO_FILENAMES: ReadonlySet<string> = new Set(DEMO_MODELS.map((m) => m.fileName))

/** Categories that actually have at least one model (drives the gallery chips). */
export function activeCategories(): DemoCategory[] {
  const present = new Set(DEMO_MODELS.map((m) => m.category))
  // Preserve the canonical order from categories.ts.
  return (['Reference', 'Residential', 'Commercial', 'Industrial', 'MEP', 'Structural', 'Infrastructure'] as DemoCategory[])
    .filter((c) => present.has(c))
}

/** Demo models, featured first, otherwise in declaration order. */
export function sortedDemoModels(): DemoModel[] {
  return [...DEMO_MODELS].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)))
}

/** A project delivered as several discipline files. */
export interface DemoSet {
  id: string
  name: string
  /** Operational twin demo: start this simulated template once the set has loaded. */
  twin?: 'home' | 'community'
  /** Members in discipline order, not alphabetical. */
  models: DemoModel[]
  category: DemoCategory
  sizeBytes: number
  featured: boolean
}

/**
 * Group the catalogue into what the user actually wants to open.
 *
 * A federated project is not three demos — it is one demo that happens to be
 * three files, and offering them as three cards makes the reader do the
 * federating by hand, one download at a time. Worse, loaded singly they never
 * show the thing they exist to show: the structure standing inside its own
 * envelope. So a set is one card with one action.
 *
 * Single models come back as sets of one, so the gallery has a single shape to
 * render rather than two code paths.
 */
export function demoSets(): DemoSet[] {
  const order = sortedDemoModels()
  const byId = new Map<string, DemoModel[]>()
  const loose: DemoModel[] = []
  for (const m of order) {
    if (!m.setId) { loose.push(m); continue }
    const list = byId.get(m.setId)
    if (list) list.push(m)
    else byId.set(m.setId, [m])
  }

  const sets: DemoSet[] = []
  const seen = new Set<string>()
  for (const m of order) {
    if (m.setId) {
      if (seen.has(m.setId)) continue
      seen.add(m.setId)
      const members = [...byId.get(m.setId)!]
        .sort((a, b) => (a.setOrder ?? 99) - (b.setOrder ?? 99))
      sets.push({
        id: m.setId,
        name: members.find((x) => x.setName)?.setName ?? members[0].name,
        models: members,
        category: members[0].category,
        sizeBytes: members.reduce((n, x) => n + x.sizeBytes, 0),
        featured: members.some((x) => x.featured),
      })
      continue
    }
    sets.push({
      id: m.id, name: m.name, models: [m], category: m.category,
      sizeBytes: m.sizeBytes, featured: Boolean(m.featured),
    })
    void loose
  }
  return sets
}

/**
 * The live digital-twin demos: an existing set loaded WITH a simulated device
 * template on top. Home = the duplex (rooms, doors, windows, roof); community
 * = the three-discipline Poblenou set, so the twin is seen across files.
 */
export function twinDemoSets(): DemoSet[] {
  const all = demoSets()
  const out: DemoSet[] = []
  const duplex = all.find((x) => x.id === 'duplex-architecture')
  if (duplex) out.push({ ...duplex, id: 'twin-home', twin: 'home', featured: true })
  const poblenou = all.find((x) => x.id === 'poblenou')
  if (poblenou) out.push({ ...poblenou, id: 'twin-community', twin: 'community', featured: true })
  return out
}
