// ─── A copy that is coming back ─────────────────────────────────────────────
// The projects are on the list long before their files and photos are here. How
// far it has got is said on every page, nobody closes it without being asked,
// and when it is cut all the same the next page says so: restoring the same copy
// again brings only what is missing.

import { useEffect, useState } from 'react'

const CUT = 'ifc:workspace-copy-cut', LOCK = 'ifc-workspace-restoring', TOLD = 'ifc:workspace-coming'
let far: number | null = null, free: (() => void) | null = null

const tell = (): void => { if (typeof dispatchEvent === 'function') dispatchEvent(new Event(TOLD)) }
const stay = (e: Event): void => e.preventDefault()

/** `name`: of the file, to know which one to take again. */
export function comes(name: string): { /** From 0 to 1. */ at: (f: number) => void; end: () => void } {
  far = 0
  try { localStorage.setItem(CUT, name.slice(0, 200) || '-') } catch { /* no room for it: then a cut is not told */ }
  // Held while it lasts, also for the other tabs: what is not finished there is not cut.
  if (typeof navigator !== 'undefined' && navigator.locks) void navigator.locks.request(LOCK, () => new Promise<void>((r) => { if (far === null) r(); else free = r })).catch(() => undefined)
  if (typeof addEventListener === 'function') addEventListener('beforeunload', stay)
  tell()
  return {
    at: (f) => { const to = Math.min(1, Math.max(far ?? 0, f)); if (far !== null && Math.floor(to * 100) !== Math.floor(far * 100)) { far = to; tell() } else if (far !== null) far = to },
    end: () => { far = null; free?.(); free = null; forgetCut(); if (typeof removeEventListener === 'function') removeEventListener('beforeunload', stay); tell() },
  }
}
export const forgetCut = (): void => { try { localStorage.removeItem(CUT) } catch { /* it was not kept */ } tell() }
/** The name of the copy that was left half way; null when there is none, or one is coming in this moment. */
export async function cutCopy(): Promise<string | null> {
  let name: string | null = null
  try { name = localStorage.getItem(CUT) } catch { return null }
  if (!name || far !== null) return null
  const held = typeof navigator !== 'undefined' && navigator.locks ? (await navigator.locks.query().catch(() => null))?.held ?? [] : []
  return held.some((l) => l.name === LOCK) ? null : name
}

/** Per cent of the one that is coming, or null; and the one that was cut. */
export function useComing(): { now: number | null; cut: string | null } {
  const [now, setNow] = useState(far), [cut, setCut] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    const on = (): void => { setNow(far); void cutCopy().then((x) => { if (live) setCut(x) }) }
    on(); addEventListener(TOLD, on)
    return () => { live = false; removeEventListener(TOLD, on) }
  }, [])
  return { now: now === null ? null : Math.floor(now * 100), cut }
}
