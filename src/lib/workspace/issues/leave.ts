// ─── What leaves in a BCF, file by file ──────────────────────────────────────
// A photo that came in a BCF is also one of ours: it is covered here, and the
// file it came with still had it bare. So each picture is looked for by its
// print among the photos of the project, wherever it is in the file, and goes
// as it may go today: painted if something is covered in it, and never with the
// data of the camera. One that cannot be made so does not go, and is named.

import { coversNow, toGive, type CoversOf } from '../../evidence/covered'
import { copyToGive } from '../../evidence/share'
import { spotsOf } from '../../evidence/spots'
import { evidenceOf, fileOf } from '../../evidence/store'
import type { Proof } from '../../evidence/types'
import type { Kept, Piece, Whole } from '../bcf/kept'
import { insteadIn, insteadOf } from '../bcf/instead'
import type { Row } from '../bcf/store'
import { barePicture, kindOf } from './bare-picture'
import type { Issue } from './model'

export const printOf = async (b: Uint8Array): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b as BufferSource)), (x) => x.toString(16).padStart(2, '0')).join('')
const bytesOf = async (f: Blob): Promise<Uint8Array> => new Uint8Array(await f.arrayBuffer())
const last = (p: string): string => p.slice(p.replace(/\\/g, '/').lastIndexOf('/') + 1)
const asJpg = (p: string): string => (/\.jpe?g$/i.test(p) ? p : `${p.replace(/\.[a-z0-9]{1,5}$/i, '')}.jpg`)

export interface Out { b: Uint8Array; print: string; /** It is a JPEG, whatever its name says. */ jpg: boolean }
export interface Leaver {
  /** The one of ours that these bytes are, or are a copy of. */
  ours(print: string): Proof | undefined
  /** Null: it does not go. */
  out(b: Uint8Array): Promise<Out | null>
  /** One that is attached here. */
  attached(p: Proof): Promise<Out | null>
  /** The names of what did not go. */
  missing: string[]
}

export async function leaver(issues: ReadonlyArray<Pick<Issue, 'guid' | 'projectId'>>, rows: ReadonlyMap<string, Row> = new Map()): Promise<Leaver> {
  const ids = new Set(issues.map((i) => i.guid)), ours = new Map<string, Proof>(), covers = new Map<string, CoversOf | null>(), done = new Map<string, Promise<Out | null>>(); let blind = false
  for (const id of new Set(issues.flatMap((i) => i.projectId ?? []))) {
    const e = await evidenceOf(id), its = await coversNow(id).catch(() => null), all = [...e.papers, ...e.proofs]; blind ||= !e.ok; covers.set(id, its)
    // The copy we gave before something was covered may come back: it is that photo too.
    for (const p of all) if (p.kind === 'photo' && (!its || its.get(p.id)?.length || spotsOf(p).some((s) => s.to === 'issue' && ids.has(s.id)))) for (const k of ['work', 'thumb'] as const) { const f = await fileOf(p.id, k); if (f) ours.set(await printOf(await bytesOf(f)), p) }
    const by = new Map(all.map((p) => [p.id, p])); for (const p of all) ours.set(p.id, p)
    for (const i of issues) for (const [print, of] of Object.entries(rows.get(i.guid)?.copies ?? {})) { const p = by.get(of); if (p) ours.set(print, p) }
  }
  const made = async (b: Uint8Array, jpg: boolean): Promise<Out | null> => { const x = await barePicture(b); return x && { b: x.b, print: await printOf(x.b), jpg: jpg || !!x.jpg } }
  /** `b`: it as it is, when it is at hand. */
  const one = async (p: Proof | undefined, b: Uint8Array | null, id = p?.id ?? ''): Promise<Out | null> => {
    // Not knowing what was covered is not the same as nothing covered.
    if (p && !covers.get(p.projectId) && (p.kind === 'photo' || (b && kindOf(b)))) return null
    // What was said of a photo stays after it is taken off: it may still be in what came.
    const all = [...covers.values()].find((c) => c?.get(id)?.length)
    if (all) { const f = await toGive(id, all) ?? (b && await copyToGive(new Blob([b as BlobPart]), all.get(id)!, [], 1600)); return f && made(await bytesOf(f), true) }
    const its = b && await made(b, false); if (its || p?.kind !== 'photo') return its
    const f = await toGive(p.id, new Map()); return f && made(await bytesOf(f), true)
  }
  const once = (key: string, f: () => Promise<Out | null>): Promise<Out | null> => { const had = done.get(key); if (had) return had; const x = f().catch(() => null); done.set(key, x); return x }
  return {
    ours: (print) => ours.get(print), missing: [],
    out: async (b) => { const print = await printOf(b); if (!kindOf(b)) return { b, print, jpg: false }; return blind ? null : once(print, () => { const p = ours.get(print); return one(p, b, p?.id ?? print) }) },
    attached: (p) => once(`of ${p.id}`, async () => {
      // A photo goes as its copy, smaller; a paper, as it is.
      const f = p.kind === 'photo' ? await fileOf(p.id, 'work') ?? await fileOf(p.id, 'thumb') ?? await fileOf(p.id, 'original') : await fileOf(p.id, 'original'); if (!f) return null
      const x = await one(p, await bytesOf(f)); return x && { ...x, jpg: x.jpg || p.kind === 'photo' }
    }),
  }
}

/** What came, with each picture as it may go. The same when there is nothing to change. */
export async function asTheyGo(l: Leaver, kept: ReadonlyMap<string, Kept>, wholes: readonly Whole[]): Promise<{ kept: Map<string, Kept>; wholes: Whole[] }> {
  const by = new Map<Piece, Piece | null>(), look = async (files: readonly Piece[], nameOf: (f: Piece) => string): Promise<void> => {
    const names = new Set(files.map((f) => f.p.toLowerCase()))
    for (const f of files) {
      if (!kindOf(f.b)) continue
      const x = await l.out(f.b); if (!x) { by.set(f, null); if (!l.missing.includes(nameOf(f))) l.missing.push(nameOf(f)); continue }
      if (x.b === f.b) continue
      let p = x.jpg && !/^documents\//i.test(f.p) ? asJpg(f.p) : f.p; if (p !== f.p && names.has(p.toLowerCase())) { const cut = p.lastIndexOf('/') + 1; p = `${p.slice(0, cut)}${x.print.slice(0, 8)}-${p.slice(cut)}` }
      names.add(p.toLowerCase()); by.set(f, { p, b: x.b })
    }
  }
  const { docsOf } = await import('../bcf/convert'), docs = new Map(wholes.map((w) => [w.id, docsOf(w)])), code = (f: Piece): string => f.p.slice(10)
  for (const w of wholes) await look(w.files, (f) => (/^documents\//i.test(f.p) ? docs.get(w.id)!.get(code(f))?.name ?? last(f.p) : last(f.p)))
  for (const k of kept.values()) await look(k.files, (f) => last(f.p))
  if (!by.size) return { kept: new Map(kept), wholes: [...wholes] }
  const out = new Map<string, Whole>(), gone = new Map<string, Set<string>>()
  for (const w of wholes) {
    const its = [...docs.get(w.id)!], f = (id: string): Piece | undefined => w.files.find((x) => x.p.toLowerCase() === `documents/${id.toLowerCase()}`), jpg = new Map<string, string>()
    for (const [id, d] of its) { const x = f(id), to = x && by.get(x); if (to && !/\.jpe?g$/i.test(d.name) && kindOf(to.b) === 'jpeg') jpg.set(id, asJpg(d.name)) }
    gone.set(w.id, new Set(its.flatMap(([id]) => { const x = f(id); return x && by.get(x) === null ? [id] : [] }))); out.set(w.id, insteadOf(w, by, jpg))
  }
  return { kept: new Map([...kept].map(([g, k]) => [g, insteadIn(k, by, wholes.find((w) => w.id === k.whole)?.files, gone.get(k.whole ?? ''))])), wholes: [...out.values()] }
}
