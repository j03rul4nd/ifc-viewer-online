// The address of the review and the place somebody left it at. Losing the
// place loses no work: what was decided is in the log.

/** /workspace/round/<project>/<delivery>/review, for whoever links to it. It does not change. For openWorkspace. */
export const reviewPath = (projectId: string, deliveryId: string): string => `round/${projectId}/${deliveryId}/review`
export function reviewFromPath(pathname: string): { projectId: string; deliveryId: string } | null {
  const m = /\/workspace\/round\/([^/]+)\/([^/?#]+)\/review\/?$/.exec(pathname)
  return m ? { projectId: m[1], deliveryId: m[2] } : null
}

const KEY = 'ifc:workspace-review:v1', MOST = 40
export interface Place { /** The decision that was on screen; '' at the end. */ item: string; at: string; /** Going through what was there before too. */ left?: true }
type Places = Record<string, Place>
function read(): Places {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as unknown
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
    return Object.fromEntries(Object.entries(v as Places).filter(([, x]) => x && typeof x === 'object' && typeof x.item === 'string' && typeof x.at === 'string'))
  } catch { return {} }
}
export const placeOf = (deliveryId: string): Place | null => { const p = read(); return Object.prototype.hasOwnProperty.call(p, deliveryId) ? p[deliveryId] : null }
export function keepPlace(deliveryId: string, item: string, left: boolean, at = new Date().toISOString()): void {
  const all: Places = { ...read(), [deliveryId]: { item, at, ...(left ? { left: true } : {}) } }
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.entries(all).sort((a, b) => b[1].at.localeCompare(a[1].at)).slice(0, MOST)))) } catch { /* no room: it opens at the first one left */ }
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
