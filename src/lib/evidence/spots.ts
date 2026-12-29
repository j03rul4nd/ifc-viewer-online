// ─── Where a file is attached, and which one is later (docs/DOCUMENTS_BCF_IDS.md, 3)
// Only what is read from its record: nothing here is kept or opened.

import { linksOf } from './facts'
import { dayIn, stemOf } from './revisions'
import type { Link, Proof } from './types'

/** `task`: by the moment it was made, that no other has and that is the same in every computer. A version of the app from before it shows its files as without a place. */
export type SpotKind = 'version' | 'element' | 'issue' | 'task' | 'zone' | 'day'
/** `name`: how it is called now, for the day it is not here any more. `d`: of an element, the version it is seen in. */
export interface Spot { to: SpotKind; id: string; name?: string; d?: string }
const KINDS: readonly string[] = ['version', 'element', 'issue', 'task', 'zone', 'day'] satisfies SpotKind[]

/** On a road the page of the site writes an element with its model before it: `stream|guid`. */
const bare = (to: string, id: string): string => (to === 'element' ? id.slice(id.lastIndexOf('|') + 1) : id)
/** Where it is attached, each place once. */
export function spotsOf(p: Pick<Proof, 'said'>): Array<Spot & { at?: Link['at'] }> {
  const out = new Map<string, Spot & { at?: Link['at'] }>()
  for (const { value: v } of linksOf(p)) if (v.id && KINDS.includes(v.to)) out.set(`${v.to}|${bare(v.to, v.id)}`, { to: v.to as SpotKind, id: bare(v.to, v.id), ...(v.name ? { name: v.name } : {}), ...(v.d ? { d: v.d } : {}), ...(v.at ? { at: v.at } : {}) })
  return [...out.values()]
}
export const isAt = (p: Pick<Proof, 'said'>, to: SpotKind, id: string): boolean => linksOf(p).some((l) => l.value.to === to && bare(to, l.value.id) === bare(to, id))
export const attachedTo = (all: readonly Proof[], to: SpotKind, id: string): Proof[] => all.filter((p) => isAt(p, to, id))

// ── Versions of a document ────────────────────────────────────────────────────

const ext = (n: string): string => /\.([a-z0-9]{1,5})$/i.exec(n)?.[1].toLowerCase() ?? ''
/** The one it takes the place of, said by somebody. */
export const olderSaid = (p: Pick<Proof, 'said' | 'kind'>): string | null => (p.kind === 'document' ? linksOf(p).filter((l) => l.value.to === 'proof' && l.value.id).pop()?.value.id ?? null : null)
const apart = (a: Proof, b: Proof): boolean => a.said.some((s) => s.what === 'apart' && !s.undone && s.value === b.id) || b.said.some((s) => s.what === 'apart' && !s.undone && s.value === a.id)

/** The last one of its line, when it is not this one. A line that bites its tail stops. */
export function newestOf(all: readonly Proof[], id: string): Proof | null {
  const after = new Map<string, Proof>(); for (const p of all) { const o = olderSaid(p); if (o && o !== p.id && (!after.has(o) || after.get(o)!.addedAt < p.addedAt)) after.set(o, p) }
  const seen = new Set([id]); let at: Proof | null = null
  for (let n = after.get(id); n && !seen.has(n.id); n = after.get(n.id)) { seen.add(n.id); at = n }
  return at
}

const REV = /(?:^|[\s_\-.(])(?:rev(?:isi[oó]n|ision)?|r|v(?:ersi[oó]n|er)?)[\s_.-]*(\d{1,3}|[a-z])(?=$|[\s_\-.)\]])/i
/** The revision of a sheet as offices number it, P01 or C02, only after something with a number: "A-101-P02" is one, and "Casa P02" is as likely the second floor. The letter and number before it that say what it is fit for (S2, A1) are of the revision too. */
const SHEET = /^(.*\d[^\s_\-.]*)[\s_\-.]([pc])(\d{2})(?:\.(\d{1,2}))?$/i, FIT = /[\s_\-.](?:s\d|a\d{1,2}|b\d{1,2}|cr)$/i
const sheetIn = (name: string): { stem: string; n: number } | null => {
  const m = SHEET.exec(name.replace(/\.[a-z0-9]{1,5}$/i, '').trim()); if (!m) return null
  const cut = m[1].replace(FIT, ''), stem = /\d/.test(cut) ? cut : m[1]
  // What is contractual (C) comes after everything that was preliminary (P).
  return { stem: stemOf(stem), n: (m[2].toLowerCase() === 'c' ? 1000 : 0) + Number(m[3]) + Number(m[4] ?? 0) / 100 }
}
const docStem = (name: string): string => sheetIn(name)?.stem ?? stemOf(name)
const revIn = (name: string): number | null => { const x = sheetIn(name); if (x) return x.n; const m = REV.exec(name.replace(/\.[a-z0-9]{1,5}$/i, '')); return m ? (/\d/.test(m[1]) ? Number(m[1]) : m[1].toLowerCase().charCodeAt(0) - 96) : null }
/** Which of two is later, by what their names say; without it, by the day they came. */
export function isLater(a: Pick<Proof, 'name' | 'addedAt'>, b: Pick<Proof, 'name' | 'addedAt'>): boolean {
  const ra = revIn(a.name), rb = revIn(b.name); if (ra !== null && rb !== null && ra !== rb) return ra > rb
  const da = dayIn(a.name), db = dayIn(b.name); if (da && db && da !== db) return da > db
  return a.addedAt > b.addedAt
}

/** One that has the same name but for its version: a name only proposes. `later` takes the place of `older`. */
export function sameDocument(all: readonly Proof[], p: Proof): { older: Proof; later: Proof } | null {
  if (p.kind !== 'document' || !docStem(p.name)) return null
  const tied = new Set(all.flatMap((x) => { const o = olderSaid(x); return o ? [o] : [] }))
  const like = all.filter((x) => x.id !== p.id && x.kind === 'document' && ext(x.name) === ext(p.name) && docStem(x.name) === docStem(p.name) && !apart(p, x) && olderSaid(p) !== x.id && olderSaid(x) !== p.id)
  // The end of the line before it: the ones that already have a later one are asked through it.
  const older = like.filter((x) => isLater(p, x) && !tied.has(x.id)).sort((a, b) => (isLater(a, b) ? -1 : 1))[0]
  if (older && !olderSaid(p)) return { older, later: p }
  const later = like.filter((x) => isLater(x, p) && !olderSaid(x)).sort((a, b) => (isLater(a, b) ? 1 : -1))[0]
  return later && !tied.has(p.id) ? { older: p, later } : null
}

// ── Opening them ──────────────────────────────────────────────────────────────

const SAFE: Readonly<Record<string, string>> = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', txt: 'text/plain;charset=utf-8', csv: 'text/plain;charset=utf-8', md: 'text/plain;charset=utf-8' }
/** The type it is opened with in a tab. Null: it is only downloaded. By its name and never by what it says it is: a web page opened from here could read what this browser keeps. */
export const opensAs = (name: string): string | null => SAFE[ext(name)] ?? null

export type Look = 'picture' | 'table' | 'pdf' | 'model' | 'video' | 'zip' | 'mail' | 'other'
export function lookOf(name: string): Look {
  const e = ext(name)
  return /^(png|jpe?g|webp|gif|heic|heif|bmp|tiff?)$/.test(e) ? 'picture' : /^(xlsx|xlsm|xls|csv|tsv|ods)$/.test(e) ? 'table' : e === 'pdf' ? 'pdf' : /^(ifc|ifczip|rvt|rfa|dwg|dxf|nwd|nwc|skp|3dm|bcf|bcfzip|ids|e57|las|laz|ply)$/.test(e) ? 'model' : /^(mp4|mov|m4v|webm|mkv|avi)$/.test(e) ? 'video' : /^(zip|7z|rar)$/.test(e) ? 'zip' : /^(eml|msg)$/.test(e) ? 'mail' : 'other'
}

/** "1:05", "1:02:05" */
export const clock = (t: number): string => { const s = Math.floor(t), h = Math.floor(s / 3600), p = (n: number): string => String(n).padStart(2, '0'); return h ? `${h}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}` : `${Math.floor(s / 60)}:${p(s % 60)}` }
