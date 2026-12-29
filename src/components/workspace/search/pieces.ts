// The pieces of the models, by the name that people give them: "muro del baño".
// From what is kept of the newest versions here; no file is opened to look for one.

import { rereadMissing } from '../../../lib/workspace/round/reread'
import { newest } from '../../../lib/workspace/projects/lines'
import type { Delivery, Project } from '../../../lib/workspace/projects/model'
import { noun, shortName } from '../sections/round/review/say'
import { fold } from './fuzzy'
import { reading } from './reading'

/** Of all the models together: with more, the ones of the project that is open and of the newest ones. */
const MOST = 80_000
/** From here on: two letters are in half of the pieces. */
export const LETTERS = 3
export interface Piece { project: Project; delivery: Delivery; el: { g: string; n: string; c: string; storey?: string } }
export interface Found extends Piece { label: string; hint: string; /** Others that are called the same on the same floor: this line speaks of all of them. */ also: string[] }
interface Named extends Piece { label: string; k: string }

let last: { key: string; list: Promise<Named[]> } | null = null
/** Read once while nothing arrives. `open`: the project of the page, whose pieces come first. */
export function piecesOf(projects: readonly Project[], open: string | null): Promise<Named[]> {
  const of = projects.filter((p) => !p.archived).sort((a, b) => Number(b.id === open) - Number(a.id === open) || Number(!!a.example) - Number(!!b.example) || b.updated.localeCompare(a.updated))
  const key = of.flatMap((p) => newest(p).map((d) => d.id)).join()
  if (last?.key === key) return last.list
  const list = (async () => {
    const out: Named[] = [], without: Delivery[] = []
    for (const project of of) for (const delivery of newest(project)) {
      if (out.length >= MOST) return out
      const s = await reading(delivery.id)
      if (!s) without.push(delivery)
      for (const e of s?.elements ?? []) {
        const label = e.name ? shortName(e.name) : ''
        if (label && e.globalId) out.push({ project, delivery, el: { g: e.globalId, n: e.name ?? '', c: e.ifcClass, ...(e.storey ? { storey: e.storey } : {}) }, label, k: fold(`${label} ${e.storey ?? ''}`) })
      }
    }
    // Its file may be here, and then its pieces are on their way: this list is not kept.
    if (without.length) { last = null; void rereadMissing(without).catch(() => undefined) }
    return out
  })()
  last = { key, list }
  // One that could not be read is read again the next time.
  void list.catch(() => { last = null })
  return list
}

/** Every word is in its name or in its storey. The ones that are called alike and are together are one line. */
export function findPieces(list: readonly Named[], query: string, lang: string, most = 6): Found[] {
  const q = fold(query).replace(/\s+/g, ' ').trim(), words = q.split(' '), seen = new Map<string, Found & { rank: number }>()
  if (q.length < LETTERS) return []
  for (const x of list) {
    if (!words.every((w) => x.k.includes(w))) continue
    const same = `${x.delivery.id}|${x.k}`, first = seen.get(same); if (first) { first.also.push(x.el.g); continue }
    if (seen.size > 400) continue
    const at = x.k.indexOf(q), { k: _, ...piece } = x
    seen.set(same, { ...piece, hint: [noun(lang, [x.el.c], 1), x.el.storey, x.project.name].filter(Boolean).join(' · '), also: [], rank: at === 0 ? 0 : at > 0 ? 1 : 2 })
  }
  return [...seen.values()].sort((a, b) => a.rank - b.rank || a.label.length - b.label.length).slice(0, most).map(({ rank: _, ...x }) => x)
}
