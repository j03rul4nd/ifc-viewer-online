// ─── The order that somebody makes of the papers (docs/PAPERS.md) ────────────
// Rows of the places store (../../evidence/rows): what is said of a paper goes
// over what its file says, and never in its record. A label is said on or off by
// itself, so two people that put two labels at once do not lose one.

import { valueOf, type Row, type Telling } from '../../evidence/rows'
import type { Message } from '../threads/model'
import { readMessages } from '../threads/model'

/** Readable in light and in dark, and told apart also by who does not see red and green. */
export const TINTS = ['blue', 'teal', 'green', 'amber', 'orange', 'red', 'violet', 'grey'] as const
export type Tint = (typeof TINTS)[number]
export const SIGNS = ['folder', 'truck', 'receipt', 'contract', 'plan', 'photo', 'ruler', 'shield', 'wrench', 'bolt', 'drop', 'people'] as const
export type Sign = (typeof SIGNS)[number]

/** What a delivery note says. */
export interface NoteSaid { supplier: string; number: string; day: string; total: number | null; /** Without its taxes. */ net: number | null; money: string }
export interface PaperSaid extends NoteSaid {
  /** Its name here. The one of the file that came is in its record. */
  name: string
  /** '' is none. */
  folder: string
  /** When it was pinned, for all; '' when it was taken off. */
  pin: string
  tint: Tint | ''; sign: Sign | ''
  /** `l:<label>`: it has it, or not any more. */
  [label: `l:${string}`]: boolean
}
export interface FolderSaid { name: string; tint: Tint | ''; sign: Sign | ''; gone: boolean }
export interface LabelSaid { name: string; tint: Tint; gone: boolean }
/** Of one person, and it goes with the project: in another computer it is the star of the same one. */
export interface StarSaid { who: string; paper: string; on: boolean }
export interface KeptFilterSaid { name: string; filter: string; gone: boolean }
/** A paper that somebody put in the 3D of the project. `at`: metres of the project, as its version `d` says them. */
export interface SeatSaid {
  paper: string; at: [number, number, number]; d: string
  /** Lying on a floor, standing as a photo, or a pin that opens it. */
  as: 'sheet' | 'photo' | 'pin'
  page: number
  /** Of a sheet: metres of width and degrees to the left. `sure`: its own scale says so. */
  wide: number; turn: number; sure: boolean
  /** It is this one of the sheets that were laid on the plan, which wins over the rest: it moves with it. */
  over: string
  gone: boolean
}
export interface PapersSaid { paperseat: SeatSaid; paper: PaperSaid; paperfolder: FolderSaid; paperlabel: LabelSaid; paperstar: StarSaid; paperfilter: KeptFilterSaid; papertalk: { message: Message } }

export interface Folder { id: string; name: string; tint: Tint | ''; sign: Sign | '' }
export interface Label { id: string; name: string; tint: Tint }
export interface Mine { name?: string; folder: string; pin: string; tint: Tint | ''; sign: Sign | ''; labels: string[]; note: Partial<NoteSaid> }
export interface Order { of: (paper: string) => Mine; folders: Folder[]; labels: Label[]; stars: ReadonlySet<string>; filters: Array<{ id: string; name: string; filter: string }>; talk: (paper: string) => Message[] }

/** A row cannot have a bar in its name, and a person can. */
const safe = (s: string): string => encodeURIComponent(s)
export const paperRow = (id: string): string => `paper:${id}`
const starRow = (who: string, id: string): string => `paperstar:${safe(who)}:${id}`
export const newRow = (k: 'paperfolder' | 'paperlabel' | 'paperfilter' | 'paperseat'): string => `${k}:${crypto.randomUUID()}`

const NOTHING: Mine = { folder: '', pin: '', tint: '', sign: '', labels: [], note: {} }
export function readOrder(rows: readonly Row[], me: string): Order {
  const papers = new Map<string, Mine>(), folders: Folder[] = [], labels: Label[] = [], stars = new Set<string>(), filters: Order['filters'] = [], talks = new Map<string, Message[]>()
  for (const r of rows) {
    if (r.kind === 'papertalk') { talks.set(r.id.slice('papertalk:'.length), readMessages((r as Row<'papertalk'>).said.flatMap((s) => (s.undone || !s.set.message ? [] : [s.set.message])))); continue }
    if (r.kind === 'paperfolder') { const v = valueOf(r as Row<'paperfolder'>); if (v?.name && !v.gone) folders.push({ id: r.id, name: v.name, tint: v.tint ?? '', sign: v.sign ?? '' }) }
    else if (r.kind === 'paperlabel') { const v = valueOf(r as Row<'paperlabel'>); if (v?.name && !v.gone) labels.push({ id: r.id, name: v.name, tint: v.tint ?? 'grey' }) }
    else if (r.kind === 'paperstar') { const v = valueOf(r as Row<'paperstar'>); if (v?.on && v.paper && v.who === me) stars.add(v.paper) }
    else if (r.kind === 'paperfilter') { const v = valueOf(r as Row<'paperfilter'>); if (v?.name && v.filter && !v.gone) filters.push({ id: r.id, name: v.name, filter: v.filter }) }
    else if (r.kind === 'paper') {
      const v = valueOf(r as Row<'paper'>); if (!v) continue
      const { name, folder = '', pin = '', tint = '', sign = '', supplier, number, day, total, net, money } = v
      papers.set(r.id.slice('paper:'.length), { ...(name ? { name } : {}), folder, pin, tint, sign, labels: Object.keys(v).filter((k) => k.startsWith('l:') && v[k as `l:${string}`]).map((k) => k.slice(2)),
        note: { ...(supplier !== undefined ? { supplier } : {}), ...(number !== undefined ? { number } : {}), ...(day !== undefined ? { day } : {}), ...(total !== undefined ? { total } : {}), ...(net !== undefined ? { net } : {}), ...(money !== undefined ? { money } : {}) } })
    }
  }
  const by = (a: { name: string }, b: { name: string }): number => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }), is = new Set(folders.map((f) => f.id)), has = new Set(labels.map((l) => l.id))
  // Of a folder or a label that was deleted, nothing is left on the paper.
  for (const [k, m] of papers) papers.set(k, { ...m, folder: is.has(m.folder) ? m.folder : '', labels: m.labels.filter((l) => has.has(l)) })
  return { of: (id) => papers.get(id) ?? NOTHING, folders: folders.sort(by), labels: labels.sort(by), stars, filters: filters.sort(by), talk: (id) => talks.get(id) ?? [] }
}

export const sayPaper = (ids: readonly string[], set: Partial<PaperSaid>): Telling[] => ids.map((id) => ({ id: paperRow(id), kind: 'paper', set }))
export const sayLabel = (ids: readonly string[], label: string, on: boolean): Telling[] => sayPaper(ids, { [`l:${label}`]: on } as Partial<PaperSaid>)
export const sayStar = (ids: readonly string[], who: string, on: boolean): Telling[] => ids.map((paper) => ({ id: starRow(who, paper), kind: 'paperstar', set: { who, paper, on } }))
export const sayMessage = (paper: string, message: Message): Telling[] => [{ id: `papertalk:${paper}`, kind: 'papertalk', set: { message } }]

/** At most these are pinned: more of them would be a list again. */
export const PINS = 5

/** The next colour that is not used yet: two labels look different without choosing. */
export const nextTint = (used: readonly { tint: Tint | '' }[]): Tint => [...TINTS].filter((t) => t !== 'grey').sort((a, b) => used.filter((u) => u.tint === a).length - used.filter((u) => u.tint === b).length)[0]

// ── Names ────────────────────────────────────────────────────────────────────
/** The ending is of the file: it is not written over. */
export const endingOf = (name: string): string => /\.[a-z0-9]{1,7}$/i.exec(name)?.[0] ?? ''
export const stem = (name: string): string => name.slice(0, name.length - endingOf(name).length)
/** What a person wrote, with the ending of the file, once. '' when there is nothing in it. */
export function named(typed: string, file: string): string {
  const end = endingOf(file), s = typed.replace(/[\u0000-\u001f]/g, ' ').replace(/[/\\]/g, '-').replace(/\s+/g, ' ').trim() // eslint-disable-line no-control-regex -- what a paste brings
  const t = (end && s.toLowerCase().endsWith(end.toLowerCase()) ? s.slice(0, -end.length) : s).trim().slice(0, 180); return t ? t + end : ''
}
