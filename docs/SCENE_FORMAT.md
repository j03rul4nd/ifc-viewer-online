# Scene documents (`ifc-viewer-scene` v1)

A **scene document** is one JSON file that describes a whole digital-twin scene:

- which IFC models to load;
- which data layers to show and how they look;
- which live devices paint which IFC elements;
- how the view opens: map, background, sun and camera.

It is versioned and validated. It is written to be read and edited by a person,
kept in a repository, and published on any static host.

- Code: `src/lib/scene-doc/` (pure; tested in `scene-doc.test.ts`).
- JSON Schema: <https://www.ifcvieweronline.eu/schemas/scene-v1.json> (`public/schemas/scene-v1.json`).

## Three ways to open one

| How | Example | Where the scene lives | Size limit |
|---|---|---|---|
| By URL | `https://www.ifcvieweronline.eu/?scene=https://example.org/plaza.scene.json` | Any static host. Needs CORS, or the same origin as the viewer. | None |
| In the link | `https://www.ifcvieweronline.eu/#scene=7Vtfj9u4…` | Inside the URL fragment. The fragment is never sent to any server, ours included. | About 16 000 characters after compression. A scene with 4 models and 4 layers takes about 3.5 KB. |
| From a file | Share → Digital-twin scene → *Open scene…* | The user's disk. | Must fit in a link (it is opened as one). |

Both URL forms combine with the usual parameters, and an explicit parameter wins.
For example, `?scene=…&ui=client&bg=white` opens the scene with the client skin on
a white background. Pasting another `#scene=` link into a tab that already shows
a scene reloads it with the new one (a fragment change alone would not).

A scene can also hide mapped OpenStreetMap features with `view.hide` (`["w260395476"]`,
the `?hide=` parameter): context that the models replace but the automatic suppression
keeps, such as a station building inside a railway model. It applies to that page view
only, alongside the visitor's own hidden features. A twin source with `topics` reads an
MQTT broker's WebSocket listener instead of polling a URL (`docs/CITY_DATA_SOURCES.md`).

From code, the SDK does the same: `scene` option, `openScene(url | document)` and
`exportScene()` (v1.17, see [`IFC_VIEWER_SDK.md`](IFC_VIEWER_SDK.md#scenes-and-data-layers-v117)).

In the app, **Share → Digital-twin scene** does three things:

- writes the current scene: it downloads the `.scene.json`, copies the `#scene=` link, or copies an `<iframe>` built on that link;
- lists every data source the scene reads, with its attribution;
- opens a scene file.

## Format

```jsonc
{
  "$schema": "https://www.ifcvieweronline.eu/schemas/scene-v1.json",
  "format": "ifc-viewer-scene",
  "v": 1,
  "meta": {
    "title": "Plaça de Catalunya",
    "description": "…",
    "license": "CC BY 4.0",
    "place": { "name": "Barcelona", "lat": 41.3874, "lon": 2.1696 },
    "notes": ["Asset values in the IFC files are illustrative."]
  },
  "models": [
    { "url": "/models/barcelona-catalunya/catalunya-mobility-hub.ifc" },
    { "url": "https://cdn.example.org/fountain.ifc", "name": "Fountain" }
  ],
  "layers": [ /* entries of an ifc-viewer-data-layers v1 file */ ],
  "twin": { "sources": [ /* .twin.json sources */ ], "bindings": [ /* … */ ] },
  "view": {
    "map": "terrain,buildings",
    "background": "paper",
    "camera": { "position": [120, 80, -40], "target": [0, 0, 0] }
  }
}
```

### Each part is a format the app already speaks

| Part | Same as | Applied by |
|---|---|---|
| `models[]` | `?model=` / `?name=` | the URL loader (federated, in order) |
| `layers[]` | the `layers` of an exported `ifc-viewer-data-layers` v1 file | the layer importer (a session-only import, like `?layers=`) |
| `twin` | a `.twin.json` v1 (`sources` + `bindings`) | the twin store, in session-only mode |
| `view.map` / `view.look` | `?map=` / `?look=` | the map deep link |
| `view.background` | `?bg=` | the background store (not saved) |
| `view.solar` | `?solar=` | the sun panel |
| `view.view` | `?view=` | the first-settle camera preset |
| `view.camera` | `?camera=px,py,pz,tx,ty,tz` (new) | applied after the map's own fly-in, so it is the last word |
| `view.section` | `?section=px,py,pz,nx,ny,nz` | one section cut, `{ point, normal }`: a point on the plane and the direction of the side that stays. It cuts the models and the map. A vertical cut shows the ground under the street as a drawn face, open where a model lies in it; its layers are tones, not geology |
| `view.finish` | `?finish=file` | `file` shows the colours written in the IFC; without it a model has the palette by class. On the map, a model that lies under the ground (6 m or more, most of its height) also gets light inside, from its own lamps where it has them (`view.interior`); no other scene is touched |
| `view.anchor` | `?anchor=first` | the map stands on the first model of the list. Without it, it stands on the model that attached last, whose place in the scene can differ from one opening to the next: use it in a scene with several located models and cameras of its own |
| `view.interior` | `?interior=on,1,4200` | the light inside a model under the ground, `{ on, level, kelvin }`: worked out once in the browser from the model's own lamps (`IfcLightFixture`) and what stands in their way. A demo of light, not a lighting calculation: no lux value is given. Without lamps in the model there is only an even light and no control |
| `view.rails` | `?rails=y,carM,w1,w2;…` | mapped tracks whose height the models know: `{ ways: ["w123"], y, carM? }`, `y` is the top of the rails in scene metres. Moving trains run there and are drawn in every view of the ground; without it an underground track has a typical depth and shows only in the see-through view. `carM` (default 20) is the length of one car, and the whole car is scaled by it |

That is why the format costs almost no new code. A scene is resolved **before** the app
mounts (`scene-boot.ts`). Its URL-shaped half becomes parameters the app already
reads (`setSceneParams`). Its layers and twin are handed to their importers once the
models are in, so the layers anchor to the models' own georeference and the bindings
find their GlobalIds.

### Rules

- **URLs only.** A model opened from the user's disk cannot be shared. Export says how
  many were left out.
- **No secrets.** Layer URLs go through the same scrubbing as a layer export
  (`app_key`, `token`, `apikey`… are removed). Twin sources never include their request
  headers.
- **The visitor's own setup is untouched.** While a scene is open, the visitor's saved
  layers and twin are neither restored nor overwritten (session-only, like `?layers=`).
- **Same-origin model URLs are stored as paths** (`/models/…`). The same scene then
  opens on localhost, on a preview deployment and on production.
- **Validation is forgiving per part and strict overall.** These are errors that stop
  the scene: the wrong `format`, a newer `v`, or nothing to show (no models and no
  layers). A broken part is dropped with a warning that names its JSON path, and the
  rest still opens. Examples: a model URL that is not http(s), or a camera with five
  numbers.
- **A failing scene never blocks the app.** It boots without the scene and shows why
  in a toast.

### Camera coordinates

`view.camera` is in **scene coordinates**: metres, Y up, the eye position and then the
orbit target. Tours and BCF viewpoints use the same convention. Scene coordinates
depend on which models load and in what order, and on whether the map is on. That is
why a scene stores its models in order and applies its camera last.

## Hosting a scene for free (no backend)

1. Download the `.scene.json` from Share → Digital-twin scene.
2. Put it, and any models it references, on a static host that sends CORS. GitHub
   Pages, Netlify, Cloudflare Pages, an S3 bucket or your own web server all work.
3. Open `https://www.ifcvieweronline.eu/?scene=<its URL>`, or embed that URL in an
   `<iframe>`.

When there is no host at all, the `#scene=` link works without one, within its size
limit.

## A guided tour — `story`

A live twin is easy to open and hard to read: a 3D model with coloured posts
says nothing to someone who doesn't know what the colours mean, where the data
comes from or why it matters. A scene can carry a short tour that says it.
`src/lib/scene-doc/scene-story.ts` parses it, and `SceneStory.tsx` shows it in
articles and kiosks, wherever the scene explorer runs.

```json
"story": { "steps": [
  { "title": { "en": "A bike station that reports itself", "es": "Una estación que se informa sola" },
    "text":  { "en": "…Right now: {value} bikes available.", "es": "…Ahora mismo: {value} bicis disponibles." },
    "binding": "bicing-65-docks" },
  { "title": "Your turn", "text": "Click any asset…",
    "camera": { "position": [-95, 75, 30], "target": [30, 0, 170] } }
] }
```

**Fields:**
- **`title` and `text`:**
  - Either one string per language code, or a single plain string that serves every language.
  - The viewer picks the reader's language, then its base language, then English.
- **`binding`:** the step frames that binding's elements and shows its live value and state. `{value}` in the text quotes the value, or an ellipsis until it arrives.
- **`camera`:** scene coordinates, as in `view.camera`. When present, it wins over `binding` for where the camera goes.
- **`show`:** ids of the bindings in force during the step. A binding that another step shows and this one does not rests until its turn; a binding no step names always holds. One file with what was, the works and what will be can show each in turn: see `public/scenes/barcelona-flat-renovation.scene.json`.
- **`section`:** one cut during the step, `{ "point": [x, y, z], "normal": [x, y, z] }`, where `normal` points to the side that stays, as in `view.section`. It cuts the models and the ground of the map, so a step can look inside a tower or at a footing under the grass. In a tour with any cut, the steps without one show the scene whole: see `public/scenes/wind-turbine-navarre.scene.json`.
- **`ground`:** how the ground of the map is drawn during the step: `xray` (seen through), `cut` (dug open round the model), `under` (from below) or `surface`. In a tour that has any, the steps without one show it whole. For the scene's first view use the same words in `view.map`.

**Behaviour:**
- The tour never takes over:
  - the first step keeps the view the scene opened with;
  - the camera moves only when the reader presses Next;
  - × folds the tour into a pill;
  - on a phone it steps aside while an element's card is open.
- Up to 12 steps. Invalid steps are dropped with a warning that names them.

### Names in other languages — `names`

A twin binding and each of its rules may carry `names` next to `name`: the same name per language code.

```json
{ "id": "r-few", "name": "Few bikes (≤ 2)", "names": { "es": "Pocas bicicletas (≤ 2)", "ja": "2台以下" }, … }
```

- **Where it shows:** the explorer, the tour's live chip, the legend, the element card's live section and alert notices. Each picks the reader's language, then its base language, then `name`.
- **Where it doesn't:** the twin editor shows and edits `name`, and the alert log keeps `name`, so exports stay stable.
- Values that are not strings, and keys that are not language codes, are dropped when the scene loads.

## A way of seeing a model of a project — `show`

Optional, and only in the scenes that a project keeps (`docs/OPEN_MINE.md`): its
models, what is hidden, camera, cuts and map. A shared link or a file does not
carry it, and a reader that does not know it ignores it.

## What a scene does not (yet) carry

- **Point clouds and meshes.** `?scan=` exists as a URL parameter but is not part of
  v1.
- **Sections, measurements, model groups, issue tours.** An issue tour has its own `#tour=` link (the guided `story` above is something else: it explains the scene).
- **Recorded history of live layers.** It stays on the device that recorded it.
- **Per-model visibility or opacity.**

These are candidates for v1.x. The validator ignores unknown keys, so adding optional
parts does not break v1 readers.
