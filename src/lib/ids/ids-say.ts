// ─── A specification in plain words ──────────────────────────────────────────
// "Doors, only if External: yes" → "Fire resistance: one of EI30, EI60".
// For lists a person ticks and reads: the technical name goes along, apart.
// Pure. A name we have no word for is said as the file says it.

import { exactOf, examplesOf } from './pattern-examples'
import { ifcClassNameFromUpper } from '../ifc-class-names'
import { isSubtypeOf } from './ifc-hierarchy'
import type { IdsExceptCondition, IdsFacet, IdsRestriction, IdsSpecification, IdsValue } from './ids-types'
import { ELEMENTS, PHRASES, PROPERTIES, SAY_LANGS } from './ids-say-words'

export interface Said {
  /** Which elements it is about. */
  who: string
  /** What they must have, one line each. */
  must: string[]
  /** That there has to be one, when it also asks for something: `must` speaks of the ones there are, and a model without any fails too. */
  least?: string
  /** The same as it is written in the file: classes, sets and names. */
  tech: string
}

const at = (lang: string | undefined): number => Math.max(0, (SAY_LANGS as readonly string[]).indexOf((lang ?? 'en').slice(0, 2)))
const word = (rows: Record<string, string>, key: string, i: number): string | undefined => (Object.prototype.hasOwnProperty.call(rows, key) ? rows[key].split('|')[i] : undefined)

/** Beyond this many kinds the list is "every element" when it reaches across disciplines, or the first ones and a number. */
const FEW = 3, MANY = 12

export function sayer(lang: string | undefined) {
  const i = at(lang)
  const t = (k: keyof typeof PHRASES, vars: Record<string, string | number> = {}): string =>
    PHRASES[k].split('|')[i].replace(/\{(\w+)\}/g, (m, v: string) => (v in vars ? String(vars[v]) : m))
  const list = (l: string[], max = 6): string => l.slice(0, max).join(i === 7 || i === 8 ? '、' : ', ') + (l.length > max ? '…' : '')
  const nf = new Intl.NumberFormat(lang, { maximumFractionDigits: 6 })

  const one = (upper: string): string => { const name = ifcClassNameFromUpper(upper) ?? upper; return word(ELEMENTS, name, i) ?? word(ELEMENTS, name.replace(/Type$/, ''), i) ?? name }
  const prop = (name: string): string => word(PROPERTIES, name, i) ?? name
  const plainValue = (v: string): string => (/^true$/i.test(v) ? t('yes') : /^false$/i.test(v) ? t('no') : v)

  const names = (v: IdsValue): string[] => {
    if ('simpleValue' in v) return [v.simpleValue]
    const { enumeration, pattern } = v.restriction
    // "IFCDUCT|IFCPIPE" is a list written as a pattern.
    return enumeration ?? (!pattern ? [] : /^[\w ]+(\|[\w ]+)+$/.test(pattern) ? pattern.split('|') : [pattern])
  }
  const everything = (l: string[]): boolean =>
    l.some((x) => /^IFC(ELEMENT|PRODUCT|OBJECT|BUILDINGELEMENT|BUILTELEMENT)$/i.test(x) || /^(IFC)?\.\*$/i.test(x))
    || (l.length >= MANY && l.every((x) => !/^IFC\w+$/i.test(x) || isSubtypeOf(x.toUpperCase(), 'IFCELEMENT') || isSubtypeOf(x.toUpperCase(), 'IFCELEMENTTYPE')))

  function classes(l: string[]): string {
    if (!l.length || everything(l)) return t('all')
    const w = [...new Set(l.map(one))]
    return w.length > FEW + 1 ? t('more', { a: list(w.slice(0, FEW)), n: w.length - FEW }) : list(w)
  }

  /** "Fire resistance" and what is asked of it. */
  function value(p: string, v: IdsValue | undefined): string {
    if (!v) return t('filled', { p })
    if ('simpleValue' in v) return t('is', { p, v: plainValue(v.simpleValue) })
    const r: IdsRestriction = v.restriction
    if (r.enumeration?.length) return r.enumeration.length === 1 ? t('is', { p, v: plainValue(r.enumeration[0]) }) : t('oneOf', { p, v: list(r.enumeration.map(plainValue)) })
    if (r.pattern && /^(\.[+*]|\\?S\+?|\.\{1,\}|\.\+\??)$/.test(r.pattern)) return t('filled', { p })
    if (r.pattern) {
      const exact = exactOf(r.pattern), eg = exact ? null : examplesOf(r.pattern)
      return exact ? t(exact.length > 1 ? 'oneOf' : 'is', { p, v: list(exact) }) : eg ? t('eg', { p, v: list(eg) }) : t('like', { p, v: r.pattern })
    }
    const lo = r.minInclusive ?? r.minExclusive, hi = r.maxInclusive ?? r.maxExclusive
    if (lo !== undefined && hi !== undefined) return t('between', { p, a: nf.format(lo), b: nf.format(hi) })
    if (r.minExclusive !== undefined) return t('gt', { p, v: nf.format(r.minExclusive) })
    if (r.minInclusive !== undefined) return t('ge', { p, v: nf.format(r.minInclusive) })
    if (r.maxExclusive !== undefined) return t('lt', { p, v: nf.format(r.maxExclusive) })
    if (r.maxInclusive !== undefined) return t('le', { p, v: nf.format(r.maxInclusive) })
    return t('filled', { p })
  }

  function facet(f: IdsFacet): string {
    switch (f.kind) {
      case 'entity': return `${classes(names(f.name))}${f.predefinedType ? ` (${list(names(f.predefinedType))})` : ''}`
      case 'attribute': return value(list(names(f.name).map(prop)), f.value)
      case 'property': {
        const any = 'restriction' in f.baseName && /^\.[*+]$/.test(f.baseName.restriction.pattern ?? '')
        return any && !f.value ? t('set', { s: list(names(f.propertySet)) }) : value(list(names(f.baseName).map(prop)), f.value)
      }
      case 'classification': {
        const s = f.system ? list(names(f.system)) : '', p = s && !/[\\[\](){}.*+?|^$]/.test(s) ? t('codeOf', { s }) : t('code')
        return f.value ? value(p, f.value) : t('filled', { p })
      }
      case 'material': return value(t('material'), f.value)
      case 'partOf': {
        const l = f.entity ? names(f.entity.name) : []
        if ((!l.length && /SERVICES/i.test(f.relation ?? '')) || l.some((x) => /^IFC(DISTRIBUTION|BUILDING|STRUCTURAL)?SYSTEM$/i.test(x))) return t('system')
        return l.length ? t('inside', { x: classes(l) }) : t('part')
      }
    }
  }

  const label = (f: IdsFacet): string => (f.kind === 'property' ? list(names(f.baseName).map(prop)) : f.kind === 'attribute' ? list(names(f.name).map(prop)) : '')

  const group = (g: readonly IdsExceptCondition[]): string => g.map((c) => (c.kind === 'storey' ? value(t('storey'), c.name) : facet(c))).join(' · ')

  function say(spec: IdsSpecification): Said {
    const ents = spec.applicability.filter((f) => f.kind === 'entity'), others = spec.applicability.filter((f) => f.kind !== 'entity')
    let who = ents.length ? ents.map(facet).join(' · ') : t('all')
    if (others.length) who = t('where', { a: who, c: others.map(facet).join(' · ') })
    if (spec.except?.length) who = t('except', { a: who, c: spec.except.map(group).join(i === 7 || i === 8 ? '；' : '; ') })
    // Several things that only have to be there are one line, not six.
    const only = spec.requirements.filter((r) => r.cardinality === 'required' && (r.facet.kind === 'property' || r.facet.kind === 'attribute') && facet(r.facet) === t('filled', { p: label(r.facet) }))
    const must = (only.length > 1 ? spec.requirements.filter((r) => !only.includes(r)) : spec.requirements).map((r) => {
      const x = facet(r.facet)
      // "Must be a door" said of doors by the schema of the file is noise; a prohibited thing is said by its name, not by its value.
      return r.cardinality === 'prohibited' ? t('not', { x: x.replace(new RegExp(`[:：]\\s*${t('filled', { p: '' }).replace(/^[\s:：]+/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`), '') }) : r.cardinality === 'optional' ? t('ifThere', { x }) : x
    })
    if (only.length > 1) must.unshift(t('filledAll', { v: list([...new Set(only.map((r) => label(r.facet)))], 12) }))
    if (spec.cardinality === 'prohibited') must.splice(0, must.length, t('none'))
    else if (!must.length && !spec.unread) must.push(t('some'))
    if (spec.unread) must.push(t('unread'))
    const raw = (f: IdsFacet): string => f.kind === 'entity' ? list(names(f.name).map((x) => ifcClassNameFromUpper(x) ?? x), 4)
      : f.kind === 'attribute' ? list(names(f.name)) : f.kind === 'property' ? `${list(names(f.propertySet))}.${list(names(f.baseName))}`
        : f.kind === 'classification' ? (f.system ? list(names(f.system)) : 'IfcClassification') : f.kind === 'material' ? 'IfcMaterial' : f.relation ?? 'partOf'
    return { who, must, ...(spec.cardinality === 'required' && spec.requirements.length && !spec.unread ? { least: t('some') } : {}), tech: [...spec.applicability.map(raw), '→', ...spec.requirements.map((r) => raw(r.facet))].join(' · ').replace(' · → · ', ' → ').replace(/ · →$/, '') }
  }
  /** One condition alone, or several of them joined. */
  return Object.assign(say, { conditions: group })
}

/** The names people know, for lists to choose from: `IfcDoor` and "Doors". */
export const elementWords = (lang: string): Array<{ name: string; word: string }> => Object.keys(ELEMENTS).map((name) => ({ name, word: ELEMENTS[name].split('|')[at(lang)] }))
export const propertyWords = (lang: string): Array<{ name: string; word: string }> => Object.keys(PROPERTIES).map((name) => ({ name, word: PROPERTIES[name].split('|')[at(lang)] }))
