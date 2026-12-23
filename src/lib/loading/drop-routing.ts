// ─── Drop routing ─────────────────────────────────────────────────────────────
// One drop can carry a whole project folder: three discipline IFCs, the IDS the
// client sent, last week's BCF, a scan and a textured glTF with its .bin. Each of
// those has its own subsystem, and until now the viewer only looked at the FIRST
// file of a drop — so dropping four IFCs loaded one, and dropping an IFC next to
// an IDS loaded whichever the OS happened to list first.
//
// This module answers one question — "which subsystem does each file belong
// to?" — by extension, synchronously, without reading a byte. Content checks
// (magic bytes, schema, duplicates) happen later in the subsystem that owns the
// file; a wrong extension is caught there with a message that can name the
// actual problem.
//
// ── Why the extension lists are copied, not imported
// The source of truth for point clouds is `EXTENSION_FORMATS` in
// src/lib/pointcloud/pc-format.ts, and for meshes `MESH_EXTENSIONS` in
// src/lib/mesh/mesh-types.ts. pc-format imports every reader (LAZ pulls in its
// WASM loader), and the global drop handler lives in App — importing either
// module here would drag the point-cloud runtime into the entry chunk just to
// compare five-letter strings. drop-routing.test.ts imports both modules and
// fails the moment the lists drift, which is the cheap half of that trade.
//
// Only reader-heavy modules are copied. Import-free modules — pc-types.ts
// (DEFERRED_EXTENSIONS) and video-types.ts (VIDEO_FILE_EXTENSIONS) — are
// imported directly; drop-routing.test.ts guards that they stay import-free.

import { VIDEO_FILE_EXTENSIONS } from '../video/video-types'
import { DEFERRED_EXTENSIONS } from '../pointcloud/pc-types'

// ── Extension tables ──────────────────────────────────────────────────────────

export const IFC_EXTENSIONS = ['.ifc'] as const

/** Only `.ids`. A bare `.xml` is far more often something else than an IDS. */
export const IDS_EXTENSIONS = ['.ids'] as const

export const BCF_EXTENSIONS = ['.bcf', '.bcfzip'] as const

/**
 * Mirror of `EXTENSION_FORMATS` (src/lib/pointcloud/pc-format.ts). COPC files
 * are named `*.copc.laz`, so they arrive here as `.laz` — which is correct: the
 * point-cloud runner re-reads the double extension itself (`isCopcName`).
 *
 * `.csv` / `.txt` are ambiguous by nature; they route to point clouds because
 * that is the only subsystem in the app that opens them, and its XYZ reader
 * sniffs the layout and rejects text that is not a point list.
 */
/**
 * Gaussian-splat captures. They never reach classifyFiles' buckets: the drop
 * handler opens them first (lib/splat/splat-drop), together with any .ply whose
 * header carries 3DGS properties. Listed here so pickers accept them.
 */
export { SPLAT_EXTENSIONS } from '../splat/splat-format'

export const POINTCLOUD_EXTENSIONS = [
  '.las', '.laz', '.copc', '.e57', '.ply', '.pcd', '.xyz', '.pts', '.csv', '.asc', '.txt',
] as const

/**
 * Mirror of `MESH_EXTENSIONS` (src/lib/mesh/mesh-types.ts), split by role.
 * Entry files are what the mesh loader decodes; sidecars only mean something
 * next to one, but they are unambiguous enough to route on their own (the mesh
 * loader then says "no GLB, glTF or OBJ in that selection", which is the right
 * message). Textures are NOT unambiguous — a screenshot dropped next to an IFC
 * is not a mesh texture — so they join the mesh bucket only when the same drop
 * carries an entry file.
 */
/**
 * GIS data layers. Only unambiguous extensions: a bare `.json` dropped next to
 * an IFC is far more likely a config or an export than a map layer (the Data
 * layers panel's own picker still accepts `.json`). The read side is
 * src/lib/layers/layer-files.ts.
 */
export const VECTOR_EXTENSIONS = ['.geojson', '.gpkg', '.shp', '.kml', '.kmz', '.gpx', '.gml', '.citygml'] as const

/** A shapefile's other parts: they travel with the `.shp`, and mean nothing alone. */
export const SHAPEFILE_SIDECARS = ['.dbf', '.prj', '.cpg', '.shx', '.sbn', '.sbx', '.qix', '.qmd'] as const

/** CityJSON keeps its kind in a double extension; checked on the full name. */
const CITYJSON_NAME = /\.city\.jsonl?$/i

/**
 * Hour-by-hour weather for the solar analysis (EnergyPlus `.epw`). Weather
 * files are mostly published zipped (climate.onebuilding.org, the CWEC set),
 * but a `.zip` says nothing about what it holds — so a zip joins this bucket
 * only when its NAME says weather (see isWeatherZipName). Anything else zipped
 * stays unrouted; the analysis panel's own picker takes any zip and looks.
 */
export const WEATHER_EXTENSIONS = ['.epw'] as const

/**
 * The dataset tags weather archives carry in their names: TMY / TMYx / TMY3
 * (typical meteorological years), CWEC (Canada), IWEC (international), or
 * "epw" itself — `CAN_ON_Toronto.Intl.AP.716240_TMYx.2009-2023.zip`. A tag
 * must stand as its own token, so a project called "Tmyrsk" does not match.
 */
const WEATHER_ZIP_TAG = /(?:^|[^a-z])(?:tmy[a-z0-9]?|cwec|iwec2?|epw)(?:[^a-z]|$)/i

/** Is this a zipped weather file, by its name alone? */
export function isWeatherZipName(fileName: string): boolean {
  if (fileExtensionOf(fileName) !== '.zip') return false
  return WEATHER_ZIP_TAG.test(fileName.trim().slice(0, -'.zip'.length))
}

/** A shared scene document. Checked on the full name, before the extension lookup. */
export const SCENE_FILE_SUFFIX = '.scene.json'

export function isSceneFileName(name: string): boolean {
  return name.trim().toLowerCase().endsWith(SCENE_FILE_SUFFIX)
}

/** `accept` of every Data layers picker (the panel's own and the Add data hub's). */
export const LAYER_FILE_ACCEPT = '.geojson,.json,.jsonl,.gpkg,.shp,.dbf,.prj,.cpg,.shx,.kml,.kmz,.gpx,.gml,.citygml,.zip,.gz,.csv,.tsv,.txt,application/geo+json,application/json,text/csv'

export const MESH_ENTRY_EXTENSIONS = ['.glb', '.gltf', '.obj'] as const
export const MESH_SIDECAR_EXTENSIONS = ['.mtl', '.bin'] as const
export const MESH_TEXTURE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp'] as const

// ── Routing ───────────────────────────────────────────────────────────────────

export interface FileRouting {
  ifc: File[]
  ids: File[]
  bcf: File[]
  pointcloud: File[]
  /** Entry files, sidecars and (when an entry is present) textures — one selection for the mesh loader. */
  mesh: File[]
  /** GeoJSON data layers (routes, zones, points) for the Data layers panel. */
  vector: File[]
  /** Weather files (`.epw`, a weather-named `.zip`) for the solar analysis. */
  weather: File[]
  /** Video clips for the 3D video panel. */
  video: File[]
  /** `*.scene.json` documents — opening one replaces the scene. */
  scene: File[]
  /** Scanner formats we recognise but do not decode (ReCap, FARO, Z+F): specific advice, not "unsupported". */
  deferred: File[]
  /** Anything no subsystem opens: the caller decides whether to say so. */
  other: File[]
}

type Bucket = Exclude<keyof FileRouting, 'other'>

const BY_EXTENSION: Record<string, Bucket> = {}
for (const ext of IFC_EXTENSIONS) BY_EXTENSION[ext] = 'ifc'
for (const ext of IDS_EXTENSIONS) BY_EXTENSION[ext] = 'ids'
for (const ext of BCF_EXTENSIONS) BY_EXTENSION[ext] = 'bcf'
for (const ext of POINTCLOUD_EXTENSIONS) BY_EXTENSION[ext] = 'pointcloud'
for (const ext of MESH_ENTRY_EXTENSIONS) BY_EXTENSION[ext] = 'mesh'
for (const ext of MESH_SIDECAR_EXTENSIONS) BY_EXTENSION[ext] = 'mesh'
for (const ext of VECTOR_EXTENSIONS) BY_EXTENSION[ext] = 'vector'
for (const ext of SHAPEFILE_SIDECARS) BY_EXTENSION[ext] = 'vector'
for (const ext of WEATHER_EXTENSIONS) BY_EXTENSION[ext] = 'weather'
for (const ext of VIDEO_FILE_EXTENSIONS) BY_EXTENSION[ext] = 'video'
for (const ext of Object.keys(DEFERRED_EXTENSIONS)) BY_EXTENSION[ext] = 'deferred'

const TEXTURES: ReadonlySet<string> = new Set(MESH_TEXTURE_EXTENSIONS)
const MESH_ENTRIES: ReadonlySet<string> = new Set(MESH_ENTRY_EXTENSIONS)

/** Lower-cased last extension including the dot (`'.ifc'`), or `''`. */
export function fileExtensionOf(fileName: string): string {
  const name = fileName.trim()
  const dot = name.lastIndexOf('.')
  // A leading dot is a hidden file's name, not an extension (".DS_Store").
  return dot <= 0 ? '' : name.slice(dot).toLowerCase()
}

/**
 * Split a drop (or a multi-file pick) by the subsystem that opens each file.
 * Order inside every bucket is the order the files arrived in — batch naming
 * and the anchor rule (first-submitted IFC sets the coordinate base) rely on it.
 */
export function classifyFiles(files: readonly File[]): FileRouting {
  const out: FileRouting = {
    ifc: [], ids: [], bcf: [], pointcloud: [], mesh: [], vector: [], weather: [], video: [], scene: [], deferred: [], other: [],
  }
  const textures: File[] = []
  let hasMeshEntry = false

  for (const file of files) {
    if (isSceneFileName(file.name)) { out.scene.push(file); continue }
    if (CITYJSON_NAME.test(file.name)) { out.vector.push(file); continue }
    const ext = fileExtensionOf(file.name)
    if (TEXTURES.has(ext)) { textures.push(file); continue }
    if (isWeatherZipName(file.name)) { out.weather.push(file); continue }
    const bucket = BY_EXTENSION[ext]
    if (!bucket) { out.other.push(file); continue }
    if (bucket === 'mesh' && MESH_ENTRIES.has(ext)) hasMeshEntry = true
    out[bucket].push(file)
  }

  if (hasMeshEntry) out.mesh.push(...textures)
  else out.other.push(...textures)

  // `.txt` / `.csv` are point lists only when nothing else says otherwise. In
  // a project folder dropped next to its IFCs they are the README and the
  // issue export — each one used to become a failed scan and a toast. They
  // stay scans when the drop is only them, or carries other scans.
  const ambiguous = out.pointcloud.filter((f) => AMBIGUOUS_TEXT.has(fileExtensionOf(f.name)))
  const hasRealScan = out.pointcloud.length > ambiguous.length
  if (ambiguous.length > 0 && !hasRealScan
    && (out.ifc.length > 0 || hasMeshEntry || out.video.length > 0 || out.scene.length > 0)) {
    out.pointcloud = out.pointcloud.filter((f) => !AMBIGUOUS_TEXT.has(fileExtensionOf(f.name)))
    out.other.push(...ambiguous)
  }
  return out
}

/** Text extensions that are a point list only in context (see classifyFiles). */
const AMBIGUOUS_TEXT: ReadonlySet<string> = new Set(['.txt', '.csv'])

/** One mesh import: the file the loader decodes, and everything it may reference. */
export interface MeshImportGroup {
  entry: File
  /** Every non-entry file of the selection (.bin, .mtl, textures). */
  sidecars: File[]
}

/**
 * Split a mesh bucket into one import per entry file.
 *
 * The mesh loader decodes ONE entry file per call, so handing it a drop of
 * chair.glb + table.glb imported the chair and silently ignored the table.
 * Each entry now becomes its own import. The sidecars are shared by all of
 * them rather than guessed apart: the loader resolves a reference by basename
 * and only mints a URL for a file that is actually referenced, so an unrelated
 * texture in the list costs nothing — while guessing wrong would lose a
 * texture. (Pairing an OBJ with its own .mtl is the loader's job; it prefers
 * the .mtl whose name matches.)
 *
 * No entry at all → no group: the caller reports "nothing to import".
 */
export function groupMeshFiles(files: readonly File[]): MeshImportGroup[] {
  const entries: File[] = []
  const sidecars: File[] = []
  for (const file of files) {
    if (MESH_ENTRIES.has(fileExtensionOf(file.name))) entries.push(file)
    else sidecars.push(file)
  }
  return entries.map((entry) => ({ entry, sidecars }))
}

/** Total number of files that some subsystem will open. */
export function routedCount(routing: FileRouting): number {
  return routing.ifc.length + routing.ids.length + routing.bcf.length
    + routing.pointcloud.length + routing.mesh.length + routing.vector.length
    + routing.weather.length + routing.video.length + routing.scene.length
}

// ── DataTransfer ──────────────────────────────────────────────────────────────

/** The part of a DataTransfer this module reads — plain objects work in tests. */
export interface DataTransferLike {
  types?: ArrayLike<string> | null
  items?: ArrayLike<{ kind: string }> | null
}

/**
 * Does this drag carry files from the OS?
 *
 * During `dragenter`/`dragover` the browser hides `files` (it is empty until
 * the drop, for privacy), so the only honest signal is `types` containing
 * `'Files'`. `items[].kind` is the fallback for engines that populate it
 * earlier. Internal drags — the scene tree's own row DnD, a text selection —
 * never carry `'Files'`, which is exactly why a drop target must check this
 * before it highlights or calls `preventDefault()`.
 */
export function hasFilePayload(dataTransfer: DataTransferLike | null | undefined): boolean {
  if (!dataTransfer) return false
  const types = dataTransfer.types
  if (types) {
    for (let i = 0; i < types.length; i++) if (types[i] === 'Files') return true
  }
  const items = dataTransfer.items
  if (items) {
    for (let i = 0; i < items.length; i++) if (items[i]?.kind === 'file') return true
  }
  return false
}
