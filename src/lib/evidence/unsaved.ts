// ─── What was being written when the page went away ──────────────────────────
// Reloading or closing does not wait for a database. The text that was not kept
// yet is left where writing is done at once, and it is taken from there the next
// time its report is opened.

export interface Unsaved { text: string; /** The texts it was written over. */ after: string[] }
type Box = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
const key = (visit: string): string => `ifc-site-unsaved:${visit}`

/** False: there was no way to leave it, and whoever goes has to be asked. */
export function leaveUnsaved(visit: string, x: Unsaved, box: () => Box = () => localStorage): boolean {
  try { box().setItem(key(visit), JSON.stringify(x)); return true } catch { return false }
}
export function dropUnsaved(visit: string, box: () => Box = () => localStorage): void { try { box().removeItem(key(visit)) } catch { /* there was none */ } }
/** `now`: what is kept, and its ids. Null: nothing is missing in it. */
export function takeUnsaved(visit: string, now: { text: string; heads: string[] }, box: () => Box = () => localStorage): Unsaved | null {
  try {
    const x = JSON.parse(box().getItem(key(visit)) ?? 'null') as Unsaved | null
    if (!x || typeof x.text !== 'string' || !Array.isArray(x.after) || x.text === now.text) return null
    // The start of it did get kept on the way out: it goes on from there, and it is not the text of somebody else.
    return { text: x.text, after: now.text && x.text.startsWith(now.text) ? now.heads : x.after }
  } catch { return null }
}
