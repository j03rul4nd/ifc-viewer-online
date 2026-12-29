// Looking for a word inside a paper. The bar is the same for a PDF, a table and
// a text; each one says how many it has, and goes to the one it is asked for.

import { plain } from '../../../lib/workspace/tables/leaf'

export interface Hits { n: number; /** Still looking: how far. */ busy?: [done: number, of: number] }
export interface ViewProps { id: string; name: string; /** What is looked for, already still. */ find: string; /** Which of them is looked at, from 0. */ at: number; onHits: (h: Hits) => void }

/** Every place of `q` in a text, by letters that do not mind accents nor capitals. */
export function placesIn(text: string, q: string): number[] { const t = plain(text), w = plain(q.trim()), out: number[] = []; if (w) for (let i = t.indexOf(w); i >= 0; i = t.indexOf(w, i + w.length)) out.push(i); return out }
/** A text cut in what is a hit and what is not. */
export function cut(text: string, q: string): Array<{ t: string; hit: boolean }> {
  const n = q.trim().length, out: Array<{ t: string; hit: boolean }> = []; let at = 0
  for (const i of placesIn(text, q)) { if (i > at) out.push({ t: text.slice(at, i), hit: false }); out.push({ t: text.slice(i, i + n), hit: true }); at = i + n }
  if (at < text.length) out.push({ t: text.slice(at), hit: false }); return out
}
