# IFC Viewer SDK 1.22.0

Insert the same browser viewer into your CDE, digital twin, or internal project tools. Load IFC data straight from your app while every model is parsed on the client.

- Module: https://www.ifcvieweronline.eu/sdk/ifc-viewer.es.js
- Pinned: https://www.ifcvieweronline.eu/sdk/1.22.0/ifc-viewer.es.js (integrity sha384-Pc/OTEMyofjtEAbvgVgbAatfOBXxUYmNpYcpZ60n80JjErc7g91nyjjgGeh88iLy)
- Types, with a comment on every field: https://www.ifcvieweronline.eu/sdk/ifc-viewer.es.d.ts
- Documentation: https://www.ifcvieweronline.eu/sdk/

## Quick start

### JavaScript

```html
<div id="viewer" style="height:520px"></div>
<script type="module">
  import { IfcViewer } from "https://www.ifcvieweronline.eu/sdk/ifc-viewer.es.js";

  const viewer = new IfcViewer("#viewer");

  // Load IFC bytes from your app — nothing is uploaded
  const bytes = await fetch("/models/project.ifc").then(r => r.arrayBuffer());
  await viewer.add("project.ifc", bytes);
</script>
```

### Web component

```html
<script type="module" src="https://www.ifcvieweronline.eu/sdk/ifc-viewer.es.js"></script>

<ifc-viewer model="https://your-cde.com/model.ifc" ui="minimal" accent="#3fa866"
            style="display:block;height:520px"></ifc-viewer>
```

### React

```jsx
import { useEffect, useRef } from "react";
import { IfcViewer } from "https://www.ifcvieweronline.eu/sdk/ifc-viewer.es.js";

export function ModelViewer({ url }) {
  const host = useRef(null);

  useEffect(() => {
    const viewer = new IfcViewer(host.current, { model: url });
    return () => viewer.dispose();   // StrictMode-safe teardown
  }, [url]);

  return <div ref={host} style={{ height: 520 }} />;
}
```

### Vue

```html
<script setup>
import { onMounted, onUnmounted, ref } from "vue";
import { IfcViewer } from "https://www.ifcvieweronline.eu/sdk/ifc-viewer.es.js";

const host = ref(null);
let viewer;
onMounted(() => { viewer = new IfcViewer(host.value, { model: "https://host/m.ifc" }); });
onUnmounted(() => viewer && viewer.dispose());
</script>

<template>
  <div ref="host" style="height: 520px" />
</template>
```

## What leaves the browser

- **A file you pass with add() or addFiles()**: Nowhere. It is read and drawn on the visitor’s own device.
- **A model given by URL**: The visitor’s browser asks your server for it, not ours.
- **Map, buildings and data layers**: Off until you turn them on. Then the public map servers see the visitor’s IP and the area shown.
- **Usage events and the Health Score**: To us, anonymous, without file names or contents. Off with analytics: false, and when the browser sends GPC or DNT.
- **A model saved with cloud.upload()**: To the workspace of the customer who signed in, and only after they allowed it.

If your site sends a CSP, these are the two sources the viewer needs. Your policy keeps applying to your page; the viewer’s own work happens under ours, in a separate origin that cannot read your page.

```
Content-Security-Policy:
  script-src https://www.ifcvieweronline.eu;
  frame-src https://www.ifcvieweronline.eu;
```

## Load many kinds of data

addFiles() takes a file input or a drop as it comes, sorts the files and sends each to the right place. Use the methods in the last column when you already know what you have.

| Data | Files | Methods |
|---|---|---|
| Loading models | .ifc | add, addFromUrl |
| Point clouds | .las .laz .ply .pcd .xyz .pts .asc .txt | addPointCloud, addPointCloudFromUrl |
| Imported 3D models | .glb .gltf .obj + .bin .mtl .png .jpg | addMesh, addMeshFromUrl |
| Data layers and twin | .geojson .json | addLayer |
| IDS & EIR compliance | .ids | checkIds |

## Customers and their models

Let the people who already pay for IFC Viewer Online sign in from your tool, open the models in their workspace and save new ones. They keep their password; you never see it, and you need no server.

**Not open yet.** The code is in the SDK and the calls below will not change without a new version, but the service is still closed: today signIn() rejects with service_disabled. Write to us if you want to try it first.

### Register your app

In your workspace, open API, then Apps. Give it a name your customers will recognise and the exact addresses of the pages that sign people in. You get a client id that starts with ifca_. It is public: it can sit in your page’s code. There is no secret to protect.

### Sign a customer in

Call signIn() directly inside the click, or the browser blocks the window. Our page shows your app’s name, its address and what it asks for, and the customer allows it or not. On phones, use { mode: "redirect" }: the page leaves and comes back signed in.

```js
import { IfcViewer, IfcCloud, IfcCloudError } from "https://www.ifcvieweronline.eu/sdk/1.22.0/ifc-viewer.es.js";

const viewer = new IfcViewer("#viewer");
const cloud = new IfcCloud({ clientId: "ifca_AbCdEfGhIjKlMnOpQrStUvWx" });

signInButton.onclick = async () => {
  try {
    await cloud.signIn();                       // opens our window
  } catch (e) {
    if (e instanceof IfcCloudError) showMessage(e.code);
  }
};
```

### List and open their models

listModels() returns the newest version of each model. open() downloads it, checks it against its SHA-256 and hands it to the viewer.

```js
const { models } = await cloud.listModels({ search: "house" });

for (const model of models) {
  addRow(model.name, model.version, () => cloud.open(viewer, model));
}
```

### Save a model

Ask for models:write. A file with the name of an existing model becomes its next version, and the very same file is never uploaded twice. It counts against the customer’s storage, not yours.

```js
const cloud = new IfcCloud({
  clientId: "ifca_AbCdEfGhIjKlMnOpQrStUvWx",
  scopes: ["models:write"],                     // reading is included
});

const saved = await cloud.upload(file, {
  onProgress: (p) => { bar.value = p.percent; },
});
console.log(saved.name, saved.version);         // "House" 3
```

### Follow the session

It lasts for the tab, reloads included, and renews itself. It ends when the customer signs out, closes the tab or withdraws access: onChange() tells you.

```js
await cloud.ready;                              // after a reload or a redirect
cloud.onChange((signedIn) => render(signedIn)); // also when access is withdrawn
render(cloud.isSignedIn);
```

### Error codes

- `service_disabled`: The service is not open yet, or is paused.
- `signed_out`: No session, or it has ended. Show your sign-in button.
- `access_denied`: The customer said no.
- `cancelled`: The window was closed without an answer.
- `popup_blocked`: signIn() was not called inside a click. Use mode: "redirect".
- `plan_required`: The customer’s plan does not include it.
- `approval_required`: A manager of the company has to approve your app first.
- `insufficient_scope · forbidden`: Your app did not ask for it, or the person’s role does not allow it.
- `storage_full · file_too_large`: No room left in the workspace, or the file is over the plan’s limit.
- `upload_missing · upload_mismatch · corrupt_download`: The file did not arrive whole. Try again.
- `not_found`: The model no longer exists, or this person cannot see it.
- `rate_limited`: Too many calls. Wait retryAfter seconds.
- `network · internal`: No connection, or something failed on our side. The session is kept: try again.

### IfcCloud

```ts
new IfcCloud(options: IfcCloudOptions)
```

clientId is required. scopes, redirectUri, storage and baseUrl have safe defaults. Since 1.22.

```js
const cloud = new IfcCloud({
  clientId: "ifca_AbCdEfGhIjKlMnOpQrStUvWx",
  scopes: ["models:read"],
});
```

### ready

```ts
ready: Promise<void>
```

Settles once a sign-in that came back to this page has finished. Await it before reading isSignedIn. Since 1.22.

```js
await cloud.ready;
render(cloud.isSignedIn);
```

### isSignedIn

```ts
isSignedIn: boolean
```

Whether there is a session. Since 1.22.

```js
button.hidden = cloud.isSignedIn;
```

### onChange

```ts
onChange(
  listener: (signedIn: boolean) => void,
): () => void
```

Called with true or false when the session starts or ends. Returns the function that stops it. Since 1.22.

```js
const stop = cloud.onChange((signedIn) => render(signedIn));
```

### signIn

```ts
signIn(
  options?: { mode?: 'popup' | 'redirect' },
): Promise<void>
```

Ask the customer to sign in and allow your app, in a window or by leaving the page and coming back. Since 1.22.

```js
button.onclick = () => cloud.signIn();
phoneButton.onclick = () => cloud.signIn({ mode: "redirect" });
```

### signOut

```ts
signOut(): Promise<void>
```

End the connection here and on our server. It never fails. Since 1.22.

```js
await cloud.signOut();
```

### getAccount

```ts
getAccount(): Promise<CloudAccount>
```

Plan, role, what your app may do, workspace and space left. No name and no e-mail. Since 1.22.

```js
const { plan, workspace, storage } = await cloud.getAccount();
const free = storage.limitBytes - storage.usedBytes;
```

### listModels

```ts
listModels(
  options?: { search?: string; limit?: number; after?: string } & Pick<CloudRequestOptions, 'signal'>,
): Promise<{ models: CloudModel[]; next: string | null }>
```

The newest version of each model, by name. Pass next back as after for the following page. Since 1.22.

```js
let after: string | undefined;
do {
  const page = await cloud.listModels({ search: "house", limit: 50, after });
  page.models.forEach((m) => addRow(m.name, m.version));
  after = page.next ?? undefined;
} while (after);
```

### getVersions

```ts
getVersions(
  model: CloudModel | string,
): Promise<CloudModel[]>
```

Every version of a model, newest first. Since 1.22.

```js
const versions = await cloud.getVersions(model);
```

### download

```ts
download(
  model: CloudModel | string,
  options?: CloudRequestOptions,
): Promise<{ name: string; bytes: ArrayBuffer }>
```

The bytes of a model, checked against its SHA-256. Since 1.22.

```js
const { name, bytes: ifc } = await cloud.download(model, {
  onProgress: (p) => { bar.value = p.percent; },
});
```

### upload

```ts
upload(
  file: File | { name: string; bytes: ArrayBuffer | Uint8Array | Blob },
  options?: { name?: string } & CloudRequestOptions,
): Promise<CloudModel>
```

Store an IFC in the customer’s workspace. Needs models:write. Since 1.22.

```js
const saved = await cloud.upload(file, {
  name: "House",   // a new file under the same name is its next version
  onProgress: (p) => { bar.value = p.percent; },
});
```

### open

```ts
open<T>(
  viewer: ModelTarget<T>,
  model: CloudModel | string,
  options?: CloudRequestOptions,
): Promise<T>
```

Download a model and show it in the viewer. Since 1.22.

```js
const loaded = await cloud.open(viewer, model);
```

## Recipes

### Mount & ready

new IfcViewer(target) mounts immediately and queues commands until the viewer is ready. await IfcViewer.create(target) (or whenReady()) gives you an instance you can use straight away.

```js
// queues commands until ready
const viewer = new IfcViewer("#viewer");

// …or await an instance that is ready to use
const viewer = await IfcViewer.create("#viewer");
```

### Bytes vs. URL

add(name, bytes) streams bytes you already have — no CORS, nothing uploaded; the buffer is transferred (detached), so pass a copy if you still need it. addFromUrl(url) fetches a public, CORS-enabled URL instead.

```js
// you already have the bytes — no CORS, nothing uploaded
await viewer.add("a.ifc", bytes);

// …or load a public, CORS-enabled URL
await viewer.addFromUrl("https://host/b.ifc");
```

### Events

Subscribe with on(event, cb), which returns an unsubscribe function. You get ready, model-progress, model-loaded, validation-completed, model-error, element-selected, pointcloud-picked and map-feature-picked — the three things a scene is made of, on three events.

```js
const off = viewer.on("model-loaded", (m) => {
  console.log(m.fileName, m.elementCount);
});
// later: off();
```

### Queries

Pull data on demand: getModels, getElement, getValidation, getStats, getIssues, checkIds, checkEir, screenshot. Each is request/response and rejects after a timeout (30 s; IDS / EIR up to 120 s).

```js
const models = await viewer.getModels();
const { qualityScore } = await viewer.getValidation();
const png = await viewer.screenshot();
```

### Element inspector

Click in 3D, read the IFC property sets into your own panel.

```js
viewer.on("element-selected", async (e) => {
  const data = await viewer.getElement(e.expressId, e.modelId);
  renderPanel(data.name, data.globalId, data.propertySets);
});
```

### Health Score widget

Surface the model’s quality score and issue counts in your dashboard.

```js
viewer.on("validation-completed", (v) => {
  setScore(v.qualityScore);                 // 0–100, or null
  setCounts(v.errors, v.warnings, v.info);
});
```

### IDS compliance check

Validate against a buildingSMART IDS and list pass / fail per spec.

```js
const ids = await fetch("/specs/project.ids").then(r => r.text());
const res = await viewer.checkIds(ids);     // runs in a worker

res.specs.forEach((spec) => {
  row(spec.name, spec.status, spec.passedCount + "/" + spec.applicableCount);
  spec.failures.forEach((f) => onClick(() => viewer.select(f.expressId, f.modelId)));
});
```

### EIR / BIM Validation

Run an editable EIR profile (ISO 19650-style) — no .ids file needed. Failures carry the element GlobalId.

```js
// An editable EIR profile — object, JSON, or the compact shorthand below.
const profile = {
  name: "Door QA",
  rules: [
    { type: "requiredProperty", entity: "IfcDoor", property: "FireRating", severity: "error" },
    { type: "allowedValues", entity: "IfcDoor", property: "FireRating",
      values: ["EI30", "EI60", "EI90"], severity: "warning" },
  ],
};
const res = await viewer.checkEir(profile);   // same IdsResult as checkIds
res.specs.forEach((spec) => {
  spec.failures.forEach((f) => row(spec.name, f.globalId, f.reasons.join(" · ")));
});
```

### A product sheet in your app

Pin the version, hand over the file, and show what the manufacturer put in the type: U-value, wind load class, manufacturer.

```js
import { IfcViewer } from "https://www.ifcvieweronline.eu/sdk/1.22.0/ifc-viewer.es.js";

const viewer = await IfcViewer.create("#product-3d", {
  ui: "embed",               // 3D + properties, Validate and Measure only
  panels: ["properties"],
  lang: "es",
});
const bytes = await fetch(product.ifcUrl).then(r => r.arrayBuffer());
await viewer.add("V-70-PR.ifc", bytes);                      // framed for you

// The product, by class (or by its GlobalId) — no expressIDs to know
const [win] = await viewer.findElements({ ifcClass: "IfcWindow" });

// What the manufacturer put in the type (IfcWindowType → HasPropertySets)
const el = await viewer.getElement(win.globalId);
const pset = (name) => el.effectivePropertySets.find(s => s.name === name);
const uw = pset("Pset_WindowCommon")?.properties.find(p => p.name === "ThermalTransmittance");
console.log(el.typeName, el.globalId, uw?.value, uw?.unit);   // "Ventana V-70 practicable" … 1.2 "W/(m²·K)"

const { qualityScore } = await viewer.validate();             // Health Score, on demand

// Declared performance per EN 14351-1: wind, water, acoustics, Uw, g / τv, DoP
const en = await viewer.checkEir("builtin-en14351-1");
const missing = en.specs.filter(s => s.status === "fail").map(s => s.name);
```

### Floor plan and measurements

Cut a plan at a named storey, then let the reader measure — and read the results back in SI units.

```js
const { levels } = await viewer.getSections();
await viewer.addSection({ level: levels[0].name });   // floor plan, 1.2 m up
viewer.setView("top");

await viewer.setMeasureTool("distance");
viewer.on("measurements-changed", ({ items }) => {
  // value is SI — metres, m², degrees — whatever the viewer displays
  render(items.map((m) => m.kind + ": " + m.value?.toFixed(2)));
});
```

### A scene for a blog post

White background, the model on its site, and the evening shadow of the summer solstice — declared up front, no clicks.

```js
// Declared up front: the iframe boots with all of it, no clicks, no flash.
const viewer = await IfcViewer.create("#viewer", {
  model: "https://example.com/house.ifc",
  ui: "client",
  background: "white",
  map: ["terrain", "buildings"],   // your page declares tile consent
  solar: "06-21T19:30",            // summer solstice, site-local
});

// …or change the story as the reader scrolls
await viewer.setSolar({ date: "12-21", time: "09:30" });
const { attributions } = await viewer.getSiteContext(); // show these
```

### A model inside an article

ui: 'article' is the canvas alone, framed so the model fills it, with a wheel that lets the reader keep scrolling. Pick the angle with frame().

```js
const viewer = new IfcViewer("#figure", {
  ui: "article",            // canvas only, tight iso framing, wheel scrolls the page
  model: "https://example.com/pavilion.ifc",
  lazy: true,               // nothing loads until the reader asks
  poster: "/img/pavilion.jpg",
  posterTitle: "The pavilion, live",
  aspectRatio: "16/10",     // no layout shift from poster to viewer
  background: "auto",       // paper on a light page, studio on a dark one
  turntable: true,          // a slow turn until the reader takes over
  fullscreenButton: true,
  validate: false,
});
```

### A story that moves with the text

Pin the viewer and let each paragraph set the shot: isolate the walls, swing round, bring in the evening sun.

```js
// <div id="figure" style="position:sticky;top:1rem"></div>
// <p id="s1">…</p> <p id="s2">…</p> <p id="s3">…</p>
const viewer = new IfcViewer("#figure", { ui: "article", aspectRatio: "16/10", model: url });
viewer.bindSteps([
  { el: "#s1", frame: { view: "iso" } },
  { el: "#s2", isolate: "IfcWall", frame: { azimuth: 225, elevation: 20 } },
  { el: "#s3", isolate: null, solar: { active: true, date: "06-21", time: "19:30" } },
]);
```

### A guided tour in an article

Author the stops once with getCamera(), then let the tour run by itself next to your text.

```js
// 1. Once, while writing the post: frame each view and copy the camera.
console.log(JSON.stringify(await viewer.getCamera()));

// 2. In the page: play the stops, self-running, next to your text.
await viewer.playTour({
  title: "Casa Poblenou",
  steps: [
    { position: { x: 52, y: 29, z: 24 }, target: { x: 18, y: 7, z: -11 }, caption: "The site" },
    { position: { x: 18, y: 40, z: 11 }, target: { x: 18, y: 0, z: 10 },
      caption: "Structure", isolate: ["IfcColumn", "IfcSlab"] },
  ],
}, { autoplay: 6000 });
viewer.on("tour-step", ({ index, caption }) => highlightParagraph(index));
```

### A video of the model, from your page

Generate a presentation with a recipe and get the MP4 back — no screen recording, no upload.

```js
viewer.on("presentation-progress", ({ stage, progress }) => bar.value = progress ?? 0);
await viewer.createPresentation("linkedin-teaser", { title: "Casa Poblenou", targetSec: 20 });

const { bytes, mimeType } = await viewer.exportPresentation({ resolution: 1080 });
video.src = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
```

### A cover for your post

Generate a Pinterest pin or a LinkedIn card of the model, with your title, and get the PNG back.

```js
await viewer.createCover({
  recipe: "pinterest",
  text: { title: "Casa Poblenou", location: "Barcelona", website: "https://example.com" },
});
const { bytes, mimeType } = await viewer.exportCover({ type: "png" });
img.src = URL.createObjectURL(new Blob([bytes], { type: mimeType }));
```

### A live city twin in your page

Open a published scene, react to its alerts and clicks, add your own live source next to it, and hand out a link to the result.

```js
const viewer = new IfcViewer("#twin", {
  ui: "client",
  scene: "https://www.ifcvieweronline.eu/scenes/barcelona-placa-catalunya.scene.json",
});
viewer.on("alert", (a) => { if (a.kind === "start") notify(a.name + ": " + a.rule) });
viewer.on("layer-feature-picked", (f) => showCard(f.layer, f.properties));

// Your own live source next to the scene's (GeoJSON with CORS, every 60 s)
await viewer.addLayer({ url: "https://example.org/sensors.geojson", live: 60 });
const { link, sources } = await viewer.exportScene({ title: "Our twin" });
```

### Theme to your brand

Match the viewer to your product with one accent colour.

```js
new IfcViewer("#viewer", { accent: "#3fa866" });

// …or on the web component:
// <ifc-viewer accent="#3fa866" model="…"></ifc-viewer>
```

### Language picker

Build a selector from the languages the viewer ships with.

```js
// build a <select> from the bundled languages
IfcViewer.LANGUAGES.forEach(({ code, label }) => addOption(code, label));

// switch at runtime
viewer.setLanguage("ja");
```

## API reference

## Constructor

### IfcViewer

```ts
new IfcViewer(
  target: string | HTMLElement,
  options?: IfcViewerOptions,
)
```

Mount into a CSS selector or element. See the options below.

```js
const viewer = new IfcViewer("#viewer", {
  ui: "minimal",
  accent: "#0a8481",
  lang: "es",
});
```

### create

```ts
IfcViewer.create(
  target: string | HTMLElement,
  options?: IfcViewerOptions,
): Promise<IfcViewer>
```

Create a viewer and resolve once it is ready to accept commands.

```js
const viewer = await IfcViewer.create("#viewer", { validate: false });
await viewer.add("house.ifc", bytes);
```

## Loading models

### add

```ts
add(
  name: string,
  bytes: ArrayBuffer | Uint8Array,
): Promise<ModelLoadedEvent>
```

Load IFC bytes (ArrayBuffer/Uint8Array) from your app. The buffer is transferred for a zero-copy hand-off. Time limit: 120 s.

```js
const bytes = await file.arrayBuffer();
const model = await viewer.add(file.name, bytes);
console.log(model.modelId, model.elementCount);
```

### addFromUrl

```ts
addFromUrl(
  url: string,
  name?: string,
): Promise<ModelLoadedEvent>
```

Load a public, CORS-enabled IFC URL. Time limit: 120 s.

```js
const model = await viewer.addFromUrl("https://example.com/house.ifc");
```

### addFiles

```ts
addFiles(
  files: Iterable<File> | ArrayLike<File>,
): Promise<AddedFile[]>
```

Load whatever the user picked or dropped: IFC, point clouds, 3D models with their textures, GeoJSON and IDS. One that fails does not stop the rest: you get one result per file, in order. Since 1.22.

```js
input.addEventListener("change", async () => {
  const results = await viewer.addFiles(input.files!);
  for (const r of results) {
    if (!r.ok) showError(r.name, r.error.message);
  }
});
```

### removeModel

```ts
removeModel(modelId: string): void
```

Unload a model by id.

```js
viewer.removeModel(model.modelId);
```

### clear

```ts
clear(): void
```

Remove all loaded models.

```js
viewer.clear();
```

## Camera & selection

### select

```ts
select(element: number | string, modelId?: string): void
```

Select and frame an element — by IFC expressID, or by GlobalId (which also finds its model).

```js
viewer.select(1234);                       // expressID in the active model
viewer.select("2O2Fr$t4X7Zf8NOew3FLOH");   // GlobalId, in whichever model has it
```

### setView

```ts
setView(view: CameraView, scope?: CameraScope): void
```

Fly to a named view of the scene — iso, front, back, left, right, top, bottom — with all of it in frame. Fire-and-forget (between 1.14 and 1.17 the viewer ignored it).

```js
viewer.setView("top");
```

### frame

```ts
frame(
  options?: FrameOptions,
): Promise<{ scope: CameraScope | 'element' }>
```

Frame for presentation: the model fills `fill` of the frame (0.2–0.98, default 0.85), fitted to its corners rather than its bounding sphere. azimuth / elevation look from any angle. Since 1.14. Time limit: 30 s.

```js
await viewer.frame({ view: "iso", fill: 0.9 });
await viewer.frame({ azimuth: 200, elevation: 35, animate: false });
```

### frame

```ts
frame(
  elementId: number,
  modelId?: string,
  options?: Omit<FrameOptions, 'elementId' | 'modelId'>,
): Promise<{ scope: CameraScope | 'element' }>
```

Frame one element (expressID): from the current angle unless a view is given. Rejects when it is not in the model. Since 1.18. Time limit: 30 s.

```js
const [door] = await viewer.findElements({ ifcClass: "IfcDoor", limit: 1 });
await viewer.frame(door.expressId, door.modelId, { view: "front" });
```

### fit · reset

```ts
fit(): void
reset(): void
```

Frame the active model from the current angle, with a margin / reset the camera.

```js
viewer.fit();     // the active model, from the current angle
viewer.reset();   // the starting camera
```

### setCamera

```ts
setCamera(position: Vec3, direction: Vec3): void
```

Place the camera at a position looking along a direction.

```js
viewer.setCamera({ x: 20, y: 12, z: 20 }, { x: -1, y: -0.5, z: -1 });
```

### getCamera

```ts
getCamera(): Promise<CameraState | null>
```

Where the camera is and what it looks at — save it, restore it with lookAt. Since 1.11. Time limit: 30 s.

```js
const camera = await viewer.getCamera();
localStorage.setItem("view", JSON.stringify(camera));
```

### lookAt

```ts
lookAt(
  position: Vec3,
  target: Vec3,
  animate?: boolean,
): Promise<void>
```

Fly the camera to a position, looking at a target (scene metres, Y up). Since 1.11. Time limit: 30 s.

```js
await viewer.lookAt({ x: 52, y: 29, z: 24 }, { x: 18, y: 7, z: -11 });
```

### setWalkMode

```ts
setWalkMode(
  enabled: boolean,
  opts?: { speed?: number },
): Promise<WalkState>
```

First-person walk mode (WASD, drag to look, Esc to leave). Emits walk-changed. Since 1.11. Time limit: 30 s.

```js
await viewer.setWalkMode(true, { speed: 1.4 });
```

### getWalkState

```ts
getWalkState(): Promise<WalkState>
```

Whether walk mode is on, and at what speed. Since 1.11. Time limit: 30 s.

```js
const { active, speed } = await viewer.getWalkState();
```

## Visibility

### isolate

```ts
isolate(
  ifcType?: string,
  options?: { frame?: boolean },
): void
```

Isolate a category (e.g. "IfcWall"); omit to clear.

```js
viewer.isolate("IfcWall");
viewer.isolate();             // everything again
```

### showAll

```ts
showAll(): void
```

Restore full visibility (clear hidden + isolation).

```js
viewer.showAll();
```

### hideElements · showElements

```ts
hideElements(expressIds: number[], modelId?: string): void
showElements(expressIds: number[], modelId?: string): void
```

Hide / show a set of elements by expressID.

```js
const slabs = await viewer.findElements({ ifcClass: "IfcSlab", modelId });
viewer.hideElements(slabs.map((s) => s.expressId), modelId);
viewer.showElements([slabs[0].expressId], modelId);
```

### setModelVisible

```ts
setModelVisible(
  modelId: string,
  visible: boolean,
): Promise<void>
```

Show or hide one model of a federated scene without unloading it. Since 1.11. Time limit: 30 s.

```js
await viewer.setModelVisible(modelId, false);
```

### setModelOpacity

```ts
setModelOpacity(
  opacity: number,
  modelId?: string,
): Promise<void>
```

Ghost a model (0.05–1) — e.g. the architecture around the MEP. Since 1.11. Time limit: 30 s.

```js
await viewer.setModelOpacity(0.25, modelId);   // structure as context
```

### isolateModel

```ts
isolateModel(modelId: string | null): Promise<void>
```

Show only this model; null shows them all again. Since 1.11. Time limit: 30 s.

```js
await viewer.isolateModel(modelId);
await viewer.isolateModel(null);   // all of them again
```

## Look & presentation

### setBackground

```ts
setBackground(
  background: BackgroundSpec,
): Promise<BackgroundState>
```

Change the scene background: a preset ('white', 'paper', 'blueprint', 'sky', 'studio'), '#rrggbb', '#top,#bottom' or { top, bottom }. Not saved as the visitor's own preference. Since 1.11. Time limit: 30 s.

```js
await viewer.setBackground("white");
await viewer.setBackground("#dfe7ea,#ffffff");   // top, bottom
```

### getBackground

```ts
getBackground(): Promise<BackgroundState>
```

The current scene background. Since 1.11. Time limit: 30 s.

```js
const background = await viewer.getBackground();
```

### setAccent

```ts
setAccent(color: string): Promise<void>
```

Re-theme the UI accent at runtime (#rrggbb). Since 1.11. Time limit: 30 s.

```js
await viewer.setAccent("#0a8481");
```

### setClientMode

```ts
setClientMode(enabled: boolean): Promise<void>
```

Switch the client skin on or off — the stakeholder view, same as ui: 'client'. Since 1.11. Time limit: 30 s.

```js
await viewer.setClientMode(true);
```

### setRenderQuality

```ts
setRenderQuality(
  quality: 'standard' | 'quality',
): Promise<void>
```

'quality' turns on the heavier rendering for a hero shot; 'standard' for everyday. Since 1.11. Time limit: 30 s.

```js
await viewer.setRenderQuality("quality");
const image = await viewer.screenshot();
```

## Sun study

### setSolar

```ts
setSolar(opts?: SolarOptions): Promise<SolarState>
```

Real shadows at a site-local date and time: { date: '06-21', time: '18:00' }. The site comes from the IFC georeference; pass location for a model without one — never a silent default city. Since 1.11. Time limit: 90 s.

```js
const sun = await viewer.setSolar({ date: "12-21", time: "09:30" });
```

### getSolar

```ts
getSolar(): Promise<SolarState>
```

Date, time and time zone of the study, and where the site is. Since 1.11. Time limit: 30 s.

```js
const sun = await viewer.getSolar();
```

## Map mode

### setSiteContext

```ts
setSiteContext(
  opts?: SiteContextOptions,
): Promise<SiteContextState>
```

Put the model on the map with terrain and OpenStreetMap surroundings. Calling it is your page declaring tile consent for its visitors; show the attributions. Since 1.11. Time limit: 200 s.

```js
const site = await viewer.setSiteContext({ terrain: true, buildings: true });
showCredits(site.attributions);   // the map sources ask for this
```

### getSiteContext

```ts
getSiteContext(): Promise<SiteContextState>
```

Map mode state, the placement, and the attributions you must display. Since 1.11. Time limit: 30 s.

```js
const site = await viewer.getSiteContext();
```

## Scenes

### openScene

```ts
openScene(scene: string | SceneDocument): Promise<void>
```

Open another scene: a .scene.json URL, or a scene document (it travels packed in the frame address, so it must fit a link). The viewer reloads with it; waiting calls are rejected and ready fires again. Since 1.17.

```js
await viewer.openScene("https://example.com/campus.scene.json");
```

### exportScene

```ts
exportScene(
  opts?: { title?: string; description?: string; camera?: boolean },
): Promise<SceneExport>
```

The scene on screen as a scene document — models by URL, layers, twin, map, camera — with the sources to credit and a link that carries it. Since 1.17. Time limit: 30 s.

```js
const { link, sources } = await viewer.exportScene({ title: "Campus" });
```

### packScene

```ts
packScene(
  doc: SceneDocument,
  maxChars?: number,
): Promise<string | null>
```

Pack a scene document for a #scene= link yourself (null when too big for a link). Since 1.17.

```js
const packed = await packScene(scene);
if (packed) location.href = "https://www.ifcvieweronline.eu/#scene=" + packed;
```

## Data layers and twin

### getLayerPresets

```ts
getLayerPresets(): Promise<LayerPreset[]>
```

The catalogue of live public sources, named in the viewer language, with what each needs in a browser (a key, a proxy) and whether it has data near the site. Since 1.17. Time limit: 30 s.

```js
const presets = await viewer.getLayerPresets();
```

### addLayer

```ts
addLayer(spec: AddLayerSpec): Promise<DataLayerInfo>
```

Add a layer: a catalogue source ({ preset }), GeoJSON or a live feed at a URL ({ url, live }), or GeoJSON you already have ({ geojson }). Session-only: never saved into the visitor’s layers. Since 1.17. Time limit: 120 s.

```js
// Your own sensors, read again every 60 seconds
const layer = await viewer.addLayer({
  url: "https://example.com/sensors.geojson",
  name: "Sensors",
  live: 60,
});
```

### getLayers

```ts
getLayers(): Promise<DataLayerInfo[]>
```

Every data layer: status, feature counts, extent, refresh and attribution. Since 1.17. Time limit: 30 s.

```js
const layers = await viewer.getLayers();
```

### setLayerVisible

```ts
setLayerVisible(
  id: string,
  visible: boolean,
): Promise<DataLayerInfo>
```

Show or hide a layer. Since 1.17. Time limit: 30 s.

```js
await viewer.setLayerVisible(layer.id, false);
```

### frameLayer

```ts
frameLayer(id: string): Promise<void>
```

Fly the camera to a layer’s features. Since 1.17. Time limit: 30 s.

```js
await viewer.frameLayer(layer.id);
```

### removeLayer

```ts
removeLayer(id: string): Promise<void>
```

Remove a layer. Since 1.17. Time limit: 30 s.

```js
await viewer.removeLayer(layer.id);
```

### getTwin

```ts
getTwin(): Promise<TwinState>
```

The operational twin now: device sources (state, last reading) and, per binding, the matching rule, its colour, the label value and whether it is alerting. Since 1.17. Time limit: 30 s.

```js
const twin = await viewer.getTwin();
const alerting = twin.bindings.filter((b) => b.alerting);
```

## Sections

### addSection

```ts
addSection(
  opts?: AddSectionOptions,
): Promise<SectionsState & { id: string }>
```

Add a section plane. { level: 'Level 1' } is a floor plan at that storey; { axis: 'x', offset: 4.5 } a section at 4.5 m. Since 1.11. Time limit: 30 s.

```js
const { levels } = await viewer.getSections();
const cut = await viewer.addSection({ level: levels?.[0].name });
viewer.setView("top");   // a floor plan
```

### updateSection

```ts
updateSection(
  id: string,
  patch: { offset?: number; enabled?: boolean; flipped?: boolean },
): Promise<SectionsState>
```

Move, toggle or flip a plane. Since 1.11. Time limit: 30 s.

```js
await viewer.updateSection(cut.id, { offset: 4.2 });
```

### removeSection

```ts
removeSection(id?: string): Promise<SectionsState>
```

Remove one plane, or every cut when no id is given. Since 1.11. Time limit: 30 s.

```js
await viewer.removeSection(cut.id);
await viewer.removeSection();   // all of them
```

### setSectionBox

```ts
setSectionBox(
  fit?: 'model' | 'selection' | false,
): Promise<SectionsState>
```

A section box around the model or the selection; false removes it. Since 1.11. Time limit: 30 s.

```js
viewer.select(1234);
await viewer.setSectionBox("selection");
await viewer.setSectionBox(false);
```

### getSections

```ts
getSections(): Promise<SectionsState>
```

Every plane, the box, and the storeys available for level cuts. Since 1.11. Time limit: 30 s.

```js
const { levels } = await viewer.getSections();
```

## Tours

### startTour

```ts
startTour(
  template?: TourTemplate,
  opts?: { title?: string; autoplay?: TourAutoplay; includeImprovements?: boolean },
): Promise<TourState>
```

Start a built-in tour: 'social', 'client-walkthrough' or 'technical-review' (walks the validation issues). Played by the viewer's own tour bar. Since 1.12. Time limit: 60 s.

```js
await viewer.startTour("client-walkthrough", { autoplay: true });
```

### playTour

```ts
playTour(
  tour: TourInput,
  opts?: { startAt?: number; autoplay?: TourAutoplay },
): Promise<TourState>
```

Play a tour you authored: camera stops with captions, highlights and isolated classes. autoplay: true or ms per stop. Since 1.12. Time limit: 30 s.

```js
await viewer.playTour({
  title: "The house",
  steps: [
    { position: { x: 52, y: 29, z: 24 }, target: { x: 18, y: 7, z: 0 }, caption: "The site" },
    { position: { x: 18, y: 40, z: 11 }, target: { x: 18, y: 0, z: 10 }, caption: "Structure" },
  ],
}, { autoplay: 6000 });
```

### nextTourStep · prevTourStep · goToTourStep

```ts
nextTourStep(): Promise<TourState>
prevTourStep(): Promise<TourState>
goToTourStep(index: number): Promise<TourState>
```

Move between stops. Since 1.12. Time limit: 30 s.

```js
next.onclick = () => viewer.nextTourStep();
back.onclick = () => viewer.prevTourStep();
await viewer.goToTourStep(0);
```

### setTourAutoplay

```ts
setTourAutoplay(
  autoplay: TourAutoplay,
): Promise<TourState>
```

Turn self-running on or off for the tour playing now. Since 1.12. Time limit: 30 s.

```js
await viewer.setTourAutoplay(8000);   // 8 s per stop
await viewer.setTourAutoplay(false);
```

### stopTour

```ts
stopTour(): Promise<TourState>
```

Stop the tour and give the camera back. Since 1.12. Time limit: 30 s.

```js
await viewer.stopTour();
```

### getTour

```ts
getTour(): Promise<TourState>
```

The tour and its stops, in the shape playTour() takes — save it, replay it later. Since 1.12. Time limit: 30 s.

```js
const tour = await viewer.getTour();
```

## Presentation director

### getPresentationRecipes

```ts
getPresentationRecipes(): Promise<PresentationRecipe[]>
```

The built-in director recipes (meeting demo, reel, LinkedIn teaser, launch, editorial looks…). Since 1.12. Time limit: 30 s.

```js
const recipes = await viewer.getPresentationRecipes();
```

### createPresentation

```ts
createPresentation(
  recipe?: string,
  options?: PresentationOptions,
): Promise<PresentationState>
```

Turn the model into an edited video from a recipe: shots planned from the IFC, captions, music. Opens Clip Studio with the result. Follow presentation-progress. Since 1.12. Time limit: 900 s.

```js
viewer.on("presentation-progress", (p) => { bar.value = p.progress ?? 0; });
await viewer.createPresentation("linkedin-teaser", { title: "The house", targetSec: 20 });
```

### exportPresentation

```ts
exportPresentation(
  opts?: { resolution?: 720 | 1080 | 1440; music?: boolean },
): Promise<PresentationVideo>
```

Encode the presentation in the visitor’s browser and receive the MP4 bytes — upload them, attach them, or play them in a <video>. Since 1.12. Time limit: 1800 s.

```js
const video = await viewer.exportPresentation({ resolution: 1080 });
player.src = URL.createObjectURL(new Blob([video.bytes], { type: video.mimeType }));
```

### closePresentation

```ts
closePresentation(): Promise<void>
```

Close Clip Studio. Since 1.12. Time limit: 30 s.

```js
await viewer.closePresentation();
```

## Cover Studio

### getCoverOptions

```ts
getCoverOptions(): Promise<CoverCatalog>
```

The recipes, templates, formats and palettes Cover Studio offers. Since 1.13. Time limit: 30 s.

```js
const catalog = await viewer.getCoverOptions();
```

### createCover

```ts
createCover(opts?: CoverOptions): Promise<CoverState>
```

Make a cover: run a recipe (it captures the views it needs), then set template, format, palette and texts. Opens Cover Studio, still editable. Since 1.13. Time limit: 300 s.

```js
await viewer.createCover({
  recipe: "pinterest",
  text: { title: "The house", location: "Barcelona" },
});
```

### getCover

```ts
getCover(): Promise<CoverState | null>
```

The cover as it stands, or null when Cover Studio is closed. Since 1.13. Time limit: 300 s.

```js
const cover = await viewer.getCover();
```

### exportCover

```ts
exportCover(
  opts?: { type?: 'png' | 'jpeg' | 'pdf' | 'pptx' | 'zip'; slide?: number },
): Promise<CoverFile>
```

Export it: png / jpeg (one page), pdf / pptx (the whole document), zip (every page). Returns the bytes. Since 1.13. Time limit: 300 s.

```js
const { bytes: png, mimeType } = await viewer.exportCover({ type: "png" });
```

### closeCover

```ts
closeCover(): Promise<void>
```

Close Cover Studio. Since 1.13. Time limit: 30 s.

```js
await viewer.closeCover();
```

## Article kit

### activate

```ts
activate(): void
```

Boot a lazy viewer now (what the poster button does). Calls made before were queued. Since 1.15.

```js
const viewer = new IfcViewer("#figure", { lazy: true, poster: "/house.jpg" });
start.onclick = () => viewer.activate();
```

### bindSteps

```ts
bindSteps(
  steps: StoryStep[],
  options?: { rootMargin?: string },
): () => void
```

Scrollytelling: while each paragraph crosses the middle of the screen, frame, isolate, move the sun or run your own code. Returns an unbind function. Since 1.15.

```js
const unbind = viewer.bindSteps([
  { el: "#intro", frame: { view: "iso" } },
  { el: "#walls", isolate: "IfcWall", frame: { azimuth: 200, elevation: 20 } },
  { el: "#sun", isolate: null, solar: { active: true, time: "19:30" } },
]);
```

### setTurntable

```ts
setTurntable(
  enabled?: boolean | number,
): Promise<{ active: boolean; speed: number }>
```

A slow idle orbit (degrees per second; false stops it). Stops at the first touch; never under reduced motion. Since 1.15. Time limit: 30 s.

```js
await viewer.setTurntable(6);       // degrees per second
await viewer.setTurntable(false);
```

### toggleFullscreen

```ts
toggleFullscreen(): Promise<void>
```

Expand the figure to the whole screen, or back. Since 1.15.

```js
expand.onclick = () => viewer.toggleFullscreen();
```

### setPaused

```ts
setPaused(paused: boolean): Promise<{ paused: boolean }>
```

Stop or resume painting frames. pauseOffscreen does it for you. Since 1.15. Time limit: 30 s.

```js
await viewer.setPaused(document.hidden);
```

## Scene groups

### getGroups

```ts
getGroups(): Promise<SceneGroupsState>
```

Every group in the scene — inferred from the IFC (project, site, location) and made by users. Since 1.13. Time limit: 30 s.

```js
const { groups } = await viewer.getGroups();
```

### createGroup

```ts
createGroup(
  name: string,
  modelIds?: string[],
): Promise<string>
```

Create a group, optionally with models in it. Resolves with its id. Since 1.13. Time limit: 30 s.

```js
const groupId = await viewer.createGroup("Building A", [modelId]);
```

### renameGroup · deleteGroup

```ts
renameGroup(groupId: string, name: string): Promise<void>
deleteGroup(groupId: string): Promise<void>
```

Rename or delete a user group. Automatic groups cannot be edited. Since 1.13. Time limit: 30 s.

```js
await viewer.renameGroup(groupId, "Building A, phase 2");
await viewer.deleteGroup(groupId);
```

### assignToGroup

```ts
assignToGroup(
  itemId: string,
  groupId: string | null | 'loose',
): Promise<void>
```

Move a model or point cloud into a group; null gives it back to automatic grouping, 'loose' leaves it in none. Since 1.13. Time limit: 30 s.

```js
await viewer.assignToGroup(modelId, groupId);
await viewer.assignToGroup(modelId, null);   // back to automatic
```

### setGroupVisible · isolateGroup

```ts
setGroupVisible(
  groupId: string,
  visible: boolean,
): Promise<void>
isolateGroup(groupId: string | null): Promise<void>
```

Show or hide a whole group, or show only one. Since 1.13. Time limit: 30 s.

```js
await viewer.setGroupVisible(groupId, false);
await viewer.isolateGroup(groupId);
await viewer.isolateGroup(null);
```

### frameGroup

```ts
frameGroup(groupId: string): Promise<void>
```

Fit the camera to a group — hidden members included. Since 1.13. Time limit: 30 s.

```js
await viewer.frameGroup(groupId);
```

## Measurements

### setMeasureTool

```ts
setMeasureTool(tool: MeasureTool | 'none'): Promise<void>
```

Arm a measuring tool for the visitor (opens the Measure panel), or 'none'. Results arrive on measurements-changed. Since 1.11. Time limit: 30 s.

```js
await viewer.setMeasureTool("distance");
await viewer.setMeasureTool("none");
```

### getMeasurements

```ts
getMeasurements(): Promise<MeasurementsState>
```

Every measurement on screen. Values are SI — metres, m², degrees — whatever the viewer displays. Since 1.11. Time limit: 30 s.

```js
const { items } = await viewer.getMeasurements();
const lengths = items.map((m) => m.value);   // metres, m² or degrees
```

### clearMeasurements

```ts
clearMeasurements(id?: string): Promise<MeasurementsState>
```

Remove one measurement, or all of them. Since 1.11. Time limit: 30 s.

```js
await viewer.clearMeasurements();
```

## Queries

### getModels

```ts
getModels(): Promise<ModelSummary[]>
```

List the loaded models. Returns a promise. Time limit: 30 s.

```js
const models = await viewer.getModels();
const total = models.reduce((n, m) => n + m.elementCount, 0);
```

### findElements

```ts
findElements(
  query?: ElementQuery,
): Promise<ElementSummary[]>
```

Find elements by IFC class, GlobalId and/or name across the loaded models. Each hit has what getElement(), select() and frame() take. Since 1.18. Time limit: 30 s.

```js
const doors = await viewer.findElements({ ifcClass: "IfcDoor", limit: 200 });
doors.forEach((d) => addRow(d.name, d.globalId));
```

### getElement

```ts
getElement(
  element: number | string,
  modelId?: string,
): Promise<IfcElementData | null>
```

By expressID or GlobalId. An element’s IFC data: attributes with the GlobalId, its property sets and quantities, and its type’s — typeName, typeProperties — with units. effectivePropertySets merges both, the element’s own value winning. Time limit: 30 s.

```js
const el = await viewer.getElement("2O2Fr$t4X7Zf8NOew3FLOH");
const walls = el?.effectivePropertySets?.find((s) => s.name === "Pset_WallCommon");
const fire = walls?.properties.find((p) => p.name === "FireRating")?.value;
```

### getProductData

```ts
getProductData(
  query?: ProductDataQuery,
): Promise<ProductData>
```

Quantities, materials, types, rooms and classifications of the loaded models, ready for a table or a product page. In metres and kilograms. Since 1.19. Time limit: 120 s.

```js
const data = await viewer.getProductData();
data.types.forEach((t) => addRow(t.type, t.count, t.volume));   // m³
```

### validate

```ts
validate(
  modelId?: string,
  options?: { force?: boolean },
): Promise<ValidationRunResult>
```

Validate a model now (default: the active one) and resolve with its Health Score and issue counts. Rejects with the reason. Since 1.18. Time limit: 600 s.

```js
const { qualityScore, errors } = await viewer.validate(modelId);
```

### getValidation

```ts
getValidation(): Promise<ValidationSummary | null>
```

The validation result on screen, or null before any run has produced one. See “Validation lifecycle”. Time limit: 30 s.

```js
const last = await viewer.getValidation();
if (last) showScore(last.qualityScore);
```

### getValidationStatus

```ts
getValidationStatus(): Promise<ValidationStatus>
```

Where validation stands right now: idle, running (with progress), done or error. Since 1.18. Time limit: 30 s.

```js
const { status } = await viewer.getValidationStatus();
```

### getStats

```ts
getStats(): Promise<StatsResult>
```

Per-category element counts per model — for dashboard charts. Returns a promise. Time limit: 30 s.

```js
const { models } = await viewer.getStats();
models[0].categories.forEach((c) => addRow(c.label, c.count));
```

### getIssues

```ts
getIssues(
  opts?: { severity?: 'error' | 'warning' | 'info'; limit?: number; modelId?: string },
): Promise<IssuesResult>
```

Validation issues for a table (filter by severity / limit). Returns a promise. Time limit: 30 s.

```js
const { issues } = await viewer.getIssues({ severity: "error", limit: 50 });
```

### screenshot

```ts
screenshot(): Promise<string>
```

Capture the current 3D view as a PNG data URL. Returns a promise. Time limit: 30 s.

```js
image.src = await viewer.screenshot();   // PNG data URL
```

### exportModel

```ts
exportModel(opts?: ExportModelOptions): Promise<ModelFile>
```

The visible model as GLB, or as USDZ for augmented reality on iPhone and iPad. Since 1.19. Time limit: 300 s.

```js
const glb = await viewer.exportModel({ format: "glb" });
const blob = new Blob([glb.bytes], { type: glb.mimeType });
```

### compare

```ts
compare(
  opts: { base: string | string[]; head: string | string[]; baseLabel?: string; headLabel?: string },
): Promise<{ changes: number }>
```

Compare two deliveries by URL (by GlobalId) and open the comparison workspace on the result. Since 1.13. Time limit: 300 s.

```js
const { changes } = await viewer.compare({
  base: "https://example.com/house-v1.ifc",
  head: "https://example.com/house-v2.ifc",
});
```

## Panels

### openPanel · closePanel

```ts
openPanel(panel: PanelName | null): void
closePanel(): void
```

Open a tool panel, or pass null to close whatever is open. A panel that is not available — the chrome hides it, or nothing is loaded for it to act on — is a no-op, not an error. Since 1.10.

```js
viewer.openPanel("properties");
viewer.closePanel();
```

### getPanels

```ts
getPanels(): Promise<PanelsResult>
```

Which panel is open, and which are on offer right now. A tool missing from `available` cannot be opened; it is not merely disabled. Since 1.10. Time limit: 30 s.

```js
const { open, available } = await viewer.getPanels();
```

### setPanels

```ts
setPanels(panels: PanelName[]): void
```

Limit the rail to these panels, at runtime. Same vocabulary as the `panels=` URL parameter and it outranks it. Narrows what the viewer offers and never adds; an empty array means no rail. Since 1.10.

```js
viewer.setPanels(["scene", "properties"]);
```

## Point clouds

### addPointCloud

```ts
addPointCloud(
  fileName: string,
  bytes: ArrayBuffer | Uint8Array,
): Promise<string>
```

Load a scan from bytes — LAS, LAZ, COPC, PLY, PCD or text. The buffer is transferred, not copied. Resolves with the cloud id. Since 1.8. Time limit: 900 s.

```js
const cloudId = await viewer.addPointCloud("scan.laz", bytes);
await viewer.fitPointCloud(cloudId);
```

### addPointCloudFromUrl

```ts
addPointCloudFromUrl(
  url: string,
  fileName?: string,
): Promise<string>
```

Load a scan the viewer fetches itself. The URL must allow CORS. Since 1.8. Time limit: 900 s.

```js
const cloudId = await viewer.addPointCloudFromUrl("https://example.com/scan.laz");
```

### listPointClouds

```ts
listPointClouds(): Promise<PointCloudInfo[]>
```

Every loaded scan. `pointCount` is what is resident; `declaredCount` is what the file holds — they differ when the budget truncated the parse. Since 1.8. Time limit: 30 s.

```js
const clouds = await viewer.listPointClouds();
const cut = clouds.filter((c) => c.truncated);   // not every point fits
```

### removePointCloud · clearPointClouds

```ts
removePointCloud(cloudId: string): Promise<void>
clearPointClouds(): Promise<void>
```

Unload one scan and free its GPU buffers, or unload them all. Since 1.8. Time limit: 30 s.

```js
await viewer.removePointCloud(cloudId);
await viewer.clearPointClouds();
```

### setPointCloudVisible

```ts
setPointCloudVisible(
  cloudId: string,
  visible: boolean,
): Promise<void>
```

Show or hide a scan without unloading it. Since 1.8. Time limit: 30 s.

```js
await viewer.setPointCloudVisible(cloudId, false);
```

### fitPointCloud

```ts
fitPointCloud(cloudId?: string): Promise<void>
```

Frame the camera on a scan, or on the first one loaded. Since 1.8. Time limit: 30 s.

```js
await viewer.fitPointCloud(cloudId);
```

### setPointCloudDisplay

```ts
setPointCloudDisplay(
  display: PointCloudDisplayOptions,
  renderBudget?: number,
): Promise<void>
```

Point size, opacity, colour mode, density, confidence cut-off — shared by every scan. Each is a shader uniform, so it is instant on 20 million points. Since 1.8. Time limit: 30 s.

```js
await viewer.setPointCloudDisplay({ colorMode: "elevation", pointSize: 2 });
```

### inspectPointCloud

```ts
inspectPointCloud(enabled?: boolean): Promise<void>
```

Arm click-to-read. While armed, clicking a point emits `pointcloud-picked` with the coordinates IN THE FILE alongside the scene ones. Since 1.8. Time limit: 30 s.

```js
await viewer.inspectPointCloud(true);
viewer.on("pointcloud-picked", (p) => showPoint(p.sourcePosition));
```

### setPointCloudPlacement

```ts
setPointCloudPlacement(
  placement: Partial<PointCloudPlacement>,
  cloudId?: string,
): Promise<void>
```

Nudge a scan by hand: position, yaw, levelling, scale. Partial and clamped; sits on top of the derived alignment rather than replacing it. Since 1.9. Time limit: 30 s.

```js
await viewer.setPointCloudPlacement({ x: 12.4, yawDeg: 90 }, cloudId);
```

### setPointCloudUpAxis

```ts
setPointCloudUpAxis(
  axis: 'y' | 'z',
  cloudId?: string,
): Promise<void>
```

Correct which axis the scan treats as up. PLY, PCD and text declare no orientation, so the viewer infers it — check `upAxisSource` before trusting it. Since 1.9. Time limit: 30 s.

```js
await viewer.setPointCloudUpAxis("y", cloudId);
```

## Imported 3D models

### addMesh

```ts
addMesh(files: MeshFileInput[]): Promise<string>
```

Import a model from bytes. Takes a LIST: a .gltf needs its .bin and textures, an .obj its .mtl — send the entry file alone and you get grey geometry. Since 1.10. Time limit: 900 s.

```js
const meshId = await viewer.addMesh([
  { name: "crane.gltf", bytes: gltf },
  { name: "crane.bin", bytes: bin },
]);
```

### addMeshFromUrl

```ts
addMeshFromUrl(urls: string | string[]): Promise<string>
```

Import a model the viewer fetches. Pass every URL it needs; they are fetched in parallel and all must allow CORS. Since 1.10. Time limit: 900 s.

```js
const meshId = await viewer.addMeshFromUrl("https://example.com/crane.glb");
```

### listMeshes

```ts
listMeshes(): Promise<MeshInfo[]>
```

Every imported model, with its triangle and texture counts. Read `unitSource` and `upAxisSource` before trusting the values beside them. Since 1.10. Time limit: 30 s.

```js
const meshes = await viewer.listMeshes();
```

### removeMesh · clearMeshes

```ts
removeMesh(meshId?: string): Promise<void>
clearMeshes(): Promise<void>
```

Remove an import and free its geometry, materials and textures, or remove them all. Since 1.10. Time limit: 30 s.

```js
await viewer.removeMesh(meshId);
await viewer.clearMeshes();
```

### setMeshVisible

```ts
setMeshVisible(
  visible: boolean,
  meshId?: string,
): Promise<void>
```

Show or hide an import without unloading it. Since 1.10. Time limit: 30 s.

```js
await viewer.setMeshVisible(false, meshId);
```

### fitMesh

```ts
fitMesh(meshId?: string): Promise<void>
```

Frame the camera on an import, or on all of them. Since 1.10. Time limit: 30 s.

```js
await viewer.fitMesh(meshId);
```

### setMeshPlacement

```ts
setMeshPlacement(
  placement: Partial<PointCloudPlacement>,
  meshId?: string,
): Promise<void>
```

Place an import by hand: position, yaw, levelling, scale. Partial and clamped. Imports start centred on the IFC, sitting on its floor. Since 1.10. Time limit: 30 s.

```js
await viewer.setMeshPlacement({ x: 4, z: -8, yawDeg: 45 }, meshId);
```

### setMeshUpAxis

```ts
setMeshUpAxis(
  axis: 'y' | 'z',
  meshId?: string,
): Promise<void>
```

Correct the source's vertical axis. Only meaningful for OBJ — glTF's specification mandates Y-up, so it reports `upAxisSource: 'declared'`. Since 1.10. Time limit: 30 s.

```js
await viewer.setMeshUpAxis("z", meshId);
```

### setMeshUnit

```ts
setMeshUnit(
  unitScale: number,
  meshId?: string,
): Promise<void>
```

Correct the source unit: 1 metres, 0.01 centimetres, 0.001 millimetres, 0.3048 feet. None of these formats records one, so the viewer infers it from the model's size. Since 1.10. Time limit: 30 s.

```js
await viewer.setMeshUnit(0.001, meshId);   // the file was in millimetres
```

## IDS & EIR compliance

### checkIds

```ts
checkIds(idsXml: string): Promise<IdsResult>
```

Check the model against a buildingSMART IDS (.ids XML). Runs in a worker. Returns pass/fail per spec. Time limit: 120 s.

```js
const xml = await fetch("/requirements.ids").then((r) => r.text());
const { specs } = await viewer.checkIds(xml);
const failed = specs.filter((s) => s.status === "fail");
```

### checkEir

```ts
checkEir(
  profile: EirProfile | BuiltinEirProfileId | string,
): Promise<IdsResult>
```

Check the model against an EIR / BIM Validation profile — an object, its JSON (incl. the compact shorthand) or a built-in id such as 'builtin-en14351-1'. Compiles to IDS and runs on the same engine: same IdsResult shape as checkIds. Since 1.7. Time limit: 120 s.

```js
const result = await viewer.checkEir({
  name: "Doors",
  rules: [
    { type: "requiredProperty", entity: "IfcDoor", property: "FireRating", severity: "error" },
  ],
});
```

## Languages

### setLanguage

```ts
setLanguage(lang: string): void
```

Change the UI language at runtime.

```js
viewer.setLanguage("ja");
```

### getLanguages

```ts
getLanguages(): string[]
```

List the supported language codes (see IfcViewer.LANGUAGES for labels).

```js
const codes = viewer.getLanguages();   // ["en", "es", …]
```

## Lifecycle & events

### whenReady

```ts
whenReady(): Promise<void>
```

Resolves when the viewer is ready to accept commands.

```js
await viewer.whenReady();
```

### isReady

```ts
isReady: boolean
```

Getter — true once the viewer has signalled readiness.

```js
if (viewer.isReady) hideSpinner();
```

### on

```ts
on<K extends keyof IfcViewerEventMap>(
  event: K,
  cb: Listener<IfcViewerEventMap[K]>,
): () => void
```

Subscribe to an event; returns an unsubscribe function.

```js
const off = viewer.on("element-selected", (e) => showCard(e.globalId, e.name));
off();   // stop listening
```

### off

```ts
off<K extends keyof IfcViewerEventMap>(
  event: K,
  cb: Listener<IfcViewerEventMap[K]>,
): void
```

Remove a previously added event listener.

```js
viewer.off("element-selected", listener);
```

### dispose

```ts
dispose(): void
```

Tear down the viewer and remove the iframe.

```js
viewer.dispose();   // removes the iframe and every listener
```

## Constructor options

| Option | Type | Default | |
|---|---|---|---|
| ui | 'minimal' \| 'full' \| 'kiosk' \| 'client' \| 'article' \| 'embed' | 'minimal' | Chrome preset. 'embed': for a host app that supplies the file — 3D, properties on selection, a compact toolbar with Validate and Measure; no Open, Share, account or language. |
| toolbar | boolean | preset | Show the toolbar (default: the preset’s). false leaves the 3D view and the panels. |
| tools | ('validate' \| 'measure')[] | ['validate', 'measure'] | Tools on the compact toolbar of ui: 'embed' — 'validate', 'measure'. [] for none. |
| autoFrame | boolean | true | Frame the whole scene from iso, with a margin, every time a load settles. false leaves the camera to you. |
| validate | boolean | true | Run validation on load (drives the Health Score). |
| panel | boolean | false | Auto-open the validation panel. |
| panels | PanelName[] | — | Limit the tool rail to these panels, from the first frame — `['scene','map']`, or `[]` for no rail. Same names as setPanels and the `panels=` URL parameter. Prefer it over calling setPanels after load, which shows the full rail first and then takes tools away. |
| lang | string | auto | Force the UI language (e.g. en, es, ja). |
| accent | #rrggbb | brand | Tint the viewer to match your dashboard. |
| model | string | — | Auto-load this public IFC URL once ready. |
| background | BackgroundSpec | — | Scene background from the first frame — a preset, '#rrggbb' or '#top,#bottom'. |
| map | boolean \| ('terrain' \| 'buildings' \| 'showcase' \| 'xray' \| 'cut')[] | — | Put the model on the map once loaded: true, or layers ['terrain','buildings','showcase']; 'xray' or 'cut' opens the underground view. |
| solar · moon | 'MM-DDTHH:MM' · boolean | — | Open the sun study at a site-local time: '06-21T18:00'. |
| scans | string[] | — | Point cloud URLs to load alongside the model. |
| layers | string | — | Data-layer setup to open: the URL of a JSON exported from the Data layers panel (live sources, styles, alerts). Since 1.16. |
| scene | string | — | Scene to open: the URL of a scene document (models, data layers, live devices, map, camera). Since 1.17. |
| view · fill | CameraView · number | — | Once every model has loaded, frame it from this view with a tight fit. ui: 'article' implies 'iso'. |
| wheel | 'always' \| 'ctrl' | 'always' | 'ctrl': the wheel scrolls your page and zooms only with Ctrl/⌘ held, like an embedded map. ui: 'article' implies it. |
| rule | string | — | Once validated, open this rule's group and show its elements in 3D — 'RULE_MISSING_TYPE'. |
| flood | string | — | Run a rain-flood once the models are in: 'extreme', or 'storm,1m,closed,loam' (storm, cell, edges, soil). |
| analysis | string | — | Run the solar analysis once the models are in: 'year:passive', 'hot:base21'. The climate is never fetched without a click unless cached. |
| site | { lat, lon } | — | Study sun and climate at this place instead of the model’s own — { lat, lon }. |
| explore | boolean | preset | Show or hide the scene explorer over the canvas. Default: the preset’s. |
| drawings | boolean \| 'plan' | false | Open the technical-drawings pane beside the model; 'plan' also cuts the first floor plan. The reader’s own sheets are neither read nor saved. |
| grid | boolean | true | false hides the ground grid under the model. Mirrors `?grid=0`. |
| finish | 'daylight' \| 'clay' | — | 'daylight' (bright, soft shadows) or 'clay' (neutral matte) instead of the model's own colours. Mirrors `?finish=`. |
| lazy | boolean \| 'visible' | false | Load nothing until wanted: true shows a poster with a button, 'visible' boots when the figure nears the screen. |
| poster · posterTitle · posterText · launchLabel | string | — | Poster image, title, text and button label shown until the viewer is up. |
| aspectRatio | string ('16/10') | — | Size by proportion ('16/10'): poster and viewer share the box, so nothing moves on the page. |
| turntable | boolean \| number | false | Slow idle orbit once loaded (true = 6°/s, or degrees per second). |
| pauseOffscreen | boolean | ui === 'article' | Stop rendering while off screen. Default true with ui: 'article'. |
| fullscreenButton | boolean | false | A small expand button in the corner. |
| height · width | number \| string | '100%' | iframe size (number → px). |
| analytics | boolean | auto | false: the viewer sends no usage events and no anonymous Health Score. By default the visitor’s browser decides (GPC, DNT). |
| baseUrl | string | auto | App base URL. Auto-derived from the script URL. |
| loadTimeout | number | 120000 | Reject add()/addFromUrl() after N ms (0 disables). |
| className · title | string | — | Extra class / iframe title. |
| on* callbacks | function | — | Convenience callbacks — same as .on(...). |

## Events

| Event | Payload | |
|---|---|---|
| ready | { languages } | Viewer mounted and ready. |
| model-progress | { percent, phase } | Load progress (download → parse → render). |
| model-loaded | { modelId, fileName, elementCount, fromCache } | A model finished loading. |
| validation-started | { modelId } | A validation began on a model — after a load (validate: true) or from validate(). |
| validation-completed | { modelId, qualityScore, errors, warnings, info, total } | Validation finished: the Health Score and counts, and the model they are about (null for a federated aggregate). |
| validation-failed | { modelId, message } | A validation could not run or did not finish — with the reason. |
| model-error | { message, url?, name? } | A load failed. |
| element-selected | { expressId, modelId, ifcType, name, globalId } | The user picked an element — with its GlobalId, to match your own records. |
| pointcloud-picked | { cloudId, position, sourcePosition, classification, intensity, distance } | A point was read off a scan. Carries the file's own coordinates, not the scene's. |
| map-feature-picked | { id, name?, label?, featureKind, heightM?, heightEstimated } | A building in the OpenStreetMap surroundings was clicked. Context, not model. |
| walk-changed | { active, speed } | Walk mode turned on or off — by the visitor or by the host. |
| measurements-changed | { tool, units, items } | A measurement was added, removed or renamed. Carries the whole list. |
| tour-started | { title, total, template } | A tour began playing. |
| tour-step | { index, total, caption } | The tour moved to another stop. |
| tour-ended | { completed } | The tour stopped; completed when it reached the last stop. |
| presentation-progress | { stage, label?, progress } | The director is generating or exporting a presentation. |
| layer-feature-picked | { layerId, layer, featureId, geometry, lonLat, properties } | A feature of a data layer was clicked: its layer, properties and a point to mark. |
| alert | { kind, from, id, name, rule, count, sample } | A data-layer or twin rule started or stopped alerting. |

## Troubleshooting

**Nothing renders**

Check, in order: the viewer reached ready, the model loaded (model-loaded vs model-error), the container has a non-zero height, and the byte source is valid IFC. The model-error message names the cause.

**I get a CORS error loading a model**

CORS only affects addFromUrl(url). If you control the bytes, fetch them yourself and call add(name, bytes) — no CORS applies because you hand the data over directly.

**The iframe is blank or refuses to load**

The app must be embeddable — no X-Frame-Options: DENY and no restrictive frame-ancestors CSP on the host. Our hosted app allows embedding.

**My ArrayBuffer is empty after add()**

add() transfers the buffer for a zero-copy hand-off, which detaches it in your code. Pass a copy (bytes.slice(0)) if you still need the bytes afterwards.

**Loads or queries time out**

add()/addFromUrl() reject after loadTimeout (default 120 s; 0 disables). Queries reject after 30 s, checkIds after 120 s. Large models on slow devices may need a higher loadTimeout.

**Which browsers are supported?**

Any modern evergreen browser with WebAssembly and ES module support — Chrome, Edge, Firefox, Safari. No Internet Explorer.

**It 404s on my local dev server**

A SPA dev server may intercept /sdk/ with its HTML fallback. Test against a real build / static host, or import the /sdk/ifc-viewer.es.js module directly.
