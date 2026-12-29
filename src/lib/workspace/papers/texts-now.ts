// ─── The words of the papers that a search asks for ──────────────────────────
// The ones that are kept, in one reading; the ones that are not are read one after
// another, when no face is being made. Two tabs do not read the same one twice.

import { useEffect, useMemo, useSyncExternalStore } from 'react'
import { fileOf } from '../../evidence/store'
import { apart, making, type Asked } from './faces'
import { faceKey, keepText, textsKept } from './faces-store'
import { ready, type Texts } from './seek'
import { makeText, TEXT_LOOK, type Text } from './texts'

export interface Read { /** Null: there are no words in it. */ texts: Texts | null; none?: Text['none'] | 'gone' }
const known = new Map<string, Read>(), subs = new Set<() => void>(), waiting = new Map<string, Asked>()
let turn = 0, going = false, told = false
const tell = (): void => { if (told) return; told = true; setTimeout(() => { told = false; turn++; subs.forEach((f) => f()) }, waiting.size > 4 ? 500 : 30) }
/** Letters held at once, of all the papers: more than this, and the next long one is not looked in, and it is said. */
const MOST = 40_000_000
let held = 0, since = 0
/** A little of it and a rest: three hundred pages at once would leave the page still. */
const breathe = async (): Promise<void> => { if (performance.now() - since > 12) { await new Promise((r) => setTimeout(r)); since = performance.now() } }
async function readyText(t: Text): Promise<Read> {
  if (t.none) return { texts: null, none: t.none }
  const size = t.pages.reduce((n, p) => n + p.length, 0); if (held + size > MOST) return { texts: null, none: 'big' }
  held += size; const pages: Texts['pages'] = []; since = performance.now()
  // A sheet of a table can be very long: by pieces, and the pieces go on being of its sheet.
  for (const p of t.pages) { pages.push(p.length > 60_000 ? await inPieces(p, !!t.names) : ready(p, !!t.names)); await breathe() }
  return { texts: { pages, ...(t.names ? { names: t.names } : {}), of: t.of, cut: !!t.cut } }
}
async function inPieces(p: string, cells: boolean): Promise<Texts['pages'][number]> {
  const out = { text: '', low: '', nums: '', codes: '' }
  for (let i = 0; i < p.length;) { let end = Math.min(p.length, i + 40_000); if (end < p.length) { const n = p.lastIndexOf('\n', end); if (n > i) end = n + 1 } const r = ready(p.slice(i, end), cells); out.text += r.text; out.low += r.low; out.nums += r.nums; out.codes += r.codes; i = end; await breathe() }
  return out
}

async function one(a: Asked): Promise<void> {
  const k = faceKey(a.id, a.name), had = (await textsKept([a])).get(k); if (had) { known.set(k, await readyText(had)); return }
  const blob = await fileOf(a.id, 'original') ?? await fileOf(a.id, 'work'); if (!blob) { known.set(k, { texts: null, none: 'gone' }); return }
  let t = await apart(blob, a.name, true); if (t === 'no') t = await makeText(blob, a.name)
  const got: Text = t === 'slow' || !t ? { look: TEXT_LOOK, pages: [], of: 0, none: t === 'slow' ? 'slow' : 'broken' } : t
  known.set(k, await readyText(got)); if (got.none !== 'net') await keepText(a.id, a.name, got)
}
async function run(): Promise<void> {
  if (going) return
  going = true
  const all = async (): Promise<void> => {
    while (waiting.size) {
      if (making()) { await new Promise((r) => setTimeout(r, 200)); continue }
      const [k, a] = waiting.entries().next().value!; try { if (!known.has(k)) await one(a) } catch { known.set(k, { texts: null, none: 'broken' }) } waiting.delete(k); tell()
    }
  }
  try { if (typeof navigator !== 'undefined' && navigator.locks) await navigator.locks.request('ifc-paper-texts', all); else await all() } finally { going = false; tell() }
}
async function ask(l: readonly Asked[]): Promise<void> {
  // One whose file was not here may have come.
  for (const a of l) { const k = faceKey(a.id, a.name); if (known.get(k)?.none === 'gone') known.delete(k) }
  const want = l.filter((a) => !known.has(faceKey(a.id, a.name))); if (!want.length) return
  for (const [k, t] of await textsKept(want)) known.set(k, await readyText(t))
  for (const a of want) { const k = faceKey(a.id, a.name); if (!known.has(k)) waiting.set(k, a) }
  tell(); if (waiting.size) void run()
}
export interface TextsNow { of: (a: Asked) => Read | null; /** Still to be read. */ left: number }
const now = (list: readonly Asked[]): TextsNow => ({ of: (a) => known.get(faceKey(a.id, a.name)) ?? null, left: list.filter((a) => !known.has(faceKey(a.id, a.name))).length })
/** `on`: from the moment somebody opens the page of the papers, so that they are read when they are looked for. */
export function useTexts(list: readonly Asked[], on = true): TextsNow {
  const n = useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, () => turn, () => 0), key = useMemo(() => list.map((a) => faceKey(a.id, a.name)).join(), [list])
  useEffect(() => { if (on) void ask(list) // eslint-disable-next-line react-hooks/exhaustive-deps -- by what is asked, not by which list it came in
  }, [key, on])
  return useMemo(() => now(list), [list, n]) // eslint-disable-line react-hooks/exhaustive-deps -- `n` is that there are more
}
/** For the search of the workspace: the ones that are kept now, and the rest are begun. `again` is told when there are more. */
export async function textsNow(list: readonly Asked[]): Promise<TextsNow> { await ask(list); return now(list) }
export function onTexts(f: () => void): () => void { subs.add(f); return () => { subs.delete(f) } }
export const forgetTexts = (): void => { known.clear(); waiting.clear(); held = 0 }
