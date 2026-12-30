// ─── Any rule, as something a person can fill in ─────────────────────────────
// For which elements → what they must have → except which ones. One form for our
// own rules, for what a tender asked and for a specification of somebody's IDS.
// What the form cannot show (a rare restriction) is a line that can be read and
// taken out, and it goes back exactly as it came: nothing is changed because
// somebody opened a rule and saved it.
//
// Pure.

import type { EirRule, EirSeverity, RuleQuote } from '../../../../lib/eir/eir-types'
import type { IdsCardinality, IdsExceptCondition, IdsFacet, IdsSpecification, IdsValue } from '../../../../lib/ids/ids-types'
import { cleanTags } from '../../../../lib/workspace/rules/team'
import { ruleOfSpec } from './rules-lib'
import { specOf } from './whole-rule'

export type Test = 'filled' | 'is' | 'like' | 'min' | 'max' | 'over' | 'under' | 'between'
export type RowKind = 'property' | 'attribute' | 'code' | 'material' | 'type' | 'storey' | 'raw'
export interface Row {
  key: number
  kind: RowKind
  /** Property set ('' = any), or classification system. */
  set: string
  /** Property, attribute, or class for `type`. */
  name: string
  test: Test
  values: string[]
  /** As it came: what goes back if nobody changes the line. */
  raw?: IdsExceptCondition
}
export type Need = Row & { how: IdsCardinality }
export interface Form {
  title: string
  classes: string[]
  /** The elements are said in a way the form cannot show. */
  about?: IdsFacet
  kind: string
  when: Row[]
  need: Need[]
  except: Row[][]
  count: IdsCardinality
  severity: EirSeverity
  tags: string[]
  note: string
  quote?: RuleQuote
  ofSet?: boolean
  giver?: string
}

let n = 0
const key = (): number => ++n
export const emptyRow = (kind: RowKind = 'property'): Row => ({ key: key(), kind, set: '', name: kind === 'attribute' ? 'Name' : '', test: kind === 'storey' || kind === 'attribute' ? 'is' : 'filled', values: [] })
export const emptyForm = (): Form => ({ title: '', classes: [], kind: '', when: [], need: [{ ...emptyRow(), how: 'required' }], except: [], count: 'optional', severity: 'error', tags: [], note: '' })

const simple = (v: IdsValue | undefined): string | null => (v && 'simpleValue' in v ? v.simpleValue : null)
const isAny = (v: IdsValue): boolean => 'restriction' in v && v.restriction.pattern === '.*' && Object.keys(v.restriction).filter((k) => k !== 'base').length === 1

function testOf(v: IdsValue | undefined): Pick<Row, 'test' | 'values'> | null {
  if (!v) return { test: 'filled', values: [] }
  if ('simpleValue' in v) return { test: 'is', values: [v.simpleValue] }
  const r = v.restriction, k = Object.keys(r).filter((x) => x !== 'base' && r[x as keyof typeof r] !== undefined).sort().join()
  if (k === 'enumeration') return { test: 'is', values: r.enumeration! }
  // "Any text" is that there is one: nobody has to read a pattern for it.
  if (k === 'pattern' && r.pattern === '.+') return { test: 'filled', values: [] }
  if (k === 'pattern') return { test: 'like', values: [r.pattern!] }
  if (k === 'minLength' && r.minLength === 1) return { test: 'filled', values: [] }
  if (k === 'minInclusive') return { test: 'min', values: [String(r.minInclusive)] }
  if (k === 'maxInclusive') return { test: 'max', values: [String(r.maxInclusive)] }
  if (k === 'minExclusive') return { test: 'over', values: [String(r.minExclusive)] }
  if (k === 'maxExclusive') return { test: 'under', values: [String(r.maxExclusive)] }
  if (k === 'maxInclusive,minInclusive') return { test: 'between', values: [String(r.minInclusive), String(r.maxInclusive)] }
  return null
}

/** "0,35" is written so in half of Europe. "1.200,5" is not guessed. */
export const numberOf = (s: string): number | null => { const t = s.trim().replace(/^(-?\d+),(\d+)$/, '$1.$2'); return /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : null }

function rowOf(c: IdsExceptCondition): Row {
  const raw = (): Row => ({ key: key(), kind: 'raw', set: '', name: '', test: 'filled', values: [], raw: c })
  const put = (kind: RowKind, set: string | null, name: string | null, v: IdsValue | undefined): Row => { const t = testOf(v); return t && set !== null && name !== null ? { key: key(), kind, set, name, ...t, raw: c } : raw() }
  switch (c.kind) {
    case 'storey': return put('storey', '', '', c.name)
    case 'property': return put('property', isAny(c.propertySet) ? '' : simple(c.propertySet), simple(c.baseName), c.value)
    case 'attribute': return put('attribute', '', simple(c.name), c.value)
    case 'classification': return put('code', c.system ? simple(c.system) : '', '', c.value)
    case 'material': return put('material', '', '', c.value)
    case 'entity': return put('type', '', simple(c.name), c.predefinedType)
    default: return raw()
  }
}

/** Null when a value that is needed is missing or is not a number. */
function valueOf(r: Row): IdsValue | undefined | null {
  const v = r.values.map((x) => x.trim()).filter(Boolean), num = numberOf(v[0] ?? ''), base = 'xs:double'
  switch (r.test) {
    case 'filled': return undefined
    case 'is': return !v.length ? null : v.length === 1 ? { simpleValue: v[0] } : { restriction: { base: 'xs:string', enumeration: v } }
    case 'like': return v[0] ? { restriction: { base: 'xs:string', pattern: v[0] } } : null
    case 'between': { const b = numberOf(v[1] ?? ''); return num === null || b === null || num > b ? null : { restriction: { base, minInclusive: num, maxInclusive: b } } }
    default: return num === null ? null : { restriction: { base, [{ min: 'minInclusive', max: 'maxInclusive', over: 'minExclusive', under: 'maxExclusive' }[r.test]]: num } }
  }
}

function conditionOf(r: Row): IdsExceptCondition | null {
  // Nobody touched it: back as it came, with its data type and its way of writing it.
  if (r.raw) { const was = rowOf(r.raw); if (r.kind === 'raw' || JSON.stringify([was.kind, was.set, was.name, was.test, was.values]) === JSON.stringify([r.kind, r.set, r.name, r.test, r.values])) return r.raw }
  const value = valueOf(r), set = r.set.trim(), name = r.name.trim()
  if (value === null) return null
  const v = value ? { value } : {}
  switch (r.kind) {
    case 'property': return name ? { kind: 'property', propertySet: set ? { simpleValue: set } : { restriction: { pattern: '.*' } }, baseName: { simpleValue: name }, ...v } : null
    case 'attribute': return name ? { kind: 'attribute', name: { simpleValue: name }, ...v } : null
    case 'code': return { kind: 'classification', ...(set ? { system: { simpleValue: set } } : {}), ...v }
    case 'material': return { kind: 'material', ...v }
    case 'type': return name ? { kind: 'entity', name: { simpleValue: name.toUpperCase() }, ...(value ? { predefinedType: value } : {}) } : null
    case 'storey': return value ? { kind: 'storey', name: value } : null
    default: return null
  }
}
export const rowReady = (r: Row): boolean => conditionOf(r) !== null
/** The words of the engine for one line, to say it as a sentence. */
export const conditionsOf = (rows: readonly Row[]): IdsExceptCondition[] => rows.flatMap((r) => conditionOf(r) ?? [])

export function formOf(rule: EirRule): Form {
  const spec = specOf(rule.severity === 'ignored' ? { ...rule, severity: 'info' } : rule)!
  const ents = spec.applicability.filter((f) => f.kind === 'entity'), e = ents[0]
  const names = e?.kind === 'entity' ? ('simpleValue' in e.name ? [e.name.simpleValue] : e.name.restriction.enumeration ?? null) : null
  const kind = e?.kind === 'entity' && e.predefinedType ? simple(e.predefinedType) : ''
  const plain = ents.length === 1 && !!names && kind !== null
  return {
    title: spec.name, classes: plain ? names : [], ...(plain || !e ? {} : { about: e }), kind: (plain && kind) || '',
    when: spec.applicability.filter((f) => (plain ? f.kind !== 'entity' : f !== e)).map(rowOf),
    need: spec.requirements.map((q) => ({ ...rowOf(q.facet), how: q.cardinality })),
    except: (rule.except ?? []).map((g) => g.map(rowOf)),
    count: spec.cardinality ?? 'required', severity: rule.severity, tags: rule.tags ?? [], note: rule.note ?? '', ...(rule.quote ? { quote: rule.quote } : {}), ...(rule.ofSet ? { ofSet: true } : {}), ...(rule.giver ? { giver: rule.giver } : {}),
  }
}

export type Missing = 'about' | 'when' | 'need' | 'except'
/** What is left to fill in, the first thing first. */
export function missingIn(f: Form): Missing | null {
  if (!f.classes.length && !f.about) return 'about'
  if (!f.when.every(rowReady)) return 'when'
  if (f.count !== 'prohibited' && !f.need.every(rowReady)) return 'need'
  // "If there is any" and nothing asked of it checks nothing.
  if (f.count === 'optional' && !f.need.length) return 'need'
  if (!f.except.every((g) => g.length > 0 && g.every(rowReady))) return 'except'
  return null
}

/** `was`: the rule that is being changed. Its id, the versions of IFC it is for and what we could not read of it stay. */
export function ruleOf(f: Form, was?: EirRule, name?: string): EirRule | null {
  if (missingIn(f)) return null
  const old = was ? specOf(was.severity === 'ignored' ? { ...was, severity: 'info' } : was) : null
  const before = was ? formOf(was) : null
  const oldEntity = old?.applicability.find((x) => x.kind === 'entity')
  const sameAbout = !!before && JSON.stringify([before.classes, before.kind]) === JSON.stringify([f.classes, f.kind])
  const about: IdsFacet = f.about ?? (sameAbout && oldEntity ? oldEntity : {
    kind: 'entity', name: f.classes.length === 1 ? { simpleValue: f.classes[0].toUpperCase() } : { restriction: { base: 'xs:string', enumeration: f.classes.map((c) => c.toUpperCase()) } },
    ...(f.kind.trim() ? { predefinedType: { simpleValue: f.kind.trim() } } : {}),
  })
  const { except: _, identifier, ...keep } = old ?? { name: '', applicability: [], requirements: [] } as IdsSpecification
  const spec: IdsSpecification = {
    ...keep, ...(identifier && !identifier.startsWith('eir:') ? { identifier } : {}),
    name: f.title.trim() || name || 'Rule', cardinality: f.count, applicability: [about, ...f.when.map((r) => conditionOf(r) as IdsFacet)],
    requirements: f.count === 'prohibited' ? [] : f.need.map((r) => ({ facet: conditionOf(r) as IdsFacet, cardinality: r.how })),
  }
  const rule = ruleOfSpec(spec, f.severity === 'ignored' ? 'info' : f.severity), tags = cleanTags(f.tags), except = f.except.map(conditionsOf)
  return {
    ...rule, id: was?.id ?? rule.id, severity: f.severity,
    ...(except.length ? { except } : {}), ...(tags.length ? { tags } : {}), ...(f.note.trim() ? { note: f.note.trim() } : {}), ...(f.quote ? { quote: f.quote } : {}), ...(f.ofSet && f.count === 'required' ? { ofSet: true } : {}), ...(f.giver ? { giver: f.giver } : {}),
  } as EirRule
}

const valuesIn = (f: Form): string[] => [...f.when, ...f.need, ...f.except.flat()].flatMap((r) => [...r.values, r.name, r.set]).map((x) => x.trim()).filter((x) => x.length > 1)
/**
 * The name says something that the rule does not ask for any more: "Walls → EI60" once it asks for REI60. In the reports it
 * would be a lie, so it is written again. The name that somebody gave, and that is still true, stays.
 */
export function staleTitle(was: Form, now: Form): boolean {
  const there = new Set(valuesIn(now)), has = (v: string): boolean => new RegExp(`(?<![\\p{L}\\d])${v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d])`, 'iu').test(was.title)
  if (valuesIn(was).some((v) => !there.has(v) && has(v))) return true
  // One that was written by the app ("who → what") follows every change, also of the elements it is for.
  const parts = (f: Form): string => JSON.stringify([f.classes, f.about, f.kind, f.when, f.need, f.except, f.count].map((x) => JSON.parse(JSON.stringify(x ?? null, (k, v: unknown) => (k === 'key' || k === 'raw' ? undefined : v)))))
  return / → /.test(was.title) && parts(was) !== parts(now)
}
