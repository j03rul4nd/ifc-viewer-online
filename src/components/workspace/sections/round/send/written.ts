// What somebody wrote in a message or in a reply and has not gone anywhere yet.
// Kept in this browser until it is used or put back: a reload, another page or a
// browser that dies does not take it.

const KEY = 'ifc-ws-round-written', MOST = 40
export interface Written { text: string; /** What the app had written when somebody changed it. */ base?: string; /** It was copied or opened in the mail. */ used?: true }
type All = Record<string, Written>

let mem: All | null = null
if (typeof addEventListener === 'function') addEventListener('storage', (e) => { if ((e as StorageEvent).key === KEY) mem = null })
function read(): All {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}') as unknown
    return v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v as All).filter(([, x]) => typeof x?.text === 'string')) : {}
  } catch { return {} }
}
export function writtenOf(key: string): Written | null { const all = mem ??= read(); return Object.prototype.hasOwnProperty.call(all, key) ? all[key] : null }
/** Null takes it out. */
export function keepWritten(key: string, x: Written | null): void {
  const rest = Object.entries(read()).filter(([k]) => k !== key)
  mem = Object.fromEntries([...rest, ...(x ? [[key, x] as const] : [])].slice(-MOST))
  try { localStorage.setItem(KEY, JSON.stringify(mem)) } catch { /* no room: it stays until the page closes */ }
}
