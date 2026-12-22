// One example for each entry of the reference, keyed by its first method.
// scripts/sdk-docs-examples.test.ts compiles them all against the published
// types, so an example that does not match the SDK cannot be published.
export const EXAMPLES = {
  IfcViewer: `const viewer = new IfcViewer("#viewer", {
  ui: "minimal",
  accent: "#0a8481",
  lang: "es",
});`,
  create: `const viewer = await IfcViewer.create("#viewer", { validate: false });
await viewer.add("house.ifc", bytes);`,
  add: `const bytes = await file.arrayBuffer();
const model = await viewer.add(file.name, bytes);
console.log(model.modelId, model.elementCount);`,
  addFromUrl: `const model = await viewer.addFromUrl("https://example.com/house.ifc");`,
  addFiles: `input.addEventListener("change", async () => {
  const results = await viewer.addFiles(input.files!);
  for (const r of results) {
    if (!r.ok) showError(r.name, r.error.message);
  }
});`,
  removeModel: `viewer.removeModel(model.modelId);`,
  clear: `viewer.clear();`,
  select: `viewer.select(1234);                       // expressID in the active model
viewer.select("2O2Fr$t4X7Zf8NOew3FLOH");   // GlobalId, in whichever model has it`,
  setView: `viewer.setView("top");`,
  frame: `await viewer.frame({ view: "iso", fill: 0.9 });
await viewer.frame({ azimuth: 200, elevation: 35, animate: false });`,
  'frame-2': `const [door] = await viewer.findElements({ ifcClass: "IfcDoor", limit: 1 });
await viewer.frame(door.expressId, door.modelId, { view: "front" });`,
  fit: `viewer.fit();     // the active model, from the current angle
viewer.reset();   // the starting camera`,
  setCamera: `viewer.setCamera({ x: 20, y: 12, z: 20 }, { x: -1, y: -0.5, z: -1 });`,
  getCamera: `const camera = await viewer.getCamera();
localStorage.setItem("view", JSON.stringify(camera));`,
  lookAt: `await viewer.lookAt({ x: 52, y: 29, z: 24 }, { x: 18, y: 7, z: -11 });`,
  setWalkMode: `await viewer.setWalkMode(true, { speed: 1.4 });`,
  getWalkState: `const { active, speed } = await viewer.getWalkState();`,
  isolate: `viewer.isolate("IfcWall");
viewer.isolate();             // everything again`,
  showAll: `viewer.showAll();`,
  hideElements: `const slabs = await viewer.findElements({ ifcClass: "IfcSlab", modelId });
viewer.hideElements(slabs.map((s) => s.expressId), modelId);
viewer.showElements([slabs[0].expressId], modelId);`,
  setModelVisible: `await viewer.setModelVisible(modelId, false);`,
  setModelOpacity: `await viewer.setModelOpacity(0.25, modelId);   // structure as context`,
  isolateModel: `await viewer.isolateModel(modelId);
await viewer.isolateModel(null);   // all of them again`,
  setBackground: `await viewer.setBackground("white");
await viewer.setBackground("#dfe7ea,#ffffff");   // top, bottom`,
  getBackground: `const background = await viewer.getBackground();`,
  setAccent: `await viewer.setAccent("#0a8481");`,
  setClientMode: `await viewer.setClientMode(true);`,
  setRenderQuality: `await viewer.setRenderQuality("quality");
const image = await viewer.screenshot();`,
  setSolar: `const sun = await viewer.setSolar({ date: "12-21", time: "09:30" });`,
  getSolar: `const sun = await viewer.getSolar();`,
  setSiteContext: `const site = await viewer.setSiteContext({ terrain: true, buildings: true });
showCredits(site.attributions);   // the map sources ask for this`,
  getSiteContext: `const site = await viewer.getSiteContext();`,
  openScene: `await viewer.openScene("https://example.com/campus.scene.json");`,
  exportScene: `const { link, sources } = await viewer.exportScene({ title: "Campus" });`,
  packScene: `const packed = await packScene(scene);
if (packed) location.href = "https://www.ifcvieweronline.eu/#scene=" + packed;`,
  getLayerPresets: `const presets = await viewer.getLayerPresets();`,
  addLayer: `// Your own sensors, read again every 60 seconds
const layer = await viewer.addLayer({
  url: "https://example.com/sensors.geojson",
  name: "Sensors",
  live: 60,
});`,
  getLayers: `const layers = await viewer.getLayers();`,
  setLayerVisible: `await viewer.setLayerVisible(layer.id, false);`,
  frameLayer: `await viewer.frameLayer(layer.id);`,
  removeLayer: `await viewer.removeLayer(layer.id);`,
  getTwin: `const twin = await viewer.getTwin();
const alerting = twin.bindings.filter((b) => b.alerting);`,
  addSection: `const { levels } = await viewer.getSections();
const cut = await viewer.addSection({ level: levels?.[0].name });
viewer.setView("top");   // a floor plan`,
  updateSection: `await viewer.updateSection(cut.id, { offset: 4.2 });`,
  removeSection: `await viewer.removeSection(cut.id);
await viewer.removeSection();   // all of them`,
  setSectionBox: `viewer.select(1234);
await viewer.setSectionBox("selection");
await viewer.setSectionBox(false);`,
  getSections: `const { levels } = await viewer.getSections();`,
  startTour: `await viewer.startTour("client-walkthrough", { autoplay: true });`,
  playTour: `await viewer.playTour({
  title: "The house",
  steps: [
    { position: { x: 52, y: 29, z: 24 }, target: { x: 18, y: 7, z: 0 }, caption: "The site" },
    { position: { x: 18, y: 40, z: 11 }, target: { x: 18, y: 0, z: 10 }, caption: "Structure" },
  ],
}, { autoplay: 6000 });`,
  nextTourStep: `next.onclick = () => viewer.nextTourStep();
back.onclick = () => viewer.prevTourStep();
await viewer.goToTourStep(0);`,
  setTourAutoplay: `await viewer.setTourAutoplay(8000);   // 8 s per stop
await viewer.setTourAutoplay(false);`,
  stopTour: `await viewer.stopTour();`,
  getTour: `const tour = await viewer.getTour();`,
  getPresentationRecipes: `const recipes = await viewer.getPresentationRecipes();`,
  createPresentation: `viewer.on("presentation-progress", (p) => { bar.value = p.progress ?? 0; });
await viewer.createPresentation("linkedin-teaser", { title: "The house", targetSec: 20 });`,
  exportPresentation: `const video = await viewer.exportPresentation({ resolution: 1080 });
player.src = URL.createObjectURL(new Blob([video.bytes], { type: video.mimeType }));`,
  closePresentation: `await viewer.closePresentation();`,
  getCoverOptions: `const catalog = await viewer.getCoverOptions();`,
  createCover: `await viewer.createCover({
  recipe: "pinterest",
  text: { title: "The house", location: "Barcelona" },
});`,
  getCover: `const cover = await viewer.getCover();`,
  exportCover: `const { bytes: png, mimeType } = await viewer.exportCover({ type: "png" });`,
  closeCover: `await viewer.closeCover();`,
  activate: `const viewer = new IfcViewer("#figure", { lazy: true, poster: "/house.jpg" });
start.onclick = () => viewer.activate();`,
  bindSteps: `const unbind = viewer.bindSteps([
  { el: "#intro", frame: { view: "iso" } },
  { el: "#walls", isolate: "IfcWall", frame: { azimuth: 200, elevation: 20 } },
  { el: "#sun", isolate: null, solar: { active: true, time: "19:30" } },
]);`,
  setTurntable: `await viewer.setTurntable(6);       // degrees per second
await viewer.setTurntable(false);`,
  toggleFullscreen: `expand.onclick = () => viewer.toggleFullscreen();`,
  setPaused: `await viewer.setPaused(document.hidden);`,
  getGroups: `const { groups } = await viewer.getGroups();`,
  createGroup: `const groupId = await viewer.createGroup("Building A", [modelId]);`,
  renameGroup: `await viewer.renameGroup(groupId, "Building A, phase 2");
await viewer.deleteGroup(groupId);`,
  assignToGroup: `await viewer.assignToGroup(modelId, groupId);
await viewer.assignToGroup(modelId, null);   // back to automatic`,
  setGroupVisible: `await viewer.setGroupVisible(groupId, false);
await viewer.isolateGroup(groupId);
await viewer.isolateGroup(null);`,
  frameGroup: `await viewer.frameGroup(groupId);`,
  setMeasureTool: `await viewer.setMeasureTool("distance");
await viewer.setMeasureTool("none");`,
  getMeasurements: `const { items } = await viewer.getMeasurements();
const lengths = items.map((m) => m.value);   // metres, m² or degrees`,
  clearMeasurements: `await viewer.clearMeasurements();`,
  getModels: `const models = await viewer.getModels();
const total = models.reduce((n, m) => n + m.elementCount, 0);`,
  findElements: `const doors = await viewer.findElements({ ifcClass: "IfcDoor", limit: 200 });
doors.forEach((d) => addRow(d.name, d.globalId));`,
  getElement: `const el = await viewer.getElement("2O2Fr$t4X7Zf8NOew3FLOH");
const walls = el?.effectivePropertySets?.find((s) => s.name === "Pset_WallCommon");
const fire = walls?.properties.find((p) => p.name === "FireRating")?.value;`,
  getProductData: `const data = await viewer.getProductData();
data.types.forEach((t) => addRow(t.type, t.count, t.volume));   // m³`,
  validate: `const { qualityScore, errors } = await viewer.validate(modelId);`,
  getValidation: `const last = await viewer.getValidation();
if (last) showScore(last.qualityScore);`,
  getValidationStatus: `const { status } = await viewer.getValidationStatus();`,
  getStats: `const { models } = await viewer.getStats();
models[0].categories.forEach((c) => addRow(c.label, c.count));`,
  getIssues: `const { issues } = await viewer.getIssues({ severity: "error", limit: 50 });`,
  screenshot: `image.src = await viewer.screenshot();   // PNG data URL`,
  exportModel: `const glb = await viewer.exportModel({ format: "glb" });
const blob = new Blob([glb.bytes], { type: glb.mimeType });`,
  compare: `const { changes } = await viewer.compare({
  base: "https://example.com/house-v1.ifc",
  head: "https://example.com/house-v2.ifc",
});`,
  openPanel: `viewer.openPanel("properties");
viewer.closePanel();`,
  getPanels: `const { open, available } = await viewer.getPanels();`,
  setPanels: `viewer.setPanels(["scene", "properties"]);`,
  addPointCloud: `const cloudId = await viewer.addPointCloud("scan.laz", bytes);
await viewer.fitPointCloud(cloudId);`,
  addPointCloudFromUrl: `const cloudId = await viewer.addPointCloudFromUrl("https://example.com/scan.laz");`,
  listPointClouds: `const clouds = await viewer.listPointClouds();
const cut = clouds.filter((c) => c.truncated);   // not every point fits`,
  removePointCloud: `await viewer.removePointCloud(cloudId);
await viewer.clearPointClouds();`,
  setPointCloudVisible: `await viewer.setPointCloudVisible(cloudId, false);`,
  fitPointCloud: `await viewer.fitPointCloud(cloudId);`,
  setPointCloudDisplay: `await viewer.setPointCloudDisplay({ colorMode: "elevation", pointSize: 2 });`,
  inspectPointCloud: `await viewer.inspectPointCloud(true);
viewer.on("pointcloud-picked", (p) => showPoint(p.sourcePosition));`,
  setPointCloudPlacement: `await viewer.setPointCloudPlacement({ x: 12.4, yawDeg: 90 }, cloudId);`,
  setPointCloudUpAxis: `await viewer.setPointCloudUpAxis("y", cloudId);`,
  addMesh: `const meshId = await viewer.addMesh([
  { name: "crane.gltf", bytes: gltf },
  { name: "crane.bin", bytes: bin },
]);`,
  addMeshFromUrl: `const meshId = await viewer.addMeshFromUrl("https://example.com/crane.glb");`,
  listMeshes: `const meshes = await viewer.listMeshes();`,
  removeMesh: `await viewer.removeMesh(meshId);
await viewer.clearMeshes();`,
  setMeshVisible: `await viewer.setMeshVisible(false, meshId);`,
  fitMesh: `await viewer.fitMesh(meshId);`,
  setMeshPlacement: `await viewer.setMeshPlacement({ x: 4, z: -8, yawDeg: 45 }, meshId);`,
  setMeshUpAxis: `await viewer.setMeshUpAxis("z", meshId);`,
  setMeshUnit: `await viewer.setMeshUnit(0.001, meshId);   // the file was in millimetres`,
  checkIds: `const xml = await fetch("/requirements.ids").then((r) => r.text());
const { specs } = await viewer.checkIds(xml);
const failed = specs.filter((s) => s.status === "fail");`,
  checkEir: `const result = await viewer.checkEir({
  name: "Doors",
  rules: [
    { type: "requiredProperty", entity: "IfcDoor", property: "FireRating", severity: "error" },
  ],
});`,
  setLanguage: `viewer.setLanguage("ja");`,
  getLanguages: `const codes = viewer.getLanguages();   // ["en", "es", …]`,
  whenReady: `await viewer.whenReady();`,
  isReady: `if (viewer.isReady) hideSpinner();`,
  on: `const off = viewer.on("element-selected", (e) => showCard(e.globalId, e.name));
off();   // stop listening`,
  off: `viewer.off("element-selected", listener);`,
  dispose: `viewer.dispose();   // removes the iframe and every listener`,
}

export const CLOUD_EXAMPLES = {
  IfcCloud: `const cloud = new IfcCloud({
  clientId: "ifca_AbCdEfGhIjKlMnOpQrStUvWx",
  scopes: ["models:read"],
});`,
  ready: `await cloud.ready;
render(cloud.isSignedIn);`,
  isSignedIn: `button.hidden = cloud.isSignedIn;`,
  onChange: `const stop = cloud.onChange((signedIn) => render(signedIn));`,
  signIn: `button.onclick = () => cloud.signIn();
phoneButton.onclick = () => cloud.signIn({ mode: "redirect" });`,
  signOut: `await cloud.signOut();`,
  getAccount: `const { plan, workspace, storage } = await cloud.getAccount();
const free = storage.limitBytes - storage.usedBytes;`,
  listModels: `let after: string | undefined;
do {
  const page = await cloud.listModels({ search: "house", limit: 50, after });
  page.models.forEach((m) => addRow(m.name, m.version));
  after = page.next ?? undefined;
} while (after);`,
  getVersions: `const versions = await cloud.getVersions(model);`,
  download: `const { name, bytes: ifc } = await cloud.download(model, {
  onProgress: (p) => { bar.value = p.percent; },
});`,
  upload: `const saved = await cloud.upload(file, {
  name: "House",   // a new file under the same name is its next version
  onProgress: (p) => { bar.value = p.percent; },
});`,
  open: `const loaded = await cloud.open(viewer, model);`,
}

export const ACCOUNT_SAMPLES = {
  sign: `import { IfcViewer, IfcCloud, IfcCloudError } from "URL";

const viewer = new IfcViewer("#viewer");
const cloud = new IfcCloud({ clientId: "ifca_AbCdEfGhIjKlMnOpQrStUvWx" });

signInButton.onclick = async () => {
  try {
    await cloud.signIn();                       // opens our window
  } catch (e) {
    if (e instanceof IfcCloudError) showMessage(e.code);
  }
};`,
  list: `const { models } = await cloud.listModels({ search: "house" });

for (const model of models) {
  addRow(model.name, model.version, () => cloud.open(viewer, model));
}`,
  save: `const cloud = new IfcCloud({
  clientId: "ifca_AbCdEfGhIjKlMnOpQrStUvWx",
  scopes: ["models:write"],                     // reading is included
});

const saved = await cloud.upload(file, {
  onProgress: (p) => { bar.value = p.percent; },
});
console.log(saved.name, saved.version);         // "House" 3`,
  session: `await cloud.ready;                              // after a reload or a redirect
cloud.onChange((signedIn) => render(signedIn)); // also when access is withdrawn
render(cloud.isSignedIn);`,
}
