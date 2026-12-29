// ─── What somebody else has just changed ─────────────────────────────────────
// For a moment, so that a field that moves by itself is not a surprise.
import { useSyncExternalStore } from 'react'
import type { FieldName, Kept, Values } from './twice'

const STAY_MS = 1800, NAME = 'ifc-came'
let now: ReadonlyMap<string, number> = new Map()
const subs = new Set<() => void>(), say = (m: ReadonlyMap<string, number>): void => { now = m; subs.forEach((f) => f()) }
let channel: BroadcastChannel | null = null
function light(keys: readonly string[]): void {
  const at = Date.now(); say(new Map([...now, ...keys.map((k) => [k, at] as const)]))
  setTimeout(() => say(new Map([...now].filter(([, t]) => t > at))), STAY_MS)
}
const listen = (): void => { if (channel || typeof BroadcastChannel === 'undefined') return; channel = new BroadcastChannel(NAME); channel.onmessage = (e: MessageEvent<string[]>) => light(e.data) }
/** What is different between before and after joining what the others left. */
export function changedIn(before: Values, after: Values): string[] {
  const out: string[] = []
  for (const [thing, v] of after) { const was = before.get(thing); for (const f of Object.keys(v) as Kept[]) if (!was || was[f] !== v[f]) { out.push(`${thing}|${f}`); if (!was) break } }
  return out
}
export function sayCame(before: Values, after: Values): void { const l = changedIn(before, after); if (!l.length || l.length > 200) return; light(l); listen(); channel?.postMessage(l) }
/** Any of its fields, or one of them. */
export const useCame = (thing: string | null, field?: FieldName): boolean => useSyncExternalStore((f) => { listen(); subs.add(f); return () => { subs.delete(f) } }, () => !!thing && now.size > 0 && (field ? now.has(`${thing}|${field}`) : [...now.keys()].some((k) => k.startsWith(`${thing}|`))), () => false)
