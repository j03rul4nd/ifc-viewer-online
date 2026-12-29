// ─── scene-show ───────────────────────────────────────────────────────────────
// The part of a scene that a link does not carry: which version of which project
// it is of, what is hidden and by what rule, the cuts, where each model stands
// and the map as it was left (docs/OPEN_MINE.md). One optional key of a scene
// document: readers from before ignore it, and a document without it is as valid
// as ever.
//
// Never carries secrets: `keyless` goes through the whole document.
//
// Pure: no DOM, no stores.

import { SCENE_FORMAT, SCENE_VERSION, validateSceneDoc, type SceneDoc } from './scene-doc'

export type Triple = [number, number, number]
/** `m`: the model inside the scene (`ShowModel.m`), or `*` for all of them. */
export interface SeeRule {
  m: string
  storey?: string
  class?: string
  layer?: string
  system?: string
  /** Code of a classification, or its name when it has none. */
  classification?: string
  property?: { set: string; name: string; value: string }
  /** GlobalIds: only of elements picked one by one. */
  ids?: string[]
}
export const BY = ['storey', 'class', 'layer', 'system', 'classification', 'property'] as const
export type By = (typeof BY)[number]

/** One model of the scene: where to find it, and how it stands. The first one is the one the scene is of. */
export interface ShowModel {
  m: string
  /** Name to say it with. */
  name: string
  /** A discipline of a project: its last version, unless it is told which. */
  project?: string
  stream?: string
  delivery?: string
  /** Only with an address (an example of the app, a public file). */
  url?: string
  /** Kept in Files, and in no project. */
  file?: string
  visible: boolean
  opacity: number
  /** Where it was put by hand: metres and degrees of the scene. */
  at?: { position: Triple; rotation: Triple; scale?: number }
  /** What the loader moved it by when the scene was saved. */
  shift?: Triple
}
export interface ShowCamera { position: Triple; target: Triple; /** Height of the view, metres: it was seen without perspective. */ ortho?: number }
export interface ShowCuts { planes: Array<{ point: Triple; normal: Triple }>; filled: boolean; color?: string }
const RELIEF = ['sunAzimuth', 'sunAltitude', 'softness', 'occlusion', 'detail', 'contourInterval'] as const
export interface ShowMap {
  on: boolean
  base?: string
  terrain?: boolean
  terrainStyle?: string
  exaggeration?: number
  buildings?: boolean
  detail?: string
  tone?: string
  look?: string
  tuning?: { exposure?: number; glow?: number }
  /** The light over the relief: sun, softness, contours. */
  relief?: { [K in (typeof RELIEF)[number]]?: number }
  vehicles?: boolean
  /** Kinds of things of the map, on or off. */
  kinds?: Record<string, boolean>
  subsurface?: string
  /** The point of the ground that the map was held by: the model it is of, and where that point was in the scene. */
  place?: { lat: number; lon: number; rotationDeg: number; heightOffsetM: number; of?: string; at?: [number, number] }
}
export interface SceneShow {
  models: ShowModel[]
  /** Hidden: each rule hides what it says. */
  see: SeeRule[]
  /** Only this is seen. */
  only?: SeeRule[]
  camera?: ShowCamera
  cuts?: ShowCuts
  map?: ShowMap
  /** Coloured by discipline. */
  colours?: 'discipline'
  finish?: string
  /** What was on screen and is not in here. */
  left?: string[]
  /** Sources that had a key, by name. */
  keys?: string[]
}
export type ShownDoc = SceneDoc & { show: SceneShow }

// ── Reading ───────────────────────────────────────────────────────────────────

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v)
const num = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const text = (v: unknown, max = 300): v is string => typeof v === 'string' && v.length > 0 && v.length <= max
const triple = (v: unknown): v is Triple => Array.isArray(v) && v.length === 3 && v.every(num)
const MAX_RULES = 2000, MAX_IDS = 20_000

function readRule(v: unknown, models: ReadonlySet<string>): SeeRule | null {
  if (!isObj(v) || typeof v.m !== 'string' || (v.m !== '*' && !models.has(v.m))) return null
  const r: SeeRule = { m: v.m }
  for (const k of ['storey', 'class', 'layer', 'system', 'classification'] as const) { if (v[k] === undefined) continue; if (!text(v[k])) return null; r[k] = v[k] as string }
  if (v.property !== undefined) { const p = v.property; if (!isObj(p) || typeof p.set !== 'string' || !text(p.name) || typeof p.value !== 'string') return null; r.property = { set: p.set, name: p.name as string, value: p.value } }
  if (v.ids !== undefined) { if (!Array.isArray(v.ids)) return null; r.ids = v.ids.filter((x): x is string => text(x, 40)).slice(0, MAX_IDS); if (!r.ids.length) return null }
  // A rule that says nothing would hide it all.
  return r.ids || BY.some((k) => r[k] !== undefined) ? r : null
}
function readModel(v: unknown): ShowModel | null {
  if (!isObj(v) || !text(v.m, 40) || v.m === '*' || !text(v.name)) return null
  const m: ShowModel = { m: v.m, name: v.name, visible: v.visible !== false, opacity: num(v.opacity) ? Math.min(1, Math.max(0.05, v.opacity)) : 1 }
  for (const k of ['project', 'delivery', 'file'] as const) if (text(v[k], 200)) m[k] = v[k] as string
  if (typeof v.stream === 'string' && v.stream.length <= 80) m.stream = v.stream
  if (typeof v.url === 'string' && (/^https?:\/\//i.test(v.url) || /^\/(?!\/)/.test(v.url))) m.url = v.url
  if (isObj(v.at) && triple(v.at.position) && triple(v.at.rotation)) m.at = { position: v.at.position, rotation: v.at.rotation, ...(num(v.at.scale) && v.at.scale > 0 ? { scale: v.at.scale } : {}) }
  if (triple(v.shift)) m.shift = v.shift
  return m
}
function readMap(v: unknown): ShowMap | undefined {
  if (!isObj(v)) return undefined
  const m: ShowMap = { on: v.on === true }
  for (const k of ['base', 'terrainStyle', 'detail', 'tone', 'look', 'subsurface'] as const) if (text(v[k], 80)) m[k] = v[k] as string
  for (const k of ['terrain', 'buildings', 'vehicles'] as const) if (typeof v[k] === 'boolean') m[k] = v[k] as boolean
  if (num(v.exaggeration)) m.exaggeration = Math.min(3, Math.max(1, v.exaggeration))
  if (isObj(v.tuning)) m.tuning = { ...(num(v.tuning.exposure) ? { exposure: v.tuning.exposure } : {}), ...(num(v.tuning.glow) ? { glow: v.tuning.glow } : {}) }
  if (isObj(v.relief)) { const r = v.relief; m.relief = Object.fromEntries(RELIEF.flatMap((k) => (num(r[k]) ? [[k, r[k]]] : []))) }
  if (isObj(v.kinds)) m.kinds = Object.fromEntries(Object.entries(v.kinds).filter((x): x is [string, boolean] => typeof x[1] === 'boolean').slice(0, 60))
  const p = v.place
  if (isObj(p) && num(p.lat) && Math.abs(p.lat) <= 85 && num(p.lon) && Math.abs(p.lon) <= 180) m.place = { lat: p.lat, lon: p.lon, rotationDeg: num(p.rotationDeg) ? p.rotationDeg : 0, heightOffsetM: num(p.heightOffsetM) ? p.heightOffsetM : 0, ...(text(p.of, 40) ? { of: p.of } : {}), ...(Array.isArray(p.at) && num(p.at[0]) && num(p.at[1]) ? { at: [p.at[0], p.at[1]] as [number, number] } : {}) }
  return m
}
/** Null: it is not one, or it is of nothing. What cannot be read of it is left out, and the rest stays. */
export function readShow(v: unknown): SceneShow | null {
  if (!isObj(v) || !Array.isArray(v.models)) return null
  const models = v.models.flatMap((x) => readModel(x) ?? []).filter((x, i, l) => l.findIndex((y) => y.m === x.m) === i)
  if (!models.length) return null
  const ids = new Set(models.map((m) => m.m)), rules = (l: unknown): SeeRule[] => (Array.isArray(l) ? l.slice(0, MAX_RULES).flatMap((x) => readRule(x, ids) ?? []) : [])
  const out: SceneShow = { models, see: rules(v.see) }
  const only = rules(v.only); if (only.length) out.only = only
  if (isObj(v.camera) && triple(v.camera.position) && triple(v.camera.target)) out.camera = { position: v.camera.position, target: v.camera.target, ...(num(v.camera.ortho) && v.camera.ortho > 0 ? { ortho: v.camera.ortho } : {}) }
  if (isObj(v.cuts) && Array.isArray(v.cuts.planes)) {
    const planes = v.cuts.planes.flatMap((p) => (isObj(p) && triple(p.point) && triple(p.normal) && p.normal.some((n) => n !== 0) ? [{ point: p.point, normal: p.normal }] : [])).slice(0, 24)
    if (planes.length) out.cuts = { planes, filled: v.cuts.filled !== false, ...(text(v.cuts.color, 20) ? { color: v.cuts.color } : {}) }
  }
  const map = readMap(v.map); if (map) out.map = map
  if (v.colours === 'discipline') out.colours = 'discipline'
  for (const k of ['left', 'keys'] as const) if (Array.isArray(v[k])) { const l = (v[k] as unknown[]).filter((x): x is string => text(x)).slice(0, 60); if (l.length) out[k] = l }
  return out
}

/**
 * A scene of a project, read back. Its models have no address, and a document
 * needs something to show: it is checked with a stand-in that does not stay.
 */
export function readShownDoc(v: unknown): ShownDoc | null {
  const show = isObj(v) ? readShow(v.show) : null
  if (!show) return null
  const r = validateSceneDoc({ ...(v as Obj), format: SCENE_FORMAT, v: (v as Obj).v ?? SCENE_VERSION, models: [{ url: '/' }] })
  return r.ok ? { ...r.doc, models: [], show } : null
}

// ── Keys ──────────────────────────────────────────────────────────────────────

const WORD = 'app_?key|app_?id|api_?key|api_?token|x-api-key|key|token|access_?token|id_?token|refresh_?token|auth|authorization|bearer|secret|password|passwd|pwd|pass|sig|signature|client_?secret|client_?id|subscription-?key|jwt'
const PARAM = new RegExp(`^(${WORD}|x-amz-.*|x-goog-.*)$`, 'i')
/** Names of fields that hold one, whatever is in them. `key` alone is not here: it is the field of a filter too. */
const FIELD = /^(headers?|authorization|credentials?|passwords?|passwd|secrets?|tokens?|api_?keys?|access_?token|client_?secret|bearer|jwt|username|user_?pass|cookie)$/i
const ADDRESS = /\b(?:https?|wss?|mqtts?):\/\/[^\s"'<>]+/gi

/** An address without who enters with it. The same one when there was nothing to take. */
export function keylessUrl(url: string): string {
  const own = url.startsWith('/') && !url.startsWith('//')
  let u: URL
  try { u = new URL(url, 'https://own.invalid') } catch { return url }
  let took = false
  if (u.username || u.password) { u.username = ''; u.password = ''; took = true }
  for (const k of [...u.searchParams.keys()]) if (PARAM.test(k)) { u.searchParams.delete(k); took = true }
  if (/(^|[#&?])(access_token|token|key|api_?key)=/i.test(u.hash)) { u.hash = ''; took = true }
  if (!took) return url
  return own ? `${u.pathname}${u.search}${u.hash}` : u.toString()
}
/** The whole of it without keys, and how many there were. It is a copy: nothing of the original is changed. */
export function keyless<T>(value: T): { value: T; took: number } {
  let took = 0
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return v.length < 9 ? v : v.startsWith('/') ? count(v, keylessUrl(v)) : count(v, v.replace(ADDRESS, (a) => keylessUrl(a)))
    if (Array.isArray(v)) return v.map(walk)
    if (!isObj(v)) return v
    const out: Obj = {}
    for (const [k, x] of Object.entries(v)) { if (FIELD.test(k) && x !== null && x !== undefined && x !== '') { took++; continue } out[k] = walk(x) }
    return out
  }
  const count = (a: string, b: string): string => { if (a !== b) took++; return b }
  return { value: walk(value) as T, took }
}
