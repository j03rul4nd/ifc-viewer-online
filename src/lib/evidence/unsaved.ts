// ─── What was being written when the page went away ──────────────────────────
// Reloading or closing does not wait for a database. The text that was not kept
// yet is left where writing is done at once, and it is taken from there the next
// time its report is opened.

export interface Unsaved { text: string; /** The texts it was written over. */ after: string[]; /** Which tab left it. */ tab?: string }
type Box = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
const key = (visit: string): string => `ifc-site-unsaved:${visit}`
/** This tab: nobody takes away what another one left. */
export const TAB = Math.random().toString(36).slice(2)

/** False: there was no way to leave it, and whoever goes has to be asked. */
export function leaveUnsaved(visit: string, x: Unsaved, box: () => Box = () => localStorage, tab = TAB): boolean {
  try { box().setItem(key(visit), JSON.stringify({ ...x, tab })); return true } catch { return false }
}
const read = (s: string | null): Unsaved | null => { try { const x = JSON.parse(s ?? 'null') as Unsaved | null; return x && typeof x.text === 'string' && Array.isArray(x.after) ? x : null } catch { return null } }
/** What this tab left, or the one of `tab`, once it is kept. */
export function dropUnsaved(visit: string, tab: string | undefined = TAB, box: () => Box = () => localStorage): void { try { const b = box(), x = read(b.getItem(key(visit))); if (!x || x.tab === undefined || x.tab === tab) b.removeItem(key(visit)) } catch { /* there was none */ } }
/** `now`: what is kept, and its ids. Null: nothing is missing in it. */
export function missingIn(x: Unsaved | null, now: { text: string; heads: string[] }): Unsaved | null {
  if (!x || x.text === now.text) return null
  // The start of it did get kept on the way out: it goes on from there, and it is not the text of somebody else.
  return { ...x, after: now.text && x.text.startsWith(now.text) ? now.heads : x.after }
}
export function takeUnsaved(visit: string, now: { text: string; heads: string[] }, box: () => Box = () => localStorage): Unsaved | null {
  try { return missingIn(read(box().getItem(key(visit))), now) } catch { return null }
}
/** What another tab has just left on closing, while this one is open. */
export const leftBy = (visit: string, e: Pick<StorageEvent, 'key' | 'newValue'>): Unsaved | null => (e.key === key(visit) ? read(e.newValue) : null)
