// ─── The first page, in the order of each one ───────────────────────────────
// A company says an order, and each person may say another. What nobody moved is
// where it always was. A block put away is not in the page, and it comes back.

import { cell, type Cells, type Changes } from './store'

/** The blocks of Today, in our order. What waits, and what somebody asked, are never put away: it would hide work that is late. */
export const BLOCKS = ['asks', 'waits', 'site', 'graphs', 'way', 'week', 'projects'] as const
export type Block = (typeof BLOCKS)[number]
export const FIXED: ReadonlySet<Block> = new Set(['asks', 'waits'])
export interface Place { id: Block; fold: boolean; away: boolean; from: 'mine' | 'company' | 'ours' }
interface Said { n?: number; fold?: boolean; away?: boolean }

export function arranged(company: Cells, mine: Cells, blocks: readonly Block[] = BLOCKS): Place[] {
  return blocks.map((id, k) => {
    const m = cell<Said>(mine, `today/${id}`), c = cell<Said>(company, `today/${id}`), s = m ?? c
    return { id, n: typeof s?.n === 'number' ? s.n : k, k, fold: !!s?.fold, away: !!s?.away && !FIXED.has(id), from: m ? 'mine' as const : c ? 'company' as const : 'ours' as const }
  }).sort((a, b) => a.n - b.n || a.k - b.k).map(({ n: _n, k: _k, ...p }) => p)
}
/** The whole order at once: two orders are never mixed. */
export const sayOrder = (l: ReadonlyArray<Pick<Place, 'id' | 'fold' | 'away'>>): Changes => Object.fromEntries(l.map((p, n) => [`today/${p.id}`, { n, ...(p.fold ? { fold: true } : {}), ...(p.away ? { away: true } : {}) }]))
/** As the company has it; for a company, as we have it. */
export const asItWas = (): Changes => Object.fromEntries(BLOCKS.map((id) => [`today/${id}`, null]))
export const moved = (l: readonly Place[], id: Block, by: -1 | 1): Place[] => { const i = l.findIndex((p) => p.id === id), j = i + by; if (i < 0 || j < 0 || j >= l.length) return [...l]; const out = [...l]; [out[i], out[j]] = [out[j]!, out[i]!]; return out }
