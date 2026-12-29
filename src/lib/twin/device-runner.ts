// ─── device-runner ────────────────────────────────────────────────────────────
// The app side of the operational twin: poll every enabled source, feed the
// readings to the store, and repaint the models whenever readings, bindings or
// the set of loaded models change.
//
// Polling follows the same manners as live layers (layers/feeds): the user's
// interval is a wish, the server's Cache-Control and rate-limit headers have
// the last word, a hidden tab does not ask, failures back off ×2 up to 5 min,
// and a source without CORS can go through the USER's proxy (never ours).

import { useTwinDeviceStore, loadSecrets, selectBindings } from '../../stores/twinDeviceStore'
import { useValidationStore } from '../../stores/validationStore'
import { httpFreshness, plannedDelayMs, type Freshness } from '../layers/feeds'
import { nextDelayMs } from '../layers/live-feed'
import { getLayersProxy } from '../layers/vector-runner'
import {
  resolveLocs, evaluateTwinAlerts, parseReadings, planPaint, readingsToStored, storedToReadings,
  deviceKey, type CatalogEntry, type DeviceSource, type ElementLoc, type Reading, type StoredReading,
} from './devices'
import { indexedDbBackend, prune, type HistoryBackend } from '../layers/history-store'
import { nextFrame, rebuildAt, type Frame } from '../layers/history-codec'
import { logAlert } from '../layers/alert-log'
import { localName } from './localize'
import { getNotifySettings, notifyAlert } from '../layers/alert-notify'
import { toast } from '../../stores/toastStore'
import i18n from '../../i18n/config'
import { SIM_PRESETS } from './device-sim'
import { isRecording, playRecording } from './device-record'
import { isSnowUrl, keepAnswer, keptAnswer, SNOW_ASK_EVERY_S } from '../ski/measured-snow'
import { twinElements } from './element-index'
import { decodeGtfsRt } from '../layers/gtfs-rt-pb'
import { isBsWfs, parseBsWfs } from '../layers/bswfs'
import { connectMqtt, messageBody } from './mqtt-ws'
import { ngsiHeaders, NGSI_MAX_PAGES, NGSI_PAGE } from './ngsi'
import type { ViewerAPI } from '../viewer'

interface Poller { timer: ReturnType<typeof setTimeout> | null; failures: number; ctrl: AbortController | null; sig: string; ws?: { close(): void } | null }

export const isStreamUrl = (url: string): boolean => /^wss?:\/\//i.test(url)

type FetchResult = { ok: true; body: unknown; freshness: Freshness | null } | { ok: false; errorKey: string }

export async function fetchDeviceSource(
  src: DeviceSource, signal?: AbortSignal,
  /** The form's header while testing a source, before it is saved. */
  secretHeaders?: Record<string, string>,
): Promise<FetchResult> {
  const sim = SIM_PRESETS[src.url]
  if (sim) return { ok: true, body: sim(Date.now()), freshness: null }
  if (isRecording(src.url)) {
    const body = await playRecording(src.url, Date.now())
    return body === undefined ? { ok: false, errorKey: 'error.json' } : { ok: true, body, freshness: null }
  }
  if (!/^https?:\/\//i.test(src.url)) return { ok: false, errorKey: 'error.url' }
  const snow = isSnowUrl(src.url), kept = snow ? keptAnswer(src.url, Date.now()) : undefined
  if (kept !== undefined) return { ok: true, body: kept, freshness: null }
  const headers: Record<string, string> = { Accept: 'application/json, application/x-protobuf;q=0.9, */*;q=0.5', ...(src.ngsi ? ngsiHeaders(src.ngsi) : {}), ...(secretHeaders ?? loadSecrets()[src.id] ?? {}) }
  const attempt = async (target: string): Promise<FetchResult> => {
    const res = await fetch(target, { signal, headers })
    if (!res.ok) return { ok: false, errorKey: 'error.http' }
    const body = deviceBody(new Uint8Array(await res.arrayBuffer()))
    return body === undefined ? { ok: false, errorKey: 'error.json' } : { ok: true, body, freshness: httpFreshness(res.headers) }
  }
  try {
    const first = await attempt(src.url)
    if (snow && first.ok) keepAnswer(src.url, first.body, Date.now())
    if (!src.ngsi || !first.ok || !Array.isArray(first.body)) return first
    // A broker answers a page at a time.
    const all: unknown[] = [...first.body]
    for (let page = 1, last = first.body.length; last === NGSI_PAGE && page < NGSI_MAX_PAGES; page++) {
      const next = await attempt(`${src.url}&offset=${page * NGSI_PAGE}`)
      if (!next.ok || !Array.isArray(next.body)) return next
      all.push(...next.body)
      last = next.body.length
    }
    return { ...first, body: all }
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') return { ok: false, errorKey: 'error.aborted' }
    const proxy = getLayersProxy()
    if (proxy) {
      try { return await attempt(proxy.replace('{url}', encodeURIComponent(src.url))) } catch { /* fall through */ }
      return { ok: false, errorKey: 'error.network' }
    }
    return { ok: false, errorKey: 'error.cors' }
  }
}

/**
 * A response as the JSON the mapping reads. Besides JSON: GTFS-Realtime
 * protobuf (its JSON mapping: `entity[].vehicle…`) and FMI's "simple" WFS
 * (one record per station: lat, lon, observed_at, a field per parameter, and
 * `place` = "lat,lon" as its id). Undefined = none of these.
 */
export function deviceBody(bytes: Uint8Array): unknown {
  const text = new TextDecoder('utf-8').decode(bytes)
  const head = text.trimStart()[0]
  if (head === '{' || head === '[') {
    try { return JSON.parse(text) } catch { return undefined }
  }
  if (head === '<') {
    if (!isBsWfs(text)) return undefined
    return parseBsWfs(text).map((st) => ({ place: `${st.lat},${st.lon}`, lat: st.lat, lon: st.lon, observed_at: st.observed_at, ...st.values }))
  }
  return decodeGtfsRt(bytes) ?? undefined
}

let started = false
let focusRunner: ((bindingId: string) => void) | null = null

/** Frame and select a binding's elements in the model (panel, alert toast). */
export function focusTwinBinding(bindingId: string): void { focusRunner?.(bindingId) }

/** Idempotent. Returns a stop function (tests / HMR). */
export function startTwinRunner(getViewer: () => ViewerAPI | null): () => void {
  if (started) return () => {}
  started = true
  const pollers = new Map<string, Poller>()
  const store = useTwinDeviceStore
  const backend: HistoryBackend = indexedDbBackend()
  const series = (sourceId: string): string => `twin:${sourceId}`

  // ── History recording (keyframe + deltas, same codec as live layers) ────────
  const prevStored = new Map<string, { state: Record<string, StoredReading>; lastKey: number; writes: number }>()
  const record = async (sourceId: string, list: Reading[], t: number): Promise<void> => {
    const hours = store.getState().retentionH
    if (hours <= 0 || list.length === 0) return
    const p = prevStored.get(sourceId)
    const next = readingsToStored(list)
    const frame = nextFrame(p?.state as never ?? null, next as never, t, p?.lastKey ?? null)
    const writes = (p?.writes ?? 0) + (frame ? 1 : 0)
    prevStored.set(sourceId, { state: next, lastKey: frame?.kind === 'key' ? t : p?.lastKey ?? t, writes })
    if (!frame) return
    await backend.put(series(sourceId), frame)
    if (writes % 20 === 0) await prune(backend, series(sourceId), t - hours * 3_600_000)
    scheduleSpan()
  }

  const refreshSpan = async (): Promise<void> => {
    let from = Infinity
    let to = -Infinity
    for (const src of store.getState().sources) {
      const st = await backend.stats(series(src.id))
      if (st.from !== null) from = Math.min(from, st.from)
      if (st.to !== null) to = Math.max(to, st.to)
    }
    const span = Number.isFinite(from) && to > from ? { from, to } : null
    const was = store.getState().historySpan
    if (span?.from !== was?.from || span?.to !== was?.to) store.getState().setHistorySpan(span)
  }

  // stats() reads and unpacks every frame of every source, and a slider's end
  // does not need to move more often than a person can see it.
  const SPAN_REFRESH_MS = 5000
  let spanTimer: ReturnType<typeof setTimeout> | null = null
  const scheduleSpan = (): void => {
    if (spanTimer) return
    spanTimer = setTimeout(() => { spanTimer = null; void refreshSpan() }, SPAN_REFRESH_MS)
  }

  /** Should polling go on in a hidden tab? Only when the user asked to be told about alerts. */
  const pollHidden = (): boolean => {
    const ns = getNotifySettings()
    return (ns.sound || ns.system) && store.getState().bindings.some((b) => b.rules.some((r) => r.alert))
  }

  /** One response / message in: store it, and record the source's whole current state. */
  const accept = (src: DeviceSource, body: unknown, now: number): void => {
    const list = parseReadings(body, src, now)
    store.getState().ingest(src.id, list, now)
    // A stream message may carry ONE device: history keeps the source's full picture.
    const all = [...store.getState().readings.values()].filter((x) => x.sourceId === src.id)
    void record(src.id, all, now)
  }

  /**
   * A stream can send dozens of messages a second (HSL: one per vehicle per
   * second), so messages are read in batches: once a second, each device keeps
   * its newest reading, the store changes once and history records once.
   */
  const streamBatcher = (src: DeviceSource, opts: { requireId?: boolean }) => {
    const pending: unknown[] = []
    const flush = (): void => {
      if (pending.length === 0) return
      const now = Date.now()
      const newest = new Map<string, Reading>()
      for (const body of pending.splice(0)) {
        for (const r of parseReadings(body, src, now, opts)) {
          const prev = newest.get(r.deviceId)
          if (!prev || r.at >= prev.at) newest.set(r.deviceId, r)
        }
      }
      if (newest.size === 0) return
      store.getState().ingest(src.id, [...newest.values()], now)
      const all = [...store.getState().readings.values()].filter((x) => x.sourceId === src.id)
      void record(src.id, all, now)
    }
    const timer = setInterval(flush, 1000)
    return {
      push: (body: unknown): void => { if (pending.length < 5000) pending.push(body) },
      stop: (): void => { clearInterval(timer); flush() },
    }
  }

  /**
   * MQTT over WebSocket (a source with `topics`). A message without the device
   * id (a bus between stops has no `stop`) is not a device.
   */
  const connectMqttSource = (id: string, src: DeviceSource, p: Poller): void => {
    const batch = streamBatcher(src, { requireId: true })
    let client: { close(): void }
    try {
      client = connectMqtt(src.url, {
        topics: src.topics ?? [],
        onOpen: () => { p.failures = 0 },
        onMessage: (topic, payload) => { batch.push(messageBody(topic, payload)) },
        onClose: () => {
          batch.stop()
          if (pollers.get(id) !== p || p.ws !== handle) return
          p.ws = null
          p.failures++
          store.getState().setError(id, 'error.network')
          p.timer = setTimeout(() => connect(id), nextDelayMs(Math.min(src.intervalS, 5), p.failures))
        },
      })
    } catch { batch.stop(); store.getState().setError(id, 'error.url'); return }
    const handle = { close: () => { batch.stop(); client.close() } }
    p.ws = handle
  }

  /**
   * WebSocket sources (ws:// / wss://): every message is a JSON body read with
   * the source's mapping, often a single device. Reconnects with backoff.
   * Browsers cannot set headers on a WebSocket: keys go in the URL if the
   * server takes them there.
   */
  const connect = (id: string): void => {
    const p = pollers.get(id)
    const src = store.getState().sources.find((s) => s.id === id)
    if (!p || !src) return
    if (src.topics?.length) { connectMqttSource(id, src, p); return }
    let ws: WebSocket
    try { ws = new WebSocket(src.url) } catch { store.getState().setError(id, 'error.url'); return }
    p.ws = ws
    const batch = streamBatcher(src, {})
    ws.onopen = () => { p.failures = 0 }
    ws.onmessage = (ev) => {
      if (typeof ev.data !== 'string') return
      let body: unknown
      try { body = JSON.parse(ev.data) } catch { store.getState().setError(id, 'error.json'); return }
      batch.push(body)
    }
    ws.onclose = () => {
      batch.stop()
      if (pollers.get(id) !== p || p.ws !== ws) return
      p.ws = null
      p.failures++
      store.getState().setError(id, 'error.network')
      p.timer = setTimeout(() => connect(id), nextDelayMs(Math.min(src.intervalS, 5), p.failures))
    }
  }

  const poll = async (id: string): Promise<void> => {
    const p = pollers.get(id)
    const src = store.getState().sources.find((s) => s.id === id)
    if (!p || !src) return
    if (isStreamUrl(src.url)) { connect(id); return }
    let delay = src.intervalS * 1000
    const hidden = typeof document !== 'undefined' && document.hidden
    if (hidden && !pollHidden()) {
      delay = 5000
    } else {
      p.ctrl = new AbortController()
      const r = await fetchDeviceSource(src, p.ctrl.signal)
      p.ctrl = null
      if (!pollers.has(id)) return
      if (r.ok) {
        p.failures = 0
        const now = Date.now()
        accept(src, r.body, now)
        delay = plannedDelayMs(src.intervalS, r.freshness)
      } else if (r.errorKey !== 'error.aborted') {
        p.failures++
        store.getState().setError(id, r.errorKey)
        delay = nextDelayMs(src.intervalS, p.failures)
      }
      if (hidden) delay = Math.max(delay, 60_000)
      if (isSnowUrl(src.url)) delay = Math.max(delay, SNOW_ASK_EVERY_S * 1000)
    }
    if (pollers.has(id)) p.timer = setTimeout(() => void poll(id), delay)
  }

  const stopPoller = (id: string): void => {
    const p = pollers.get(id)
    if (!p) return
    if (p.timer) clearTimeout(p.timer)
    p.ctrl?.abort()
    pollers.delete(id)
    const ws = p.ws
    p.ws = null
    try { ws?.close() } catch { /* already closed */ }
  }

  const syncPollers = (): void => {
    const { sources, active } = store.getState()
    const want = new Map(active ? sources.filter((s) => s.enabled).map((s) => [s.id, `${s.url}|${s.intervalS}|${JSON.stringify(s.mapping)}|${(s.topics ?? []).join(' ')}|${s.ngsi ? JSON.stringify(s.ngsi) : ''}`]) : [])
    for (const [id, p] of pollers) if (want.get(id) !== p.sig) stopPoller(id)
    for (const [id, sig] of want) {
      if (pollers.has(id)) continue
      pollers.set(id, { timer: null, failures: 0, ctrl: null, sig })
      void poll(id)
    }
  }

  // ── Time travel ─────────────────────────────────────────────────────────────
  const framesCache = new Map<string, { at: number; frames: Frame[] }>()
  let travelSeq = 0
  // A slider sends far more instants than a rebuild can answer: while one runs,
  // only the latest request waits, so the picture catches up instead of queueing.
  let travelling = false
  let travelNext: number | null = null
  const travel = async (t: number): Promise<void> => {
    if (travelling) { travelNext = t; return }
    travelling = true
    try { await travelTo(t) } finally { travelling = false }
    if (travelNext !== null) { const next = travelNext; travelNext = null; void travel(next) }
  }
  const travelTo = async (t: number): Promise<void> => {
    const seq = ++travelSeq
    const past = new Map<string, Reading>()
    for (const src of store.getState().sources) {
      let c = framesCache.get(src.id)
      // Frames are re-read at most every 10 s while scrubbing.
      if (!c || Date.now() - c.at > 10_000) {
        c = { at: Date.now(), frames: await backend.load(series(src.id)) }
        framesCache.set(src.id, c)
      }
      const state = rebuildAt(c.frames, t)
      if (!state) continue
      for (const r of storedToReadings(src.id, state.features as StoredReading[], state.keys)) past.set(deviceKey(r.sourceId, r.deviceId), r)
    }
    if (seq === travelSeq && store.getState().timeAt !== null) store.getState().setPast(past)
  }

  // ── Alerts (live only: rewinding never re-raises the past) ──────────────────
  const since = new Map<string, number>()
  const alertActive = new Set<string>()
  const evaluateAlerts = (): void => {
    const s = store.getState()
    if (!s.active || s.timeAt !== null) return
    const events = evaluateTwinAlerts(s.bindings, s.readings, Date.now(), since, alertActive)
    if (events.length === 0) return
    s.setAlerting([...alertActive])
    const t = i18n.getFixedT(null, 'layers', 'devices')
    for (const e of events) {
      logAlert({
        at: Date.now(), kind: e.kind, layerId: `twin:${e.binding.id}`, layer: e.binding.name,
        ruleId: e.rule.id, rule: e.rule.name, n: e.kind === 'start' ? Math.max(1, e.binding.targets.length) : 0,
        sample: [e.binding.deviceId],
      })
      if (e.kind !== 'start') continue
      // What the visitor reads is in their language; the log keeps the scene's own names.
      const lang = i18n.language || 'en'
      const ruleName = localName(e.rule, lang)
      const bindingName = localName(e.binding, lang)
      const msg = t('alertStarted', { rule: ruleName, name: bindingName })
      // "Show" only when there is something to show: a device whose elements are
      // not loaded (another file of the project, a storey with no services) still alerts.
      syncIndex()
      const where = resolveLocsFor(e.binding).length > 0
      const show = where ? () => focusBinding(e.binding.id) : undefined
      toast(msg, 'warning', { duration: 0, action: show ? { label: t('alertShow'), run: show } : undefined })
      notifyAlert({ title: ruleName, body: bindingName, tag: `twin:${e.binding.id}/${e.rule.id}`, onClick: show })
    }
  }

  // ── Painting ────────────────────────────────────────────────────────────────
  let guidIndex: Map<string, ElementLoc[]> = new Map()
  let catalog: CatalogEntry[] = []
  let treesRef: unknown = null
  const syncIndex = (): void => {
    const trees = useValidationStore.getState().spatialTrees
    if (trees !== treesRef) { treesRef = trees; ({ guidIndex, catalog } = twinElements(trees)) }
  }

  const focusBinding = (bindingId: string): void => {
    const viewer = getViewer()
    const b = store.getState().bindings.find((x) => x.id === bindingId)
    if (!viewer || !b) return
    syncIndex()
    const locs = resolveLocsFor(b)
    const first = locs[0]
    if (!first) return
    const ids = locs.filter((l) => l.modelId === first.modelId).map((l) => l.expressId)
    viewer.frameElements(ids, first.modelId)
    viewer.selectElement(first.expressId, first.modelId)
  }
  const resolveLocsFor = (b: import('./devices').Binding): ElementLoc[] => resolveLocs(b, guidIndex, catalog)
  focusRunner = focusBinding

  // Coalesced with a timer, not rAF: rAF is frozen in a hidden tab, and the
  // twin must be current the moment the user looks again.
  let pending: ReturnType<typeof setTimeout> | null = null
  const repaint = (): void => {
    if (pending) return
    pending = setTimeout(() => {
      pending = null
      evaluateAlerts()
      const viewer = getViewer()
      if (!viewer) return
      syncIndex()
      const s = store.getState()
      const shown = s.past ?? s.readings
      const now = s.timeAt ?? Date.now()
      void viewer.setTwinPaint(s.active && s.bindings.length ? planPaint(selectBindings(s), shown, guidIndex, now, catalog) : null)
    }, 50)
  }

  syncPollers()
  repaint()
  void refreshSpan()
  const unsubStore = store.subscribe((s, prev) => {
    if (s.sources !== prev.sources || s.active !== prev.active) syncPollers()
    if (s.timeAt !== prev.timeAt && s.timeAt !== null) void travel(s.timeAt)
    if (s.version !== prev.version) repaint()
  })
  const unsubTrees = useValidationStore.subscribe((s, prev) => { if (s.spatialTrees !== prev.spatialTrees) repaint() })
  // Stale devices and alert hold times change without any new reading: re-evaluate on a clock.
  const clock = setInterval(() => {
    if (store.getState().bindings.some((b) => b.staleAfterS > 0 || b.rules.some((r) => r.alert))) repaint()
  }, 10_000)

  return () => {
    unsubStore(); unsubTrees(); clearInterval(clock)
    if (pending) clearTimeout(pending)
    if (spanTimer) clearTimeout(spanTimer)
    focusRunner = null
    for (const id of [...pollers.keys()]) stopPoller(id)
    started = false
  }
}

/** Forget a source's recorded history (panel button). */
export async function clearTwinHistory(sourceId: string): Promise<void> {
  await indexedDbBackend().clear(`twin:${sourceId}`)
}
