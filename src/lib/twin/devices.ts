// ─── devices ──────────────────────────────────────────────────────────────────
// The pure half of the operational twin: device readings from any API, the
// bindings that tie a device to IFC elements, and the rules that turn a
// reading into what those elements look like.
//
// A DEVICE is whatever the API reports on: a meter, an inverter, an alarm
// panel, a parking bay, a camera. A SOURCE is one endpoint polled every few
// seconds; one response usually carries many devices. Readings are flattened
// (twin/flatten-props) so a rule can test "power.kw > 3" the same way a layer
// style tests a feature, with the same 15 operators (layers/style-groups).
//
// Elements are referenced by IFC GlobalId, never by express id: a GlobalId is
// stable across reloads, across versions of a file, and across the several
// files a project is split into. A binding is resolved against EVERY loaded
// model, so the same rule paints the element in whichever file it lives.

import { ngsiEntities, ngsiRecord, type NgsiConfig } from './ngsi'
import { flattenProperties, type FlatProp } from './flatten-props'
import { testFilter, type Filter } from '../layers/style-groups'
import { isGelfs, gelfsRecords } from '../layers/records'
import { measuringRecords } from '../ski/measured-snow'
import type { SpatialNode } from '../../types'

// ── Sources & readings ─────────────────────────────────────────────────────────

export interface DeviceMapping {
  /**
   * Where the device list lives in the response ("data.devices"). Empty = the
   * root. A list → one device per item; an object of objects → one device per
   * key; any other object → the whole response is ONE device.
   */
  listPath: string
  /** Field naming the device inside each item. Empty = the item's key / index. */
  idField: string
  /** Optional field with the reading's own timestamp (ISO or epoch s/ms). */
  timeField: string
}

export interface DeviceSource {
  id: string
  name: string
  /** http(s) URL, ws(s):// stream, `sim:<preset>` for the built-in simulator, `map:<what>` for what the map works out, or `rec:<path>` for a recording. */
  url: string
  intervalS: number
  mapping: DeviceMapping
  enabled: boolean
  /**
   * MQTT topic filters: with them, a ws(s):// URL is an MQTT broker's
   * WebSocket listener (mqtt-ws.ts) and every message is `{ topic, …payload }`.
   */
  topics?: string[]
  /** A FIWARE broker: what `url` was built from, and the headers it needs (ngsi.ts). */
  ngsi?: NgsiConfig
}

export type MetricValue = string | number | boolean | null

export interface Reading {
  sourceId: string
  deviceId: string
  /** Flattened metrics, ready for rules. */
  props: FlatProp[]
  /** When the SOURCE says it measured this (ms), else when we received it. */
  at: number
}

/** MQTT topic filters as stored: non-empty strings, or nothing. */
export function cleanTopics(v: unknown): string[] | undefined {
  const list = Array.isArray(v) ? v.filter((t): t is string => typeof t === 'string' && t.trim() !== '').map((t) => t.trim()) : []
  return list.length ? list : undefined
}

/** A source as it is written to a file or a scene: no secrets, no runtime state. */
export function portableSource({ id, name, url, intervalS, mapping, enabled, topics, ngsi }: DeviceSource): DeviceSource {
  return { id, name, url, intervalS, mapping, enabled, ...(topics?.length ? { topics } : {}), ...(ngsi ? { ngsi } : {}) }
}

/** Key of a device across sources. */
export const deviceKey = (sourceId: string, deviceId: string): string => `${sourceId}/${deviceId}`

export const DEFAULT_MAPPING: DeviceMapping = { listPath: '', idField: '', timeField: '' }

function getPath(obj: unknown, path: string): unknown {
  if (!path.trim()) return obj
  let cur: unknown = obj
  for (const part of path.split('.').filter(Boolean)) {
    if (cur === null || typeof cur !== 'object') return undefined
    cur = (cur as Record<string, unknown>)[part]
  }
  return cur
}

export function parseTime(v: unknown): number | null {
  if (typeof v === 'number' && Number.isFinite(v)) return v < 1e11 ? v * 1000 : v
  if (typeof v === 'string' && v.trim()) {
    if (/^\d+(\.\d+)?$/.test(v.trim())) return parseTime(Number(v))
    const t = Date.parse(v)
    return Number.isNaN(t) ? null : t
  }
  return null
}

const isPlainObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)

/** Turn one API response into readings. Never throws: an unusable body gives []. */
export function parseReadings(
  body: unknown, source: Pick<DeviceSource, 'id' | 'mapping'>, receivedAt: number,
  /** Skip an item whose id field is empty instead of naming it by position (streams). */
  opts: { requireId?: boolean } = {},
): Reading[] {
  const { listPath, idField, timeField } = source.mapping
  // A broker's entities say who they are and when; only an explicit path overrides that.
  const entities = listPath ? null : ngsiEntities(body)
  if (entities) {
    return entities.map((e) => {
      const record = ngsiRecord(e)
      return { sourceId: source.id, deviceId: String(record.id), props: flattenProperties(record), at: parseTime(record.observedAt) ?? receivedAt }
    })
  }
  // Measured snow: the points say who they are, and their clocks are Italy's (measured-snow).
  // One without a date is as old as can be, not as new as its answer.
  const snow = listPath ? null : measuringRecords(body)
  if (snow) return snow.map((p) => ({ sourceId: source.id, deviceId: p.id, props: flattenProperties(p), at: parseTime(p.measured_at) ?? 0 }))
  // Known shapes whose answer lies deeper than a rule can reach get the same
  // summary their data layer gets: a GELFS charging location becomes
  // "state: available, ports_available: 2" (records.ts) instead of a status
  // nested in stations[].ports[].port_status[].
  const root = getPath(isGelfs(body) ? gelfsRecords(body) : body, listPath)
  let items: Array<[string, unknown]>
  if (Array.isArray(root)) items = root.map((x, i) => [String(i), x])
  else if (isPlainObject(root) && Object.values(root).length > 0 && Object.values(root).every(isPlainObject) && !idField) {
    items = Object.entries(root)
  } else if (isPlainObject(root)) items = [['device', root]]
  else return []

  const out: Reading[] = []
  for (const [fallbackId, item] of items) {
    if (!isPlainObject(item)) continue
    const rawId = idField ? getPath(item, idField) : undefined
    const noId = rawId === undefined || rawId === null || rawId === ''
    if (noId && idField && opts.requireId) continue
    const deviceId = noId ? fallbackId : String(rawId)
    const at = (timeField ? parseTime(getPath(item, timeField)) : null) ?? receivedAt
    out.push({ sourceId: source.id, deviceId, props: flattenProperties(item), at })
  }
  return out
}

/** Numeric/text value of one metric field in a reading. */
export function metricOf(r: Reading, field: string): MetricValue {
  return r.props.find((p) => p.field === field && !p.joined)?.value ?? null
}

// ── Bindings & rules ──────────────────────────────────────────────────────────

export interface ElementRef {
  globalId: string
  /** Shown when the element is not loaded right now. */
  label: string
}

export interface TwinEffect {
  /** Paint colour (#rrggbb); null = keep the element's own colour. */
  color: string | null
  /** 0.05..1 */
  opacity: number
  hide: boolean
}

export interface TwinRule {
  id: string
  name: string
  /** `name` in other languages, by language code (`{ "es": "Pocas bicis" }`); see localize.ts. */
  names?: Record<string, string>
  match: 'all' | 'any'
  filters: Filter[]
  effect: TwinEffect
  /** Raise an alert when this rule has applied for `forMin` minutes (null = no alert). */
  alert?: { forMin: number } | null
}

/**
 * Elements chosen by what they ARE rather than one by one: "every IfcSpace on
 * Level 2", "every door whose name contains Garage". Re-resolved whenever the
 * loaded models change, so a new file of the project joins automatically.
 */
export interface TargetQuery {
  /** IFC classes (any of), case-insensitive, `Prefix*` allowed; empty = any class. */
  classes: string[]
  /** Storey name contains (case-insensitive); empty = any storey. */
  storey: string
  /** Element name contains (case-insensitive); empty = any name. */
  nameContains: string
}

export interface Binding {
  id: string
  name: string
  /** `name` in other languages, by language code; see localize.ts. */
  names?: Record<string, string>
  sourceId: string
  deviceId: string
  targets: ElementRef[]
  /** Checked in order; the first that matches paints the targets. */
  rules: TwinRule[]
  /** Paint this when the device has not reported for `staleAfterS` (null = leave as is). */
  staleColor: string | null
  /** Seconds without a reading before the device counts as stale (0 = never). */
  staleAfterS: number
  /** Extra targets chosen by query, on top of `targets`. */
  query?: TargetQuery | null
  /**
   * Floating label over the elements with this metric's value (null = none). `unit` follows the
   * number. `measured`: a value somebody took at a time; the label says so and when, on the clock
   * of that time zone, and once it is stale it gives the date and no longer the value.
   */
  label?: { field: string; unit?: string; measured?: string } | null
  /** One piece of what another binding shows (a centimetre of a scale): it paints, and no list or legend names it. */
  part?: boolean
  /** Metric holding an image URL (camera snapshot) shown in the inspector (null = none). */
  media?: { field: string } | null
}

let seq = 0
/** Made here or played again, not asked of anybody: it is not kept from one visit to the next. */
export const isDemoUrl = (url: string): boolean => /^(sim|rec|map):/.test(url)

export const newTwinId = (prefix: string): string => `${prefix}${Date.now().toString(36)}${(seq++).toString(36)}`

export function ruleMatches(props: FlatProp[], r: TwinRule): boolean {
  if (r.filters.length === 0) return true
  return r.match === 'all' ? r.filters.every((f) => testFilter(props, f)) : r.filters.some((f) => testFilter(props, f))
}

export type BindingState =
  | { kind: 'nodata' }
  | { kind: 'stale'; reading: Reading }
  | { kind: 'rule'; reading: Reading; rule: TwinRule }
  | { kind: 'none'; reading: Reading }

export function bindingState(b: Binding, reading: Reading | undefined, now: number): BindingState {
  if (!reading) return { kind: 'nodata' }
  if (b.staleAfterS > 0 && now - reading.at > b.staleAfterS * 1000) return { kind: 'stale', reading }
  const rule = b.rules.find((r) => ruleMatches(reading.props, r))
  return rule ? { kind: 'rule', reading, rule } : { kind: 'none', reading }
}

export function effectOf(b: Binding, s: BindingState): TwinEffect | null {
  if (s.kind === 'rule') return s.rule.effect
  if ((s.kind === 'stale' || s.kind === 'nodata') && b.staleColor) return { color: b.staleColor, opacity: 1, hide: false }
  return null
}

// ── GlobalId index (every loaded model) ───────────────────────────────────────

export interface ElementLoc { modelId: string; expressId: number }

/**
 * GlobalId → where it is, in every loaded model. A GlobalId may legitimately
 * appear in several models (two versions of the same file side by side): the
 * binding paints all of them.
 */
export function buildGuidIndex(trees: Record<string, SpatialNode[]>): Map<string, ElementLoc[]> {
  const index = new Map<string, ElementLoc[]>()
  const add = (guid: string, loc: ElementLoc): void => {
    if (!guid) return
    const list = index.get(guid)
    if (!list) { index.set(guid, [loc]); return }
    if (!list.some((l) => l.modelId === loc.modelId && l.expressId === loc.expressId)) list.push(loc)
  }
  for (const [modelId, roots] of Object.entries(trees)) {
    const visit = (n: SpatialNode): void => {
      add(n.globalId, { modelId, expressId: n.expressId })
      for (const e of n.containedElements) {
        add(e.globalId, { modelId, expressId: e.expressId })
        for (const p of e.parts ?? []) add(p.globalId, { modelId, expressId: p.expressId })
      }
      n.children.forEach(visit)
    }
    roots.forEach(visit)
  }
  return index
}

// ── Element catalog & queries ─────────────────────────────────────────────────

export interface CatalogEntry extends ElementLoc {
  globalId: string
  ifcClass: string
  name: string
  /** Name of the IfcBuildingStorey that contains it ('' when none). */
  storey: string
}

/** Every element of every loaded model with what a query can test. */
export function buildCatalog(trees: Record<string, SpatialNode[]>): CatalogEntry[] {
  const out: CatalogEntry[] = []
  for (const [modelId, roots] of Object.entries(trees)) {
    const visit = (n: SpatialNode, storey: string): void => {
      const here = /^ifcbuildingstorey$/i.test(n.ifcClass) ? n.name || n.globalId : storey
      out.push({ modelId, expressId: n.expressId, globalId: n.globalId, ifcClass: n.ifcClass, name: n.name, storey: here })
      for (const e of n.containedElements) {
        out.push({ modelId, expressId: e.expressId, globalId: e.globalId, ifcClass: e.ifcClass, name: e.name, storey: here })
        // An assembly's parts belong to its storey: "the dock posts of station 65".
        for (const p of e.parts ?? []) {
          out.push({ modelId, expressId: p.expressId, globalId: p.globalId, ifcClass: p.ifcClass, name: p.name, storey: here })
        }
      }
      n.children.forEach((c) => visit(c, here))
    }
    roots.forEach((r) => visit(r, ''))
  }
  return out
}

export const isEmptyQuery = (q: TargetQuery | null | undefined): boolean =>
  !q || (q.classes.length === 0 && !q.storey.trim() && !q.nameContains.trim())

/** "IfcDoor" matches exactly; "IfcDuct*" matches every class starting with IfcDuct. */
export function classMatches(pattern: string, ifcClass: string): boolean {
  const p = pattern.trim().toUpperCase()
  const c = ifcClass.toUpperCase()
  return p.endsWith('*') ? c.startsWith(p.slice(0, -1)) : c === p
}

export function queryMatches(q: TargetQuery, e: CatalogEntry): boolean {
  if (isEmptyQuery(q)) return false
  if (q.classes.length && !q.classes.some((c) => classMatches(c, e.ifcClass))) return false
  if (q.storey.trim() && !e.storey.toLowerCase().includes(q.storey.trim().toLowerCase())) return false
  if (q.nameContains.trim() && !e.name.toLowerCase().includes(q.nameContains.trim().toLowerCase())) return false
  return true
}

// A query walks the whole catalog, and a repaint resolves every binding: with
// 200 k elements and 200 query bindings that was 6 s of frozen page per repaint
// (measured). The answer only changes with the catalog, which is rebuilt when
// the models change, so it is remembered per catalog and per query.
const QUERY_CACHE_MAX = 2000
const queryCache = new WeakMap<CatalogEntry[], Map<string, readonly ElementLoc[]>>()

/** Every catalog element a query reaches. Cached: treat the result as read-only. */
export function queryLocs(q: TargetQuery, catalog: CatalogEntry[]): readonly ElementLoc[] {
  let cache = queryCache.get(catalog)
  if (!cache) queryCache.set(catalog, cache = new Map())
  const key = JSON.stringify([q.classes, q.storey.trim().toLowerCase(), q.nameContains.trim().toLowerCase()])
  let locs = cache.get(key)
  if (!locs) {
    const found: ElementLoc[] = []
    for (const e of catalog) if (queryMatches(q, e)) found.push({ modelId: e.modelId, expressId: e.expressId })
    // Typing in the query box leaves a trail of keys: bounded, not per session.
    if (cache.size >= QUERY_CACHE_MAX) cache.clear()
    cache.set(key, locs = found)
  }
  return locs
}

/** Where a binding's elements are: explicit GlobalIds plus its query. */
export function resolveLocs(b: Binding, guidIndex: Map<string, ElementLoc[]>, catalog: CatalogEntry[] = []): ElementLoc[] {
  const out = b.targets.flatMap((t) => guidIndex.get(t.globalId) ?? [])
  if (b.query && !isEmptyQuery(b.query)) {
    const seen = new Set(out.map((l) => `${l.modelId}#${l.expressId}`))
    for (const l of queryLocs(b.query, catalog)) {
      const k = `${l.modelId}#${l.expressId}`
      if (!seen.has(k)) { seen.add(k); out.push(l) }
    }
  }
  return out
}

// ── Reading a source for the first time ───────────────────────────────────────

export interface MappingGuess { listPath: string; idField: string; timeField: string; devices: number }

const ID_FIELDS = ['id', 'deviceId', 'device_id', 'deviceID', 'uuid', 'uid', 'serial', 'sensorId', 'sensor_id', 'name', 'code']
const TIME_FIELDS = ['timestamp', 'ts', 'time', 'updated', 'updated_at', 'updatedAt', 'observed_at', 'lastUpdate', 'last_update', 'datetime', 'date']

/**
 * The mapping a response most likely needs: its largest list of objects within
 * three levels, the first conventional field that names every item uniquely,
 * and a field that parses as a time. Null when nothing looks like a list; the
 * source then reads as one device, which is what the empty mapping already does.
 */
export function guessMapping(body: unknown): MappingGuess | null {
  let best: { path: string; items: Record<string, unknown>[] } | null = null
  const visit = (v: unknown, path: string, depth: number): void => {
    if (Array.isArray(v)) {
      const items = v.filter(isPlainObject)
      if (items.length > 0 && items.length === v.length && (!best || items.length > best.items.length)) best = { path, items }
      return
    }
    if (!isPlainObject(v) || depth >= 3) return
    for (const [k, x] of Object.entries(v)) visit(x, path ? `${path}.${k}` : k, depth + 1)
  }
  visit(body, '', 0)
  const found = best as { path: string; items: Record<string, unknown>[] } | null
  if (!found) return null
  const sample = found.items.slice(0, 200)
  const idField = ID_FIELDS.find((f) => {
    const vals = sample.map((i) => i[f]).filter((x) => x !== undefined && x !== null && x !== '')
    return vals.length === sample.length && new Set(vals.map(String)).size === sample.length
  }) ?? ''
  const timeField = TIME_FIELDS.find((f) => sample.every((i) => parseTime(i[f]) !== null)) ?? ''
  return { listPath: found.path, idField, timeField, devices: found.items.length }
}

// ── Paint plan ────────────────────────────────────────────────────────────────

export interface PaintPlan {
  /** modelId → expressId → material key "#rrggbb:opacity". */
  paint: Map<string, Map<number, string>>
  /** modelId → hidden expressIds. */
  hidden: Map<string, Set<number>>
  /** Bindings whose targets are not in any loaded model. */
  unresolved: string[]
}

export const materialKeyOf = (color: string, opacity: number): string =>
  `${color.toLowerCase()}:${Math.round(Math.max(0.05, Math.min(1, opacity)) * 100) / 100}`

export function parseMaterialKey(key: string): { color: string; opacity: number } {
  const [color, op] = key.split(':')
  return { color, opacity: Number(op) }
}

/**
 * What every loaded element should look like right now. When two bindings
 * reach one element, the EARLIER binding wins — the list order is the user's
 * priority, as with style groups.
 */
export function planPaint(
  bindings: Binding[],
  readings: Map<string, Reading>,
  guidIndex: Map<string, ElementLoc[]>,
  now: number,
  catalog: CatalogEntry[] = [],
): PaintPlan {
  const plan: PaintPlan = { paint: new Map(), hidden: new Map(), unresolved: [] }
  const claimed = new Set<string>()
  for (const b of bindings) {
    const locs = resolveLocs(b, guidIndex, catalog)
    if (locs.length === 0) { if (b.targets.length > 0 || !isEmptyQuery(b.query)) plan.unresolved.push(b.id); continue }
    const effect = effectOf(b, bindingState(b, readings.get(deviceKey(b.sourceId, b.deviceId)), now))
    if (!effect) continue
    for (const { modelId, expressId } of locs) {
      const k = `${modelId}#${expressId}`
      if (claimed.has(k)) continue
      claimed.add(k)
      if (effect.hide) {
        let set = plan.hidden.get(modelId)
        if (!set) plan.hidden.set(modelId, set = new Set())
        set.add(expressId)
      } else if (effect.color || effect.opacity < 1) {
        let m = plan.paint.get(modelId)
        if (!m) plan.paint.set(modelId, m = new Map())
        m.set(expressId, materialKeyOf(effect.color ?? '#cccccc', effect.opacity))
      }
    }
  }
  return plan
}

/** Readings that reach an element, for the inspector's live section. */
export function readingsForElement(
  globalId: string,
  bindings: Binding[],
  readings: Map<string, Reading>,
  entry?: CatalogEntry,
): Array<{ binding: Binding; reading: Reading | undefined }> {
  return bindings
    .filter((b) => b.targets.some((t) => t.globalId === globalId) || (!!entry && !!b.query && queryMatches(b.query, entry)))
    .map((binding) => ({ binding, reading: readings.get(deviceKey(binding.sourceId, binding.deviceId)) }))
}

/** Same reading as last time? (props compared by value) — skips needless repaints. */
export function sameReading(a: Reading | undefined, b: Reading): boolean {
  if (!a || a.at !== b.at || a.props.length !== b.props.length) return false
  for (let i = 0; i < a.props.length; i++) {
    if (a.props[i].path !== b.props[i].path || a.props[i].value !== b.props[i].value) return false
  }
  return true
}

// ── Alerts ────────────────────────────────────────────────────────────────────

export interface TwinAlertEvent { kind: 'start' | 'clear'; binding: Binding; rule: TwinRule; reading: Reading | undefined }

/**
 * Alerts on bindings: a rule with `alert` that has been THE applying rule for
 * `forMin` minutes starts an alert; it clears when another rule (or none)
 * applies. `since` and `active` are updated in place; keys are
 * "<bindingId>/<ruleId>", so editing one rule does not reset the others.
 */
export function evaluateTwinAlerts(
  bindings: Binding[], readings: Map<string, Reading>, now: number,
  since: Map<string, number>, active: Set<string>,
): TwinAlertEvent[] {
  const events: TwinAlertEvent[] = []
  const seen = new Set<string>()
  for (const b of bindings) {
    const reading = readings.get(deviceKey(b.sourceId, b.deviceId))
    const st = bindingState(b, reading, now)
    const rule = st.kind === 'rule' && st.rule.alert ? st.rule : null
    if (!rule?.alert) continue
    const key = `${b.id}/${rule.id}`
    seen.add(key)
    const from = since.get(key) ?? now
    since.set(key, from)
    if (!active.has(key) && now - from >= Math.max(0, rule.alert.forMin) * 60_000) {
      active.add(key)
      events.push({ kind: 'start', binding: b, rule, reading })
    }
  }
  for (const key of [...since.keys()]) if (!seen.has(key)) since.delete(key)
  for (const key of [...active]) {
    if (seen.has(key)) continue
    active.delete(key)
    const [bid, rid] = key.split('/')
    const b = bindings.find((x) => x.id === bid)
    const rule = b?.rules.find((r) => r.id === rid)
    if (b && rule) events.push({ kind: 'clear', binding: b, rule, reading: readings.get(deviceKey(b.sourceId, b.deviceId)) })
  }
  return events
}

// ── History (stored with layers/history-codec frames) ─────────────────────────

export interface StoredReading { type: 'Feature'; id?: string; properties: Record<string, unknown>; geometry: unknown }

/** Readings of one source as history features, keyed by device. */
export function readingsToStored(list: Reading[]): Record<string, StoredReading> {
  const out: Record<string, StoredReading> = {}
  for (const r of list) {
    const properties: Record<string, unknown> = { __at: r.at }
    for (const p of r.props) if (!p.joined) properties[p.path] = p.value
    out[r.deviceId] = { type: 'Feature', id: r.deviceId, properties, geometry: null }
  }
  return out
}

export function storedToReadings(sourceId: string, features: StoredReading[], keys: string[]): Reading[] {
  return features.map((f, i) => {
    const { __at, ...rest } = f.properties
    return { sourceId, deviceId: keys[i], props: flattenProperties(rest), at: Number(__at) || 0 }
  })
}

// ── As-operated state ─────────────────────────────────────────────────────────

export interface OperatedRow {
  modelId: string
  globalId: string
  element: string
  ifcClass: string
  storey: string
  binding: string
  device: string
  state: string
  readAt: string
  metrics: Record<string, MetricValue>
}

/**
 * The operational state of every bound element at `now`: one row per element
 * and binding — what a facility manager hands over or archives ("as operated"
 * on this date). Images (data URLs) are left out of the metrics.
 */
export function operatedState(
  bindings: Binding[], readings: Map<string, Reading>, guidIndex: Map<string, ElementLoc[]>,
  catalog: CatalogEntry[], now: number, labels: { stale: string; nodata: string; none: string },
): OperatedRow[] {
  const byLoc = new Map(catalog.map((e) => [`${e.modelId}#${e.expressId}`, e]))
  const rows: OperatedRow[] = []
  for (const b of bindings) {
    const reading = readings.get(deviceKey(b.sourceId, b.deviceId))
    const st = bindingState(b, reading, now)
    const state = st.kind === 'rule' ? st.rule.name : st.kind === 'stale' ? labels.stale : st.kind === 'nodata' ? labels.nodata : labels.none
    const metrics: Record<string, MetricValue> = {}
    for (const p of reading?.props ?? []) {
      if (p.joined || (typeof p.value === 'string' && p.value.startsWith('data:'))) continue
      metrics[p.path] = p.value
    }
    for (const loc of resolveLocs(b, guidIndex, catalog)) {
      const e = byLoc.get(`${loc.modelId}#${loc.expressId}`)
      rows.push({
        modelId: loc.modelId, globalId: e?.globalId ?? '', element: e?.name ?? '', ifcClass: e?.ifcClass ?? '', storey: e?.storey ?? '',
        binding: b.name, device: b.deviceId, state, readAt: reading ? new Date(reading.at).toISOString() : '', metrics,
      })
    }
  }
  return rows
}

const csvCell = (v: unknown): string => {
  const s = v === null || v === undefined ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v)
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

const OPERATED_COLUMNS = ['model', 'GlobalId', 'element', 'class', 'storey', 'binding', 'device', 'state', 'read_at']

export function operatedCsv(rows: OperatedRow[]): string {
  const keys = [...new Set(rows.flatMap((r) => Object.keys(r.metrics)))].sort()
  // A device metric named like a fixed column (a fire panel's own `state`) gets
  // a `data.` prefix: two columns with one name are ambiguous in any spreadsheet.
  const fixed = new Set(OPERATED_COLUMNS.map((c) => c.toLowerCase()))
  const head = [...OPERATED_COLUMNS, ...keys.map((k) => (fixed.has(k.toLowerCase()) ? `data.${k}` : k))]
  const lines = rows.map((r) => [r.modelId, r.globalId, r.element, r.ifcClass, r.storey, r.binding, r.device, r.state, r.readAt, ...keys.map((k) => r.metrics[k])].map(csvCell).join(','))
  return [head.map(csvCell).join(','), ...lines].join('\n') + '\n'
}
