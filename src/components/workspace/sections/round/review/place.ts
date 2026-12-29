// The address of the review and the place somebody left it at. Losing the
// place loses no work: what was decided is in the log.

import { useSyncExternalStore } from 'react'

/** /workspace/round/<project>/<delivery>/review, for whoever links to it. It does not change. For openWorkspace. */
export const reviewPath = (projectId: string, deliveryId: string): string => `round/${projectId}/${deliveryId}/review`
export function reviewFromPath(pathname: string): { projectId: string; deliveryId: string } | null {
  const m = /\/workspace\/round\/([^/]+)\/([^/?#]+)\/review\/?$/.exec(pathname)
  return m ? { projectId: m[1], deliveryId: m[2] } : null
}

/** The review on one of its decisions; with null, on the list of all that is left. Going back finds the page of before. */
export function openAt(projectId: string, deliveryId: string, item: string | null): void {
  history.pushState({ review: { d: deliveryId, ...(item === null ? { list: true } : { item }) } }, '', `${import.meta.env.BASE_URL ?? '/'}workspace/${reviewPath(projectId, deliveryId)}`)
  dispatchEvent(new PopStateEvent('popstate')); dispatchEvent(new Event('workspace:navigate'))
}
export const listAsked = (deliveryId: string): boolean => { const x = (history.state as { review?: { d?: unknown; list?: unknown } } | null)?.review; return x?.d === deliveryId && x.list === true }

const MOST = 40
// In this entry of the history: reloading and going back find the same decision.
// Who comes in from outside gets the first one that is left, and not the last
// one that somebody looked at.
export function placeOf(deliveryId: string): string | undefined {
  const x = (history.state as { review?: { d?: unknown; item?: unknown } } | null)?.review
  return x?.d === deliveryId && typeof x.item === 'string' ? x.item : undefined
}
export function keepPlace(deliveryId: string, item: string): void {
  try { history.replaceState({ ...(history.state as object | null), review: { d: deliveryId, item } }, '') } catch { /* too many in a moment: it opens at the first one left */ }
}

// ── A reason that is half written ─────────────────────────────────────────────
// Of this tab only: it survives going to another decision, a reload and another
// tab that decides the same first. It is not a decision, so it goes nowhere else.
// sessionStorage goes with a browser that dies: ../cut keeps a copy, and gives
// back the ones of a tab that is not there any more.

const DRAFTS = 'ifc:workspace-review-drafts:v1'
export const drafts = (): Record<string, string> => {
  try {
    const v = JSON.parse(sessionStorage.getItem(DRAFTS) ?? '{}') as unknown
    return v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === 'string')) as Record<string, string> : {}
  } catch { return {} }
}
export const draftOf = (deliveryId: string, item: string): string => { const d = drafts(), k = `${deliveryId}|${item}`; return Object.prototype.hasOwnProperty.call(d, k) ? d[k] : '' }
const store = (l: Array<[string, string]>): void => { try { sessionStorage.setItem(DRAFTS, JSON.stringify(Object.fromEntries(l.slice(-MOST)))) } catch { /* no room: it stays on the screen */ } }
export function keepDraft(deliveryId: string, item: string, why: string): void {
  const k = `${deliveryId}|${item}`
  store([...Object.entries(drafts()).filter(([x]) => x !== k), ...(why.trim() ? [[k, why.slice(0, 500)] as [string, string]] : [])])
  for (const f of written) f()
}
const written = new Set<() => void>(), brought = new Set<() => void>()
let times = 0
export const onDrafts = (f: () => void): void => { written.add(f) }
/** The ones of a tab that died. What is being written in this one is not touched. */
export function bringDrafts(found: ReadonlyArray<unknown>): void {
  const now = drafts(), more = found.flatMap((x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.entries(x) : [])).filter((e): e is [string, string] => typeof e[1] === 'string' && !!e[1].trim() && !Object.prototype.hasOwnProperty.call(now, e[0])).map(([k, why]): [string, string] => [k, why.slice(0, 500)])
  if (!more.length) return
  store([...more, ...Object.entries(now)]); times++
  for (const f of brought) f()
}
/** Goes up when some came back: a form that was open already reads its own again. */
export const useDraftsBack = (): number => useSyncExternalStore((f) => { brought.add(f); return () => brought.delete(f) }, () => times)
