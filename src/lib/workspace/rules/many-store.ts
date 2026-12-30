// ─── What each file answered to each rule, kept on this device ───────────────
// By the print of the file and of the rule: a new version is asked again and the
// others are not. It can always be asked again, so a failure to keep it is not
// told, and the oldest ones go.

import type { Answer } from './many'

const DB = 'ifc-workspace-rule-answers', OS = 'answers', MAX = 4000
interface Row { id: string; at: number; a: Answer }
const idOf = (sha: string, rule: string): string => `${sha}|${rule}`
const db = (): Promise<IDBDatabase | null> => (typeof indexedDB === 'undefined' ? Promise.resolve(null) : new Promise((res) => {
  try {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => { r.result.createObjectStore(OS, { keyPath: 'id' }).createIndex('at', 'at') }
    r.onsuccess = () => res(r.result); r.onerror = r.onblocked = () => res(null)
  } catch { res(null) }
}))
const KNOWN = new Set(['met', 'not', 'none', 'cannot'])

export async function keptAnswers(sha: string, rules: readonly string[]): Promise<Map<string, Answer>> {
  const d = await db(), out = new Map<string, Answer>(); if (!d) return out
  return new Promise((res) => {
    const end = (): void => { d.close(); res(out) }
    try {
      const t = d.transaction(OS), s = t.objectStore(OS)
      for (const k of rules) { const q = s.get(idOf(sha, k)); q.onsuccess = () => { const a = (q.result as Row | undefined)?.a; if (a && KNOWN.has(a.is)) out.set(k, a) } }
      t.oncomplete = t.onerror = t.onabort = end
    } catch { end() }
  })
}
export async function keepAnswers(sha: string, l: ReadonlyMap<string, Answer>): Promise<void> {
  const d = await db(); if (!d) return
  await new Promise<void>((res) => {
    const end = (): void => { d.close(); res() }
    try {
      const t = d.transaction(OS, 'readwrite'), s = t.objectStore(OS), at = Date.now()
      // Only what the file and the rule say. One that was not here today may be tomorrow.
      for (const [k, a] of l) if (a.is !== 'cannot' || ['rule', 'part', 'version'].includes(a.why)) s.put({ id: idOf(sha, k), at, a } satisfies Row)
      const n = s.count(); n.onsuccess = () => { let over = n.result - MAX; if (over > 0) { const c = s.index('at').openCursor(); c.onsuccess = () => { if (c.result && over-- > 0) { c.result.delete(); c.result.continue() } } } }
      t.oncomplete = t.onerror = t.onabort = end
    } catch { end() }
  })
}
