// Which real IFC render (scripts/blog/capture-ifc-renders.mjs) goes on which
// article's card (build-blog-cards.mts). Checked by scripts/og/blog-card-renders.test.ts.

/** Real IFC renders (public/blog/images/renders/). Vienna is CC BY 4.0, TU Wien: credited on the card. */
export const RENDER = (name: string) => `public/blog/images/renders/${name}.webp`
export const CREDIT: Record<string, string> = { vienna: 'Model: TU Wien · CC BY 4.0' }

/** The render that fits the article's subject, by translation cluster or slug. */
export const RENDER_FOR: Record<string, string> = {
  'steel-tonnage-from-ifc-model': 'steel-detail',
  'tekla-ifc-weight-missing': 'steel-detail',
  'ifc-elements-wrong-storey': 'hotel-structure',
  'ifc-file-opens-empty': 'vienna-wide',
  'ifc-quantity-takeoff-online': 'steel-wide',
  'ifc-clash-detection-browser': 'hotel-clash',
  'check-clearances-ifc-model': 'hotel-clash',
  'volume-from-ifc-model-concrete-excavation': 'hotel-structure',
  'ifc-spatial-structure-explained': 'hotel-structure',
  'measure-ifc-model-online': 'hotel-structure',
  'view-ifc-online-free': 'hotel-wide',
  'best-free-ifc-viewer': 'hotel-wide',
  'ifc-presentation-images-boards': 'hotel-wide',
  'ifc-model-video-social-media': 'vienna-wide',
  'walk-through-ifc-model-first-person': 'vienna-wide',
  'ifc-editor-online': 'vienna-wide',
  'ifc-sun-shadow-study-online': 'hotel-aerial',
  'ifc-coordinates-georeferencing': 'hotel-aerial',
  'ifc2x3-vs-ifc4': 'hotel-structure',
  'ifc-file-format-explained': 'hotel-detail',
  'read-ifc-property-sets-python': 'hotel-detail',
  'ifc-vs-rvt-vs-nwd': 'hotel-federated',
  'iso-19650-file-naming-convention': 'hotel-federated',
  'compare-ifc-versions-what-changed': 'hotel-federated',
  'ids-information-delivery-specification-guide': 'hotel-federated',
  'excel-to-ids-ifc-requirements': 'hotel-federated',
  'review-subcontractor-ifc-models': 'hotel-federated',
  'weekly-bim-coordination-report-email': 'hotel-federated',
  'ifc-model-checker': 'hotel-detail',
  'common-ifc-model-errors': 'hotel-detail',
}
/** When nothing better is at hand: a render in the article's register. */
export const RENDER_BY_CATEGORY: Record<string, string> = {
  validation: 'hotel-detail', delivery: 'hotel-federated', tools: 'hotel-wide',
  'export-fixes': 'vienna-wide', privacy: 'vienna-wide',
}
/** Clusters with no building in them (ski, peaks, 360 video, shipments): a render would be off-topic. */
export const NO_BUILDING = /ski|mountain|peak|360-video|shipment|tracking/
