// ─── What a mention is of ─────────────────────────────────────────────────────
// docs/WHAT_IS_THIS.md. Only what is needed to find it: what it says of itself is
// read when somebody asks (./read).

import type { RoundElement } from '../round/types'
import { isRequirement, type Delivery, type Project } from '../projects/model'

export type Named = Pick<RoundElement, 'g' | 'n' | 'c' | 'storey' | 'tag'>
export type About =
  /** `el` is what the mention already knows: it is shown while the rest is read, and when it cannot be. */
  | { kind: 'element'; project: Project; delivery: Delivery; el: Named }
  /** A property or an attribute. With `on`, what it says in that element. */
  | { kind: 'data'; name: string; set?: string; on?: { project: Project; delivery: Delivery; el: Named } }
  | { kind: 'version'; project: Project; delivery: Delivery }
  | { kind: 'project'; project: Project }
  /** A rule that the project is checked with, by the name its failures have (`ids:…`). */
  | { kind: 'rule'; id: string; project: Project; delivery?: Delivery }
  /** A file or a folder of Files, by its id. */
  | { kind: 'node'; id: string }
  /** Somebody, by the name that is written. */
  | { kind: 'person'; who: string }

export const keyOf = (a: About): string =>
  a.kind === 'element' ? `e|${a.delivery.id}|${a.el.g}` : a.kind === 'data' ? `d|${a.set ?? ''}|${a.name}|${a.on ? `${a.on.delivery.id}|${a.on.el.g}` : ''}`
    : a.kind === 'version' ? `v|${a.delivery.id}` : a.kind === 'project' ? `p|${a.project.id}` : a.kind === 'rule' ? `r|${a.project.id}|${a.delivery?.id ?? ''}|${a.id}` : a.kind === 'person' ? `w|${a.who.trim().toLowerCase()}` : `n|${a.id}`

/** "Pset_WallCommon.FireRating": the group and the datum. A name with a dot in it and no group known to be one stays whole. */
export function dataNamed(text: string): { name: string; set?: string } {
  const m = /^([\p{L}\p{N}_ -]+?)\.([^.\s][^.]*)$/u.exec(text.trim())
  return m && (/^(Pset|Qto|ePset|CPset|BaseQuantities)/i.test(m[1]) || !/\s/.test(m[1])) ? { set: m[1], name: m[2].trim() } : { name: text.trim() }
}

export type Bit = string | { text: string; of: About }
/**
 * A sentence, with the things it names ready to be pressed. Only the first time
 * that each one is named, whole words, and the longest first: "Pilar 3" is not
 * the beginning of "Pilar 30".
 */
export function mentionsIn(text: string, things: ReadonlyArray<readonly [name: string, of: About]>): Bit[] {
  const names = things.filter(([n]) => n.trim().length > 1).sort((a, b) => b[0].length - a[0].length), taken: Array<{ from: number; to: number; of: About }> = []
  const word = (c: string | undefined): boolean => !!c && /[\p{L}\p{N}_]/u.test(c) && !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u.test(c)
  for (const [name, of] of names) {
    if (taken.some((t) => keyOf(t.of) === keyOf(of))) continue
    for (let at = text.indexOf(name); at >= 0; at = text.indexOf(name, at + 1)) {
      const to = at + name.length
      if ((word(name[0]) && word(text[at - 1])) || (word(name[name.length - 1]) && word(text[to])) || taken.some((t) => at < t.to && to > t.from)) continue
      taken.push({ from: at, to, of }); break
    }
  }
  const out: Bit[] = []; let done = 0
  for (const t of taken.sort((a, b) => a.from - b.from)) { if (t.from > done) out.push(text.slice(done, t.from)); out.push({ text: text.slice(t.from, t.to), of: t.of }); done = t.to }
  if (done < text.length || !out.length) out.push(text.slice(done))
  return out
}

/** Data whose name stands out in a text by itself. The ones of ./words that are written as in the standard (what.test compares them). */
const WELL_KNOWN = ['IsExternal', 'LoadBearing', 'FireRating', 'AcousticRating', 'ThermalTransmittance', 'SurfaceSpreadOfFlame', 'Compartmentation', 'FireExit', 'HandicapAccessible', 'SecurityRating', 'ModelReference', 'ModelLabel', 'SerialNumber', 'StrengthClass', 'GlobalId', 'PredefinedType', 'ObjectType', 'LongName', 'NetVolume', 'GrossVolume', 'NetArea', 'GrossArea', 'NetSideArea', 'GrossSideArea', 'NetFloorArea', 'GrossFloorArea', 'NetWeight', 'GrossWeight'] as const
export const wellKnown: readonly string[] = WELL_KNOWN
const DATA = new RegExp(`(?<![\\p{L}\\p{N}_])(?:(?:Pset|Qto)_\\w+\\.\\w+|${WELL_KNOWN.join('|')})(?![\\p{L}\\p{N}_])`, 'gu')
/** The pieces of data that a sentence names. `on`: the element it speaks of. `more`: names that whoever wrote the sentence knows to be one. */
export function dataIn(text: string, on?: Extract<About, { kind: 'data' }>['on'], more: readonly string[] = []): Array<readonly [string, About]> {
  const sets = [...new Set(text.match(/(?:Pset|Qto)_\w+/g) ?? [])], names = new Set([...more.filter((n) => text.includes(n)), ...(text.match(DATA) ?? [])])
  return [...names].map((n) => { const d = dataNamed(n); return [n, { kind: 'data', ...d, ...(!d.set && sets.length === 1 ? { set: sets[0] } : {}), ...(on ? { on } : {}) }] as const })
}

/** The piece of data that a rule asks for. Null for the ones that ask for something else. */
export const dataOfRule = (x: { type: string; property?: string; pset?: string }): Extract<About, { kind: 'data' }> | null => (x.property ? { kind: 'data', name: x.property, ...(x.pset ? { set: x.pset } : {}) } : null)

const FOUND: Readonly<Record<string, string>> = { RULE_MISSING_MATERIAL: 'Material', RULE_MISSING_TYPE: 'Type', RULE_MISSING_CLASSIFICATION: 'Classification', RULE_DUPLICATE_GUID: 'GlobalId', RULE_EMPTY_LONGNAME: 'LongName' }
/** What can be told of what was not met: a rule of the project, or the piece of data that a check of the app looks at. */
export const aboutCheck = (id: string, project: Project, delivery?: Delivery): About | null => (isRequirement(id) ? { kind: 'rule', id, project, delivery } : dataOfCheck(id))
/** What a check of the app looks at, when its title names something that not everybody knows: "2,540 without a type". */
export const dataOfCheck = (id: string): Extract<About, { kind: 'data' }> | null => (FOUND[id] ? { kind: 'data', name: FOUND[id] } : null)
