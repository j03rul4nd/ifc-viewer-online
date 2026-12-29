// ─── "Except these ones" ─────────────────────────────────────────────────────
// IDS 1.0 has no way to say it, and people need it every week: the doors of the
// basement, what already existed, three elements that somebody authorised. It is
// ours, next to the specification. In a file it travels as an XML comment that
// this program reads: another one checks without it and finds more failures,
// never fewer. Every result says how many elements were left out, because an
// exception written by somebody else must never go unseen.
//
// Pure.

import { evalFacet } from './ids-engine-facets'
import type { IdsElement, IdsExceptCondition, IdsFacet, IdsValue } from './ids-types'

/** The storey is not an IDS facet: IDS can say "inside a storey", not in which one. */
const isStorey = (c: IdsExceptCondition): c is Extract<IdsExceptCondition, { kind: 'storey' }> => c.kind === 'storey'

function meets(el: IdsElement, c: IdsExceptCondition): boolean {
  // Read by the same code as any attribute: exact value, list or pattern.
  if (isStorey(c)) return !!el.storey && meets({ ...el, attributes: { Storey: el.storey } }, { kind: 'attribute', name: { simpleValue: 'Storey' }, value: c.name })
  const r = evalFacet(el, c)
  return r.supported && r.present && r.valueOk
}

/** True when it meets all the conditions of one group. A group with none leaves nobody out. */
export const isLeftOut = (el: IdsElement, except: readonly IdsExceptCondition[][] | undefined): boolean =>
  !!except?.some((group) => group.length > 0 && group.every((c) => meets(el, c)))

export const needsStorey = (except: readonly IdsExceptCondition[][] | undefined): boolean => !!except?.some((g) => g.some(isStorey))
export const exceptFacets = (except: readonly IdsExceptCondition[][] | undefined): IdsFacet[] => (except ?? []).flatMap((g) => g.filter((c): c is IdsFacet => !isStorey(c)))

// ── In the file ──────────────────────────────────────────────────────────────

const MARK = 'ifc-viewer-online except '

/** A comment cannot hold two hyphens in a row: inside JSON they only appear in texts, where \u002d says the same. */
export const exceptComment = (except: readonly IdsExceptCondition[][]): string => `<!-- ${MARK}${JSON.stringify(except).replace(/--/g, '\\u002d\\u002d')} -->`

const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const NUMBERS = ['minInclusive', 'maxInclusive', 'minExclusive', 'maxExclusive', 'minLength', 'maxLength', 'length']
function isValue(v: unknown): v is IdsValue {
  if (!obj(v)) return false
  if (typeof v.simpleValue === 'string') return true
  const r = v.restriction
  if (!obj(r)) return false
  return Object.entries(r).every(([k, x]) => (k === 'enumeration' ? Array.isArray(x) && x.length > 0 && x.every((e) => typeof e === 'string') : k === 'pattern' || k === 'base' ? typeof x === 'string' : NUMBERS.includes(k) && typeof x === 'number' && Number.isFinite(x)))
    && Object.keys(r).some((k) => k !== 'base')
}
const may = (v: unknown): boolean => v === undefined || isValue(v)
function isCondition(c: unknown): c is IdsExceptCondition {
  if (!obj(c)) return false
  switch (c.kind) {
    case 'storey': return isValue(c.name)
    case 'entity': return isValue(c.name) && may(c.predefinedType)
    case 'attribute': return isValue(c.name) && may(c.value)
    case 'property': return isValue(c.propertySet) && isValue(c.baseName) && may(c.value) && (c.dataType === undefined || typeof c.dataType === 'string')
    case 'classification': return may(c.system) && may(c.value)
    case 'material': return may(c.value)
    case 'partOf': return (c.relation === undefined || typeof c.relation === 'string') && (c.entity === undefined || (obj(c.entity) && c.entity.kind === 'entity' && isCondition(c.entity)))
    default: return false
  }
}

/** One that is not understood whole leaves nobody out: half an exception would leave out more than was meant. */
export function readExcept(v: unknown): IdsExceptCondition[][] | null {
  return Array.isArray(v) && v.length > 0 && v.every((g) => Array.isArray(g) && g.length > 0 && g.every(isCondition)) ? (v as IdsExceptCondition[][]) : null
}

/** Null when it is not one of ours; `[]` when it is and cannot be understood. */
export function exceptOfComment(text: string): IdsExceptCondition[][] | null {
  const t = text.trim()
  if (!t.startsWith(MARK)) return null
  try { return readExcept(JSON.parse(t.slice(MARK.length))) ?? [] } catch { return [] }
}
