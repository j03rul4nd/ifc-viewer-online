// The models on /ifc-viewer-examples/, in page order. Files are relative to
// public/. The numbers of each card are read from the files by
// example-renders.mjs and kept in example-facts.json.
const HOTEL = (d) => `models/hotel-vela/BCN-IVO-ZZ-XX-M3-${d}-0002.ifc`

/** Author and licence of the apartment building (public/models/tuwien-vienna/README.md). */
export const TU_WIEN = { name: 'S. Fischer, C. Schranz, H. Urban, D. Pfeiffer, L. Flamm, TU Wien', url: 'https://doi.org/10.48436/wzp90-dmf60', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/' }

export const EXAMPLES = [
  { id: 'hotel', picture: 'ifc-example-hotel-tower', files: ['A', 'S', 'M'].map(HOTEL), camera: { azimuth: -62, elevation: 12 } },
  { id: 'steel', picture: 'ifc-example-steel-hall', files: ['samples/ifc/steel-hall.ifc'], camera: { azimuth: -52, elevation: 24 } },
  { id: 'vienna', picture: 'ifc-example-apartment-building', files: ['models/tuwien-vienna/vienna-apartment-building.ifc'], camera: { azimuth: -78, elevation: 20 }, tuWien: true },
  { id: 'tower', picture: 'ifc-example-residential-tower', files: ['samples/ifc/residential-tower.ifc'], camera: { azimuth: -56, elevation: 14 } },
  { id: 'temple', picture: 'ifc-example-japanese-temple', files: ['samples/ifc/japanese-temple.ifc'], camera: { azimuth: -58, elevation: 18 } },
  { id: 'park', picture: 'ifc-example-park-pavilion', files: ['samples/ifc/park-pavilion-georeferenced.ifc'], camera: { azimuth: -36, elevation: 20 } },
]
