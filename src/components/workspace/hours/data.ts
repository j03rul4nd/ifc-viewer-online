// The hours as a hook: what is booked in every project of this browser, what it
// became, and what of it is on the screen, in the address (docs/WORK_FAST.md, "Hours").

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ANY_PLACE, placesOf, usePlacesTurn, type Row } from '../../../lib/evidence/rows'
import { bookingsOf, firmsOf, type Booking, type Firms, type No } from '../../../lib/workspace/hours/book'
import { BYS, partsOf, type By, type Part } from '../../../lib/workspace/hours/count'
import { isDay, PRESETS, type Preset } from '../../../lib/workspace/hours/period'
import { NO_PROJECT } from '../../../lib/workspace/work/extra'
import type { All } from '../sections/all-work/data'
import { useStill } from '../sections/all-work/still'
import { wsLocale } from '../i18n'
import { NAV_EVENT, notifyNav } from '../ui'
import type { Ht } from './strings'

export interface Hours {
  /** False until every project was read: before that, nothing is empty. */
  ready: boolean
  /** Some project could not be read, which is not the same as having no hours. */
  failed: boolean
  bookings: readonly Booking[]
  firms: Firms
  parts: readonly Part[]
  /** The ones that can be booked. */
  projects: ReadonlyArray<{ id: string; name: string }>
  /** Of a project; '' for what is of none. */
  name: (id: string) => string
}
export function useHours(all: Pick<All, 'by' | 'projects'>): Hours {
  const ids = [NO_PROJECT, ...all.projects.map((p) => p.id)].join('|'), turn = usePlacesTurn(ANY_PLACE), [got, setGot] = useState<{ ids: string; rows: Row[]; ok: boolean } | null>(null)
  useEffect(() => {
    let on = true
    void Promise.all(ids.split('|').map((id) => placesOf(id))).then((l) => { if (on) setGot({ ids, rows: l.flatMap((p) => p.rows), ok: l.every((p) => p.ok) }) }).catch(() => { if (on) setGot({ ids, rows: [], ok: false }) })
    return () => { on = false }
  }, [ids, turn])
  const bookings = useMemo(() => bookingsOf(got?.rows ?? []), [got]), firms = useMemo(() => firmsOf(got?.rows ?? []), [got]), still = useStill(useMemo(() => [...all.by.values()], [all.by]), all.projects), parts = useMemo(() => partsOf(bookings, all.by, still), [bookings, all.by, still])
  const projects = useMemo(() => all.projects.filter((p) => !p.archived).map((p) => ({ id: p.id, name: p.name })), [all.projects]), name = useCallback((id: string): string => all.projects.find((p) => p.id === id)?.name ?? '', [all.projects])
  return { ready: got?.ids === ids, failed: !!got && !got.ok, bookings, firms, parts, projects, name }
}

// ── The address ───────────────────────────────────────────────────────────────

/** `who` '' is who looks. `day`: any of the week. `thing`: one that is given its line, from "How long did it take?". */
export interface Place { totals: boolean; who: string; day: string; thing: string; span: Preset; from: string; to: string; by: By }
export function readHoursPlace(search: string): Place {
  const q = new URLSearchParams(search), day = (k: string): string => { const v = q.get(k); return isDay(v) ? v : '' }, span = q.get('span') as Preset, by = q.get('by') as By
  return { totals: q.get('see') === 'totals', who: q.get('who') ?? '', day: day('day'), thing: q.get('thing') ?? '', span: PRESETS.includes(span) ? span : 'week', from: day('from'), to: day('to'), by: BYS.includes(by) ? by : 'person' }
}
export function writeHoursPlace(p: Partial<Place>, search = ''): string {
  const next = { ...readHoursPlace(search), ...p }, q = new URLSearchParams(search)
  for (const k of ['see', 'who', 'day', 'thing', 'span', 'from', 'to', 'by']) q.delete(k)
  if (next.totals) { q.set('see', 'totals'); if (next.span !== 'week') q.set('span', next.span); if (next.span === 'between') { if (next.from) q.set('from', next.from); if (next.to) q.set('to', next.to) } if (next.by !== 'person') q.set('by', next.by) }
  else for (const k of ['who', 'day', 'thing'] as const) if (next[k]) q.set(k, next[k])
  const s = q.toString(); return `team/hours${s ? `?${s}` : ''}`
}
export function useHoursPlace(): [Place, (p: Partial<Place>, step?: boolean) => void] {
  const [at, setAt] = useState(() => readHoursPlace(location.search))
  useEffect(() => {
    const on = (): void => { if (/\/workspace\/team\/hours$/.test(location.pathname)) setAt(readHoursPlace(location.search)) }
    addEventListener('popstate', on); addEventListener(NAV_EVENT, on); return () => { removeEventListener('popstate', on); removeEventListener(NAV_EVENT, on) }
  }, [])
  /** `step`: the way back stops here. */
  const go = useCallback((p: Partial<Place>, step = false): void => {
    history[step ? 'pushState' : 'replaceState'](null, '', `${import.meta.env.BASE_URL ?? '/'}workspace/${writeHoursPlace(p, location.search)}`); setAt(readHoursPlace(location.search)); notifyNav()
  }, [])
  return [at, go]
}

// ── How it is said ────────────────────────────────────────────────────────────

export const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
export const link = `text-[var(--accent-text)] hover:underline rounded-[4px] ${ring}`
/** 1,5 in Spanish: as it is written in the field. */
export const plain = (n: number): string => new Intl.NumberFormat(wsLocale(), { maximumFractionDigits: 2, useGrouping: false }).format(n)
export const hoursText = (h: Ht, n: number): string => h('{{n}} h', { n: new Intl.NumberFormat(wsLocale(), { maximumFractionDigits: 2 }).format(n) })
/** A day is a day: it is read in UTC, so that no clock takes it to the one before. */
const said = (day: string, o: Intl.DateTimeFormatOptions): string => new Intl.DateTimeFormat(wsLocale(), { ...o, timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`))
export const dayName = (day: string): string => said(day, { weekday: 'short', day: 'numeric', month: 'short' })
export const headName = (day: string): string => said(day, { weekday: 'short', day: 'numeric' })
export const spanText = (from: string, to: string): string => `${said(from, { day: 'numeric', month: 'short' })} – ${said(to, { day: 'numeric', month: 'short', year: 'numeric' })}`
/** Why it was not written. What was typed stays in its place. */
export function noText(h: Ht, no: No): string {
  switch (no.why) {
    case 'day': return h('{{day}} would have {{n}}: a day has 24.', { day: dayName(no.day), n: hoursText(h, no.total) })
    case 'step': return h('In quarters of an hour: 1.25, 1.5 or 1.75.')
    case 'future': return h('That day has not come yet.')
    case 'name': return h('Write a name first.')
    default: return h('It was not saved: this browser has no room left.')
  }
}
