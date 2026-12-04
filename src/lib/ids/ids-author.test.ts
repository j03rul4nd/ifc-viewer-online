import { describe, expect, it } from 'vitest'
import { parseIds } from './ids-parser'
import { writeIds } from './ids-writer'
import { runIdsChecks } from './ids-engine'
import { IDS_EXAMPLES } from './ids-examples'
import {
  blankFacet, blankSpec, buildTemplate, IDS_FACET_KINDS, IDS_TEMPLATE_IDS, learnProbeDoc, normalizeIds,
  profileModel, specsFromSuggestions, suggestFromProfile, validateDraft,
} from './ids-author'
import type { IdsDocument, IdsElement } from './ids-types'

const idsFiles = import.meta.glob('./ids-fixtures/**/*.ids', { query: '?raw', import: 'default', eager: true }) as Record<string, string>

const roundTrip = (doc: IdsDocument): IdsDocument => parseIds(writeIds(doc, { title: doc.title }))

describe('IDS round-trip: import â†’ export keeps the same checking semantics', () => {
  const parsed = Object.entries(idsFiles).flatMap(([path, xml]) => {
    try { return [[path, parseIds(xml)] as const] } catch { return [] }
  })

  it('has buildingSMART fixtures to round-trip', () => {
    expect(parsed.length).toBeGreaterThan(100)
  })

  for (const [path, doc] of parsed) {
    it(path.replace('./ids-fixtures/', ''), () => {
      const once = roundTrip(doc)
      expect(normalizeIds(once)).toEqual(normalizeIds(doc))
      // Exporting twice is stable byte-for-byte.
      expect(writeIds(once, { title: doc.title })).toBe(writeIds(roundTrip(once), { title: doc.title }))
    })
  }

  for (const ex of IDS_EXAMPLES) {
    it(`example ${ex.id}`, () => {
      const doc = parseIds(ex.xml)
      expect(normalizeIds(roundTrip(doc))).toEqual(normalizeIds(doc))
    })
  }
})

describe('templates', () => {
  for (const id of IDS_TEMPLATE_IDS) {
    it(`${id} is valid IDS and round-trips`, () => {
      const doc = buildTemplate(id, (k) => k)
      expect(validateDraft(doc)).toEqual([])
      expect(doc.specifications.length).toBeGreaterThan(2)
      expect(normalizeIds(roundTrip(doc))).toEqual(normalizeIds(doc))
    })
  }
})

describe('validateDraft', () => {
  it('accepts a blank spec of every facet kind once values are filled', () => {
    const spec = blankSpec('Walls')
    for (const k of IDS_FACET_KINDS) if (k !== 'entity') spec.requirements.push({ facet: blankFacet(k), cardinality: 'optional' })
    const prop = spec.requirements.find((r) => r.facet.kind === 'property')!.facet
    if (prop.kind === 'property') prop.baseName = { simpleValue: 'FireRating' }
    expect(validateDraft({ specifications: [spec] })).toEqual([])
    expect(normalizeIds(roundTrip({ specifications: [spec] }))).toEqual(normalizeIds({ specifications: [spec] }))
  })

  it('flags what the XSD/engine would reject', () => {
    const doc: IdsDocument = { specifications: [{
      name: '', ifcVersions: [], applicability: [],
      requirements: [
        { facet: { kind: 'entity', name: { simpleValue: 'wall' } }, cardinality: 'required' },
        { facet: { kind: 'attribute', name: { simpleValue: 'Name' }, value: { restriction: { pattern: '([' } } }, cardinality: 'required' },
        { facet: { kind: 'property', propertySet: { simpleValue: 'P' }, baseName: { simpleValue: 'X' }, value: { restriction: { minInclusive: 5, maxInclusive: 1 } } }, cardinality: 'required' },
        { facet: { kind: 'material', value: { restriction: { enumeration: [] } } }, cardinality: 'required' },
        { facet: { kind: 'property', propertySet: { simpleValue: 'P' }, baseName: { simpleValue: '' }, dataType: 'label' }, cardinality: 'required' },
      ],
    }] }
    const codes = validateDraft(doc).map((i) => i.code)
    for (const c of ['specName', 'noApplicability', 'noIfcVersion', 'badEntity', 'badPattern', 'badBounds', 'emptyEnumeration', 'emptyValue', 'badDataType']) {
      expect(codes).toContain(c)
    }
    expect(validateDraft({ specifications: [] })[0].code).toBe('noSpecs')
  })
})

describe('learn from model', () => {
  const el = (id: number, ifcClass: string, psets: IdsElement['psets'], extra: Partial<IdsElement> = {}): IdsElement => ({
    expressId: id, ifcClass, name: `E${id}`, attributes: { Name: `E${id}` }, psets, ...extra,
  })
  const elements: IdsElement[] = [
    el(1, 'IFCWALL', { Pset_WallCommon: { FireRating: 'EI60', IsExternal: true } }, { materials: ['Brick'], classifications: [{ system: 'Uniclass', value: 'EF_25' }], psetTypes: { Pset_WallCommon: { FireRating: 'IFCLABEL', IsExternal: 'IFCBOOLEAN' } } }),
    el(2, 'IFCWALL', { Pset_WallCommon: { IsExternal: false } }, { materials: ['Brick'] }),
    el(3, 'IFCDOOR', { Pset_DoorCommon: { FireRating: 'EI30' } }),
    el(4, 'IFCOPENINGELEMENT', {}),
  ]

  it('profiles classes, properties and classification systems', () => {
    const p = profileModel(elements)
    expect(p.classes.map((c) => c.ifcClass)).toEqual(['IFCWALL', 'IFCDOOR'])
    const wall = p.classes[0]
    expect(wall.properties[0]).toMatchObject({ pset: 'Pset_WallCommon', name: 'IsExternal', count: 2 })
    expect(wall.withMaterial).toBe(2)
    expect(p.classificationSystems).toEqual([{ system: 'Uniclass', count: 1 }])
  })

  it('turns picked suggestions into specs the model passes', () => {
    const sugg = suggestFromProfile(profileModel(elements))
    const picked = sugg.filter((s) => s.coverage === 1)
    const specs = specsFromSuggestions(picked, 'IFC4', (c) => `${c} data`)
    const doc: IdsDocument = { specifications: specs }
    expect(validateDraft(doc)).toEqual([])
    const res = runIdsChecks(doc, elements, { modelSchema: 'IFC4' })
    expect(res.failedSpecs).toBe(0)
    expect(res.passedSpecs).toBe(specs.length)
  })

  it('probe doc is valid IDS', () => {
    expect(validateDraft(learnProbeDoc())).toEqual([])
  })
})
