// ─── The versions of a document, in the folder ───────────────────────────────
// Two papers with one name and different words are worse than one: the last one
// goes first, and the ones before it say that they are old.

import { newestOf, olderSaid } from '../../evidence/spots'
import type { Proof } from '../../evidence/types'
import type { PaperIn } from './make'
import type { Tr } from './words'

/** By the id of an older one: it, and the last one of its line. */
export type Later = ReadonlyMap<string, { was: Proof; now: Proof }>
export function laterOf(papers: readonly Proof[]): Later {
  const tied = papers.filter(olderSaid), one = new Map(papers.map((p) => [p.id, p])), out = new Map<string, { was: Proof; now: Proof }>()
  for (const p of tied) { const id = olderSaid(p)!, was = one.get(id), now = was && !out.has(id) ? newestOf(tied, id) : null; if (was && now) out.set(id, { was, now }) }
  // Two that say they are after each other: nobody knows which one is the last, and none of them is old.
  return new Map([...out].filter(([, { now }]) => !out.has(now.id)))
}

/** Each one that is old goes after the last one of its line, the nearest first. */
export function inLines<T extends { p: Proof }>(l: readonly T[], later: Later): T[] {
  const at = new Map(l.map((x) => [x.p.id, x])), out = new Set<T>()
  for (const x of l) {
    const now = later.get(x.p.id)?.now; if (now && at.has(now.id)) continue
    out.add(x)
    for (let w = later.get(olderSaid(x.p) ?? ''); w && w.now.id === x.p.id; w = later.get(olderSaid(w.was) ?? '')) { const y = at.get(w.was.id); if (y) { if (out.has(y)) break; out.add(y) } }
  }
  return [...out, ...l.filter((x) => !out.has(x))]
}

/** What is said of an old one. The name of the last one, only if it did go in. */
export function oldMark(x: PaperIn, all: readonly PaperIn[], later: Later, t: Tr): { text: string; to?: PaperIn } | null {
  const now = later.get(x.x.p.id)?.now; if (!now) return null
  const to = all.find((y) => y.x.p.id === now.id)
  return to ? { text: t('There is a newer version: {{name}}', { name: to.path.slice(to.path.lastIndexOf('/') + 1) }), to } : { text: t('There is a newer version of this document. It is not in this folder.') }
}
