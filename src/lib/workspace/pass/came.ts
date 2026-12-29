// When what is kept in a project was passed to this person: the project only
// knows when it was kept, and two papers of the same name may be kept the other
// way round. It is of this browser, and only tells the two apart.

const KEY = 'ifc:workspace-came:v1', MOST = 300
export interface Came { at: string; from: string; /** What was passed. */ id?: string; /** When it was taken back: this copy stays. */ back?: string }
const read = (): Record<string, Came> => { try { const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}'); return v && typeof v === 'object' ? v as Record<string, Came> : {} } catch { return {} } }
export const cameOf = (hash: string): Came | null => { const c = read()[hash]; return c && typeof c.at === 'string' && typeof c.from === 'string' ? c : null }
const subs = new Set<() => void>()
export const onCame = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f) } }
export function noteCame(hashes: readonly string[], c: Came): void {
  const all = Object.entries(read()).filter(([h]) => !hashes.includes(h)).concat(hashes.map((h) => [h, c]))
  try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(all.slice(-MOST)))) } catch { /* It only tells two papers apart. */ }
  subs.forEach((f) => f())
}
/** Of the copies of what was passed with that id. */
export function backOf(id: string, back: string): void { for (const [h, c] of Object.entries(read())) if (c.id === id && !c.back) noteCame([h], { ...c, back }) }
export const copyBack = (hashes: readonly string[], c: Came): void => noteCame(hashes, c)
