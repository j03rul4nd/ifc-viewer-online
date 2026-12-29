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
import { openAgain, type Over } from './over'
import { settleOver, settleTwice, share, stopSharing, sync, type Ended } from './sync'
import { inOrder, letGo } from './places'
import { isOpen, onHeard } from '../live/socket'
import { answered as heardBack, awayNow, isAway, netGone } from '../live/reach'
import { goneOut, outNow } from '../live/out'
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

const EVERY_MS = 30_000, /** With no answer: it is looked for a little more. */ AWAY_MS = 10_000, /** Our server has just gone: when it is back, everybody is equal in a moment. */ SOON_MS = 2500, SOON_FOR_MS = 3 * 60_000, BACK_MS = 12_000, QUIET_MS = 4000, /** With the room open. */ LIVE_QUIET_MS = 350, LIVE_EVERY = 10
let line: Promise<unknown> = Promise.resolve()
/** One after another, whoever asks. */
const inTurn = <T>(f: () => Promise<T>): Promise<T> => { const r = line.then(f, f); line = r.catch(() => undefined); return r }

async function one(id: string, f: (told: (pct: number) => void) => Promise<Ended>, seen = true): Promise<Ended> {
  if (seen) how(id, { now: 'working', pct: 0 })
  const r = await f((pct) => { if (seen || pct > 0) how(id, { now: 'working', pct }) })
  // First what is known of it: whoever hears that it is up to date looks at what the company has now.
  await remembered()
  how(id, { now: r, pct: 100 })
  return r
}
/** What the company shares, now. Null: nobody answered, and what there was stays with its reason. */
async function ask(): Promise<ApiShared[] | null> {
  const r = await paidApi.shared(); heardBack('shared', r.ok ? null : r.error.code)
  if (r.ok) { set({ company: r.value.company, list: r.value.projects }); keepCompany({ shared: r.value }); await remembered(); return r.value.projects }
  if (!isAway(r.error.code)) {
    // Not of the company any more: nothing of it is asked for or said to be up to date.
    if (r.error.code === 'not_a_member') { const had = companyThen(); if (had.shared || state.list) { const here = new Set(loadProjects().map((p) => p.id)); goneOut(had.together?.company_name ?? '', [...new Set([...(had.shared?.projects ?? []).map((p) => p.id), ...Object.keys(state.mine)])].filter((id) => here.has(id))) } set({ company: '', list: null, mine: {}, how: {} }); sharedNow([]) }
    forgetCompany(); return null
  }
  const then = state.list ? undefined : companyThen().shared
  if (then) { set({ company: then.company, list: then.projects }); await remembered() }
  if (r.error.code !== 'rate_limited') for (const id of Object.keys(state.mine)) how(id, { now: 'no-net', pct: 0 })
  return null
}
/** `look`: there may be work of this browser that has not been sent. */
async function turn(look: boolean): Promise<void> {
  const list = await ask(); if (!list) return
  const here = new Set(loadProjects().map((p) => p.id)), there = new Map(list.map((p) => [p.id, p]))
  // First where things go, and then where they were: nothing is in no project, not even for a moment.
  for (const id of await inOrder([...new Set([...there.keys(), ...Object.keys(state.mine)])])) {
    const s = state.mine[id], p = there.get(id), waits = state.how[id]?.now
    // One that is only in the company is brought when somebody asks for it.
    if (!here.has(id) && !s) continue
    if (look || !p || !s || p.rev !== s.rev || (waits !== undefined && waits !== 'fine' && waits !== 'looks')) await one(id, (told) => sync(id, state.company, told), false)
  }
  if (look) await leaveOld()
}
/** Two projects that changed things with each other: what each one lent is let go. */
async function leaveOld(): Promise<void> { for (const id of await letGo()) if (state.mine[id]) await one(id, (told) => sync(id, state.company, told, 'own'), false) }
const again = (look: boolean): void => { void inTurn(() => turn(look)).catch(() => undefined) }

/** What was written here, and nothing else: with the room open, what the others do is heard. */
const own = (): void => { if (!isOpen()) { again(true); return } void inTurn(async () => { for (const id of await inOrder(Object.keys(state.mine))) if (state.mine[id]) await one(id, (told) => sync(id, state.company, told, 'own'), false); await leaveOld(); if (Object.values(state.how).some((h) => h.now === 'no-net' || h.now === 'failed')) await ask() }).catch(() => undefined) }

export function startSharing(): () => void {
  if (on++ === 0) {
    let soon: ReturnType<typeof setTimeout> | undefined
    // Only when something is shared: whoever works alone does not pay for it.
    const changed = (): void => { clearTimeout(soon); soon = setTimeout(() => { if (Object.keys(state.mine).length) own() }, isOpen() ? LIVE_QUIET_MS : QUIET_MS) }
    const back = (): void => { if (document.visibilityState === 'visible') again(false) }
    // With the room open what is new is heard; asking is only in case something was not.
    let turns = 0, away = 0, last = Date.now(); const every = setInterval(() => { const a = awayNow(); if (a) away = Date.now(); const /* Back: whoever looks first finds nothing yet of the ones who are sending. */ fresh = !a && Date.now() - away < BACK_MS, gap = fresh ? 0 : !a ? EVERY_MS : a.why === 'server' && Date.now() - a.since < SOON_FOR_MS ? 0 : AWAY_MS; if (outNow() || Date.now() - last < gap) return; last = Date.now(); if (a || fresh || !isOpen() || ++turns % LIVE_EVERY === 0) back() }, SOON_MS)
    const heardNow = onHeard((m, lead) => {
      if (m.t === 'open' && m.open && lead) again(true)
      if (m.t !== 'rev' || m.project === 'rules') return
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
/** Of what somebody had finished: it is left so, or opened again with what this person had put. */
export async function answerOver(id: string, x: Over, mine: boolean): Promise<boolean> { if (mine && !await openAgain(id, x)) return false; await settleOver(id, x.thing); await remembered(); return true }
export async function answered(id: string, x: Pick<Twice, 'thing' | 'field'>): Promise<void> { await settleTwice(id, x); await remembered() }
