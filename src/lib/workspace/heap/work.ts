// ─── Each thing of a heap to its place ───────────────────────────────────────
// The photos go with the photos of the site, and the rest is kept as documents of
// the project, by the ways that there are for one alone (lib/evidence). The models
// are only told: whoever makes versions takes them (attach/heap/run). One after
// another, so the page draws meanwhile, and it can be stopped between any two.

import { MOST_BYTES as MOST_FOR_ONE } from '../../evidence/attach'
import { keepDocument } from '../../evidence/paper'
import { dropProofs, evidenceOf, isBare } from '../../evidence/store'
import { takePhotos } from '../../evidence/take'
import type { IdsWrong } from '../../ids/ids-open'
import { printOf, sameOf, thingsOf, type Closed, type Gathered, type Thing } from './gather'
import { sortOf, type Kind } from './sort'
import { Damaged } from './zip'

export type Place = 'version' | 'photo' | 'document' | 'none'
/** `empty`: there is nothing in it. `unread`: the system did not let us. */
export type Why = 'empty' | 'big' | 'damaged' | 'no-room' | 'unread'
/** `fresh`: it was not here before, so undoing takes it away. */
export interface Put { id: string; fresh: boolean }
export interface Row {
  id: number; name: string; path: string; kind: Kind; place: Place
  thing: Thing | null
  type?: string
  put?: Put
  /** It is nowhere, and why. */
  no?: Why
  /** It is another one of the heap again: the name of that one. */
  of?: string
  /** It was stopped before its turn. */
  left?: true
  /** A file of rules that cannot be used: it is kept, and what is wrong with it is said. */
  wrong?: IdsWrong
  closed?: Closed
  /** Somebody took it out in "Put right". */
  out?: true
  /** Its line in the queue of versions, while it is there. */
  line?: number
  /** What became of it as a model. `said`: why there is no version, in the words of the queue. */
  version?: { projectId: string; deliveryId: string; /** It was here already, or it completed one that had lost its file. */ had?: true; /** The issues that it opened by itself. */ issues?: string[] } | { said: string }
}
export interface At { step: 'look' | 'keep'; done: number; of: number }
export interface Worker { projectId: string; by: string; lang?: string; signal: AbortSignal; tell: (rows: readonly Row[], at: At) => void }

const said = (e: unknown): Why => (e instanceof Damaged ? 'damaged' : 'unread')
const typed = (f: File, name: string, type?: string): File => (type && (f.type !== type || f.name !== name) ? new File([f], name, { type, lastModified: f.lastModified }) : f)

export async function keepPaper(projectId: string, r: Pick<Row, 'thing' | 'type' | 'name' | 'path'>, by: string, had: ReadonlySet<string>): Promise<Put | Why> {
  const t = r.thing!; if (!t.size) return 'empty'; if (t.size > MOST_FOR_ONE) return 'big'
  let f: File; try { f = typed(await t.open(), r.name, r.type) } catch (e) { return said(e) }
  try { const id = await keepDocument(projectId, f, by, r.path.slice(0, Math.max(0, r.path.lastIndexOf('/')))); return id ? { id, fresh: !had.has(id) } : 'no-room' } catch { return 'unread' }
}

/** So many at a time: each batch is in memory while its small copies are made. */
export const PHOTOS_AT_ONCE = 24
/** Null: stopped before it was whole, and nothing of it is here. */
export async function keepPhotos(projectId: string, rows: ReadonlyArray<Pick<Row, 'thing' | 'type' | 'name'>>, by: string, had: ReadonlySet<string>, o: { signal?: AbortSignal; tell?: (done: number) => void } = {}): Promise<Array<Put | Why | null>> {
  const got = await Promise.all(rows.map(async (r): Promise<{ f: File; id: string } | Why> => { try { const f = typed(await r.thing!.open(o.signal), r.name, r.type); return { f, id: await printOf(f) } } catch (e) { return said(e) } }))
  const files = got.flatMap((x) => (typeof x === 'string' ? [] : [x.f])); if (o.signal?.aborted) return got.map(() => null)
  const t = await takePhotos(projectId, files, by, (x) => o.tell?.(Math.min(files.length, x.pictures + x.had + x.lost.length)), o.signal)
  const e = await evidenceOf(projectId), here = new Map([...e.proofs, ...e.papers].map((p) => [p.id, p]))
  // Without its picture and without its original it is only its data: that is not a photo that is kept.
  const bare = got.flatMap((x) => (typeof x !== 'string' && !had.has(x.id) && here.has(x.id) && isBare(here.get(x.id)!) ? [x.id] : []))
  if (bare.length) await dropProofs(projectId, bare)
  return got.map((x) => (typeof x === 'string' ? x : bare.includes(x.id) ? 'no-room' : here.has(x.id) ? { id: x.id, fresh: !had.has(x.id) } : o.signal?.aborted ? null : t.unsaved ? 'no-room' : 'damaged'))
}

const placeOf = (k: Kind): Place => (k === 'model' ? 'version' : k === 'photo' ? 'photo' : 'document')

/** All but the models. `rows` is told as it goes, always the same list with its things changed. */
export async function sortHeap(g: Gathered, o: Worker): Promise<{ rows: Row[]; junk: number }> {
  const { projectId, by, signal } = o, { things, junk } = await thingsOf(g.files, { lang: o.lang, signal })
  let id = 0
  const rows: Row[] = [...things.map((thing): Row => ({ id: ++id, name: thing.name, path: thing.path, kind: 'unknown', place: 'none', thing, ...(thing.closed ? { closed: thing.closed } : {}) })), ...g.unread.map((name): Row => ({ id: ++id, name, path: name, kind: 'unknown', place: 'none', thing: null, no: 'unread' }))]
  const of = rows.length, each = Math.max(1, Math.ceil(of / 30)); let told = 0, when = 0
  const tell = (step: At['step'], done: number): void => { if (done && done < of && done - told < each && done >= told && performance.now() - when < 250) return; told = done; when = performance.now(); o.tell(rows, { step, done, of }) }
  const change = (r: Row, p: Partial<Row>): void => { Object.assign(r, p) }

  // 1. What each one is, and which ones are the same one again.
  tell('look', 0)
  const same = await sameOf(things, { most: MOST_FOR_ONE, signal }), byThing = new Map(rows.map((r) => [r.thing, r]))
  let n = 0
  for (const r of rows) {
    if (signal.aborted) break
    tell('look', n++)
    if (r.no) continue
    const first = same.get(r.thing!); if (first) { change(r, { of: byThing.get(first)!.name }); continue }
    if (!r.thing!.size) { change(r, { no: 'empty' }); continue }
    try { const s = await sortOf(r.thing!); change(r, { ...s, place: placeOf(s.kind) }) } catch (e) { change(r, { no: said(e) }) }
  }
  // 2. The documents, that take an instant, and then the photos, that take their time.
  const was = await evidenceOf(projectId), had = new Set([...was.proofs, ...was.papers].map((p) => p.id)), to = (p: Place): Row[] => rows.filter((r) => r.place === p && !r.no && !r.of)
  const photos = to('photo'); n = of - to('document').length - photos.length
  tell('keep', n)
  for (const r of to('document')) {
    if (signal.aborted) break
    const x = await keepPaper(projectId, r, by, had); change(r, typeof x === 'string' ? { no: x } : { put: x }); tell('keep', ++n)
  }
  for (let i = 0; i < photos.length && !signal.aborted; i += PHOTOS_AT_ONCE) {
    const some = photos.slice(i, i + PHOTOS_AT_ONCE), from = n
    const x = await keepPhotos(projectId, some, by, had, { signal, tell: (k) => { if (k) tell('keep', from + Math.min(k, some.length - 1)) } })
    some.forEach((r, k) => { const y = x[k]; if (y) change(r, typeof y === 'string' ? { no: y } : { put: y }) }); n = from + some.length; tell('keep', n)
  }
  if (signal.aborted) for (const r of rows) if (!r.no && !r.of && !r.put) change(r, { left: true })
  return { rows, junk: junk + g.junk }
}
