// â”€â”€â”€ ids-author.ts â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Pure helpers behind the visual IDS editor (/delivery/ â†’ "1. Requirements"):
// blank facets, draft validation against the IDS 1.0 rules the engine and the
// XSD enforce, "learn from model" suggestions built from gathered elements,
// starter templates and a semantic normaliser used by the round-trip tests.
// No React, no i18n: callers pass a translator for template names.

import type {
  IdsCardinality, IdsDocument, IdsElement, IdsFacet, IdsRequirement, IdsSpecification, IdsValue,
} from './ids-types'

export const IDS_FACET_KINDS = ['entity', 'attribute', 'property', 'classification', 'material', 'partOf'] as const
export type IdsFacetKind = (typeof IDS_FACET_KINDS)[number]

/** IDS 1.0 `ifcVersion` enumeration. */
export const IDS_IFC_VERSIONS = ['IFC2X3', 'IFC4', 'IFC4X3_ADD2'] as const

/** IDS 1.0 partOf relations. */
export const IDS_PARTOF_RELATIONS = [
  'IFCRELAGGREGATES', 'IFCRELASSIGNSTOGROUP', 'IFCRELCONTAINEDINSPATIALSTRUCTURE', 'IFCRELNESTS',
  'IFCRELVOIDSELEMENT IFCRELFILLSELEMENT',
] as const

export const IDS_CARDINALITIES: IdsCardinality[] = ['required', 'optional', 'prohibited']

export function blankFacet(kind: IdsFacetKind): IdsFacet {
  switch (kind) {
    case 'entity': return { kind, name: { simpleValue: 'IFCWALL' } }
    case 'attribute': return { kind, name: { simpleValue: 'Name' } }
    case 'property': return { kind, propertySet: { simpleValue: 'Pset_' }, baseName: { simpleValue: '' } }
    case 'classification': return { kind }
    case 'material': return { kind }
    case 'partOf': return { kind, relation: 'IFCRELCONTAINEDINSPATIALSTRUCTURE', entity: { kind: 'entity', name: { simpleValue: 'IFCBUILDINGSTOREY' } } }
  }
}

export function blankSpec(name: string): IdsSpecification {
  return {
    name,
    ifcVersions: [...IDS_IFC_VERSIONS],
    applicability: [blankFacet('entity')],
    requirements: [{ facet: blankFacet('attribute'), cardinality: 'required' }],
  }
}

// â”€â”€ Validation â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export type DraftIssueCode =
  | 'noSpecs' | 'specName' | 'noApplicability' | 'noIfcVersion' | 'emptyValue'
  | 'badEntity' | 'badPattern' | 'badBounds' | 'badLength' | 'emptyEnumeration' | 'badDataType'
  | 'badRelation' | 'notNumber'

export interface DraftIssue {
  code: DraftIssueCode
  spec: number
  /** 'a<i>' applicability facet i, 'r<i>' requirement i, undefined = spec level. */
  facet?: string
}

function valueIssues(v: IdsValue | undefined, required: boolean): DraftIssueCode[] {
  if (!v) return required ? ['emptyValue'] : []
  if ('simpleValue' in v) return v.simpleValue.trim() === '' ? ['emptyValue'] : []
  const r = v.restriction
  const out: DraftIssueCode[] = []
  const has = (r.enumeration?.length ?? 0) > 0 || r.pattern != null
    || [r.minInclusive, r.maxInclusive, r.minExclusive, r.maxExclusive, r.minLength, r.maxLength, r.length].some((x) => x != null)
  if (!has) out.push(r.enumeration ? 'emptyEnumeration' : 'emptyValue')
  if (r.enumeration && r.enumeration.some((e) => e.trim() === '')) out.push('emptyEnumeration')
  if (r.pattern != null) {
    if (r.pattern === '') out.push('badPattern')
    else try { new RegExp(r.pattern) } catch { out.push('badPattern') }
  }
  for (const k of ['minInclusive', 'maxInclusive', 'minExclusive', 'maxExclusive', 'minLength', 'maxLength', 'length'] as const) {
    const n = r[k]
    if (n != null && !Number.isFinite(n)) out.push('notNumber')
    else if (n != null && r.base === 'xs:integer' && k.endsWith('clusive') && !Number.isInteger(n)) out.push('notNumber')
  }
  const lo = r.minInclusive ?? r.minExclusive
  const hi = r.maxInclusive ?? r.maxExclusive
  if (lo != null && hi != null && lo > hi) out.push('badBounds')
  if (r.minLength != null && r.maxLength != null && r.minLength > r.maxLength) out.push('badLength')
  for (const k of ['minLength', 'maxLength', 'length'] as const) {
    const n = r[k]
    if (n != null && (n < 0 || !Number.isInteger(n))) out.push('badLength')
  }
  return out
}

const ENTITY_RE = /^IFC[A-Z0-9_]+$/

function facetIssues(f: IdsFacet): DraftIssueCode[] {
  switch (f.kind) {
    case 'entity': {
      const out = valueIssues(f.name, true)
      if ('simpleValue' in f.name && f.name.simpleValue && !ENTITY_RE.test(f.name.simpleValue)) out.push('badEntity')
      if ('restriction' in f.name) for (const e of f.name.restriction.enumeration ?? []) if (!ENTITY_RE.test(e)) out.push('badEntity')
      return out.concat(valueIssues(f.predefinedType, false))
    }
    case 'attribute': return [...valueIssues(f.name, true), ...valueIssues(f.value, false)]
    case 'property': {
      const out = [...valueIssues(f.propertySet, true), ...valueIssues(f.baseName, true), ...valueIssues(f.value, false)]
      if (f.dataType && !ENTITY_RE.test(f.dataType)) out.push('badDataType')
      return out
    }
    case 'classification': return [...valueIssues(f.system, false), ...valueIssues(f.value, false)]
    case 'material': return valueIssues(f.value, false)
    case 'partOf': {
      const out: DraftIssueCode[] = []
      if (f.relation && !(IDS_PARTOF_RELATIONS as readonly string[]).includes(f.relation)) out.push('badRelation')
      if (!f.entity) out.push('emptyValue')
      else out.push(...facetIssues(f.entity))
      return out
    }
  }
}

/** Every rule the IDS 1.0 XSD + this engine enforce that a form can break. Empty = exportable. */
export function validateDraft(doc: IdsDocument): DraftIssue[] {
  const issues: DraftIssue[] = []
  if (!doc.specifications.length) issues.push({ code: 'noSpecs', spec: -1 })
  doc.specifications.forEach((s, spec) => {
    if (!s.name.trim()) issues.push({ code: 'specName', spec })
    if (!s.applicability.length) issues.push({ code: 'noApplicability', spec })
    if (s.ifcVersions && s.ifcVersions.length === 0) issues.push({ code: 'noIfcVersion', spec })
    s.applicability.forEach((f, i) => facetIssues(f).forEach((code) => issues.push({ code, spec, facet: `a${i}` })))
    s.requirements.forEach((r, i) => facetIssues(r.facet).forEach((code) => issues.push({ code, spec, facet: `r${i}` })))
  })
  return issues
}

export function facetCount(doc: IdsDocument): number {
  return doc.specifications.reduce((n, s) => n + s.applicability.length + s.requirements.length, 0)
}

// â”€â”€ Semantic normalisation (round-trip) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

// --- Reordering ---

/** A copy of `list` with item `from` moved to index `to` (clamped). Out-of-range `from` -> unchanged copy. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const out = [...list]
  if (from < 0 || from >= out.length) return out
  const dest = Math.max(0, Math.min(out.length - 1, to))
  const [it] = out.splice(from, 1)
  out.splice(dest, 0, it)
  return out
}

// --- Range base type ---

export const RANGE_BASES = ['xs:double', 'xs:integer'] as const
export type RangeBase = (typeof RANGE_BASES)[number]

/** IFC value types whose values are whole numbers. */
const INTEGER_TYPES = new Set(['IFCINTEGER', 'IFCCOUNTMEASURE', 'IFCDAYINMONTHNUMBER', 'IFCMONTHINYEARNUMBER', 'IFCYEARNUMBER', 'IFCTIMESTAMP', 'IFCDIMENSIONCOUNT', 'IFCCARDINALPOINTREFERENCE'])

/** xs:integer for integer IFC types, xs:double for any other (or unknown) data type. */
export function rangeBaseFor(dataType: string | undefined): RangeBase {
  return dataType && INTEGER_TYPES.has(dataType.toUpperCase()) ? 'xs:integer' : 'xs:double'
}

function normValue(v: IdsValue | undefined): unknown {
  if (!v) return undefined
  if ('simpleValue' in v) return { s: v.simpleValue }
  const r = v.restriction
  const o: Record<string, unknown> = {}
  for (const [k, val] of Object.entries(r)) {
    if (val == null || k === 'base') continue
    if (Array.isArray(val) && val.length === 0) continue
    o[k] = Array.isArray(val) ? [...val].sort() : val
  }
  return { r: o }
}

function normFacet(f: IdsFacet): unknown {
  switch (f.kind) {
    case 'entity': return { k: f.kind, n: normValue(f.name), p: normValue(f.predefinedType) }
    case 'attribute': return { k: f.kind, n: normValue(f.name), v: normValue(f.value) }
    case 'property': return { k: f.kind, ps: normValue(f.propertySet), n: normValue(f.baseName), v: normValue(f.value), d: f.dataType?.toUpperCase() }
    case 'classification': return { k: f.kind, s: normValue(f.system), v: normValue(f.value) }
    case 'material': return { k: f.kind, v: normValue(f.value) }
    case 'partOf': return { k: f.kind, r: f.relation, e: f.entity ? normFacet(f.entity) : undefined }
  }
}

/** A JSON-comparable view of a document's checking semantics (ignores formatting and defaults). */
export function normalizeIds(doc: IdsDocument): unknown {
  return doc.specifications.map((s) => ({
    name: s.name,
    v: [...(s.ifcVersions?.length ? s.ifcVersions : IDS_IFC_VERSIONS)].map((x) => x.toUpperCase()).sort(),
    c: s.cardinality ?? 'required',
    id: s.identifier, d: s.description, i: s.instructions,
    a: s.applicability.map(normFacet),
    q: s.requirements.map((r: IdsRequirement) => ({ c: r.cardinality, f: normFacet(r.facet) })),
    x: s.except?.map((g) => g.map((c) => (c.kind === 'storey' ? { k: c.kind, v: normValue(c.name) } : normFacet(c)))),
  }))
}

// â”€â”€ Learn from model â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export interface ModelPropertyStat {
  pset: string; name: string; count: number; dataType?: string
  /** Up to PROFILE_SAMPLE_CAP distinct example values (each ≤ PROFILE_SAMPLE_LEN chars). */
  samples?: string[]
}
export interface ModelClassStat {
  ifcClass: string
  count: number
  properties: ModelPropertyStat[]
  withMaterial: number
  withClassification: number
  withName: number
}
export interface ModelProfile {
  classes: ModelClassStat[]
  classificationSystems: Array<{ system: string; count: number }>
}

/** Probe IDS that makes the worker gather every element with psets, classifications and materials. */
export function learnProbeDoc(): IdsDocument {
  return {
    title: 'probe',
    specifications: [{
      name: 'probe',
      cardinality: 'optional',
      applicability: [{ kind: 'entity', name: { restriction: { pattern: 'IFC.*' } } }],
      requirements: [
        { facet: { kind: 'property', propertySet: { restriction: { pattern: '.*' } }, baseName: { restriction: { pattern: '.*' } } }, cardinality: 'optional' },
        { facet: { kind: 'classification' }, cardinality: 'optional' },
        { facet: { kind: 'material' }, cardinality: 'optional' },
      ],
    }],
  }
}

/** Distinct sample values kept per property, and their max length — keeps the worker's reply small. */
export const PROFILE_SAMPLE_CAP = 5
export const PROFILE_SAMPLE_LEN = 60

const SKIP_CLASSES = new Set(['IFCOPENINGELEMENT', 'IFCSPACE', 'IFCSITE', 'IFCBUILDING', 'IFCBUILDINGSTOREY', 'IFCPROJECT', 'IFCANNOTATION', 'IFCGRID'])

/** Aggregate gathered elements into per-class statistics (one pass, no model access). */
export function profileModel(elements: IdsElement[]): ModelProfile {
  const classes = new Map<string, { count: number; props: Map<string, ModelPropertyStat>; mat: number; cls: number; name: number }>()
  const systems = new Map<string, number>()
  for (const el of elements) {
    if (SKIP_CLASSES.has(el.ifcClass) || el.ifcClass.endsWith('TYPE')) continue
    let c = classes.get(el.ifcClass)
    if (!c) { c = { count: 0, props: new Map(), mat: 0, cls: 0, name: 0 }; classes.set(el.ifcClass, c) }
    c.count++
    if (el.materials?.length) c.mat++
    if (el.classifications?.length) c.cls++
    if (el.name && el.name.trim()) c.name++
    for (const cl of el.classifications ?? []) if (cl.system) systems.set(cl.system, (systems.get(cl.system) ?? 0) + 1)
    for (const [pset, props] of Object.entries(el.psets ?? {})) {
      for (const name of Object.keys(props)) {
        const key = `${pset}\u0000${name}`
        const p = c.props.get(key)
        let stat = p
        if (stat) stat.count++
        else { stat = { pset, name, count: 1, dataType: el.psetTypes?.[pset]?.[name] }; c.props.set(key, stat) }
        if (!stat.dataType) stat.dataType = el.psetTypes?.[pset]?.[name]
        const raw = props[name]
        if (raw != null && raw !== '' && (stat.samples?.length ?? 0) < PROFILE_SAMPLE_CAP) {
          const v = String(raw).slice(0, PROFILE_SAMPLE_LEN)
          const list = stat.samples ?? (stat.samples = [])
          if (!list.includes(v)) list.push(v)
        }
      }
    }
  }
  return {
    classes: [...classes.entries()]
      .map(([ifcClass, c]) => ({
        ifcClass, count: c.count, withMaterial: c.mat, withClassification: c.cls, withName: c.name,
        properties: [...c.props.values()].sort((a, b) => b.count - a.count || a.pset.localeCompare(b.pset) || a.name.localeCompare(b.name)),
      }))
      .sort((a, b) => b.count - a.count),
    classificationSystems: [...systems.entries()].map(([system, count]) => ({ system, count })).sort((a, b) => b.count - a.count),
  }
}

export type Suggestion =
  | { kind: 'property'; ifcClass: string; pset: string; name: string; dataType?: string; coverage: number }
  | { kind: 'material'; ifcClass: string; coverage: number }
  | { kind: 'classification'; ifcClass: string; system?: string; coverage: number }
  | { kind: 'name'; ifcClass: string; coverage: number }

export function suggestionKey(s: Suggestion): string {
  return s.kind === 'property' ? `${s.ifcClass}|p|${s.pset}|${s.name}` : `${s.ifcClass}|${s.kind}`
}

/** Candidate requirements per class: name, material, classification, then properties by coverage. */
export function suggestFromProfile(profile: ModelProfile, maxPropsPerClass = 12): Suggestion[] {
  const out: Suggestion[] = []
  const sys = profile.classificationSystems[0]?.system
  for (const c of profile.classes) {
    out.push({ kind: 'name', ifcClass: c.ifcClass, coverage: c.withName / c.count })
    if (c.withMaterial) out.push({ kind: 'material', ifcClass: c.ifcClass, coverage: c.withMaterial / c.count })
    if (c.withClassification) out.push({ kind: 'classification', ifcClass: c.ifcClass, system: sys, coverage: c.withClassification / c.count })
    for (const p of c.properties.slice(0, maxPropsPerClass)) {
      out.push({ kind: 'property', ifcClass: c.ifcClass, pset: p.pset, name: p.name, dataType: p.dataType, coverage: p.count / c.count })
    }
  }
  return out
}

/** One specification per class from the picked suggestions. */
export function specsFromSuggestions(picked: Suggestion[], version: string, specName: (ifcClass: string) => string): IdsSpecification[] {
  const byClass = new Map<string, IdsRequirement[]>()
  for (const s of picked) {
    const reqs = byClass.get(s.ifcClass) ?? []
    byClass.set(s.ifcClass, reqs)
    let facet: IdsFacet
    if (s.kind === 'property') {
      facet = { kind: 'property', propertySet: { simpleValue: s.pset }, baseName: { simpleValue: s.name }, ...(s.dataType && ENTITY_RE.test(s.dataType) ? { dataType: s.dataType } : {}) }
    } else if (s.kind === 'material') facet = { kind: 'material' }
    else if (s.kind === 'classification') facet = { kind: 'classification', ...(s.system ? { system: { simpleValue: s.system } } : {}) }
    else facet = { kind: 'attribute', name: { simpleValue: 'Name' } }
    reqs.push({ facet, cardinality: 'required' })
  }
  return [...byClass.entries()].map(([ifcClass, requirements]) => ({
    name: specName(ifcClass),
    ifcVersions: [version],
    applicability: [{ kind: 'entity', name: { simpleValue: ifcClass } }],
    requirements,
  }))
}

// â”€â”€ Templates â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export const IDS_TEMPLATE_IDS = ['naming', 'cobie', 'structural', 'mep', 'infra'] as const
export type IdsTemplateId = (typeof IDS_TEMPLATE_IDS)[number]

const sv = (simpleValue: string): IdsValue => ({ simpleValue })
const ent = (name: string): IdsFacet => ({ kind: 'entity', name: sv(name) })
const ents = (names: string[]): IdsFacet => ({ kind: 'entity', name: { restriction: { enumeration: names } } })
const attr = (name: string, value?: IdsValue): IdsRequirement => ({ facet: { kind: 'attribute', name: sv(name), ...(value ? { value } : {}) }, cardinality: 'required' })
const prop = (pset: string, name: string, dataType?: string, value?: IdsValue): IdsRequirement => ({
  facet: { kind: 'property', propertySet: sv(pset), baseName: sv(name), ...(dataType ? { dataType } : {}), ...(value ? { value } : {}) }, cardinality: 'required',
})

/**
 * Starter sets. `tr(key)` returns the localised spec name/description for
 * `<templateId>.<specKey>` (the editor passes i18n; tests pass identity).
 */
export function buildTemplate(id: IdsTemplateId, tr: (key: string) => string): IdsDocument {
  const spec = (key: string, versions: string[], applicability: IdsFacet[], requirements: IdsRequirement[]): IdsSpecification => ({
    name: tr(`${id}.${key}`), ifcVersions: versions, applicability, requirements,
  })
  const v4 = ['IFC4', 'IFC4X3_ADD2']
  switch (id) {
    case 'naming': return { title: tr(`${id}.title`), specifications: [
      spec('project', ['IFC2X3', ...v4], [ent('IFCPROJECT')], [attr('Name'), attr('LongName')]),
      spec('storeys', ['IFC2X3', ...v4], [ent('IFCBUILDINGSTOREY')], [attr('Name', { restriction: { pattern: '(B|L|R)[0-9]{2}.*' } })]),
      spec('elementNames', ['IFC2X3', ...v4], [ents(['IFCWALL', 'IFCSLAB', 'IFCDOOR', 'IFCWINDOW', 'IFCCOLUMN', 'IFCBEAM'])], [attr('Name', { restriction: { minLength: 3 } })]),
      spec('spaces', ['IFC2X3', ...v4], [ent('IFCSPACE')], [attr('Name'), attr('LongName')]),
    ] }
    case 'cobie': return { title: tr(`${id}.title`), specifications: [
      spec('facility', v4, [ent('IFCBUILDING')], [attr('Name')]),
      spec('spaces', v4, [ent('IFCSPACE')], [attr('Name'), attr('LongName'), prop('Qto_SpaceBaseQuantities', 'NetFloorArea')]),
      spec('components', v4, [ents(['IFCDOOR', 'IFCWINDOW', 'IFCFLOWTERMINAL', 'IFCSANITARYTERMINAL', 'IFCLIGHTFIXTURE'])], [attr('Name'), attr('Tag')]),
      spec('typeInfo', v4, [ents(['IFCDOORTYPE', 'IFCWINDOWTYPE'])], [prop('Pset_ManufacturerTypeInformation', 'Manufacturer', 'IFCLABEL'), prop('Pset_ManufacturerTypeInformation', 'ModelReference', 'IFCLABEL')]),
    ] }
    case 'structural': return { title: tr(`${id}.title`), specifications: [
      spec('members', v4, [ents(['IFCBEAM', 'IFCCOLUMN', 'IFCMEMBER'])], [{ facet: { kind: 'material' }, cardinality: 'required' }]),
      spec('beams', v4, [ent('IFCBEAM')], [prop('Pset_BeamCommon', 'LoadBearing', 'IFCBOOLEAN'), prop('Pset_BeamCommon', 'IsExternal', 'IFCBOOLEAN')]),
      spec('columns', v4, [ent('IFCCOLUMN')], [prop('Pset_ColumnCommon', 'LoadBearing', 'IFCBOOLEAN')]),
      spec('slabs', v4, [ent('IFCSLAB')], [prop('Pset_SlabCommon', 'LoadBearing', 'IFCBOOLEAN'), { facet: { kind: 'material' }, cardinality: 'required' }]),
      spec('contained', v4, [ents(['IFCBEAM', 'IFCCOLUMN', 'IFCSLAB'])], [{ facet: { kind: 'partOf', relation: 'IFCRELCONTAINEDINSPATIALSTRUCTURE', entity: { kind: 'entity', name: sv('IFCBUILDINGSTOREY') } }, cardinality: 'required' }]),
    ] }
    case 'mep': return { title: tr(`${id}.title`), specifications: [
      spec('systems', v4, [ents(['IFCPIPESEGMENT', 'IFCDUCTSEGMENT', 'IFCCABLECARRIERSEGMENT'])], [{ facet: { kind: 'partOf', relation: 'IFCRELASSIGNSTOGROUP', entity: { kind: 'entity', name: sv('IFCDISTRIBUTIONSYSTEM') } }, cardinality: 'required' }]),
      spec('terminals', v4, [ent('IFCAIRTERMINAL')], [attr('Name'), prop('Pset_AirTerminalTypeCommon', 'Reference', 'IFCIDENTIFIER')]),
      spec('equipment', v4, [ents(['IFCPUMP', 'IFCFAN', 'IFCBOILER', 'IFCCHILLER'])], [attr('Tag'), prop('Pset_ManufacturerTypeInformation', 'Manufacturer', 'IFCLABEL')]),
    ] }
    case 'infra': return { title: tr(`${id}.title`), specifications: [
      spec('alignment', ['IFC4X3_ADD2'], [ent('IFCALIGNMENT')], [attr('Name')]),
      spec('facility', ['IFC4X3_ADD2'], [ents(['IFCROAD', 'IFCRAILWAY', 'IFCBRIDGE'])], [attr('Name'), attr('Description')]),
      spec('courses', ['IFC4X3_ADD2'], [ent('IFCCOURSE')], [{ facet: { kind: 'material' }, cardinality: 'required' }, { facet: { kind: 'partOf', relation: 'IFCRELAGGREGATES', entity: { kind: 'entity', name: sv('IFCPAVEMENT') } }, cardinality: 'required' }]),
      spec('earthworks', ['IFC4X3_ADD2'], [ent('IFCEARTHWORKSFILL')], [{ facet: { kind: 'classification' }, cardinality: 'required' }]),
    ] }
  }
}
