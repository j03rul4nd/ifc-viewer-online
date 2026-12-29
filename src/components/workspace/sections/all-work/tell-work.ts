// An issue was deleted in its own page, that ends in Work: the list says it when it opens, with the way back.

export interface Told { name: string; undo: () => Promise<boolean> }
let last: Told | null = null
const subs = new Set<() => void>()
export function tellWork(name: string, undo: () => Promise<boolean>): void { last = { name, undo }; for (const f of [...subs]) f() }
export const takeTold = (): Told | null => { const t = last; last = null; return t }
export const onTold = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f) } }
