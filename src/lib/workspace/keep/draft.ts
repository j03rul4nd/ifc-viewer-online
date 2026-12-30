// ─── What is being written ───────────────────────────────────────────────────
// A reload, a tab closed by mistake or a computer that turns off do not take what
// somebody was typing. Each box has its key; it is kept from the first letter and
// goes away when it is sent or when its person says no. Only in this browser: it
// is not in the copies, nor in what is shared.

const PRE = 'ifc:workspace-draft:'
/** Longer than anybody comes back for. */
const DAYS = 30
let swept = false
function sweep(): void {
  if (swept) return
  swept = true
  const old = new Date(Date.now() - DAYS * 864e5).toISOString()
  for (const k of Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? '')) if (k.startsWith(PRE)) { const at = (parse(k) as { at?: unknown } | null)?.at; if (typeof at !== 'string' || at < old) localStorage.removeItem(k) }
}
const parse = (k: string): unknown => { try { return JSON.parse(localStorage.getItem(k) ?? 'null') } catch { return null } }

/** Null when nothing was left half written. */
export function draft<T>(key: string | undefined): T | null {
  if (!key) return null
  try { sweep(); return ((parse(PRE + key) as { v?: T } | null)?.v ?? null) } catch { return null }
}
/** Null, or a text with nothing in it: there is nothing to keep. */
export function keepDraft(key: string | undefined, v: unknown): void {
  if (!key) return
  try { if (v === null || (typeof v === 'string' && !v.trim())) localStorage.removeItem(PRE + key); else localStorage.setItem(PRE + key, JSON.stringify({ at: new Date().toISOString(), v })) } catch { /* no room: it is only on the screen, as before */ }
}
/** What was half written in a box that has another name now. */
export function moveDraft(from: string, to: string): void { const d = draft(from); if (d === null) return; if (draft(to) === null) keepDraft(to, d); keepDraft(from, null) }
/** The boxes with something half written whose key begins like this: what comes after it. */
export function draftsOf(pre: string): string[] {
  try { sweep(); return Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i) ?? '').filter((k) => k.startsWith(PRE + pre)).map((k) => k.slice((PRE + pre).length)) } catch { return [] }
}
/** The same box is open in another tab, and something was written there: without it, the last one to write would leave the other with nothing. */
export function onDraft(key: string, f: () => void): () => void {
  const hear = (e: StorageEvent): void => { if (e.key === PRE + key) f() }
  addEventListener('storage', hear)
  return () => removeEventListener('storage', hear)
}
