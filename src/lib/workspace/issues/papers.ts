// The files attached to an issue, when its BCF goes out and when one comes in.
// A photo goes as a copy without its place and with what is covered painted. A
// file that somebody took off here does not go out again, and does not come back.

import { strToU8 } from 'fflate'
import { attachFiles, joinVersions, undoBrought, type Brought } from '../../evidence/attach'
import { attachedTo } from '../../evidence/spots'
import { evidenceOf, fileOf, type Evidence } from '../../evidence/store'
import { linksOf } from '../../evidence/facts'
import type { Proof } from '../../evidence/types'
import { insteadIn } from '../bcf/instead'
import { namedIn, onlyNamed } from '../bcf/named'
import { codeOf, withoutPapers, paperKey, papersIn, type Paper } from '../bcf/papers'
import { viewsIn, type Kept, type Piece, type Whole } from '../bcf/kept'
import { askKey, type Came } from '../bcf/bring'
import { rowsOf, sayPapers, type Row } from '../bcf/store'
import { asTheyGo, leaver, printOf } from './leave'
import type { Issue } from './model'
import { storedIssues } from './store'

/** More than this in one BCF and it is not proposed: a mail does not take it, and it is all made in memory. */
export const EASY_BYTES = 100 * 1024 * 1024

/** They may have inside the place where they were made, and nothing takes it out here. */
const WHOLE = /\.(mp4|mov|m4v|avi|mkv|webm|insv|360|3gp|srt|gpx|kml|kmz|las|laz|e57)$/i
const goes = (p: Proof): boolean => p.kind === 'photo' || (p.kind === 'document' && p.kept.original)
async function attachedOf(issues: readonly Issue[]): Promise<{ of: Map<string, Proof[]>; read: boolean }> {
  const all = new Map<string, Evidence>(); for (const id of new Set(issues.flatMap((i) => i.projectId ?? []))) all.set(id, await evidenceOf(id))
  return { of: new Map(issues.map((i) => { const e = i.projectId ? all.get(i.projectId) : undefined; return [i.guid, e ? attachedTo([...e.papers, ...e.proofs], 'issue', i.guid) : []] })), read: [...all.values()].every((e) => e.ok) }
}

export interface With { files: number; bytes: number; photos: number; /** With a page or a point marked in them: a BCF has no place for that. */ marked: string[]; /** Videos, scans and files that are not in this browser: they stay. */ stay: string[]; /** Go whole, as they are: they can say where they were recorded. */ whole: string[] }
/** What would go with them, before anything is made. The size of a photo is that of the copy that goes. */
export async function papersWith(issues: readonly Issue[]): Promise<With> {
  const [{ of }, got] = await Promise.all([attachedOf(issues), rowsOf(issues.map((i) => i.guid)).catch(() => null)]), l = [...new Map([...of.values()].flat().map((p) => [p.id, p])).values()], docs = l.filter((p) => p.kind === 'document' && goes(p)), photos = l.filter((p) => p.kind === 'photo'), copies = await Promise.all(photos.map(async (p) => ((await fileOf(p.id, 'work')) ?? (await fileOf(p.id, 'thumb')))?.size ?? 0))
  // The ones that came inside an issue and are not attached here as well.
  const inside = new Map<string, number>(), had = new Set([...l.map((p) => p.id), ...[...(got?.rows.values() ?? [])].flatMap((r) => Object.entries(r.copies ?? {}).flatMap(([copy, id]) => (l.some((p) => p.id === id) ? [copy] : [])))])
  for (const r of got?.rows.values() ?? []) if (r.kept) for (const x of papersIn(r.kept, got!.wholes.find((w) => w.id === r.kept!.whole))) { const print = await printOf(x.b); if (!had.has(print) && !r.papers?.includes(print)) inside.set(print, x.b.length) }
  return { files: docs.length + inside.size, bytes: docs.reduce((n, p) => n + p.bytes, 0) + [...inside.values()].reduce((n, b) => n + b, 0) + copies.reduce((n, b) => n + b, 0), photos: photos.length, marked: [...issues.reduce((s, i) => { for (const p of of.get(i.guid) ?? []) if (goes(p) && linksOf(p).some((x) => x.value.to === 'issue' && x.value.id === i.guid && (x.value.at?.page || x.value.at?.x !== undefined))) s.add(p.name); return s }, new Set<string>())], stay: l.filter((p) => !goes(p)).map((p) => p.name), whole: docs.filter((p) => WHOLE.test(p.name)).map((p) => p.name) }
}

/** One that was deleted may still be in the folder with no line that names it, or stuck in the space of a view. The picture of a view is of the issue, and it is seen there. */
async function withoutHidden(k: Kept, gone: (print: string) => boolean): Promise<Kept> {
  const shown = new Set(viewsIn(k.markup, k.v).map((w) => w.picture.toLowerCase())), off = new Map<Piece, null>()
  for (const f of k.files) if (!/\.bcfv$/i.test(f.p) && !shown.has(f.p.toLowerCase()) && gone(await printOf(f.b))) off.set(f, null)
  return off.size ? insteadIn(k, off) : k
}

/** What is kept of each BCF, for a copy that goes somewhere else: without the documents that somebody took off here. When what is attached cannot be read nothing is taken out, and the copy says that its files are missing. */
export async function withoutDeleted(issues: readonly Issue[], rows: ReadonlyMap<string, Row>, wholes: readonly Whole[]): Promise<Map<string, Row>> {
  const out = new Map(rows), its = issues.filter((i) => rows.get(i.guid)?.kept && rows.get(i.guid)!.papers?.length); if (!its.length) return out
  const { of, read } = await attachedOf(its); if (!read) return out
  for (const i of its) {
    const row = rows.get(i.guid)!, k = row.kept!, knew = new Set(row.papers), here = new Set((of.get(i.guid) ?? []).map((p) => p.id)), gone = (print: string): boolean => { const id = row.copies?.[print] ?? print; return (knew.has(print) || knew.has(id)) && !here.has(id) }, off: ReturnType<typeof papersIn> = []
    for (const x of papersIn(k, wholes.find((w) => w.id === k.whole))) if (gone(await printOf(x.b))) off.push(x)
    const kept = await withoutHidden(withoutPapers(k, off), gone); if (kept !== k) out.set(i.guid, { ...row, kept })
  }
  return out
}

export interface Given {
  papers: Map<string, Paper[]>
  /** As they came, with each picture as it may go and without what was taken off here. */
  kept: Map<string, Kept>; wholes: Whole[]
  /** Names of the ones that could not go. */
  missing: string[]
  /** By issue: the prints of what goes, and of which photo each copy is. */
  sent: Map<string, string[]>; copies: Map<string, Record<string, string>>
}
const extOf = (n: string, jpg: boolean): string => (jpg && !/\.jpe?g$/i.test(n) ? `${n.replace(/\.[a-z0-9]{1,5}$/i, '')}.jpg` : n)
export async function papersToGive(issues: readonly Issue[], rows: ReadonlyMap<string, Row>, wholes: readonly Whole[], take: boolean | undefined): Promise<Given> {
  const l = await leaver(issues, rows), out: Given = { papers: new Map(), kept: new Map(), wholes: [], missing: l.missing, sent: new Map(), copies: new Map() }, { of, read } = await attachedOf(issues), whole = new Map(wholes.map((w) => [w.id, w]))
  for (const i of issues) {
    const its = of.get(i.guid) ?? [], row = rows.get(i.guid), knew = new Set(row?.papers), here = new Set(its.map((p) => p.id)), inside = new Set<string>(), sent: string[] = [], copies: Record<string, string> = {}
    const says = (p: Proof, print: string): void => { sent.push(print); if (print !== p.id) copies[print] = p.id }
    if (row?.kept) {
      const off: ReturnType<typeof papersIn> = []
      for (const x of papersIn(row.kept, whole.get(row.kept.whole ?? ''))) {
        const print = await printOf(x.b), p = l.ours(print), id = p?.id ?? row.copies?.[print] ?? print, known = knew.has(print) || knew.has(id)
        // One that was attached here and is not any more was taken off. When what is attached cannot be read nobody knows it, and then it does not go either, and is named.
        if (take !== false && known && !read) { off.push(x); if (!l.missing.includes(x.name)) l.missing.push(x.name); continue }
        // Files of before had our copy beside the one that came: once is enough. Said that no file goes: the ones that came in it are files too.
        if (take === false || (known && !here.has(id)) || (read && inside.has(id) && x.guid === codeOf(print, i.guid))) { off.push(x); continue }
        inside.add(id); const goes = p && here.has(id) && await l.out(x.b); if (p && goes) says(p, goes.print)
      }
      out.kept.set(i.guid, await withoutHidden(withoutPapers(row.kept, off), (print) => { const id = l.ours(print)?.id ?? row.copies?.[print] ?? print; return (knew.has(print) || knew.has(id)) && !here.has(id) }))
    }
    const mine: Paper[] = []
    // One that is in what came goes in its place there, with its code and its words, and not twice.
    if (take) for (const p of its) {
      if (!goes(p) || inside.has(p.id)) continue
      const f = await l.attached(p); if (!f) { if (!l.missing.includes(p.name)) l.missing.push(p.name); continue }
      const at = linksOf(p).filter((s) => s.value.to === 'issue' && s.value.id === i.guid).pop(); says(p, f.print); mine.push({ id: f.print, of: p.id, name: extOf(p.name, f.jpg), b: f.b, ...(at?.at ? { at: at.at, by: at.by } : {}) })
    }
    if (mine.length) out.papers.set(i.guid, mine); if (sent.length) out.sent.set(i.guid, sent); if (Object.keys(copies).length) out.copies.set(i.guid, copies)
  }
  // A 3.0 has the documents of all its issues together: only the ones that these name are looked at, and go.
  const named = namedIn([...out.kept.values()].map((k) => [{ p: 'markup.bcf', b: strToU8(k.markup) }, ...k.files]))
  return { ...out, ...(await asTheyGo(l, out.kept, wholes.map((w) => onlyNamed(w, named)))) }
}

/** The files that come with each issue and were not known: one that was taken off here is not proposed again, and one that takes the place of another says it. */
export async function newPapers(c: Pick<Came, 'kept' | 'whole'>, before: ReadonlyMap<string, Row>, wholes: readonly Whole[] = []): Promise<Map<string, Paper[]>> {
  const out = new Map<string, Paper[]>(), back = new Set(c.kept.flatMap((k) => (before.has(k.guid) ? [k.guid] : []))), mine = back.size ? (await storedIssues())?.filter((i) => back.has(i.guid)) ?? [] : [], { of } = await attachedOf(mine)
  for (const k of c.kept) {
    const row = before.get(k.guid), knew = new Set(row?.papers), l: Paper[] = [], here = of.get(k.guid) ?? [], old = here.length && row?.kept ? papersIn(row.kept, wholes.find((w) => w.id === row.kept!.whole)) : [], all = papersIn(k, c.whole)
    const prints = new Set(await Promise.all(all.map((x) => printOf(x.b))))
    /** The same place in the list of the issue, by its code; without one, the same file of its folder. */
    const instead = async (x: (typeof all)[number]): Promise<Paper['instead']> => {
      const was = old.find((o) => (x.guid ? o.guid === x.guid : !!x.file && !o.guid && o.file?.toLowerCase() === x.file.toLowerCase())), print = was && await printOf(was.b), p = here.find((h) => (print && h.id === (row?.copies?.[print] ?? print)) || (x.guid && codeOf(h.id, k.guid) === x.guid.toLowerCase()))
      // One that also came as it was is still there: this one is another.
      return p && !prints.has(p.id) && !Object.entries(row?.copies ?? {}).some(([copy, id]) => id === p.id && prints.has(copy)) ? { id: p.id, name: p.name } : undefined
    }
    for (const x of all) { if (!x.b.length) continue; const id = await printOf(x.b); if (knew.has(id) || row?.copies?.[id] || l.some((p) => p.id === id)) continue; const other = await instead(x); l.push({ id, name: x.name, b: x.b, ...(other ? { instead: other } : {}) }) }
    if (l.length) out.set(k.guid, l)
  }
  return out
}

/** One go of files that came with an issue. `i`: which one, `p`: in which project. */
export interface Did { i: string; p: string; b: Pick<Brought, 'said' | 'fresh'> }
/** The files that an import brought, off again. The ones of `stay` keep theirs, and so does everybody a file that was said something of after `until`. */
export async function undoPapers(l: readonly Did[], until: string, stay: ReadonlySet<string> = new Set()): Promise<boolean> {
  let ok = true; const off = l.filter((d) => !stay.has(d.i)), left = new Set(l.flatMap((d) => (stay.has(d.i) && d.b.said ? [d.b.said] : [])))
  for (const d of [...off].reverse()) ok = (await undoBrought(d.p, { said: d.b.said, fresh: [] })) && ok
  for (const p of new Set(off.map((d) => d.p))) {
    const e = await evidenceOf(p); if (!e.ok) { ok = false; continue }
    const used = new Set([...e.papers, ...e.proofs].flatMap((x) => (x.said.some((s) => !s.undone && (s.at > until || left.has(s.id))) ? [x.id] : []))), drop = off.flatMap((d) => (d.p === p ? d.b.fresh : [])).filter((id) => !used.has(id))
    if (drop.length) ok = (await undoBrought(p, { said: null, fresh: drop })) && ok
  }
  return ok
}

export interface CameWith { did: Did[]; /** When they were all in. */ until: string; files: number; /** Names of the ones there was no room for. */ noRoom: string[]; undo: () => Promise<boolean> }
/** After the issues came in: each one with its files, in the project it is of. One in the place of another comes in only if it was chosen (`askKey` of its `paperKey`), as the later version of it: the one of here stays. */
export async function attachCame(papers: ReadonlyMap<string, readonly Paper[]>, by: string, chosen: ReadonlySet<string> = new Set()): Promise<CameWith> {
  const did: Did[] = [], noRoom: string[] = [], seen = new Map<string, string[]>(); let files = 0
  for (const i of papers.size ? (await storedIssues()) ?? [] : []) {
    const all = papers.get(i.guid), l = all?.filter((x) => !x.instead || chosen.has(askKey(i.guid, paperKey(x.id)))); if (!all || !l || !i.projectId) continue
    // Left as it was here: it is not asked again.
    const left = all.filter((x) => !l.includes(x)).map((x) => x.id); if (!l.length) { seen.set(i.guid, left); continue }
    const b = await attachFiles(i.projectId, l.map((x) => new File([x.b as BlobPart], x.name)), { to: 'issue', id: i.guid, name: i.title }, by); did.push({ i: i.guid, p: i.projectId, b: { said: b.said, fresh: b.fresh } }); noRoom.push(...b.noRoom, ...b.broken, ...b.big)
    if (b.loose) { noRoom.push(...l.map((f) => f.name)); continue }
    files += b.ids.length; const kept = new Set(b.ids); seen.set(i.guid, [...left, ...l.map((x) => x.id).filter((id) => kept.has(id))]); for (const x of l) if (x.instead && kept.has(x.id)) await joinVersions(i.projectId, by, x.instead, { id: x.id })
  }
  if (seen.size) await sayPapers(seen)
  const until = new Date().toISOString()
  return { did, until, files, noRoom: [...new Set(noRoom)], undo: () => undoPapers(did, until) }
}
