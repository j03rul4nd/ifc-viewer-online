// ─── When a shared project is looked at again ────────────────────────────────
// On coming in, on coming back to the tab, some seconds after somebody changes
// something here, and every half a minute one small question for all of them.
// One project at a time: gathering one is work for the computer.

import { sharedNow } from './number'
import { useSyncExternalStore } from 'react'
import { paidApi, type ApiShared } from '../../cloud/paid-client'
import { EVIDENCE_DB } from '../../evidence/store'
import { PLACES_DB } from '../../evidence/rows'
import { WORK_EVENT } from '../work/store'
import { loadProjects, onProjects } from '../projects/store'
import { allShared, type Shared } from './state'
import { settleTwice, share, stopSharing, sync, type Ended } from './sync'
import { isOpen, onHeard } from '../live/socket'
import { answered as heardBack, awayNow, isAway, netGone } from '../live/reach'
import { companyThen, forgetCompany, keepCompany } from '../live/remembered'
import type { Twice } from './twice'

export interface How { now: 'working' | Ended; pct: number }
export interface Sharing {
  /** The company of the session. */
  company: string
  /** Null until the server has said it once. */
  list: ApiShared[] | null
  /** This browser's, by project. */
  mine: Readonly<Record<string, Shared>>
  how: Readonly<Record<string, How>>
}
let state: Sharing = { company: '', list: null, mine: {}, how: {} }, on = 0, stop: (() => void) | null = null
const subs = new Set<() => void>()
const set = (p: Partial<Sharing>): void => { state = { ...state, ...p }; if (p.mine || p.list) sharedNow([...Object.keys(state.mine), ...(state.list ?? []).map((x) => x.id)]); subs.forEach((f) => f()) }
const how = (id: string, h: How): void => set({ how: { ...state.how, [id]: h } })
const remembered = async (): Promise<void> => set({ mine: Object.fromEntries((await allShared()).filter((s) => s.org === state.company).map((s) => [s.id, s])) })
export const sharingNow = (): Sharing => state
export const onSharing = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f) } }
export const useSharing = (): Sharing => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => state, () => state)

const EVERY_MS = 30_000, /** With no answer: it is looked for a little more. */ AWAY_MS = 10_000, QUIET_MS = 4000, /** With the room open. */ LIVE_QUIET_MS = 350, LIVE_EVERY = 10
let line: Promise<unknown> = Promise.resolve()
/** One after another, whoever asks. */
const inTurn = <T>(f: () => Promise<T>): Promise<T> => { const r = line.then(f, f); line = r.catch(() => undefined); return r }

async function one(id: string, f: (told: (pct: number) => void) => Promise<Ended>, seen = true): Promise<Ended> {
  if (seen) how(id, { now: 'working', pct: 0 })
  const r = await f((pct) => { if (seen || pct > 0) how(id, { now: 'working', pct }) })
  how(id, { now: r, pct: 100 })
  await remembered()
  return r
}
/** What the company shares, now. Null: nobody answered, and what there was stays with its reason. */
async function ask(): Promise<ApiShared[] | null> {
  const r = await paidApi.shared(); heardBack('shared', r.ok ? null : r.error.code)
  if (r.ok) { set({ company: r.value.company, list: r.value.projects }); keepCompany({ shared: r.value }); await remembered(); return r.value.projects }
  if (!isAway(r.error.code)) { forgetCompany(); return null }
  const then = state.list ? undefined : companyThen().shared
  if (then) { set({ company: then.company, list: then.projects }); await remembered() }
  if (r.error.code !== 'rate_limited') for (const id of Object.keys(state.mine)) how(id, { now: 'no-net', pct: 0 })
  return null
}
/** `look`: there may be work of this browser that has not been sent. */
async function turn(look: boolean): Promise<void> {
  const list = await ask(); if (!list) return
  const here = new Set(loadProjects().map((p) => p.id)), there = new Map(list.map((p) => [p.id, p]))
  for (const id of new Set([...there.keys(), ...Object.keys(state.mine)])) {
    const s = state.mine[id], p = there.get(id), waits = state.how[id]?.now
    // One that is only in the company is brought when somebody asks for it.
    if (!here.has(id) && !s) continue
    if (look || !p || !s || p.rev !== s.rev || (waits !== undefined && waits !== 'fine' && waits !== 'looks')) await one(id, (told) => sync(id, state.company, told), false)
  }
}
const again = (look: boolean): void => { void inTurn(() => turn(look)).catch(() => undefined) }

/** What was written here, and nothing else: with the room open, what the others do is heard. */
const own = (): void => { if (!isOpen()) { again(true); return } void inTurn(async () => { for (const s of Object.values(state.mine)) await one(s.id, (told) => sync(s.id, state.company, told, 'own'), false); if (Object.values(state.how).some((h) => h.now === 'no-net' || h.now === 'failed')) await ask() }).catch(() => undefined) }

export function startSharing(): () => void {
  if (on++ === 0) {
    let soon: ReturnType<typeof setTimeout> | undefined
    // Only when something is shared: whoever works alone does not pay for it.
    const changed = (): void => { clearTimeout(soon); soon = setTimeout(() => { if (Object.keys(state.mine).length) own() }, isOpen() ? LIVE_QUIET_MS : QUIET_MS) }
    const back = (): void => { if (document.visibilityState === 'visible') again(false) }
    // With the room open what is new is heard; asking is only in case something was not.
    let turns = 0, last = Date.now(); const every = setInterval(() => { if (!awayNow() && Date.now() - last < EVERY_MS) return; last = Date.now(); if (awayNow() || !isOpen() || ++turns % LIVE_EVERY === 0) back() }, AWAY_MS)
    const heardNow = onHeard((m, lead) => {
      if (m.t === 'open' && m.open && lead) again(true)
      if (m.t !== 'rev') return
      // One tab brings it; the others look at what it left.
      if (!lead) { setTimeout(() => void remembered(), 1500); return }
      void inTurn(async () => {
        const s = (await allShared()).find((x) => x.id === m.project && x.org === state.company)
        if (!m.rev || !state.list?.some((p) => p.id === m.project)) await turn(false); else if (s && m.rev > s.rev) await one(m.project, (told) => sync(m.project, state.company, told, false), false)
      }).catch(() => undefined)
    })
    const heard = typeof BroadcastChannel === 'undefined' ? [] : ['ifc-workspace-issues', 'ifc-workspace-rounds', 'ifc-workspace-decisions', EVIDENCE_DB, PLACES_DB].map((n) => { const c = new BroadcastChannel(n); c.onmessage = changed; return c })
    const off = onProjects(changed)
    addEventListener(WORK_EVENT, changed); addEventListener('focus', back); addEventListener('online', back); addEventListener('offline', netGone); document.addEventListener('visibilitychange', back)
    again(true)
    stop = () => { heardNow(); clearInterval(every); clearTimeout(soon); heard.forEach((c) => c.close()); off(); removeEventListener(WORK_EVENT, changed); removeEventListener('focus', back); removeEventListener('online', back); removeEventListener('offline', netGone); document.removeEventListener('visibilitychange', back) }
  }
  return () => { if (--on === 0) { stop?.(); stop = null } }
}

export const shareNow = (id: string, withFiles: boolean): Promise<Ended> => inTurn(async () => { const r = await one(id, (told) => share(id, state.company, withFiles, told)); await ask(); return r })
/** One of the company that is not in this browser. */
export const bringNow = (id: string): Promise<Ended> => inTurn(() => one(id, (told) => sync(id, state.company, told)))
export const stopNow = (id: string): Promise<Ended> => inTurn(async () => {
  const r = await stopSharing(id), { [id]: _, ...rest } = state.how
  if (r === 'fine') { set({ how: rest }); await remembered(); await ask() }
  return r
})
export const againNow = (): void => again(true)
/** What this person said about something that two changed at once. */
export async function answered(id: string, x: Pick<Twice, 'thing' | 'field'>): Promise<void> { await settleTwice(id, x); await remembered() }
