// ─── Workspace quick access ───────────────────────────────────────────────────
// Recents, most used and favourites of the paid workspace. Kept in the
// browser only (localStorage, `ifc-ws-quick:*`): nothing goes to a server.
// Pure functions over an injectable Storage so they are testable without a DOM.

export type QuickKind = 'section' | 'project' | 'file' | /** A page as somebody left it, with its filter: `id` is its path. */ 'view'

/** What a quick-access entry points at. `key` is `<kind>:<id>`. */
export interface QuickRef {
  kind: QuickKind
  id: string
  /** Shown as-is (project and file names); sections are labelled from the registry. */
  label: string
  /** For files: the project they belong to, so opening one lands somewhere useful. */
  parent?: string
}

export interface QuickEntry extends QuickRef { key: string; at: number; count: number }

export const QUICK_PREFIX = 'ifc-ws-quick:'
const K_RECENT = `${QUICK_PREFIX}recents`
const K_COUNTS = `${QUICK_PREFIX}counts`
const K_FAVS = `${QUICK_PREFIX}favourites`
/** Fired on window after any change, so every view stays in step. */
export const QUICK_EVENT = 'ifc-ws-quick-change'

export const MAX_RECENTS = 12
const MAX_COUNTS = 60
const MAX_FAVS = 30

export const keyOf = (r: Pick<QuickRef, 'kind' | 'id'>): string => `${r.kind}:${r.id}`

type Store = Pick<Storage, 'getItem' | 'setItem'>

function defaultStore(): Store | null {
  try { return typeof localStorage !== 'undefined' ? localStorage : null } catch { return null }
}

function read<T>(s: Store | null, key: string, fallback: T): T {
  if (!s) return fallback
  try {
    const raw = s.getItem(key)
    if (!raw) return fallback
    const v = JSON.parse(raw)
    return Array.isArray(fallback) ? (Array.isArray(v) ? (v as T) : fallback) : (v && typeof v === 'object' && !Array.isArray(v) ? (v as T) : fallback)
  } catch { return fallback }
}

function write(s: Store | null, key: string, value: unknown): void {
  if (!s) return
  try { s.setItem(key, JSON.stringify(value)) } catch { /* full or blocked: quick access is a nicety */ }
  try { if (typeof dispatchEvent === 'function' && typeof Event === 'function') dispatchEvent(new Event(QUICK_EVENT)) } catch { /* no window */ }
}

const valid = (e: unknown): e is QuickEntry => {
  const x = e as QuickEntry
  return !!x && typeof x.id === 'string' && typeof x.label === 'string' && (x.kind === 'section' || x.kind === 'project' || x.kind === 'file' || x.kind === 'view')
}

/** Notes a visit: moves it to the front of the recents and counts it. */
export function recordVisit(ref: QuickRef, now = Date.now(), s: Store | null = defaultStore()): void {
  const key = keyOf(ref)
  const recents = read<QuickEntry[]>(s, K_RECENT, []).filter(valid).filter((e) => e.key !== key)
  const counts = read<Record<string, QuickEntry>>(s, K_COUNTS, {})
  const prev = counts[key]
  const entry: QuickEntry = { ...ref, key, at: now, count: (valid(prev) ? prev.count : 0) + 1 }
  counts[key] = entry
  // Keep the counts table bounded: drop the least used, oldest first.
  const keys = Object.keys(counts).filter((k) => valid(counts[k]))
  if (keys.length > MAX_COUNTS) {
    keys.sort((a, b) => counts[a].count - counts[b].count || counts[a].at - counts[b].at)
    for (const k of keys.slice(0, keys.length - MAX_COUNTS)) delete counts[k]
  }
  write(s, K_RECENT, [{ ...entry }, ...recents].slice(0, MAX_RECENTS))
  write(s, K_COUNTS, counts)
}

export function recents(limit = MAX_RECENTS, s: Store | null = defaultStore()): QuickEntry[] {
  return read<QuickEntry[]>(s, K_RECENT, []).filter(valid).slice(0, limit)
}

/** Most visited first; ties go to the most recent. Only things opened more than once. */
export function mostUsed(limit = 5, s: Store | null = defaultStore()): QuickEntry[] {
  return Object.values(read<Record<string, QuickEntry>>(s, K_COUNTS, {})).filter(valid)
    .filter((e) => e.count > 1)
    .sort((a, b) => b.count - a.count || b.at - a.at)
    .slice(0, limit)
}

export function favourites(s: Store | null = defaultStore()): QuickEntry[] {
  return read<QuickEntry[]>(s, K_FAVS, []).filter(valid)
}

export function isFavourite(key: string, s: Store | null = defaultStore()): boolean {
  return favourites(s).some((f) => f.key === key)
}

/** Stars or unstars; returns whether it is now a favourite. New stars go last. */
export function toggleFavourite(ref: QuickRef, now = Date.now(), s: Store | null = defaultStore()): boolean {
  const key = keyOf(ref)
  const favs = favourites(s)
  if (favs.some((f) => f.key === key)) { write(s, K_FAVS, favs.filter((f) => f.key !== key)); return false }
  write(s, K_FAVS, [...favs, { ...ref, key, at: now, count: 0 }].slice(-MAX_FAVS))
  return true
}

/** Takes out what does not exist any more, as if it had never been opened. */
export function forgetVisits(keys: readonly string[], s: Store | null = defaultStore()): void {
  const out = new Set(keys), has = (l: readonly { key: string }[]): boolean => l.some((e) => out.has(e.key))
  const rec = read<QuickEntry[]>(s, K_RECENT, []), favs = read<QuickEntry[]>(s, K_FAVS, []), counts = read<Record<string, QuickEntry>>(s, K_COUNTS, {})
  if (has(rec)) write(s, K_RECENT, rec.filter((e) => !out.has(e.key)))
  if (has(favs)) write(s, K_FAVS, favs.filter((e) => !out.has(e.key)))
  if (keys.some((k) => k in counts)) write(s, K_COUNTS, Object.fromEntries(Object.entries(counts).filter(([k]) => !out.has(k))))
}

/** Favourites first (pinned), then the rest without repeating them. */
export function pinFavourites<T extends { key: string }>(items: T[], favKeys: ReadonlySet<string>): T[] {
  return [...items.filter((i) => favKeys.has(i.key)), ...items.filter((i) => !favKeys.has(i.key))]
}
