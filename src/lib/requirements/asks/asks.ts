// ─── What clients ask for again and again ────────────────────────────────────
// Read in 76 published documents: tenders, client manuals and requirement files
// (31 from the south, 45 from the north; ronda-avances/reglas-oficiales). `seen`
// is in how many of them we read that request: a guide to order the list, not a
// survey. They are common ideas written by us, not the text of any publisher.
//
// Each one becomes IDS specifications that any checker understands: "every
// element" is written as the list of classes, because an IDS has no word for it.

import type { IdsFacet, IdsRequirement, IdsSpecification, IdsValue } from '../../ids/ids-types'
import { ifcClassNameFromUpper } from '../../ifc-class-names'

export const ASK_VERSIONS = ['IFC4', 'IFC4X3_ADD2', 'IFC2X3'] as const
export type AskVersion = (typeof ASK_VERSIONS)[number]
export type AskGroup = 'identify' | 'rooms' | 'behave' | 'measure' | 'deliver'

export type AskField =
  /** Free text with the usual answers offered. */
  | { id: string; kind: 'text'; options?: readonly string[]; need?: boolean }
  /** One or more examples, separated by commas, from which the form is worked out. */
  | { id: string; kind: 'example'; hint: string }
  /** The only values allowed, separated by commas. */
  | { id: string; kind: 'list'; hint: string; start?: string }

export type AskAnswers = Record<string, string>
export interface Ask {
  id: string
  group: AskGroup
  seen: number
  fields?: readonly AskField[]
  build: (v: AskVersion, a: AskAnswers) => IdsSpecification[]
}
export const DOCUMENTS_READ = 76

// ── Classes ──────────────────────────────────────────────────────────────────

const BUILT = ['WALL', 'WALLSTANDARDCASE', 'CURTAINWALL', 'SLAB', 'ROOF', 'COLUMN', 'BEAM', 'MEMBER', 'PLATE', 'FOOTING', 'PILE', 'DOOR', 'WINDOW', 'COVERING', 'STAIR', 'STAIRFLIGHT', 'RAMP', 'RAMPFLIGHT', 'RAILING', 'BUILDINGELEMENTPROXY']
const SERVICES_4 = ['PIPESEGMENT', 'PIPEFITTING', 'DUCTSEGMENT', 'DUCTFITTING', 'CABLECARRIERSEGMENT', 'CABLECARRIERFITTING', 'CABLESEGMENT', 'VALVE', 'DAMPER', 'PUMP', 'FAN', 'BOILER', 'CHILLER', 'UNITARYEQUIPMENT', 'TANK', 'AIRTERMINAL', 'SPACEHEATER', 'SANITARYTERMINAL', 'WASTETERMINAL', 'FIRESUPPRESSIONTERMINAL', 'LIGHTFIXTURE', 'OUTLET', 'SWITCHINGDEVICE', 'ELECTRICDISTRIBUTIONBOARD', 'SENSOR']
const SERVICES_2 = ['FLOWSEGMENT', 'FLOWFITTING', 'FLOWTERMINAL', 'FLOWCONTROLLER', 'FLOWMOVINGDEVICE', 'FLOWSTORAGEDEVICE', 'FLOWTREATMENTDEVICE', 'ENERGYCONVERSIONDEVICE', 'DISTRIBUTIONCONTROLELEMENT']
const EQUIPMENT_4 = ['PUMP', 'FAN', 'BOILER', 'CHILLER', 'UNITARYEQUIPMENT', 'TANK', 'VALVE', 'DAMPER', 'ELECTRICDISTRIBUTIONBOARD']
const EQUIPMENT_2 = ['FLOWMOVINGDEVICE', 'FLOWSTORAGEDEVICE', 'ENERGYCONVERSIONDEVICE', 'FLOWCONTROLLER']

const built = (v: AskVersion): string[] => (v === 'IFC4X3_ADD2' ? BUILT.filter((x) => x !== 'WALLSTANDARDCASE') : BUILT)
const services = (v: AskVersion): string[] => (v === 'IFC2X3' ? SERVICES_2 : SERVICES_4)
const everything = (v: AskVersion): string[] => [...built(v), ...services(v), v === 'IFC2X3' ? 'FURNISHINGELEMENT' : 'FURNITURE']
/** Those a checker finds as walls, whatever the version calls them. */
const wall = (v: AskVersion): string[] => (v === 'IFC4X3_ADD2' ? ['WALL'] : ['WALL', 'WALLSTANDARDCASE'])

// ── Building a specification ─────────────────────────────────────────────────

const is = (s: string): IdsValue => ({ simpleValue: s })
const oneOf = (l: string[]): IdsValue => (l.length === 1 ? is(l[0]) : { restriction: { base: 'xs:string', enumeration: l } })
const like = (pattern: string): IdsValue => ({ restriction: { base: 'xs:string', pattern } })
const positive: IdsValue = { restriction: { base: 'xs:double', minExclusive: 0 } }

const entity = (l: string[]): IdsFacet => ({ kind: 'entity', name: oneOf(l.map((x) => `IFC${x}`)) })
const prop = (set: IdsValue, name: string, value?: IdsValue): IdsFacet => ({ kind: 'property', propertySet: set, baseName: is(name), ...(value ? { value } : {}) })
const attr = (name: string, value: IdsValue = like('.+')): IdsFacet => ({ kind: 'attribute', name: is(name), value })

/** Optional: a model without ramps does not fail for having none. `must`: the model has to have one. */
function spec(v: AskVersion, which: string[] | IdsFacet[], needs: IdsFacet[], must = false): IdsSpecification {
  const applicability = typeof which[0] === 'string' ? [entity(which as string[])] : (which as IdsFacet[])
  return { name: '', ifcVersions: [v], cardinality: must ? 'required' : 'optional', applicability, requirements: needs.map((facet): IdsRequirement => ({ facet, cardinality: 'required' })) }
}

const COMMON: Record<string, string> = { WALL: 'Wall', SLAB: 'Slab', ROOF: 'Roof', DOOR: 'Door', WINDOW: 'Window', CURTAINWALL: 'CurtainWall', COLUMN: 'Column', BEAM: 'Beam', FOOTING: 'Footing', STAIR: 'Stair', RAMP: 'Ramp' }
const common = (v: AskVersion, l: string[], name: string, value?: IdsValue): IdsSpecification[] =>
  l.map((c) => spec(v, c === 'WALL' ? wall(v) : [c], [prop(is(`Pset_${COMMON[c]}Common`), name, value)]))

/** The base quantities have a name of their own since IFC4; many programs still write the old one. */
const quantity = (v: AskVersion, c: string, names: string[]): IdsSpecification => {
  const set = v === 'IFC2X3' ? is('BaseQuantities') : oneOf([`Qto_${c === 'SPACE' ? 'Space' : COMMON[c]}BaseQuantities`, 'BaseQuantities'])
  return spec(v, c === 'WALL' ? wall(v) : [c], names.map((n) => prop(set, n, positive)))
}

export const splitList = (s: string | undefined): string[] => [...new Set((s ?? '').split(/[,;\n]/).map((x) => x.trim()).filter(Boolean))]
const text = (s: string | undefined): string => (s ?? '').trim()

/**
 * "P01" → `[A-Z]\d{2}`: the form of the examples, so that nobody writes a
 * pattern. Two examples of the same form give one; different forms, either.
 */
export function patternFromExamples(examples: string[]): string | null {
  const one = (s: string): string => s.replace(/\p{Lu}+|\p{Ll}+|\d+|[^\p{Lu}\p{Ll}\d]/gu, (m) => {
    const n = m.length > 1 ? `{${m.length}}` : ''
    if (/^\d/.test(m)) return `[0-9]${n}`
    if (/^\p{Lu}/u.test(m)) return `${/^[A-Z]+$/.test(m) ? '[A-Z]' : '\\p{Lu}'}${n}`
    if (/^\p{Ll}/u.test(m)) return /^[a-z]+$/.test(m) ? '[a-z]+' : '\\p{Ll}+'
    return m.replace(/[.\\?*+{}()[\]|]/g, '\\$&')
  })
  const forms = [...new Set(examples.map((e) => e.trim()).filter(Boolean).map(one))]
  return forms.length ? (forms.length === 1 ? forms[0] : `(${forms.join('|')})`) : null
}
const named = (s: string | undefined): IdsValue => { const p = patternFromExamples(splitList(s)); return like(p ?? '.+') }

// ── The list ─────────────────────────────────────────────────────────────────

const SYSTEMS = ['GuBIMClass', 'Uniclass 2015', 'OmniClass', 'NL-SfB', 'DIN 276', 'NS 3451', 'SCFclass'] as const

export const ASKS: readonly Ask[] = [
  { id: 'code', group: 'identify', seen: 35, fields: [{ id: 'system', kind: 'text', options: SYSTEMS }],
    build: (v, a) => [spec(v, everything(v), [{ kind: 'classification', ...(text(a.system) ? { system: is(text(a.system)) } : {}) }])] },
  { id: 'storeys', group: 'identify', seen: 15, fields: [{ id: 'example', kind: 'example', hint: 'P01, PB, S1' }],
    build: (v, a) => [spec(v, ['BUILDINGSTOREY'], [attr('Name', named(a.example))], true)] },
  { id: 'project', group: 'identify', seen: 11,
    build: (v) => [spec(v, ['PROJECT'], [attr('Name')], true), spec(v, ['SITE'], [attr('Name')], true), spec(v, ['BUILDING'], [attr('Name')], true)] },
  { id: 'kind', group: 'identify', seen: 10,
    build: (v) => [{ ...spec(v, ['BUILDINGELEMENTPROXY'], []), cardinality: 'prohibited' }] },
  { id: 'names', group: 'identify', seen: 5, fields: [{ id: 'example', kind: 'example', hint: 'MUR-001' }],
    build: (v, a) => [spec(v, everything(v), [attr('Name', named(a.example))])] },

  { id: 'rooms', group: 'rooms', seen: 19, fields: [{ id: 'example', kind: 'example', hint: '01.DJM.101' }],
    build: (v, a) => [spec(v, ['SPACE'], [attr('Name', named(a.example)), attr('LongName')], true)] },
  { id: 'areas', group: 'rooms', seen: 11, build: (v) => [{ ...quantity(v, 'SPACE', ['NetFloorArea']), cardinality: 'required' }] },
  { id: 'zones', group: 'rooms', seen: 3,
    build: (v) => [spec(v, ['SPACE'], [{ kind: 'partOf', relation: 'IFCRELASSIGNSTOGROUP', entity: { kind: 'entity', name: is('IFCZONE') } }])] },

  { id: 'outside', group: 'behave', seen: 13, build: (v) => common(v, ['WALL', 'SLAB', 'ROOF', 'DOOR', 'WINDOW', 'CURTAINWALL'], 'IsExternal') },
  { id: 'bearing', group: 'behave', seen: 11, build: (v) => common(v, ['WALL', 'SLAB', 'COLUMN', 'BEAM'], 'LoadBearing') },
  { id: 'fire', group: 'behave', seen: 9, fields: [{ id: 'values', kind: 'list', hint: 'EI 60, EI 90, REI 120' }],
    build: (v, a) => { const l = splitList(a.values); return common(v, ['WALL', 'SLAB', 'COLUMN', 'BEAM', 'DOOR'], 'FireRating', l.length ? oneOf(l) : undefined) } },
  { id: 'heat', group: 'behave', seen: 5,
    build: (v) => ['WALL', 'ROOF', 'DOOR', 'WINDOW'].map((c) => {
      const set = is(`Pset_${COMMON[c]}Common`)
      return spec(v, [entity(c === 'WALL' ? wall(v) : [c]), prop(set, 'IsExternal', is('true'))], [prop(set, 'ThermalTransmittance', positive)])
    }) },
  { id: 'escape', group: 'behave', seen: 5,
    build: (v) => [spec(v, ['DOOR'], [prop(is('Pset_DoorCommon'), 'FireExit'), prop(is('Pset_DoorCommon'), 'HandicapAccessible')])] },

  { id: 'quantities', group: 'measure', seen: 15,
    build: (v) => [quantity(v, 'WALL', ['NetSideArea', 'NetVolume']), quantity(v, 'SLAB', ['NetArea', 'NetVolume']), quantity(v, 'COLUMN', ['Length', 'NetVolume']), quantity(v, 'BEAM', ['Length', 'NetVolume']), quantity(v, 'DOOR', ['Width', 'Height']), quantity(v, 'WINDOW', ['Width', 'Height'])] },
  { id: 'budget', group: 'measure', seen: 11, fields: [{ id: 'set', kind: 'text', need: true }, { id: 'property', kind: 'text', need: true }],
    build: (v, a) => [spec(v, everything(v), [prop(is(text(a.set)), text(a.property))])] },
  { id: 'material', group: 'measure', seen: 8,
    build: (v) => [spec(v, built(v).filter((x) => !/^(STAIR|RAMP|ROOF|CURTAINWALL|BUILDINGELEMENTPROXY)$/.test(x)), [{ kind: 'material' }])] },

  { id: 'own', group: 'deliver', seen: 11, fields: [{ id: 'set', kind: 'text', need: true }, { id: 'properties', kind: 'list', hint: '' }],
    build: (v, a) => { const l = splitList(a.properties), set = is(text(a.set)); return [spec(v, everything(v), l.length ? l.map((n) => prop(set, n)) : [{ kind: 'property', propertySet: set, baseName: like('.+') }])] } },
  { id: 'phase', group: 'deliver', seen: 10, fields: [{ id: 'values', kind: 'list', hint: 'NEW, EXISTING, DEMOLISH, TEMPORARY' }],
    build: (v, a) => { const l = splitList(a.values); return common(v, ['WALL', 'SLAB', 'COLUMN', 'BEAM', 'DOOR', 'WINDOW'], 'Status', l.length ? oneOf(l) : undefined) } },
  { id: 'systems', group: 'deliver', seen: 8,
    build: (v) => [spec(v, services(v), [{ kind: 'partOf', relation: 'IFCRELASSIGNSTOGROUP', entity: { kind: 'entity', name: oneOf(v === 'IFC2X3' ? ['IFCSYSTEM'] : ['IFCDISTRIBUTIONSYSTEM', 'IFCSYSTEM', 'IFCDISTRIBUTIONCIRCUIT']) } }])] },
  { id: 'upkeep', group: 'deliver', seen: 8,
    build: (v) => [spec(v, v === 'IFC2X3' ? EQUIPMENT_2 : EQUIPMENT_4, ['Manufacturer', 'ModelLabel'].map((n) => prop(is('Pset_ManufacturerTypeInformation'), n)))] },
  { id: 'certified', group: 'deliver', seen: 6, fields: [{ id: 'set', kind: 'text', need: true }, { id: 'properties', kind: 'list', hint: 'OBR_Certificado, OBR_Ejecutado' }],
    build: (v, a) => { const l = splitList(a.properties), set = is(text(a.set)); return l.length ? [spec(v, everything(v), l.map((n) => prop(set, n)))] : [] } },
]

/** What a request still needs from the person before it can be checked. */
export const missing = (ask: Ask, a: AskAnswers, v: AskVersion): AskField[] => {
  const l = (ask.fields ?? []).filter((f) => f.kind === 'text' && f.need && !text(a[f.id]))
  if (ask.id === 'certified' && !splitList(a.properties).length) l.push(ask.fields![1])
  // "Status" of the common sets came with IFC4.
  return ask.id === 'phase' && v === 'IFC2X3' ? [...(ask.fields ?? [])] : l
}

/** The specifications of a request with a name each: "Fire resistance · IfcDoor". */
export function askSpecs(ask: Ask, v: AskVersion, a: AskAnswers, title: string): IdsSpecification[] {
  if (missing(ask, a, v).length) return []
  const list = ask.build(v, a)
  return list.map((s) => {
    const e = s.applicability[0], n = e.kind === 'entity' ? ('simpleValue' in e.name ? e.name.simpleValue : e.name.restriction.enumeration?.[0]) : undefined
    return { ...s, name: list.length > 1 && n ? `${title} · ${ifcClassNameFromUpper(n) ?? n}` : title }
  })
}

/** Ticked from the start: what most documents ask and needs no answer. */
export const usual = (v: AskVersion): string[] => ASKS.filter((x) => x.seen >= 10 && !missing(x, {}, v).length).map((x) => x.id)
