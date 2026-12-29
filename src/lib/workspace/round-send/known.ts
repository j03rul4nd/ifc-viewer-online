// ─── What a version says of the elements of an issue ─────────────────────────
// Pure. For somebody who opens the model in their own program and has to find
// them there: the storey, what tells one from the next, and the number that
// finds it in Revit. Only what the file says; what it does not say is not
// guessed from where things are.

import type { ModelSnapshot, SnapElement } from '../../compare/types'
import { headerToOriginInput, parseIfcHeader } from '../../autofix/ifc-header'
import { detectAuthoringTool } from '../../autofix/origin'
import type { Delivery, StoredIssue } from '../projects/model'
import type { Round } from '../round/types'
import { PROGRAMS, type Facts, type Program } from './types'

export interface KnownElement { n: string; c: string; storey: string; facts: Facts; /** Its Tag, when it is a number. */ num: number; /** What it is a piece of, and which piece. */ of: Piece }
/** Revit writes a stair or a floor of several layers as several elements, all with the number of the only one it has. */
interface Piece { whole: number; name: string; n: string }
/** The last version of one discipline, as far as it is on this device. */
export interface KnownModel { delivery: Delivery; app: Program | null; els: ReadonlyMap<string, KnownElement>; round: Round | null; findings: readonly StoredIssue[] | null; /** The name of the ones that lost it, by the GlobalId of now. */ names?: ReadonlyMap<string, string> }
/** What a requirement asks for: the fields, and the words of whoever wrote it. */
export interface Asked { need: string[]; want: string }
export interface Known {
  /** By discipline (streamOf). */
  models: ReadonlyMap<string, KnownModel>
  /** By rule, only of the requirements of the project. */
  asks: ReadonlyMap<string, Asked>
  /** By guid, of the clashes of today: how far the deepest one of the issue goes in, in metres, and the version that says it. */
  depths?: ReadonlyMap<string, { m: number; label: string }>
  /** By guid, of the same clashes: nobody knows if its models fit together, or one of them is out of its place. Whoever gets it has no other way to know. */
  loose?: ReadonlyMap<string, 'unsure' | 'out'>
  /** By guid, of the ones whose rule is not asked for as it was (../issues/asked). */
  asked?: ReadonlyMap<string, { how: 'gone' | 'other'; label: string }>
}

// ── The program ───────────────────────────────────────────────────────────────

/** From the start of the file, and only when one of its fields for the program names it: the name of its author or of an office is not enough. */
export function programOf(start: string): Program | null {
  const o = detectAuthoringTool({ ...headerToOriginInput(parseIfcHeader(start)), author: null, organization: null })
  return PROGRAMS.includes(o.tool as Program) ? (o.tool as Program) : null
}

// ── The elements ──────────────────────────────────────────────────────────────

const up = (e: SnapElement | undefined, relation: string): number | undefined => e?.partOf?.find((p) => p.relation === relation)?.parentExpressId
const AGG = 'IFCRELAGGREGATES', IN = 'IFCRELCONTAINEDINSPATIALSTRUCTURE', SPATIAL = /^IFC(SITE|BUILDING|SPACE|FACILITY|BRIDGE|ROAD|RAILWAY|MARINEFACILITY)/
/** "Mark" and "Kennzeichen" of Revit: the number a person reads on the drawing. */
const MARKS: ReadonlyArray<[string, string]> = [['PSet_Revit_Identity Data', 'Mark'], ['Identity Data', 'Mark'], ['ID-Daten', 'Kennzeichen']]
const text = (v: unknown): string => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '')

/** Revit writes the number at the end of the name, the number of the piece after it, and the size twice: "M_Fixed:750x2200:750x2200:146885" → "M_Fixed:750x2200". */
export function shortName(name: string, tag: string): string {
  const all = text(name), bare = tag && all.replace(/:\d{1,3}$/, '').endsWith(`:${tag}`) ? all.replace(/:\d{1,3}$/, '') : all, parts = (tag && bare.endsWith(`:${tag}`) ? bare.slice(0, -tag.length - 1) : bare).split(':')
  return parts.filter((p, k) => !k || p !== parts[k - 1]).join(':')
}
const tagOf = (e: SnapElement): string => text(String(e.attributes.Tag ?? ''))
const nameOf = (e: SnapElement): string => shortName(e.name ?? '', tagOf(e))

/** The elements asked for, out of all the model. One whose GlobalId is on several is left out: which one it is, nobody knows. */
export function elementsOf(s: ModelSnapshot, wanted: ReadonlySet<string>): Map<string, KnownElement> {
  const by = new Map(s.elements.map((e) => [e.expressId, e])), out = new Map<string, KnownElement>(), twice = new Set<string>()
  for (const e of s.elements) {
    const g = e.globalId
    if (!g || !wanted.has(g)) continue
    if (out.has(g)) twice.add(g)
    // Up from the part to the whole it is in, and from there to the space and the storey.
    let space: SnapElement | undefined, storey: SnapElement | undefined, whole: SnapElement | undefined, host: SnapElement | undefined, at: SnapElement | undefined = e, top = e.expressId
    for (let k = 0; at && k < 12; k++) {
      const next: SnapElement | undefined = by.get(up(at, IN) ?? up(at, AGG) ?? -1)
      if (!next) break
      if (next.ifcClass === 'IFCSPACE') space ??= next
      else if (next.ifcClass === 'IFCBUILDINGSTOREY') { storey = next; break }
      else if (!SPATIAL.test(next.ifcClass)) { whole = next; top = next.expressId }
      at = next
    }
    const hole = by.get(up(e, 'IFCRELFILLSELEMENT') ?? -1)
    if (hole) host = by.get(up(hole, 'IFCRELVOIDSELEMENT') ?? -1)
    const label = (x: SnapElement | undefined): string => (x ? text(x.name) || text(x.attributes.LongName) : ''), mark = MARKS.map(([p, k]) => text(e.psets[p]?.[k])).find(Boolean) ?? '', tag = tagOf(e), n = nameOf(e)
    const facts = [
      space && ['s', [text(space.name), text(space.attributes.LongName)].filter((x, k, l) => x && l.indexOf(x) === k).join(' ')],
      whole && ['p', nameOf(whole)], host && ['w', nameOf(host)], mark && ['k', mark], !n && ['t', text(e.typeName)],
    ].flatMap((x) => (x && x[1] ? [x.join('')] : []))
    out.set(g, { n, c: e.ifcClass, storey: label(storey) || (space || whole ? '' : text(e.storey)), facts: facts.join('\n'), num: /^[1-9]\d{0,14}$/.test(tag) && HAS_NUMBER(e.ifcClass) ? Number(tag) : 0, of: { whole: top, name: `${e.ifcClass}|${text(e.name).replace(/:\d{1,3}$/, '')}`, n: /:(\d{1,3})$/.exec(text(e.name))?.[1] ?? '' } })
  }
  for (const g of twice) out.delete(g)
  return out
}
/** The Tag of a hole is the one of what fills it, and the one of a type is of the type. */
const HAS_NUMBER = (c: string): boolean => !/^IFCOPENING|TYPE$|STYLE$/.test(c)

// The comparison writes a dash where there is no value.
const none = (v: unknown): boolean => !v || v === '—'
/** What was called something in the version before one of these rounds and nothing after it. The newest round goes last. */
export function namesLost(rounds: readonly Round[], renamed: Readonly<Record<string, string>> = {}): Map<string, string> {
  const out = new Map<string, string>()
  for (const r of rounds) for (const { el, summary: s } of r.model.changes) {
    if (s?.key !== 'property_changed' || !el.g || !/(^|\.)name$/i.test(String(s.params.key)) || none(s.params.before) || !none(s.params.after)) continue
    out.set(renamed[el.g] ?? el.g, String(s.params.before))
  }
  return out
}

// ── The numbers for Revit ─────────────────────────────────────────────────────

/**
 * Whether the numbers of these elements, all of one model, can be given to look
 * for them in Revit: the file says that Revit exported it, nearly all of them
 * have one, and one is only repeated in the pieces of one thing. Two things with
 * one number come from a model linked twice, and it would find neither.
 */
export function numbersHold(app: Program | null | undefined, els: ReadonlyArray<Pick<KnownElement, 'num' | 'of' | 'c'> | undefined>): boolean {
  const by = new Map<number, Piece[]>()
  for (const e of els) if (e?.num) by.set(e.num, [...by.get(e.num) ?? [], e.of])
  // A storey or a building is not an element of Revit: that it has none says nothing of the rest.
  const has = els.filter((e) => e?.num).length, all = els.filter((e) => !e || e.num || !/^IFC(BUILDINGSTOREY|PROJECT)$/.test(e.c) && !SPATIAL.test(e.c)).length
  return app === 'revit' && has > 0 && has >= all * 0.9 && [...by.values()].every((l) => l.length === 1 || l.every((x) => x.whole === l[0].whole) || (l.every((x) => x.name === l[0].name) && new Set(l.map((x) => x.n)).size === l.length))
}
