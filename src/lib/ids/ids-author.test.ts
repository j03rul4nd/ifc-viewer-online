import { describe, expect, it } from 'vitest'
import { parseIds } from './ids-parser'
import { writeIds } from './ids-writer'
import { runIdsChecks } from './ids-engine'
import { IDS_EXAMPLES } from './ids-examples'
import {
  blankFacet, blankSpec, buildTemplate, IDS_FACET_KINDS, IDS_TEMPLATE_IDS, learnProbeDoc, normalizeIds,
  moveItem, PROFILE_SAMPLE_CAP, PROFILE_SAMPLE_LEN, profileModel, rangeBaseFor, specsFromSuggestions, suggestFromProfile, validateDraft,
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

describe('learn from model: profile summary', () => {
  it('keeps capped, distinct, truncated samples and the first known data type', () => {
    const els: IdsElement[] = Array.from({ length: 20 }, (_, i) => ({
      expressId: i, ifcClass: 'IFCBEAM', attributes: {}, name: 'B',
      psets: { P: { Code: i < 2 ? 'same' : `v${i}`, Long: 'x'.repeat(200), Empty: '' } },
      ...(i === 3 ? { psetTypes: { P: { Code: 'IFCLABEL' } } } : {}),
    }))
    const props = profileModel(els).classes[0].properties
    const code = props.find((p) => p.name === 'Code')!
    expect(code.count).toBe(20)
    expect(code.samples).toEqual(['same', 'v2', 'v3', 'v4', 'v5'])
    expect(code.samples!.length).toBe(PROFILE_SAMPLE_CAP)
    expect(code.dataType).toBe('IFCLABEL')
    expect(props.find((p) => p.name === 'Long')!.samples).toEqual(['x'.repeat(PROFILE_SAMPLE_LEN)])
    expect(props.find((p) => p.name === 'Empty')!.samples).toBeUndefined()
  })

  it('summary size does not grow with element count', () => {
    const mk = (n: number): IdsElement[] => Array.from({ length: n }, (_, i) => ({
      expressId: i, ifcClass: i % 2 ? 'IFCWALL' : 'IFCSLAB', attributes: { Name: `E${i}` }, name: `E${i}`,
      psets: { Pset_X: { Ref: `R${i}`, Width: i } },
    }))
    const small = JSON.stringify(profileModel(mk(100))).length
    const big = JSON.stringify(profileModel(mk(20_000))).length
    expect(big).toBeLessThan(small * 1.2)
  })
})

describe('reorder', () => {
  it('moves items and clamps', () => {
    expect(moveItem(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c'])
    expect(moveItem(['a', 'b', 'c'], 2, 1)).toEqual(['a', 'c', 'b'])
    expect(moveItem(['a', 'b', 'c'], 0, -1)).toEqual(['a', 'b', 'c'])
    expect(moveItem(['a', 'b', 'c'], 2, 5)).toEqual(['a', 'b', 'c'])
    expect(moveItem(['a', 'b', 'c'], 9, 0)).toEqual(['a', 'b', 'c'])
  })

  it('reordered specs and facets export and re-import in the new order', () => {
    const doc = buildTemplate('structural', (k) => k)
    const s0 = doc.specifications[1]
    const reordered: IdsDocument = {
      ...doc,
      specifications: moveItem(doc.specifications, 1, 0).map((s, i) => (i === 0
        ? { ...s, requirements: moveItem(s.requirements, 1, 0), applicability: s.applicability }
        : s)),
    }
    const back = roundTrip(reordered)
    expect(back.specifications.map((s) => s.name)).toEqual(reordered.specifications.map((s) => s.name))
    expect(back.specifications[0].name).toBe(s0.name)
    expect(normalizeIds(back)).toEqual(normalizeIds(reordered))
    const names = back.specifications[0].requirements.map((r) => r.facet.kind === 'property' && 'simpleValue' in r.facet.baseName ? r.facet.baseName.simpleValue : '')
    expect(names).toEqual(['IsExternal', 'LoadBearing'])
  })
})

describe('range base type', () => {
  it('picks xs:integer for integer IFC types, xs:double otherwise', () => {
    expect(rangeBaseFor('IFCINTEGER')).toBe('xs:integer')
    expect(rangeBaseFor('ifccountmeasure')).toBe('xs:integer')
    expect(rangeBaseFor('IFCLENGTHMEASURE')).toBe('xs:double')
    expect(rangeBaseFor('IFCREAL')).toBe('xs:double')
    expect(rangeBaseFor(undefined)).toBe('xs:double')
  })

  for (const base of ['xs:integer', 'xs:double'] as const) {
    it(`round-trips a ${base} range`, () => {
      const doc: IdsDocument = { title: 'r', specifications: [{
        name: 's', ifcVersions: ['IFC4'], applicability: [{ kind: 'entity', name: { simpleValue: 'IFCWALL' } }],
        requirements: [{ cardinality: 'required', facet: {
          kind: 'property', propertySet: { simpleValue: 'P' }, baseName: { simpleValue: 'N' }, dataType: base === 'xs:integer' ? 'IFCINTEGER' : 'IFCLENGTHMEASURE',
          value: { restriction: { base, minInclusive: 1, maxInclusive: base === 'xs:integer' ? 4 : 2.5 } },
        } }],
      }] }
      const xml = writeIds(doc, { title: 'r' })
      expect(xml).toContain(`base="${base}"`)
      const back = parseIds(xml)
      const f = back.specifications[0].requirements[0].facet
      expect(f.kind === 'property' && f.value && 'restriction' in f.value ? f.value.restriction : null)
        .toMatchObject({ base, minInclusive: 1, maxInclusive: base === 'xs:integer' ? 4 : 2.5 })
      expect(writeIds(back, { title: 'r' })).toBe(xml)
    })
  }

  it('flags fractional bounds on an xs:integer range', () => {
    const doc: IdsDocument = { specifications: [{
      name: 's', applicability: [{ kind: 'entity', name: { simpleValue: 'IFCWALL' } }],
      requirements: [{ cardinality: 'required', facet: { kind: 'attribute', name: { simpleValue: 'Tag' }, value: { restriction: { base: 'xs:integer', minInclusive: 1.5 } } } }],
    }] }
    expect(validateDraft(doc).map((i) => i.code)).toEqual(['notNumber'])
  })
})
