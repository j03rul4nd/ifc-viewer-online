// ─── Scenes built from what is already in Files ──────────────────────────────
// A non-expert picks models, scans, layers and service links they keep in
// Files; each becomes a scene layer with a default that needs no GIS
// knowledge. Opening the scene drives the embedded viewer through the same
// postMessage API the SDK uses (load-bytes, add-pointcloud, set-site,
// add-layer), so no format gets a second loader.
//
// What the viewer cannot show yet (E57 scans, GeoTIFF/DEM, 3D Tiles, WMS/WMTS/
// XYZ overlays) stays in the scene as a reference, said plainly, rather than
// being dropped silently. Terrain then comes from the viewer's own elevation
// providers and the basemap from its map.
//
// Pure: the plan is data; the screen sends it.

import type { CdeFile, CdeState } from './model'
import type { SceneOverride } from '../../connections/scenes'
import { cleanViews, type SceneView } from '../scenes/views'

/** How one file joins a scene. */
export type SceneRole =
  | 'model'        // IFC → ifcviewer:load-bytes
  | 'cloud'        // LAS/LAZ/PLY/XYZ/PTS/PCD → ifcviewer:add-pointcloud
  | 'vector'       // GeoJSON / KML / GPX → ifcviewer:add-layer { geojson }
  | 'wfs'          // WFS link → ifcviewer:add-layer { wfs }
  | 'geojson-url'  // GeoJSON URL → ifcviewer:add-layer { url }
  | 'reference'    // recognised, not drawn yet

/** Why a file is reference-only, for the line under it. */
export type ReferenceReason = 'e57' | 'dem' | 'tiles3d' | 'raster-service'

export function sceneRole(f: Pick<CdeFile, 'type' | 'name' | 'service'>): { role: SceneRole; reason?: ReferenceReason } | null {
  const n = f.name.toLowerCase()
  if (f.type === 'ifc') return /\.(ifc|ifczip)$/.test(n) ? { role: 'model' } : null
  if (f.type === 'pointcloud') return n.endsWith('.e57') ? { role: 'reference', reason: 'e57' } : { role: 'cloud' }
  if (f.type === 'vector') return { role: 'vector' }
  if (f.type === 'raster') return { role: 'reference', reason: 'dem' }
  if (f.type === 'tiles') return { role: 'reference', reason: 'tiles3d' }
  if (f.type === 'service' && f.service) {
    switch (f.service.kind) {
      case 'wfs': return { role: 'wfs' }
      case 'geojson': return { role: 'geojson-url' }
      case 'tiles3d': return { role: 'reference', reason: 'tiles3d' }
      default: return { role: 'reference', reason: 'raster-service' }
    }
  }
  return null
}

/** Files that can go into a scene, in the order the picker groups them. */
export function sceneCandidates(s: CdeState): CdeFile[] {
  const order: SceneRole[] = ['model', 'cloud', 'vector', 'wfs', 'geojson-url', 'reference']
  return Object.values(s.nodes)
    .filter((n): n is CdeFile => n.kind === 'file' && n.status !== 'archived' && !!sceneRole(n))
    .sort((a, b) => order.indexOf(sceneRole(a)!.role) - order.indexOf(sceneRole(b)!.role) || a.name.localeCompare(b.name))
}

export interface FileScene {
  id: string
  name: string
  fileIds: string[]
  /** Show the map (basemap + buildings) around the models. */
  map: boolean
  /** Relief from the viewer's elevation providers. */
  terrain: boolean
  created: string
  updated?: string
  /** Workspace project it belongs to. */
  projectId?: string
  /** Models and scans read from an address instead of Files (the sample scenes). */
  links?: SceneAddress[]
  /** Saved views, in presentation order. */
  views?: SceneView[]
  /** Live data sources changed for this scene only. */
  overrides?: SceneOverride[]
  /** Part of the sample studio: shown until removed, never counted as the user's own. */
  sample?: boolean
  /** A sample scene the user removed: kept as a mark so it does not come back. */
  removed?: boolean
}

export interface SceneAddress { id: string; kind: 'model' | 'cloud'; name: string; url: string }

/** One message to the embedded viewer, in order. */
export type SceneStep =
  | { op: 'model'; fileId: string; name: string; url?: string }
  | { op: 'cloud'; fileId: string; name: string; url?: string }
  | { op: 'site'; terrain: boolean }
  | { op: 'vector'; fileId: string; name: string }
  | { op: 'wfs'; fileId: string; name: string; url: string; typeName?: string }
  | { op: 'geojson-url'; fileId: string; name: string; url: string }

export interface ScenePlan {
  steps: SceneStep[]
  reference: Array<{ file: CdeFile; reason: ReferenceReason }>
  /** Files the scene names that are gone from Files. */
  missing: string[]
  /** Map requested but no model to place: the viewer's map mode places a model. */
  mapNeedsModel: boolean
}

/**
 * Turns a scene into the ordered steps that open it: models first (they carry
 * the georeference the map and layers anchor to), then scans, then the map
 * with terrain, then the layers, which are fetched around that anchor.
 */
export function planScene(scene: Pick<FileScene, 'fileIds' | 'map' | 'terrain' | 'links'>, s: CdeState): ScenePlan {
  const files: CdeFile[] = []
  const missing: string[] = []
  for (const id of scene.fileIds) {
    const n = s.nodes[id]
    if (n?.kind === 'file') files.push(n); else missing.push(id)
  }
  const by = (role: SceneRole) => files.filter((f) => sceneRole(f)?.role === role)
  const steps: SceneStep[] = []
  const at = (kind: SceneAddress['kind']) => (scene.links ?? []).filter((l) => l.kind === kind).map((l) => ({ fileId: l.id, name: l.name, url: l.url }))
  for (const f of by('model')) steps.push({ op: 'model', fileId: f.id, name: f.name })
  for (const l of at('model')) steps.push({ op: 'model', ...l })
  const hasModel = steps.length > 0
  for (const f of by('cloud')) steps.push({ op: 'cloud', fileId: f.id, name: f.name })
  for (const l of at('cloud')) steps.push({ op: 'cloud', ...l })
  const mapNeedsModel = scene.map && !hasModel
  if (scene.map && hasModel) steps.push({ op: 'site', terrain: scene.terrain })
  for (const f of by('vector')) steps.push({ op: 'vector', fileId: f.id, name: f.name.replace(/\.(geo\.json|geojson|json|kml|gpx)$/i, '') })
  for (const f of by('wfs')) steps.push({ op: 'wfs', fileId: f.id, name: f.name, url: f.service!.url, ...(f.service!.layer ? { typeName: f.service!.layer } : {}) })
  for (const f of by('geojson-url')) steps.push({ op: 'geojson-url', fileId: f.id, name: f.name, url: f.service!.url })
  const reference = files.flatMap((f) => { const r = sceneRole(f); return r?.role === 'reference' ? [{ file: f, reason: r.reason! }] : [] })
  return { steps, reference, missing, mapNeedsModel }
}

/** Sensible defaults for a new scene from the picked files: map and terrain on whenever there is a model to place. */
export function newFileScene(name: string, fileIds: string[], s: CdeState, now = new Date().toISOString()): FileScene {
  const hasModel = fileIds.some((id) => { const n = s.nodes[id]; return n?.kind === 'file' && sceneRole(n)?.role === 'model' })
  return { id: `sc_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, name: name.trim() || 'Scene', fileIds, map: hasModel, terrain: hasModel, created: now }
}

// ── Storage: this browser only, like Files in the preview ────────────────────

const KEY = 'ifc:workspace-file-scenes:v1'
export const SCENES_EVENT = 'ifc:workspace-scenes'

export function loadFileScenes(): FileScene[] {
  try {
    const raw = localStorage.getItem(KEY)
    const v = raw ? JSON.parse(raw) : []
    return Array.isArray(v) ? v.filter((x) => x && typeof x.id === 'string' && Array.isArray(x.fileIds)).map((x) => ({ ...x, views: cleanViews(x.views) })) : []
  } catch { return [] }
}

export function saveFileScenes(scenes: FileScene[]): void {
  try { localStorage.setItem(KEY, JSON.stringify(scenes)); dispatchEvent(new Event(SCENES_EVENT)) } catch { /* quota: kept in memory */ }
}
