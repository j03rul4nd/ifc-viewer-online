// ─── This way of seeing it, written down ──────────────────────────────────────
// Reads the screen and gives a scene document with its `show` part and a small
// picture. It changes nothing, and says what it could not take.

import { buildSceneDoc } from '../scene-doc/scene-doc'
import { backgroundToSpec, mapToSpec, portableModelUrl, roundVec } from '../scene-doc/scene-capture'
import { keyless, type SeeRule, type SceneShow, type ShowModel, type ShownDoc, type Triple } from '../scene-doc/scene-show'
import { useFederationStore } from '../../stores/federationStore'
import { useGeoStore } from '../../stores/geoStore'
import { jobForModel, useLoadingStore } from '../../stores/loadingStore'
import { useMeshStore } from '../../stores/meshStore'
import { usePointCloudStore } from '../../stores/pointCloudStore'
import { useSceneStore } from '../../stores/sceneStore'
import { useSolarStore } from '../../stores/solarStore'
import { useTwinDeviceStore, loadSecrets } from '../../stores/twinDeviceStore'
import { useUIStore } from '../../stores/uiStore'
import { useVectorLayerStore, VECTOR_LAYERS_LS_KEY } from '../../stores/vectorLayerStore'
import { useVideoStore } from '../../stores/videoStore'
import type { ViewerAPI } from '../viewer'
import { hasKey } from './data'
import { insideOf } from './inside'
import { rulesOf } from './see'
import { useMine, type Hands, type Own } from './state'

export interface Taken { doc: ShownDoc; picture?: string; /** Models that are in no project and have no address: they have to be kept somewhere. */ loose: Array<{ m: string; modelId: string; name: string }> }
/** A layer that brings its own data: more than this and it does not fit in a scene. */
const MAX_TEXT = 300_000
const triple = (v: { x: number; y: number; z: number } | null | undefined): Triple => roundVec(v ?? { x: 0, y: 0, z: 0 })
const still = (t: Triple): boolean => t.every((n) => n === 0)

export function pictureOfNow(api: ViewerAPI, w = 360, h = 225): Promise<string | undefined> {
  return new Promise((res) => {
    try {
      const img = new Image()
      img.onload = () => {
        try {
          const c = document.createElement('canvas'), k = Math.max(w / img.width, h / img.height); c.width = w; c.height = h
          c.getContext('2d')?.drawImage(img, (w - img.width * k) / 2, (h - img.height * k) / 2, img.width * k, img.height * k)
          res(c.toDataURL('image/webp', 0.8))
        } catch { res(undefined) }
      }
      img.onerror = () => res(undefined)
      img.src = api.takeSnapshot(1, { annotations: false })
    } catch { res(undefined) }
  })
}

function mapNow(api: ViewerAPI, models: ReadonlyArray<{ m: string; id: string }>): { map: NonNullable<SceneShow['map']>; own: string | null } {
  const g = useGeoStore.getState(), on = g.mapMode === 'on' || g.mapMode === 'starting'
  if (!on) return { map: { on: false }, own: null }
  // The map is held by the middle of one of them.
  const of = (at: { x: number; z: number }): string | undefined => models.map((x) => ({ m: x.m, c: api.getModelBounds(x.id)?.center })).filter((x) => x.c && Math.hypot(x.c.x - at.x, x.c.z - at.z) < 0.5)[0]?.m
  // The address of an own source is somebody's: often with a key inside.
  const own = /^custom(-|$)/.test(g.baseLayerId) ? g.baseLayerId : null, hold = api.mapAnchor(), p = hold?.placement ?? g.placement, scene = hold?.scene
  return { own, map: {
    on: true, ...(own ? {} : { base: g.baseLayerId }), terrain: g.terrainEnabled, terrainStyle: g.terrainStyle, exaggeration: g.terrainExaggeration, buildings: g.buildingsEnabled, detail: g.contextDetail, tone: g.contextTone, look: g.mapLook, tuning: { ...g.lookTuning }, relief: { ...g.terrainLook }, vehicles: g.vehicles,
    kinds: { ...g.featureLayers }, subsurface: g.subsurfaceMode,
    ...(p ? { place: { lat: +p.lat.toFixed(8), lon: +p.lon.toFixed(8), rotationDeg: +p.rotationDeg.toFixed(4), heightOffsetM: +p.heightOffsetM.toFixed(3), ...(scene ? { at: [+scene.x.toFixed(3), +scene.z.toFixed(3)] as [number, number], ...(of(scene) ? { of: of(scene) } : {}) } : {}) } } : {}),
  } }
}
/** Its layers as they are saved in this browser: with their keys, only to know if they have one. */
const savedLayers = (): unknown[] => { try { const v = JSON.parse(localStorage.getItem(VECTOR_LAYERS_LS_KEY) ?? '[]') as unknown; return Array.isArray(v) ? v : (v as { layers?: unknown[] }).layers ?? [] } catch { return [] } }

export async function takeScene(hands: Hands, mainId: string, own: Own | null, title: string): Promise<Taken | null> {
  const api = hands.api(), scene = useSceneStore.getState(), main = scene.models.find((m) => m.id === mainId)
  if (!api || !main) return null
  const fed = useFederationStore.getState(), jobs = useLoadingStore.getState().jobs, f = hands.filters(), hiddenAll = useUIStore.getState().hiddenElements, mine = useMine.getState()
  const list = [main, ...scene.models.filter((m) => m.id !== mainId)], loose: Taken['loose'] = [], see: SeeRule[] = [...f.hidden].sort().map((c) => ({ m: '*', class: c })), only: SeeRule[] = f.isolated ? [{ m: '*', class: f.isolated }] : [], left: string[] = [], keys: string[] = []
  const models: ShowModel[] = []
  for (const [i, x] of list.entries()) {
    const m = String.fromCharCode(97 + (i % 26)) + (i > 25 ? i : ''), of = i ? mine.of[x.id] : own ?? mine.of[x.id], url = jobForModel(jobs, x.id)?.sourceUrl, t = api.getModelTransform(x.id), position = triple(t.position), rotation = triple(t.rotation), scale = typeof t.scale === 'number' ? t.scale : t.scale.x, shift = triple(api.getModelCoordination(x.id))
    const twin = i > 0 && !!of && list.some((y, k) => k !== i && mine.of[y.id]?.projectId === of.projectId && mine.of[y.id]?.stream === of.stream)
    models.push({
      m, name: x.fileName,
      ...(of ? { stream: of.stream, delivery: of.deliveryId, ...(of.projectId !== own?.projectId ? { project: of.projectId } : {}) } : url && /^(https?:|\/)/.test(url) ? { url: portableModelUrl(url, location.origin) } : {}),
      // Two versions of the same one side by side: each stays the one that it is.
      ...(of && !twin && i ? { delivery: undefined } : {}),
      visible: x.visible, opacity: fed.opacityById[x.id] ?? 1, ...(still(position) && still(rotation) && scale === 1 ? {} : { at: { position, rotation, ...(scale === 1 ? {} : { scale }) } }), ...(still(shift) ? {} : { shift }),
    })
    if (!of && !url && i) loose.push({ m, modelId: x.id, name: x.fileName })
    const ids = new Set<number>(), pre = `${x.id}:`; for (const k of hiddenAll) if (k.startsWith(pre)) ids.add(Number(k.slice(pre.length)))
    const said = (mine.groups[x.id] ?? []).map((r) => ({ ...r, m }))
    if (ids.size) {
      const r = rulesOf({ m, hidden: ids, off: f.hidden, said }, await insideOf(api, x.id, said)); see.push(...r.rules)
      if (r.loose.length) { const g = (await api.getGlobalIds(r.loose, x.id)).filter((v): v is string => !!v); if (g.length) see.push({ m, ids: g }) }
    }
    if (f.element !== null && (f.elementModel ?? scene.activeModelId) === x.id) { const [g] = await api.getGlobalIds([f.element], x.id); if (g) only.push({ m, ids: [g] }) }
  }
  if (f.other) left.push('isolated')
  const cuts = api.getSections(), planes = cuts.getActivePlanes().map((c) => ({ point: triple(c.point), normal: [c.normal.x, c.normal.y, c.normal.z] as Triple })), look = cuts.getSnapshot(), cam = api.getCameraViewpoint(), { map, own: ownMap } = mapNow(api, list.map((x, i) => ({ id: x.id, m: models[i].m })))
  if (ownMap) keys.push('map:')
  let layers: unknown[] = []
  if (useVectorLayerStore.getState().layers.length) {
    const vr = await import('../layers/vector-runner'), saved = savedLayers(), live = useVectorLayerStore.getState().layers
    layers = (JSON.parse(vr.exportLayersFile().json) as { layers: Array<{ name: string; text?: string }> }).layers.filter((l) => { const fits = (l.text?.length ?? 0) <= MAX_TEXT; if (!fits) left.push(l.name); return fits })
    for (const l of live) { if (l.status !== 'ready') left.push(l.name); else if (hasKey([l.source, saved.filter((s) => (s as { name?: string }).name === l.name)])) keys.push(`layer:${l.name}`) }
  }
  const twin = useTwinDeviceStore.getState(), secrets = loadSecrets()
  for (const s of twin.sources) if (secrets[s.id] || hasKey(s)) keys.push(`device:${s.name}`)
  if (usePointCloudStore.getState().clouds.length) left.push('scans'); if (useMeshStore.getState().meshes.length) left.push('meshes'); if (useVideoStore.getState().videos.length) left.push('videos')
  const sun = useSolarStore.getState(), solar = sun.active ? await wall(sun.timeUTC, sun.timeZone) : null, geo = useGeoStore.getState(), spec = mapToSpec({ ...geo, baseLayerId: map.base }), background = backgroundToSpec(scene.background), hide = [...new Set([...geo.hiddenFeatures.map((h) => h.id), ...geo.sceneHidden])]
  const show: SceneShow = {
    models, see, ...(only.length ? { only } : {}), ...(cam ? { camera: { position: triple(cam.position), target: triple(cam.target) } } : {}),
    ...(planes.length ? { cuts: { planes, filled: look.poche, color: look.pocheColor } } : {}), map, ...(fed.colorByDiscipline ? { colours: 'discipline' as const } : {}), ...(left.length ? { left } : {}), ...(keys.length ? { keys } : {}),
  }
  const doc = buildSceneDoc({ meta: { title }, models: [], layers, twin: { sources: twin.sources, bindings: twin.bindings }, view: { ...(spec ? { map: spec } : {}), ...(background ? { background } : {}), ...(solar ? { solar } : {}), ...(spec && hide.length ? { hide } : {}) } })
  return { doc: JSON.parse(JSON.stringify(keyless({ ...doc, show }).value)) as ShownDoc, picture: await pictureOfNow(api), loose }
}
async function wall(utc: number, zone: string): Promise<string | null> {
  try { const { utcToWallParts } = await import('../solar/sun-math'), p = utcToWallParts(new Date(utc), zone), z = (n: number): string => String(n).padStart(2, '0'); return `${p.year}-${z(p.month)}-${z(p.day)}T${z(p.hour)}:${z(p.minute)}` } catch { return null }
}
