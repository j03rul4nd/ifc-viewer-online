// ─── What each person thinks of the options ──────────────────────────────────
// One line each: which one they prefer, and why. It is a row beside the project
// (../../evidence/rows), so it travels with it and joins between two people.
// Nothing is counted: five that agree are five names and five reasons, and
// whoever decides reads them. Pure, but for `sayOpinion`.

import { tellRows, valueOf, type Row } from '../../evidence/rows'
import { lineOf, officialOf, openOptions } from '../projects/lines'
import { streamOf, type Project } from '../projects/model'
import { personKey } from '../round-send/person'

export interface OpinionSaid {
  who: string
  /** The version it is about: of an option, or the one that counted. Its chain is worked out, so it follows its discipline when that is moved. */
  of: string
  why: string
  /** Who wrote it down, when it was not who thinks it: it came by mail, or was said aloud. */
  by?: string
}
export interface Opinion { id: string; who: string; by?: string; why: string; at: string; /** The option, or '' for the current version. */ pick: string; /** The version they had in front. */ label: string; /** There is a later one. */ old?: true }

const lastOf = (r: Row): { at: string; id: string } => r.said.filter((s) => !s.undone).reduce((m, s) => (s.at > m.at ? { at: s.at, id: s.id } : m), { at: '', id: '' })
/** What counts now, about the options that are being studied: the last word of each person. An opinion on what was already decided is of another question. */
export function opinionsOf(p: Project, stream: string, rows: readonly Row[]): Opinion[] {
  const base = officialOf(stream), open = openOptions(p, base), from = open.reduce((m, s) => { const at = p.deliveries.find((d) => streamOf(d) === s)!.at, l = lineOf(p, s), t = l?.again ?? l?.at ?? at; return !m || t < m ? t : m }, ''), by = new Map<string, Opinion>()
  for (const r of rows) {
    if (r.kind !== 'opinion') continue
    const v = valueOf(r as Row<'opinion'>), who = typeof v?.who === 'string' ? v.who.trim() : '', d = p.deliveries.find((x) => x.id === v?.of), { at } = lastOf(r)
    if (!who || !d || officialOf(streamOf(d)) !== base) continue
    const s = streamOf(d), pick = s === base ? '' : s
    if (pick ? !open.includes(pick) : at < from) continue
    const chain = p.deliveries.filter((x) => streamOf(x) === s), had = by.get(personKey(who))
    if (!had || had.at < at) by.set(personKey(who), { id: r.id, who, ...(typeof v?.by === 'string' && v.by.trim() ? { by: v.by.trim() } : {}), why: typeof v?.why === 'string' ? v.why : '', at, pick, label: d.label, ...(chain[chain.length - 1].id !== d.id ? { old: true as const } : {}) })
  }
  return [...by.values()].sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : 0))
}
/** False: it could not be saved. Each time it is another line: what was thought before is not written over. */
export const sayOpinion = async (projectId: string, o: OpinionSaid): Promise<boolean> => (await tellRows(projectId, o.who, 'person', [{ id: `opinion:${crypto.randomUUID()}`, kind: 'opinion', set: { who: o.who.trim(), of: o.of, why: o.why.trim().slice(0, 300), ...(o.by?.trim() && personKey(o.by) !== personKey(o.who) ? { by: o.by.trim() } : {}) } }])) !== null
