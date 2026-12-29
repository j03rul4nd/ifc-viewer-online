// ─── The room of the company ─────────────────────────────────────────────────
// One socket for each browser, whatever tabs it has: the one that holds the lock
// opens it and tells the others by a BroadcastChannel; when it closes, another
// one takes its place. It brings no content: only that there is something to read.
// If it cannot be opened nothing is said: the app asks every so often, as always.

import { paidApi, paidApiBase } from '../../cloud/paid-client'

/** Where somebody is now. Only ids that a computer made. */
export interface Place { project: string; kind: string; id: string }
export interface Here { u: string; at: Place | null; /** Writing. */ w: boolean }
export type Heard = { t: 'rev'; project: string; /** 0: nobody shares it any more. */ rev: number } | { t: 'for-you' } | { t: 'who'; list: Here[] } | { t: 'open'; open: boolean } | { t: 'cut' }
type Said = { k: 'heard'; m: Heard } | { k: 'place'; tab: string; at: Place | null; w: boolean; hide: boolean } | { k: 'hello' }

const NAME = 'ifc-live', PROTOCOL = 'ifc-live.v1', FIRST_MS = 1000, LAST_MS = 60_000, PING_MS = 45_000, PONG_MS = 10_000, REFUSED_MS = 10 * 60_000
const tab = Math.random().toString(36).slice(2), subs = new Set<(m: Heard, /** This tab holds the socket: what has to be done once is done here. */ lead: boolean) => void>()
let channel: BroadcastChannel | null = null, ws: WebSocket | null = null, leads = false, open = false, who: Here[] = [], stopped = true, hurry: (() => void) | null = null
/** Of the tab that was looked at last. */
let place: { tab: string; at: Place | null; w: boolean; hide: boolean } = { tab: '', at: null, w: false, hide: false }

export const isOpen = (): boolean => open
export const onHeard = (f: (m: Heard, lead: boolean) => void): (() => void) => { subs.add(f); return () => { subs.delete(f) } }
function hear(m: Heard): void {
  if (m.t === 'open') { open = m.open; if (!open) who = [] } else if (m.t === 'who') who = m.list
  subs.forEach((f) => f(m, leads))
}
const tell = (m: Heard): void => { hear(m); channel?.postMessage({ k: 'heard', m } satisfies Said) }
const sendPlace = (): void => { if (ws?.readyState === 1) ws.send(JSON.stringify({ t: 'at', at: place.at, w: place.w, hide: place.hide })) }
function moved(p: typeof place): void {
  // A tab that is put away does not take out the place of the one that is looked at now.
  if (!p.at && place.at && p.tab !== place.tab && p.hide === place.hide) return
  if (p.at?.project === place.at?.project && p.at?.id === place.at?.id && p.at?.kind === place.at?.kind && p.w === place.w && p.hide === place.hide) { place = p; return }
  place = p; sendPlace()
}
export function sayPlace(at: Place | null, w: boolean, hide: boolean): void {
  const p = { tab, at: hide ? null : at, w: !hide && w, hide }
  channel?.postMessage({ k: 'place', ...p } satisfies Said)
  if (leads) moved(p)
}

/** Until it closes. How long it was open, or why it was not. */
async function once(): Promise<number | 'refused' | 'no-net'> {
  const t = await paidApi.liveTicket()
  if (!t.ok) return t.error.code === 'network' || t.error.code === 'internal' || t.error.code === 'rate_limited' ? 'no-net' : 'refused'
  if (stopped) return 0
  return new Promise((res) => {
    let since = 0, pong = 0, cut = false, over = false
    const s = new WebSocket(`${paidApiBase().replace(/^http/, 'ws')}/live`, [PROTOCOL, `t.${t.value.ticket}`]); ws = s
    // A connection that died without saying so looks open for minutes.
    const ping = setInterval(() => { if (s.readyState !== 1) return; s.send('ping'); clearTimeout(late); late = setTimeout(() => { if (Date.now() - pong > PONG_MS) end() }, PONG_MS) }, PING_MS)
    let late: ReturnType<typeof setTimeout> | undefined
    const end = (): void => {
      if (over) return
      over = true; clearInterval(ping); clearTimeout(late); removeEventListener('offline', end)
      if (ws === s) ws = null
      try { s.close() } catch { /* closed already */ }
      if (open) tell({ t: 'open', open: false })
      if (cut) tell({ t: 'cut' })
      res(since ? Date.now() - since : 'no-net')
    }
    s.onopen = () => { since = pong = Date.now(); tell({ t: 'open', open: true }); sendPlace() }
    s.onclose = s.onerror = end
    s.onmessage = (e) => {
      if (e.data === 'pong') { pong = Date.now(); return }
      let m: Heard; try { m = JSON.parse(String(e.data)) as Heard } catch { return }
      if (m.t === 'cut') { cut = true; end() } else if (m.t === 'rev' || m.t === 'for-you' || m.t === 'who') tell(m)
    }
    addEventListener('offline', end)
  })
}
async function lead(): Promise<void> {
  leads = true; channel?.postMessage({ k: 'hello' } satisfies Said)
  let wait = FIRST_MS
  while (!stopped) {
    const r = await once().catch(() => 'no-net' as const)
    if (stopped) break
    wait = r === 'refused' ? REFUSED_MS : typeof r === 'number' && r > 10_000 ? FIRST_MS : Math.min(LAST_MS, wait * 2)
    // Not all of the company at the same moment, after the server was away.
    await new Promise<void>((res) => { const t = setTimeout(res, wait * (0.7 + Math.random() * 0.6)); hurry = () => { clearTimeout(t); res() } })
    hurry = null
  }
  leads = false
}

/** The server answers again: it is tried now, and not when its turn comes. */
export const hurrySocket = (): void => hurry?.()
export function startSocket(): () => void {
  if (!stopped || typeof WebSocket === 'undefined') return () => undefined
  stopped = false
  channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(NAME)
  if (channel) channel.onmessage = (e: MessageEvent<Said>) => {
    const m = e.data
    if (m.k === 'heard') { if (!leads) hear(m.m) } else if (m.k === 'place') { if (leads) moved({ tab: m.tab, at: m.at, w: m.w, hide: m.hide }) }
    // A tab that has just opened, or a new one that holds the socket.
    else if (leads) { channel?.postMessage({ k: 'heard', m: { t: 'open', open } } satisfies Said); channel?.postMessage({ k: 'heard', m: { t: 'who', list: who } } satisfies Said) }
  }
  const quit = new AbortController(), go = (): void => { hurry?.() }
  if (channel && navigator.locks) void navigator.locks.request(NAME, { signal: quit.signal }, () => lead()).catch(() => undefined); else void lead()
  channel?.postMessage({ k: 'hello' } satisfies Said)
  addEventListener('online', go)
  return () => {
    stopped = true; quit.abort(); removeEventListener('online', go); hurry?.()
    try { ws?.close() } catch { /* closed already */ }
    channel?.close(); channel = null; if (open) hear({ t: 'open', open: false })
  }
}
