// ─── What a colleague did to a thing while it was open here ──────────────────
// Finished, given to another one, its day changed: whoever has it on the screen
// is told in words before they press something, and what they do then says it too.

import { useMemo, useSyncExternalStore } from 'react'
import type { FieldName, Kept, Values } from './twice'

export interface Happened { thing: string; field: FieldName; was: string; to: string; by: string; at: number }
const NAME = 'ifc-happened', KEEP_MS = 30 * 60_000, MOST = 200, FIELD: Partial<Record<Kept, FieldName>> = { state: 'state', due: 'due', who: 'who', whom: 'who', title: 'title', text: 'text' }
let now: readonly Happened[] = []
const subs = new Set<() => void>(), set = (l: readonly Happened[]): void => { now = l; subs.forEach((f) => f()) }
let channel: BroadcastChannel | null = null
const listen = (): void => { if (channel || typeof BroadcastChannel === 'undefined') return; channel = new BroadcastChannel(NAME); channel.onmessage = (e: MessageEvent<Happened[]>) => put(e.data) }
/** The last one of each field: what was before is of the first. */
function put(l: readonly Happened[]): void { const from = Date.now() - KEEP_MS; set([...now.filter((x) => x.at > from && !l.some((y) => y.thing === x.thing && y.field === x.field)), ...l].slice(-MOST)) }

/** Pure: of the things that were here and are, what the others changed. */
export function happenedIn(before: Values, after: Values, who: (thing: string, field: FieldName) => string, at: number): Happened[] {
  const out: Happened[] = []
  for (const [thing, v] of after) { const was = before.get(thing); if (was && /^[it]\|/.test(thing)) for (const [k, field] of Object.entries(FIELD) as Array<[Kept, FieldName]>) if (v[k] !== undefined && was[k] !== v[k]) out.push({ thing, field, was: was[k] ?? '', to: v[k]!, by: who(thing, field), at }) }
  return out
}
export function sayHappened(before: Values, after: Values, who: (thing: string, field: FieldName) => string, me: string): void {
  const l = happenedIn(before, after, who, Date.now()).filter((x) => x.by !== me); if (!l.length || l.length > MOST) return
  put(l); listen(); channel?.postMessage(l)
}
export const seenIt = (thing: string): void => { if (now.some((x) => x.thing === thing)) set(now.filter((x) => x.thing !== thing)) }
/** The last minutes, for what is said after pressing something. */
export const lately = (thing: string, field: FieldName, ms = 5 * 60_000): Happened | undefined => now.find((x) => x.thing === thing && x.field === field && x.at > Date.now() - ms)
/** Since this hour: when it was opened. */
export function useHappened(thing: string | null, since: number): Happened[] {
  const l = useSyncExternalStore((f) => { listen(); subs.add(f); return () => { subs.delete(f) } }, () => now, () => now)
  return useMemo(() => l.filter((x) => x.thing === thing && x.at >= since), [l, thing, since])
}
/** Over, for a task and for an issue. */
export const isOver = (state: string): boolean => state === 'done' || state === 'resolved' || state === 'closed'
