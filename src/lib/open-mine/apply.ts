// ─── A scene put on screen ────────────────────────────────────────────────────
// First what is quick and what people look for: the models as they stood, what is
// hidden, the cuts and the camera. Then the map, the layers and the devices, each
// on its own: one that fails does not stop the rest (docs/OPEN_MINE.md, "Opening").
//
// What somebody has saved of the map, the layers and the devices is not changed.

import { appBus, MAP_CONSENT_DECLINED, type SdkSiteCommand } from '../event-bus'
import { mapYawRad, latLonToNormalized, metresToNormalized, normalizedToLatLon } from '../geo/geo-math'
import { isGisEnabled } from '../geo/gis-flag'
import { keepYes, saidYes } from './servers'
import { confirmExternalData, hostsIn, layersSetupHosts, useExternalDataPrompt } from '../privacy/external-data'
import { parseBackgroundSpec, settingsFromPreset } from '../scene/background'
import type { SceneShow, SeeRule, ShowMap, ShowModel, ShownDoc, Triple } from '../scene-doc/scene-show'
import { useFederationStore } from '../../stores/federationStore'
import { useGeoStore } from '../../stores/geoStore'
import { useSceneStore } from '../../stores/sceneStore'
import { useSolarStore } from '../../stores/solarStore'
import { loadSecrets, setTwinPersistence, useTwinDeviceStore } from '../../stores/twinDeviceStore'
import { useUIStore } from '../../stores/uiStore'
import { useVectorLayerStore, VECTOR_LAYERS_LS_KEY, type VectorLayer } from '../../stores/vectorLayerStore'
import type { ViewerAPI } from '../viewer'
import { layerKey, withKeys } from './data'
import { insideOf } from './inside'
import { classesOff, hidingOf, reached } from './see'
import { useMine, type Hands, type Told } from './state'

type V = { x: number; y: number; z: number }
export const v3 = ([x, y, z]: Triple): V => ({ x, y, z })
const plus = (a: V, b: V): V => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z }), minus = (a: V, b: V): V => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z })
const ZERO: V = { x: 0, y: 0, z: 0 }
/** Which model of the scene is which one on screen. */
export type Seats = ReadonlyMap<string, string>

/** The scene was measured from where its first model was drawn: another version may be drawn from elsewhere. */
const movedBy = (api: ViewerAPI, m: ShowModel | undefined, id: string | undefined): V => (m && id ? minus(api.getModelCoordination(id) ?? ZERO, m.shift ? v3(m.shift) : ZERO) : ZERO)

/** Models, what is hidden, cuts and camera. Not `final`: at once, with what is known without reading the file; nobody waits in front of nothing. */
export async function applyLook(hands: Hands, doc: ShownDoc, seats: Seats, final = true): Promise<Told[]> {
  const api = hands.api(); if (!api) return []
  const { show } = doc, scene = useSceneStore.getState(), told: Told[] = [], here = new Set(seats.values()), moved = movedBy(api, show.models[0], seats.get(show.models[0].m)), fed = useFederationStore.getState()
  for (const m of show.models) {
    const id = seats.get(m.m); if (!id) continue
    const t0 = scene.models.find((x) => x.id === id)?.transform, still = !t0 || [t0.position, t0.rotation].every((v) => !v?.x && !v?.y && !v?.z)
    if (m.at || !still) {
      // What it was moved by, in the axes of now: the scene may start elsewhere, and so may this model.
      const p = minus(plus(v3(m.at?.position ?? [0, 0, 0]), moved), movedBy(api, m, id)), t = { position: p, rotation: v3(m.at?.rotation ?? [0, 0, 0]), scale: m.at?.scale ?? 1 }
      scene.setModelTransform(id, t); api.setModelTransform(t, id); scene.setPlacedByHand(id, !!m.at)
    }
    scene.setModelVisible(id, m.visible); api.setModelVisible(id, m.visible)
    fed.setOpacity(id, m.opacity); api.setModelOpacity(m.opacity, id)
  }
  const aside = scene.models.filter((m) => !here.has(m.id) && m.visible)
  if (final) for (const m of aside) { scene.setModelVisible(m.id, false); api.setModelVisible(m.id, false) }
  // The version that was there before this one goes, and nobody has to be told: they chose the other.
  const { of } = useMine.getState(), own = of[seats.get(show.models[0].m) ?? ''], others = aside.filter((m) => !own || of[m.id]?.projectId !== own.projectId || of[m.id]?.stream !== own.stream).length
  if (final && others) told.push({ k: 'aside', n: others })
  fed.setColorByDiscipline(show.colours === 'discipline')

  const hidden = new Set<string>(), groups: Record<string, readonly SeeRule[]> = {}; let element: number | null = null, elementModel: string | null = null
  for (const m of show.models) {
    const id = seats.get(m.m); if (!id) continue
    const rules = show.see.filter((r) => r.m === m.m), only = (show.only ?? []).filter((r) => r.m === m.m), inside = await insideOf(api, id, [...rules, ...only], !final), h = hidingOf(rules, m.m, inside)
    for (const i of h.ids) hidden.add(`${id}:${i}`)
    for (const rule of h.missing) told.push({ k: 'rule', rule, model: m.name })
    if (h.lost) told.push({ k: 'lost', n: h.lost, model: m.name })
    if (h.later.length) told.push({ k: 'unread', model: m.name })
    groups[id] = rules.filter((r) => !r.ids)
    for (const r of only) { const [i] = reached(r, inside) ?? []; if (i !== undefined) { element = i; elementModel = id } else told.push({ k: 'lost', n: 1, model: m.name }) }
  }
  useUIStore.setState({ hiddenElements: hidden }); useMine.getState().set({ groups })
  const alone = show.only?.find((r) => r.m === '*' && r.class)?.class ?? null
  hands.setFilters({ hidden: new Set(classesOff(show.see)), isolated: alone, element, elementModel })

  const cuts = api.getSections(); cuts.applyPlanes((show.cuts?.planes ?? []).map((c) => ({ point: plus(v3(c.point), moved), normal: v3(c.normal) })))
  if (show.cuts) { cuts.setPoche(show.cuts.filled); if (show.cuts.color) cuts.setPocheColor(show.cuts.color) }
  const bg = doc.view.background ? parseBackgroundSpec(doc.view.background) : settingsFromPreset('studio')
  if (bg) scene.setBackground(bg, { persist: false })
  look(api, show, moved)
  return told
}
function look(api: ViewerAPI, show: SceneShow, moved: V, off = 0): void {
  if (!show.camera) return
  const p = plus(v3(show.camera.position), moved)
  api.setCameraLookAt({ ...p, x: p.x + off }, plus(v3(show.camera.target), moved), false)
}

// ── Map ───────────────────────────────────────────────────────────────────────

/** The preferences of the map, as they were. Consent, terms and own sources are of the person and are not touched. */
function keepPrefs(): () => void {
  const mine = (k: string): boolean => k.startsWith('ifc-geo-') && !/consent|terms|placement|custom/.test(k), was = new Map<string, string>()
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i)!; if (mine(k)) was.set(k, localStorage.getItem(k)!) } } catch { return () => undefined }
  const back = (): void => { removeEventListener('pagehide', back); try { for (const k of Object.keys(localStorage)) if (mine(k) && !was.has(k)) localStorage.removeItem(k); for (const [k, x] of was) if (localStorage.getItem(k) !== x) localStorage.setItem(k, x) } catch { /* storage closed */ } }
  addEventListener('pagehide', back)
  return back
}
/** Waits for the panel that has the map, and says it once. */
async function site(cmd: Omit<SdkSiteCommand, 'done'>, gone: () => boolean): Promise<string | null> {
  for (const until = Date.now() + 60_000; !appBus.hasListeners('sdk:site');) { if (gone()) return null; if (Date.now() > until) return 'away'; await new Promise((r) => setTimeout(r, 50)) }
  return new Promise((res) => { const t = setTimeout(() => res('slow'), 180_000); appBus.emit('sdk:site', { ...cmd, done: (ok, error) => { clearTimeout(t); res(ok ? null : error ?? 'failed') } }) })
}
/** The map is held by the centre of a model, and another version has it elsewhere. */
export function placeFor(p: NonNullable<ShowMap['place']>, was: V, now: V): NonNullable<ShowMap['place']> {
  const d = minus(now, was); if (Math.hypot(d.x, d.z) < 0.001) return p
  const yaw = mapYawRad(p.rotationDeg), east = d.x * Math.cos(yaw) - d.z * Math.sin(yaw), north = -(d.x * Math.sin(yaw) + d.z * Math.cos(yaw)), k = metresToNormalized(p.lat), at = latLonToNormalized(p.lat, p.lon), to = normalizedToLatLon(at.nx + east * k, at.ny + north * k)
  return { ...p, lat: to.lat, lon: to.lon }
}
export async function applyMap(api: ViewerAPI, doc: ShownDoc, seats: Seats, gone: () => boolean): Promise<Told[]> {
  const { show } = doc, m = show.map, geo = useGeoStore.getState(), on = geo.mapMode === 'on' || geo.mapMode === 'starting'
  if (!m?.on) {
    // Going away, the map leaves the camera where it was before it: the one of the scene is put again.
    if (on) { await site({ enabled: false }, gone); if (!gone()) look(api, show, movedBy(api, show.models[0], seats.get(show.models[0].m))) }
    return []
  }
  if (!isGisEnabled()) return [{ k: 'map', declined: false }]
  const first = show.models[0], held = m.place?.of ? seats.get(m.place.of) : undefined, id = held ?? seats.get(first.m); if (!id) return []
  useSceneStore.getState().setActiveModel(id); api.setActiveModel(id)
  const moved = movedBy(api, first, seats.get(first.m)), centre = api.getModelBounds(id)?.center, place = m.place && (m.place.at && centre ? placeFor(m.place, { x: m.place.at[0] + moved.x, y: 0, z: m.place.at[1] + moved.z }, centre) : m.place)
  const at = place && { lat: place.lat, lon: place.lon, rotationDeg: place.rotationDeg, heightOffsetM: place.heightOffsetM }, back = keepPrefs(), sees = (): void => look(api, show, moved, 0.015)
  // Coming up, the map takes the camera to the air unless somebody has moved it: a centimetre and a half says that it is held.
  const off = useGeoStore.subscribe((s, was) => { if (s.mapMode === 'on' && was.mapMode !== 'on' && !gone()) sees() })
  useGeoStore.getState().setSceneHidden(doc.view.hide ?? [])
  if (!on) useGeoStore.setState({ terrainEnabled: m.terrain === true, buildingsEnabled: m.buildings === true })
  try {
    const why = await site({
      enabled: true, terrain: m.terrain === true, buildings: m.buildings === true, ...(m.kinds ? { layers: m.kinds } : {}), detail: m.detail as SdkSiteCommand['detail'], terrainStyle: m.terrainStyle as SdkSiteCommand['terrainStyle'], exaggeration: m.exaggeration, vehicles: m.vehicles,
      subsurface: m.subsurface as SdkSiteCommand['subsurface'], basemap: m.base, look: m.look, tone: m.tone as SdkSiteCommand['tone'], tuning: m.tuning, relief: m.relief, ...(at ? { placement: at } : {}),
    }, gone)
    return why ? [{ k: 'map', declined: why === MAP_CONSENT_DECLINED }] : []
  } finally { off(); back() }
}

// ── Layers and devices ────────────────────────────────────────────────────────

const saved = (key: string): unknown[] => { try { const v = JSON.parse(localStorage.getItem(key) ?? 'null') as { layers?: unknown[]; sources?: unknown[] } | null; return v?.layers ?? v?.sources ?? [] } catch { return [] } }
export async function applyData(doc: ShownDoc, gone: () => boolean, scene = ''): Promise<Told[]> {
  const told: Told[] = [], store = useVectorLayerStore, keys = new Set(doc.show.keys ?? []), wanted = doc.layers as Array<Partial<VectorLayer> & { name: string }>
  const known = saved(VECTOR_LAYERS_LS_KEY); let bring: unknown[] = []
  if (store.getState().layers.length || store.getState().restorePending || wanted.length) {
    const vr = await import('../layers/vector-runner'); vr.sessionOnlyLayers(); store.getState().setRestorePending(false)
    const have = new Map<string, VectorLayer[]>(), recs = (JSON.parse(vr.exportLayersFile().json) as { layers: unknown[] }).layers, ready = store.getState().layers.filter((l) => l.status === 'ready')
    recs.forEach((r) => { const l = ready.find((x) => x.name === (r as { name: string }).name && ![...have.values()].flat().includes(x)), k = layerKey(r); if (l) have.set(k, [...(have.get(k) ?? []), l]) })
    const stay = new Set<string>()
    for (const w of wanted) {
      const l = have.get(layerKey(w))?.shift()
      if (!l) { bring.push(w); continue }
      stay.add(l.id)
      store.getState().update(l.id, { visible: w.visible !== false, ...(w.style ? { style: w.style } : {}), ...(w.symbology ? { symbology: w.symbology } : {}), ...(w.layerStyle ? { layerStyle: w.layerStyle } : {}) })
    }
    for (const l of store.getState().layers) if (!stay.has(l.id) && l.visible) store.getState().update(l.id, { visible: false })
  }
  bring = bring.map((l) => { const name = (l as { name: string }).name, r = withKeys(l, known); if (keys.has(`layer:${name}`) && !r.found) told.push({ k: 'key', of: 'layer', name }); return r.value })
  const twin = doc.twin, now = useTwinDeviceStore.getState(), secrets = loadSecrets(), devices = saved('ifc-twin-devices:v1')
  const sources = (twin?.sources ?? []).map((s) => { const r = withKeys(s, [...devices, ...now.sources].filter((x) => (x as { id?: string }).id === s.id)); if (keys.has(`device:${s.name}`) && !secrets[s.id] && !r.found) told.push({ k: 'key', of: 'device', name: s.name }); return r.value })
  if (keys.has('map:')) told.push({ k: 'key', of: 'map', name: '' })
  const same = JSON.stringify([sources, twin?.bindings ?? []]) === JSON.stringify([now.sources, now.bindings]), devicesToo = !same && (sources.length > 0 || now.sources.length > 0)
  const hosts = [...new Set([...await layersSetupHosts(bring), ...(devicesToo ? hostsIn(sources) : [])])].sort()
  if (gone()) return told
  const yes = saidYes(scene, hosts) || await confirmExternalData('mine', hosts)
  useExternalDataPrompt.getState().expect(false)
  if (gone()) return told
  if (!yes) return [...told, { k: 'data' }]
  keepYes(scene, hosts)
  if (bring.length) store.getState().setSetupText(JSON.stringify({ format: 'ifc-viewer-data-layers', v: 1, layers: bring }))
  if (devicesToo) { setTwinPersistence(false); useTwinDeviceStore.getState().replaceAll(sources, twin?.bindings ?? []) }
  return told
}
export async function applySun(solar: string | undefined): Promise<void> {
  const m = solar ? /^(.+)T(\d{2}:\d{2})$/.exec(solar) : null
  if (!m && !useSolarStore.getState().active) return
  for (const until = Date.now() + 20_000; !appBus.hasListeners('sdk:solar');) { if (Date.now() > until) return; await new Promise((r) => setTimeout(r, 100)) }
  appBus.emit('sdk:solar', m ? { active: true, date: m[1], time: m[2] } : { active: false })
}
