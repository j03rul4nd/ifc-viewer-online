// ─── The people of the company, and what waits for this one ──────────────────
// Read once when the workspace opens, and again when the room says that there is
// something. With no server, or one that does not have it yet, `on` is false and
// nothing of all this is on the screen.

import { isOpenHere } from '../keep/place'
import { inCompany } from '../share/number'
import { useSyncExternalStore } from 'react'
import { paidApi } from '../../cloud/paid-client'
import type { ApiColleague, ApiHow, ApiNotice, ApiTogether, Hears } from '../../cloud/together-api'
import { loadPerson, savePerson } from '../projects/gate'
import { answered, isAway, onAway, awayNow } from './reach'
import { goneOut, inAgain, outNow } from './out'
import { companyThen, forgetCompany, keepCompany } from './remembered'
import { loadProjects } from '../projects/store'
import { isOpen, onHeard, sayPlace, hurrySocket, startSocket, type Here, type Place } from './socket'

export interface Together {
  on: boolean; company: string; me: string; people: readonly ApiColleague[]; waits: readonly ApiNotice[]; how: ApiHow
  /** What this person may do, said by the server each time. Null: one of before, that does not say it. */
  can: readonly string[] | null
  /** Who has left it, the last one first. */
  left: readonly ApiColleague[]
  /** What changes is heard at once. */
  open: boolean; who: readonly Here[]
  /** Turns up when what was passed may have changed. */
  turn: number
}
const OFF: Together = { on: false, company: '', me: '', people: [], waits: [], how: { projects: {}, quiet_until: null, hidden: false }, can: null, left: [], open: false, who: [], turn: 0 }
let state = OFF, uses = 0, stop: (() => void) | null = null, ahead = 0
const subs = new Set<() => void>()
const set = (p: Partial<Together>): void => { state = { ...state, ...p }; subs.forEach((f) => f()) }
const sub = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useTogether = (): Together => useSyncExternalStore(sub, () => state, () => OFF)
export const togetherNow = (): Together => state
export const onTogether = sub
/** The hour of the server less the one of this computer. */
export const serverNow = (): number => Date.now() + ahead

const EVERY_MS = 60_000, AWAY_MS = 10_000, CHANNEL = 'ifc-together'
let channel: BroadcastChannel | null = null
function take(v: ApiTogether, /** Kept from before: its hour is not the one of now. */ then = false): void {
  if (!then) ahead = Date.parse(v.now) - Date.now()
  set({ on: true, company: v.company, me: v.me, people: v.people, waits: v.waits, how: v.settings, can: v.can ?? null, left: v.left ?? [], turn: state.turn + 1 })
  // Whoever has a name in the company does not have to say it again here.
  const name = v.people.find((p) => p.id === v.me)?.name?.trim()
  if (name && !loadPerson()) savePerson(name)
}
const isHere = (id: string): boolean => loadProjects().some((p) => p.id === id)
let asking: Promise<boolean> | null = null, twice = false
/** False: there is none of this here. */
export function readTogether(): Promise<boolean> {
  if (asking) { twice = true; return asking }
  asking = (async () => {
    let on = state.on
    do {
      twice = false
      const r = await paidApi.together()
      answered('together', r.ok ? null : r.error.code)
      if (r.ok) { inAgain(); take(r.value); keepCompany({ together: r.value }); channel?.postMessage(r.value); on = true } else if (isAway(r.error.code)) { const t = on ? undefined : companyThen().together; if (t) { take(t, true); on = true } } else { const had = companyThen(); if (r.error.code === 'not_a_member' && (state.on || had.together)) goneOut(had.together?.company_name ?? '', (had.shared?.projects ?? []).map((p) => p.id).filter(isHere)); forgetCompany(); set({ ...OFF, turn: state.turn + 1 }); on = false }
    } while (twice)
    return on
  })().finally(() => { asking = null })
  return asking
}

export function startTogether(): () => void {
  if (uses++ === 0) {
    let socket: (() => void) | null = null, over = false, soon: ReturnType<typeof setTimeout> | undefined
    channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL)
    if (channel) channel.onmessage = (e: MessageEvent<ApiTogether>) => { if (state.on) take(e.data) }
    const off = onHeard((m, lead) => {
      if (m.t === 'who') set({ who: m.list }); else if (m.t === 'open') { set({ open: m.open, ...(m.open ? {} : { who: [] }) }); if (m.open && lead) void readTogether() }
      else if (m.t === 'cut') void readTogether().then((on) => { if (!on) { socket?.(); socket = null } })
      else if (m.t === 'for-you' && lead) { clearTimeout(soon); soon = setTimeout(() => void readTogether(), 80) }
    })
    const read = (): void => { void readTogether().then((on) => { if (on && !over && !socket) socket = startSocket() }) }
    // Without the room it asks from time to time, and only while somebody looks.
    let last = Date.now(); const every = setInterval(() => { if (outNow() || document.visibilityState !== 'visible' || (awayNow() ? false : !state.on || isOpen() || Date.now() - last < EVERY_MS)) return; last = Date.now(); read() }, AWAY_MS)
    const back = (): void => { if (document.visibilityState === 'visible' && (!isOpen() || !state.on)) read() }
    // It answers again: what waited is read at once.
    const reached = onAway(() => { if (!awayNow()) { hurrySocket(); read() } })
    read(); addEventListener('online', back); document.addEventListener('visibilitychange', back)
    stop = () => { over = true; clearTimeout(soon); clearInterval(every); off(); reached(); removeEventListener('online', back); document.removeEventListener('visibilitychange', back); socket?.(); channel?.close(); channel = null; set(OFF) }
  }
  return () => { if (--uses === 0) { stop?.(); stop = null } }
}

// ── What this person answers ─────────────────────────────────────────────────

/** Taken out of the list by this person: that it is not there is no news. */
export const doneHere = new Set<string>()
/** Out of the list at once; back in it if the server did not hear it. */
export async function markDone(ids: readonly string[], done: boolean): Promise<boolean> {
  for (const id of ids) if (done) doneHere.add(id); else doneHere.delete(id)
  const was = state.waits, out = new Set(ids)
  if (done) set({ waits: was.filter((n) => !out.has(n.id)) })
  const r = await paidApi.noticesDone(ids, done)
  if (!r.ok) { if (done) { for (const id of ids) doneHere.delete(id); set({ waits: was }) } return false }
  if (!done) await readTogether()
  return true
}
async function settle(v: Parameters<typeof paidApi.setTogether>[0], now: ApiHow): Promise<boolean> {
  const was = state.how; set({ how: now })
  const r = await paidApi.setTogether(v); set({ how: r.ok ? r.value.settings : was }); return r.ok
}
export const setHears = (id: string, hears: Hears): Promise<boolean> => { const { [id]: _, ...rest } = state.how.projects; return settle({ project: { id, hears } }, { ...state.how, projects: hears === 'mine' ? rest : { ...rest, [id]: hears } }) }
export const setQuiet = (until: string | null): Promise<boolean> => settle({ quiet_until: until }, { ...state.how, quiet_until: until })
export async function setHidden(hidden: boolean): Promise<boolean> { const ok = await settle({ hidden }, { ...state.how, hidden }); sayPlace(at.place, at.w, state.how.hidden); return ok }
export const isQuiet = (h: ApiHow, now = serverNow()): boolean => !!h.quiet_until && Date.parse(h.quiet_until) > now

// ── Where this person is ─────────────────────────────────────────────────────

// ── What this person may do ──────────────────────────────────────────────────

/** The same that the server asks to save a project (shared-projects.ts, WHOLE). */
const WHOLE = ['version.upload', 'issue.edit']
/** Before the server has answered, what it said the last time: a page that has just opened does not offer for a second what it will take away. */
const canNow = (): readonly string[] | null => (state.on ? state.can : companyThen().together?.can ?? null)
const may = (project: string, needs: readonly string[]): boolean => { if (!inCompany(project)) return true; const can = canNow(); return !can || needs.every((x) => can.includes(x)) }
/** To change what is in a project. In one that is only on this computer, always. */
export const mayChange = (project: string): boolean => may(project, WHOLE)
export const mayRaise = (project: string): boolean => mayChange(project) || may(project, ['issue.create'])
export const maySay = (project: string): boolean => mayChange(project) || may(project, ['comment'])
/** To write and to approve the rules of the company, that are of no project. */
export const mayRules = (): boolean => { const can = canNow(); return !can || can.includes('standard.edit') }
/** Who else may approve them. Null: it is not known. */
export const othersSign = (): ApiColleague[] | null => (state.on && state.people.length ? state.people.filter((p) => p.id !== state.me && (p.signs ?? (p.role === 'owner' || p.role === 'admin'))) : null)

const at: { place: Place | null; w: boolean } = { place: null, w: false }
/** Null when the page is put away, or is of nothing of the company. */
export function beAt(place: Place | null, w = false): void { at.place = place; at.w = w; isOpenHere(place?.id ?? ''); if (state.on) sayPlace(place, w, state.how.hidden) }
/** A letter was written in the conversation that is open. It stops being said by itself. */
let still: ReturnType<typeof setTimeout> | undefined
export function sayWriting(on = true): void {
  if (!state.on || !at.place || (!on && !at.w)) return
  clearTimeout(still); if (on) still = setTimeout(() => beAt(at.place), 4000)
  if (at.w !== on) beAt(at.place, on)
}
onHeard((m, lead) => { if (m.t === 'open' && m.open && lead) sayPlace(at.place, at.w, state.how.hidden) })

const key = (s: string): string => s.trim().toLocaleLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ')
/** Of the company, in a project that it shares: what is given to them, they have. Nothing has to be sent. */
export const hasIt = (project: string, who: string): boolean => state.on && inCompany(project) && !!memberOf(who)
/**
 * The one of the company that somebody means with a name. Names are written by
 * hand: "Bruno" is Bruno Costa while there is only one Bruno. With two of them it
 * is nobody, and nobody gets what was for the other one.
 */
export function memberOf(name: string, people: readonly ApiColleague[] = state.people): ApiColleague | null {
  const k = key(name); if (!k) return null
  const same = people.filter((p) => p.name && key(p.name) === k); if (same.length) return same.length === 1 ? same[0] : null
  const first = people.filter((p) => p.name && key(p.name).startsWith(`${k} `))
  return first.length === 1 ? first[0] : null
}
export const nameOf = (id: string, people: readonly ApiColleague[] = state.people): string => people.find((p) => p.id === id)?.name?.trim() ?? ''
