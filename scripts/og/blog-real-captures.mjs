// Posts whose share cover is a real capture with its own badge (build-blog-covers.mjs).
// Every other English cover, and every other language's card, comes from
// build-blog-cards.mts. Shared so the two never draw the same file.

// These backgrounds are captures produced by the real repository pipeline,
// never generated images. The LiDAR capture is explicitly a simulated replay.
export const REAL_CAPTURE_BY_KEY = {
  'ifc-viewer-wordpress-plugin': {
    source: 'public/blog/images/wordpress-ifc-block-editor-model-panel.jpg',
    badge: { en: 'WORDPRESS PLUGIN · FREE', es: 'PLUGIN DE WORDPRESS · GRATIS' },
    shortTitle: 'IFC ON WORDPRESS',
  },
  'bim-models-on-wordpress-website': {
    source: 'public/blog/images/wordpress-ifc-federated-models-map.jpg',
    badge: { en: 'WORDPRESS PLUGIN · ON THE MAP', es: 'PLUGIN DE WORDPRESS · EN EL MAPA' },
    shortTitle: 'BIM ON YOUR WEBSITE',
  },
  'ifc-shopify-product-viewer': {
    source: 'integrations/shopify/listing/screenshot-1-product-page.png',
    badge: { en: 'SHOPIFY · IN APP STORE REVIEW', es: 'SHOPIFY · EN REVISIÓN' },
    shortTitle: 'IFC ON SHOPIFY',
  },
  'wordpress-bim-viewer-plugins-compared': {
    source: 'public/blog/images/wordpress-ifc-article-embed.jpg',
    badge: { en: 'WORDPRESS · 4 OPTIONS COMPARED', es: 'WORDPRESS · 4 OPCIONES' },
    shortTitle: 'BIM ON WORDPRESS',
  },
  'ifc-vs-glb-product-pages': {
    source: 'integrations/shopify/listing/screenshot-2-inspect.png',
    badge: { en: 'IFC PROPERTIES · REAL VIEWER', es: 'PROPIEDADES IFC · VISOR REAL' },
    shortTitle: 'IFC VS GLB',
  },
  'validate-ifc-locally-no-upload': {
    source: 'public/blog/images/ifc-model-checker-health-score-issue-in-3d.jpg',
    light: true,
    badge: { en: 'LOCAL · NOTHING UPLOADED', es: 'EN LOCAL · SIN SUBIR NADA' },
    shortTitle: 'VALIDATE IFC LOCALLY',
  },
  'ifc-delivery-control-walkthrough': {
    source: 'public/blog/images/delivery-control-receiver-summary.jpg',
    light: true,
    badge: { en: 'FREE · IN THE BROWSER', es: 'GRATIS · EN EL NAVEGADOR' },
    shortTitle: 'IFC DELIVERY CONTROL',
  },
  'ids-template-for-subcontractors': {
    source: 'public/blog/images/delivery-control-ids-sample-results.jpg',
    light: true,
    badge: { en: 'SAMPLE IDS · DOWNLOAD', es: 'IDS DE EJEMPLO · DESCARGA' },
    shortTitle: 'IDS FOR SUBCONTRACTORS',
  },
  'ifc-handover-acceptance-iso-19650': {
    source: 'public/blog/images/delivery-control-requirements-package.jpg',
    light: true,
    badge: { en: 'ISO 19650 · RECEIVER', es: 'ISO 19650 · QUIEN RECIBE' },
    shortTitle: 'IFC HANDOVER ACCEPTANCE',
  },
  'verifiable-ifc-quality-report': {
    source: 'public/blog/images/delivery-control-report-html.jpg',
    light: true,
    badge: { en: 'SHA-256 · VERIFIABLE', es: 'SHA-256 · VERIFICABLE' },
    shortTitle: 'VERIFIABLE IFC REPORT',
  },
  'ifc-4-3-validation-false-positives': {
    source: 'public/blog/images/ifc-validation-errors-list-fix-guide.jpg',
    light: true,
    badge: { en: 'IFC 4.3 · INFRASTRUCTURE', es: 'IFC 4.3 · INFRAESTRUCTURA' },
    shortTitle: 'IFC 4.3 FALSE POSITIVES',
  },
  'ids-check-local-workflow': {
    source: 'public/blog/images/ifc-ids-check-walls-fire-rating-result.jpg',
    light: true,
    badge: { en: 'IDS · EVERY DELIVERY', es: 'IDS · CADA ENTREGA' },
    shortTitle: 'IDS ON EVERY DELIVERY',
  },
  'ifc-mcp-tools-reference': {
    source: 'public/blog/images/ifc-mcp-server-drawings-floor-plan.jpg',
    badge: { en: 'REFERENCE · 10 TOOLS', es: 'REFERENCIA · 10 HERRAMIENTAS' },
    shortTitle: 'IFC-VIEWER-MCP TOOLS',
  },
  'bim-objects-manufacturer-website': {
    source: 'integrations/shopify/listing/screenshot-5-variants.png',
    badge: { en: 'MANUFACTURERS · YOUR OWN SITE', es: 'FABRICANTES · TU PROPIA WEB' },
    shortTitle: 'BIM OBJECTS, YOUR SITE',
  },
  'share-ifc-model-with-client': {
    source: 'public/blog/images/client-project-page.jpg',
    badge: { en: 'FREE · NO BIM SOFTWARE', es: 'GRATIS · SIN SOFTWARE BIM' },
    shortTitle: 'SHARE IFC WITH A CLIENT',
  },
  'ifc-viewer-sdk-embed-tutorial': {
    source: 'integrations/shopify/listing/screenshot-2-inspect.png',
    badge: { en: 'SDK 1.20 · TUTORIAL', es: 'SDK 1.20 · TUTORIAL' },
    shortTitle: 'IFC VIEWER SDK',
  },
  'ifc-point-cloud-scan-to-bim': {
    source: 'public/blog/images/scan-to-bim-ifc-point-cloud-alignment.jpg',
    publicCopy: 'cras-ifc-tls-point-cloud-real-alignment.jpg',
    badge: { en: 'REAL IFC + TLS DATA', es: 'DATOS IFC + TLS REALES' },
    shortTitle: 'IFC + POINT CLOUD',
  },
  'real-time-lidar-web-mcap': {
    source: 'public/blog/images/ifc-lidar-temporal-replay-real-viewer.jpg',
    light: true,
    badge: { en: 'ACTUAL VIEWER · SIMULATED REPLAY', es: 'VISOR REAL · REPLAY SIMULADO' },
    shortTitle: 'IFC + LIDAR REPLAY',
  },
  'ifc-video-3d-terrain': {
    source: 'public/blog/images/ifc-video-3d-placement-controls-real-viewer.jpg',
    light: true,
    badge: { en: 'ACTUAL IFC VIEWER CAPTURE', es: 'CAPTURA REAL DEL VISOR IFC' },
    shortTitle: 'IFC + 3D VIDEO',
  },
  'ifc-3d-map-georeferenced': {
    source: 'docs/images/ciutadella-map-mode-real-viewer.png',
    publicCopy: 'ifc-3d-map-ciutadella-real-viewer.png',
    badge: { en: 'ACTUAL IFC + 3D MAP', es: 'IFC + MAPA 3D REAL' },
    shortTitle: 'IFC + 3D MAP',
  },
  'warehouse-ifc-moving-lidar-digital-twin': {
    source: 'public/blog/images/warehouse-ifc-moving-lidar-real-viewer.jpg',
    light: true,
    badge: { en: 'ACTUAL VIEWER · SIMULATED MOTION', es: 'VISOR REAL · MOVIMIENTO SIMULADO' },
    shortTitle: 'WAREHOUSE IFC + LIDAR',
  },
  'construction-progress-ifc-temporal-point-cloud': {
    source: 'public/blog/images/construction-progress-ifc-lidar-real-viewer.jpg',
    light: true,
    badge: { en: 'ACTUAL VIEWER · 4D REPLAY', es: 'VISOR REAL · REPLAY 4D' },
    shortTitle: '4D IFC + POINT CLOUD',
  },
  'utility-tunnel-ifc-mobile-lidar-inspection': {
    source: 'public/blog/images/utility-tunnel-ifc-lidar-real-viewer.jpg',
    light: true,
    badge: { en: 'ACTUAL VIEWER · MOBILE LIDAR REPLAY', es: 'VISOR REAL · REPLAY LIDAR MÓVIL' },
    shortTitle: 'TUNNEL IFC + MOBILE LIDAR',
  },
  // Live open-data twins (docs/DEMOS.md). Keyed by slug: these posts have no
  // translationKey of their own. The capture is already public (it is also the
  // live demo's poster), so there is nothing to copy.
  'barcelona-digital-twin-open-data': {
    source: 'public/blog/images/barcelona-digital-twin-open-data-capture.jpg',
    badge: { en: 'ACTUAL VIEWER · LIVE OPEN DATA', es: 'VISOR REAL · DATOS ABIERTOS EN VIVO' },
    shortTitle: 'BARCELONA LIVE TWIN',
  },
  'bus-terminal-digital-twin-mqtt': {
    source: 'public/blog/images/bus-terminal-digital-twin-mqtt-capture.jpg',
    badge: { en: 'ACTUAL VIEWER · LIVE MQTT DATA', es: 'VISOR REAL · DATOS MQTT EN VIVO' },
    shortTitle: 'HELSINKI LIVE TWIN',
  },
  'tokyo-transit-digital-twin-odpt': {
    source: 'public/blog/images/tokyo-transit-digital-twin-odpt-capture.jpg',
    badge: { en: 'ACTUAL VIEWER · LIVE ODPT DATA', es: 'VISOR REAL · DATOS ODPT EN VIVO' },
    shortTitle: 'TOKYO LIVE TWIN',
  },
  // The cluster around them (blog-twin-cluster-en.ts). Two heroes are
  // triptychs of real captures: three cities, and one square in three steps.
  'urban-digital-twin-live-examples': {
    source: 'public/blog/images/urban-digital-twin-live-examples-capture.jpg',
    badge: { en: 'ACTUAL VIEWER · THREE LIVE CITIES', es: 'VISOR REAL · TRES CIUDADES EN VIVO' },
    shortTitle: 'URBAN DIGITAL TWIN',
  },
  'bim-vs-digital-twin': {
    source: 'public/blog/images/bim-vs-digital-twin-capture.jpg',
    badge: { en: 'ACTUAL VIEWER · BIM → CITY → LIVE', es: 'VISOR REAL · BIM → CIUDAD → EN VIVO' },
    shortTitle: 'BIM VS DIGITAL TWIN',
  },
  'lod-bim-vs-citygml-level-of-detail': {
    source: 'public/blog/images/lod-bim-vs-citygml-level-of-detail-capture.jpg',
    badge: { en: 'ACTUAL VIEWER · IFC AMONG LOD1 BLOCKS', es: 'VISOR REAL · IFC ENTRE BLOQUES LOD1' },
    shortTitle: 'LOD: BIM VS CITYGML',
  },
  // Second wave (blog-twin-cluster2-en.ts).
  'digital-twin-maturity-levels': {
    source: 'public/blog/images/digital-twin-maturity-levels-capture.jpg',
    badge: { en: 'ACTUAL VIEWER · GUIDED TOUR, LIVE DATA', es: 'VISOR REAL · RECORRIDO GUIADO EN VIVO' },
    shortTitle: 'DIGITAL TWIN MATURITY',
  },
  'citygml-vs-ifc-vs-3d-tiles': {
    source: 'public/blog/images/citygml-vs-ifc-vs-3d-tiles-capture.jpg',
    badge: { en: 'ACTUAL VIEWER · IFC IN THE CITY MODEL', es: 'VISOR REAL · IFC EN EL MODELO DE CIUDAD' },
    shortTitle: 'CITYGML VS IFC VS 3D TILES',
  },
  'city-open-data-browser-test': {
    source: 'public/blog/images/city-open-data-browser-test-capture.jpg',
    badge: { en: 'ACTUAL VIEWER · OPEN DATA ON THE MAP', es: 'VISOR REAL · DATOS ABIERTOS EN EL MAPA' },
    shortTitle: 'CITY OPEN DATA TEST',
  },
  'real-time-city-data-freshness-test': {
    source: 'public/blog/images/real-time-city-data-freshness-test-capture.jpg',
    badge: { en: 'ACTUAL VIEWER · LIVE ODPT DATA, MEASURED', es: 'VISOR REAL · DATOS ODPT EN VIVO, MEDIDOS' },
    shortTitle: 'REAL-TIME DATA FRESHNESS',
  },
  // Rain-flood simulation: captures of real runs (scripts/og/capture-flood-shots.mjs).
  // Rain & slopes: the maquette of the bundled Chosica example (scripts/og/capture-hazard-shots.mjs).
  // 3D sketches: drawings plotted in the studio's engine (lib/sketch/showcase.ts) and one real IFC.
  '3d-sketching-online-draw-in-3d': { source: 'public/blog/images/3d-sketch-twisted-tower-browser-1600x900.jpg', badge: { en: 'REAL ENGINE · DRAW LIVE', es: 'MOTOR REAL · DIBUJA EN VIVO' }, shortTitle: '3D SKETCHING ONLINE' },
  'sketch-over-ifc-bim-model-redline': { source: 'public/blog/images/3d-sketch-redlines-over-ifc-model-1600x900.jpg', badge: { en: 'REAL IFC · SKETCH OVER IT', es: 'IFC REAL · BOCETA ENCIMA' }, shortTitle: 'SKETCH OVER IFC IN 3D' },
  'digital-twin-infrastructure-concept-sketch': { source: 'public/blog/images/3d-sketch-cable-stayed-bridge-monitoring-1600x900.jpg', badge: { en: 'ILLUSTRATION · LIVE DEMO', es: 'ILUSTRACIÓN · DEMO EN VIVO' }, shortTitle: 'SKETCH A DIGITAL TWIN' },
  'fast-ifc-viewer-browser-performance': {
    source: 'public/blog/images/fast-ifc-viewer-browser-performance-1600x900.jpg',
    badge: { en: 'ACTUAL VIEWER · MEASURED', es: 'VISOR REAL · CON MEDICIONES' },
    shortTitle: 'WHAT MAKES AN IFC VIEWER FAST',
  },
  'foldable-phone-ifc-viewer': {
    source: 'public/blog/images/foldable-ifc-viewer-book-posture.jpg',
    badge: { en: 'ACTUAL VIEWER · TWO SCREENS', es: 'VISOR REAL · DOS PANTALLAS' },
    shortTitle: 'IFC ON FOLDABLE PHONES',
  },
  'rainfall-landslide-hazard-map-kmz': {
    source: 'public/blog/images/rainfall-landslide-hazard-map-kmz-capture.jpg',
    badge: { en: 'ACTUAL VIEWER · RAIN & SLOPES', es: 'VISOR REAL · LLUVIA Y LADERAS' },
    shortTitle: 'CRITICAL RAINFALL MAP',
  },
  'flood-simulation-ifc-model-online': {
    source: 'public/blog/images/flood-simulation-ifc-max-depth.jpg',
    badge: { en: 'ACTUAL VIEWER · FLOOD SIMULATION', es: 'VISOR REAL · SIMULACIÓN DE INUNDACIÓN' },
    shortTitle: 'IFC FLOOD SIMULATION',
  },
  'buried-rivers-flood-risk-openstreetmap': {
    source: 'public/blog/images/flood-buried-river-neighbours.jpg',
    badge: { en: 'ACTUAL VIEWER · OSM WATERCOURSES', es: 'VISOR REAL · CAUCES DE OSM' },
    shortTitle: 'BURIED RIVERS',
  },
  'flood-hazard-depth-velocity-explained': {
    source: 'public/blog/images/flood-speed-flow-lines.jpg',
    badge: { en: 'ACTUAL VIEWER · WATER SPEED', es: 'VISOR REAL · VELOCIDAD DEL AGUA' },
    shortTitle: 'FLOOD HAZARD',
  },
}
