// The address of the review and the place somebody left it at. Losing the
// place loses no work: what was decided is in the log.

/** /workspace/round/<project>/<delivery>/review, for whoever links to it. It does not change. For openWorkspace. */
export const reviewPath = (projectId: string, deliveryId: string): string => `round/${projectId}/${deliveryId}/review`
export function reviewFromPath(pathname: string): { projectId: string; deliveryId: string } | null {
  const m = /\/workspace\/round\/([^/]+)\/([^/?#]+)\/review\/?$/.exec(pathname)
  return m ? { projectId: m[1], deliveryId: m[2] } : null
}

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

const DRAFTS = 'ifc:workspace-review-drafts:v1'
const drafts = (): Record<string, string> => {
  try {
    const v = JSON.parse(sessionStorage.getItem(DRAFTS) ?? '{}') as unknown
    return v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([, x]) => typeof x === 'string')) as Record<string, string> : {}
  } catch { return {} }
}
export const draftOf = (deliveryId: string, item: string): string => { const d = drafts(), k = `${deliveryId}|${item}`; return Object.prototype.hasOwnProperty.call(d, k) ? d[k] : '' }
export function keepDraft(deliveryId: string, item: string, why: string): void {
  const k = `${deliveryId}|${item}`, rest = Object.entries(drafts()).filter(([x]) => x !== k)
  try { sessionStorage.setItem(DRAFTS, JSON.stringify(Object.fromEntries([...rest, ...(why.trim() ? [[k, why.slice(0, 500)]] : [])].slice(-MOST)))) } catch { /* no room: it stays on the screen */ }
}
