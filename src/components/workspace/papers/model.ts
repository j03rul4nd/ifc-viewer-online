// The papers of a project with everything that is known of them: their record,
// what somebody said of each one, what they say, and what they are on.

import { useMemo, useRef } from 'react'
import { useEvidence, useMap } from '../../../lib/evidence/store'
import { usePlaces } from '../../../lib/evidence/rows'
import { newestOf } from '../../../lib/evidence/spots'
import type { Proof } from '../../../lib/evidence/types'
import { useIssues } from '../../../lib/workspace/issues/store'
import { shapeOf } from '../../../lib/workspace/papers/face'
import { useFaces } from '../../../lib/workspace/papers/faces'
import type { KeptFace } from '../../../lib/workspace/papers/faces-store'
import { dataOf, tradeIn, type Item } from '../../../lib/workspace/papers/items'
import { readOrder, type Mine, type Order } from '../../../lib/workspace/papers/order'
import { loadPerson } from '../../../lib/workspace/projects/gate'
import type { Project } from '../../../lib/workspace/projects/model'
import { useF } from '../attach/strings'
import { wheresOf, type Where } from '../attach/where'
import { wsLocale } from '../i18n'

/** Everything that is known of a paper, for its page and for the search of the workspace. */
export function itemOf(p: Proof, mine: Mine, k: KeptFace | null, places: string[], star: boolean, old: boolean): Item {
  const name = mine.name || p.name, shape = shapeOf(p.name)
  return { id: p.id, name, file: p.name, ...(p.from ? { from: p.from } : {}), added: p.addedAt, by: p.by, bytes: p.bytes, shape, data: dataOf(mine.note, k?.note ?? null), folder: mine.folder, labels: mine.labels, pin: mine.pin, tint: mine.tint, sign: mine.sign, star, places, old, trade: tradeIn(name), ...(k?.note?.is === 'scan' || shape === 'picture' ? { mute: true as const } : {}) }
}

export interface Paper { p: Proof; i: Item; k: KeptFace | null; at: Where[]; newest: Proof | null; /** How many older ones are under it. */ under: number }
export interface Model { list: Paper[]; by: ReadonlyMap<string, Paper>; proofs: readonly Proof[]; papers: readonly Proof[]; order: Order; /** Faces that are still being made. */ left: number; full: boolean; ok: boolean; /** Rows of a newer version of the app. */ unread: number }
const NONE: readonly Proof[] = []

export function useModel(project: Project): Model | null {
  const f = useF(), lang = wsLocale(), all = useEvidence(project.id), map = useMap(project.id), places = usePlaces(project.id), issues = useIssues(), me = loadPerson()
  const papers = all === 'loading' ? NONE : all.papers, faces = useFaces(papers), order = useMemo(() => (places === 'loading' ? null : readOrder(places.rows, me)), [places, me])
  // What a paper is on does not change when a face comes: it is worked out apart.
  const at = useMemo(() => { if (map === 'loading') return null; const known = { project, issues: issues ?? [], map, f, lang }; const last = new Map(papers.map((p) => [p.id, newestOf(papers, p.id)])), under = new Map<string, number>(); for (const n of last.values()) if (n) under.set(n.id, (under.get(n.id) ?? 0) + 1); return new Map(papers.map((p) => [p.id, { at: wheresOf(p, known), newest: last.get(p.id) ?? null, under: under.get(p.id) ?? 0 }])) }, [papers, map, issues, project, f, lang])
  // One that has not changed is the same one: a face that comes draws its card, and not the other hundred.
  const had = useRef(new Map<string, { of: readonly unknown[]; x: Paper }>())
  return useMemo(() => {
    if (all === 'loading' || !order || !at || places === 'loading') return null
    const list = papers.map((p): Paper => {
      const mine = order.of(p.id), k = faces.of(p), w = at.get(p.id)!, star = order.stars.has(p.id), of = [p, k, w, star, JSON.stringify(mine)], was = had.current.get(p.id)
      if (was && of.every((v, n) => v === was.of[n])) return was.x
      const x: Paper = { p, k, ...w, i: itemOf(p, mine, k, w.at.map((x) => x.text), star, !!w.newest) }; had.current.set(p.id, { of, x }); return x
    })
    return { list, by: new Map(list.map((x) => [x.p.id, x])), proofs: all.proofs, papers, order, left: faces.left, full: faces.full, ok: all.ok && places.ok, unread: places.unread }
  }, [all, papers, order, at, places, faces])
}
