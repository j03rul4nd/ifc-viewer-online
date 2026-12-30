// ─── ski-live-source ──────────────────────────────────────────────────────────
// One client for the live conditions of the Grandvalira twin: lift/run status,
// snow (resort report + avalanche bulletin) and radar frames.
//
// Paid path: our own server (VITE_SKI_SERVER_URL) on Pro and above — it scrapes
// the resort status and meteo.ad, stores snapshots for history and proxies the
// radar. Demo path (`?scene=grandvalira`, no server): the saved status
// snapshot, Open-Meteo snow by elevation and RainViewer frames (free tiers are
// non-commercial, so only our own showcase uses them).
//
// Every answer carries its source, its update time and whether it is a
// snapshot (not live). Every call takes a `time` so a timeline can drive it.

import { planIncludes } from '../plans/plans'
import type { PlanKey } from '../plans/types'
import { normaliseLiftStatus, type LiftStatus, type StatusEntry } from '../layers/connectors/lift-status'
import { GRANDVALIRA_STATUS_URL } from './ski-twin'
import {
  normaliseBpa, openMeteoSnowUrl, parseOpenMeteoSnow, parseSnowQuality, SNOW_PROFILE_ELEVS,
  type BpaBulletin, type SnowProfilePoint, type SnowQuality, type StationSnow,
} from './ski-snow'
import { parseRainViewer, parseServerFrames, RAINVIEWER_URL, type RadarFrames } from './ski-radar'

// ── Types ─────────────────────────────────────────────────────────────────────

export interface LiveStatus extends LiftStatus {
  snow?: StationSnow & { quality?: string }
}

export interface LiveSnow {
  bpa?: BpaBulletin
  depthCm?: number
  quality?: SnowQuality
  qualityText?: string
  fresh24hCm?: number
  /** Model profile by elevation (demo path: Open-Meteo ICON-EU). */
  profile?: SnowProfilePoint[]
  updatedAt: string
}

/** A value with where it came from. */
export interface Sourced<T> {
  data: T
  source: string
  /** ISO time the source says the data is from. */
  updatedAt: string
  /** True when it is a saved snapshot or a forecast model, not a live reading. */
  snapshot: boolean
}

export type LiveMode = 'server' | 'demo' | 'off'

/** Polling intervals. */
export const POLL_MS = { status: 10 * 60_000, snow: 60 * 60_000, radar: 10 * 60_000 } as const

/** The source label for our server. */
export const SERVER_SOURCE = 'Grandvalira status page and meteo.ad (via our server)'
export const FIXTURE_SOURCE = 'Grandvalira status page (saved snapshot)'
export const OPEN_METEO_SNOW_SOURCE = 'Open-Meteo.com, ICON-EU model (CC BY 4.0)'

/** Which path is allowed: our server on Pro+, the free demo on our showcase scene, else off. */
export function liveMode(a: { serverUrl?: string | null; plan: PlanKey; demo: boolean }): LiveMode {
  if (a.serverUrl && planIncludes(a.plan, 'pro')) return 'server'
  if (a.demo) return 'demo'
  return 'off'
}

export function skiServerUrl(): string | null {
  const v = (import.meta.env as Record<string, string | undefined>).VITE_SKI_SERVER_URL
  return v ? v.replace(/\/+$/, '') : null
}

// ── Counters / sectors ────────────────────────────────────────────────────────

export interface StatusCounters { runsOpen: number; runsTotal: number; liftsOpen: number; liftsTotal: number }

const isOpen = (e: StatusEntry) => e.status === 'open'

/** "X/142 runs, Y/73 lifts open". */
export function statusCounters(s: Pick<LiftStatus, 'lifts' | 'runs'>): StatusCounters {
  return {
    runsOpen: s.runs.filter(isOpen).length, runsTotal: s.runs.length,
    liftsOpen: s.lifts.filter(isOpen).length, liftsTotal: s.lifts.length,
  }
}

/** The six sectors the panel shows (weather-sector.ts ids). */
export const SKI_SECTOR_IDS = ['encamp', 'canillo', 'el-tarter', 'soldeu', 'grau-roig', 'pas-de-la-casa'] as const
export type SkiSectorId = typeof SKI_SECTOR_IDS[number]

/** Sector of a status entry from its `sector:slug` id. Peretol sits between Grau Roig and Pas: folded into Grau Roig. */
export function sectorOfEntry(id: string): SkiSectorId | null {
  const p = id.split(':')[0]
  if (p === 'el-pas-de-la-casa' || p === 'pas-de-la-casa') return 'pas-de-la-casa'
  if (p === 'peretol') return 'grau-roig'
  return (SKI_SECTOR_IDS as readonly string[]).includes(p) ? (p as SkiSectorId) : null
}

export function sectorCounters(s: Pick<LiftStatus, 'lifts' | 'runs'>): Record<SkiSectorId, StatusCounters> {
  const out = Object.fromEntries(SKI_SECTOR_IDS.map((k) => [k, { runsOpen: 0, runsTotal: 0, liftsOpen: 0, liftsTotal: 0 }])) as Record<SkiSectorId, StatusCounters>
  for (const l of s.lifts) { const k = sectorOfEntry(l.id); if (k) { out[k].liftsTotal++; if (isOpen(l)) out[k].liftsOpen++ } }
  for (const r of s.runs) { const k = sectorOfEntry(r.id); if (k) { out[k].runsTotal++; if (isOpen(r)) out[k].runsOpen++ } }
  return out
}

/** `hh:mm` local time of an ISO stamp (`YYYY-MM-DD hh:mm` when not today), or '—'. */
export function hhmm(iso: string | null | undefined, now: Date = new Date()): string {
  const d = iso ? new Date(iso) : null
  if (!d || Number.isNaN(d.getTime())) return '—'
  const p = (n: number) => String(n).padStart(2, '0')
  const time = `${p(d.getHours())}:${p(d.getMinutes())}`
  return d.toDateString() === now.toDateString() ? time : `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${time}`
}

// ── Polling (paused while the tab is hidden) ──────────────────────────────────

export interface PollDoc {
  hidden: boolean
  addEventListener(type: 'visibilitychange', fn: () => void): void
  removeEventListener(type: 'visibilitychange', fn: () => void): void
}

export interface Poller { stop(): void; refresh(): void }

/**
 * Run `task` now and every `intervalMs`. While `doc.hidden` no tick runs; when
 * the tab shows again a stale value (older than the interval) refreshes at once.
 */
export function createPoller(task: () => void | Promise<unknown>, intervalMs: number, doc: PollDoc | null = typeof document !== 'undefined' ? document : null): Poller {
  let timer: ReturnType<typeof setTimeout> | null = null
  let last = 0
  let stopped = false
  const run = () => {
    if (stopped) return
    last = Date.now()
    try { void Promise.resolve(task()).catch(() => { /* the task reports its own errors */ }) } catch { /* idem */ }
    schedule(intervalMs)
  }
  const schedule = (ms: number) => {
    if (timer) clearTimeout(timer)
    timer = null
    if (stopped || doc?.hidden) return
    timer = setTimeout(run, ms)
  }
  const onVis = () => {
    if (stopped) return
    if (doc?.hidden) { if (timer) clearTimeout(timer); timer = null; return }
    const age = Date.now() - last
    if (age >= intervalMs) run()
    else schedule(intervalMs - age)
  }
  doc?.addEventListener('visibilitychange', onVis)
  if (doc?.hidden) { /* first load waits for the tab to show */ } else run()
  return {
    stop() { stopped = true; if (timer) clearTimeout(timer); timer = null; doc?.removeEventListener('visibilitychange', onVis) },
    refresh() { run() },
  }
}

// ── Client ────────────────────────────────────────────────────────────────────

export interface SkiLiveSourceOptions {
  mode: Exclude<LiveMode, 'off'>
  serverUrl?: string | null
  fetchImpl?: typeof fetch
  /** Where the demo samples the Open-Meteo snow profile (the area's centre). */
  snowPoint?: { lat: number; lon: number }
  /** Ask Open-Meteo's free service, which is not for a site that sells: a dev build only. */
  openMeteo?: boolean
}

/** Within this of now a `time` counts as "now" (live endpoints, not history). */
const NOW_SLACK_MS = 15 * 60_000

function isNow(t: Date): boolean { return Math.abs(t.getTime() - Date.now()) < NOW_SLACK_MS }

function asStationSnow(raw: unknown): (StationSnow & { quality?: string }) | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const o = raw as Record<string, unknown>
  const minCm = Number(o.minCm); const maxCm = Number(o.maxCm)
  if (!Number.isFinite(minCm) || !Number.isFinite(maxCm)) return undefined
  const s: StationSnow & { quality?: string } = { minCm, maxCm }
  if (typeof o.quality === 'string') s.quality = o.quality
  return s
}

export function normaliseLiveStatus(raw: unknown): LiveStatus {
  const base = normaliseLiftStatus(raw, 'grandvalira')
  const snow = asStationSnow((raw as Record<string, unknown>).snow)
  return snow ? { ...base, snow } : base
}

export function normaliseLiveSnow(raw: unknown): LiveSnow {
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const out: LiveSnow = { updatedAt: typeof o.updatedAt === 'string' ? o.updatedAt : new Date().toISOString() }
  const bpa = normaliseBpa(o.bpa)
  if (bpa) out.bpa = bpa
  if (Number.isFinite(Number(o.depthCm)) && o.depthCm !== null) out.depthCm = Number(o.depthCm)
  if (Number.isFinite(Number(o.fresh24hCm)) && o.fresh24hCm !== null) out.fresh24hCm = Number(o.fresh24hCm)
  if (typeof o.quality === 'string') {
    out.qualityText = o.quality
    const q = parseSnowQuality(o.quality)
    if (q) out.quality = q
  }
  return out
}

export class SkiLiveSource {
  private readonly f: typeof fetch
  constructor(private readonly o: SkiLiveSourceOptions) {
    this.f = o.fetchImpl ?? ((...a: Parameters<typeof fetch>) => fetch(...a))
  }

  get mode(): SkiLiveSourceOptions['mode'] { return this.o.mode }

  private url(path: string): string { return `${this.o.serverUrl ?? ''}${path}` }

  private readonly cache = new Map<string, { at: number; value: Promise<unknown> }>()

  /**
   * The same answer for `ttlMs` (the demo's fixture and model profile cover
   * every hour of the timeline: scrubbing must not refetch them).
   */
  private cached(url: string, ttlMs: number): Promise<unknown> {
    const hit = this.cache.get(url)
    if (hit && Date.now() - hit.at < ttlMs) return hit.value
    const value = this.json(url)
    this.cache.set(url, { at: Date.now(), value })
    value.catch(() => { if (this.cache.get(url)?.value === value) this.cache.delete(url) })
    return value
  }

  private async json(url: string): Promise<unknown> {
    const r = await this.f(url)
    if (!r.ok) throw new Error(`ski-live: HTTP ${r.status} for ${url}`)
    return r.json()
  }

  /** Lift/run status (and resort snow min/max when the source has it) at `time`. */
  async status(time: Date = new Date()): Promise<Sourced<LiveStatus>> {
    if (this.o.mode === 'server') {
      let raw: unknown
      if (isNow(time)) raw = await this.json(this.url('/ski/live/status'))
      else {
        const from = new Date(time.getTime() - 30 * 60_000).toISOString(); const to = time.toISOString()
        const hist = await this.json(this.url(`/ski/live/status/history?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`))
        const list = Array.isArray(hist) ? hist : ((hist as { items?: unknown[] })?.items ?? [])
        if (!list.length) throw new Error('ski-live: no status stored for that time')
        raw = list[list.length - 1]
      }
      const data = normaliseLiveStatus(raw)
      return { data, source: SERVER_SOURCE, updatedAt: data.updatedAt, snapshot: !isNow(time) }
    }
    const data = normaliseLiveStatus(await this.cached(GRANDVALIRA_STATUS_URL, POLL_MS.status))
    return { data, source: FIXTURE_SOURCE, updatedAt: data.updatedAt, snapshot: true }
  }

  /** Snow bulletin (server) or a model profile by elevation (demo) at `time`. */
  async snow(time: Date = new Date()): Promise<Sourced<LiveSnow>> {
    if (this.o.mode === 'server') {
      const data = normaliseLiveSnow(await this.json(this.url('/ski/live/snow')))
      return { data, source: SERVER_SOURCE, updatedAt: data.updatedAt, snapshot: !isNow(time) }
    }
    // The demo on the live site shows no snow model.
    if (!(this.o.openMeteo ?? import.meta.env.DEV)) return { data: { updatedAt: time.toISOString() }, source: FIXTURE_SOURCE, updatedAt: time.toISOString(), snapshot: true }
    const p = this.o.snowPoint ?? { lat: 42.555, lon: 1.67 }
    const profile = parseOpenMeteoSnow(await this.cached(openMeteoSnowUrl(p.lat, p.lon), POLL_MS.snow), SNOW_PROFILE_ELEVS, time)
    const hour = new Date(Math.round(time.getTime() / 3600_000) * 3600_000).toISOString()
    const top = profile.length ? profile[profile.length - 1] : null
    const data: LiveSnow = { profile, updatedAt: hour }
    if (top?.fresh24hCm != null) data.fresh24hCm = top.fresh24hCm
    return { data, source: OPEN_METEO_SNOW_SOURCE, updatedAt: hour, snapshot: true }
  }

  /** Radar frames of the last ~2 h (our proxy, or RainViewer on the demo). */
  async radarFrames(): Promise<RadarFrames> {
    if (this.o.mode === 'server') {
      return parseServerFrames(await this.json(this.url('/ski/wx/radar/frames')), this.url('/ski/wx/radar/frame/'))
    }
    return parseRainViewer(await this.json(RAINVIEWER_URL))
  }
}
