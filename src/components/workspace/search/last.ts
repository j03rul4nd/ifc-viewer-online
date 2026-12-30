// The last things that were chosen in the search, by their key only: their name
// is the one that they have now, and what was deleted is not offered.

const KEY = 'ifc-ws-search-last', MOST = 12
const KEPT = /^(?:task|issue|person|node|scene|page|document|version|rules|project|file):/
export function lastOnes(): string[] { try { const l: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(l) ? l.filter((k): k is string => typeof k === 'string').slice(0, MOST) : [] } catch { return [] } }
export function keepLast(key: string): void { if (!KEPT.test(key)) return; try { localStorage.setItem(KEY, JSON.stringify([key, ...lastOnes().filter((k) => k !== key)].slice(0, MOST))) } catch { /* no room: only the list of last ones is lost */ } }
