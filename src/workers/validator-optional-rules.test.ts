// @vitest-environment node
// Optional rules on tiny hand-written files through the real web-ifc reader,
// plus their fixers and the DELETE diff written by export-apply.
import { describe, it, expect, beforeAll } from 'vitest'
import { IfcAPI, IFCPROPERTYSET, IFCRELDEFINESBYPROPERTIES } from 'web-ifc'
import { rulePsetBooleanAsText, ruleEmptyPset, parseBooleanText } from './validator-optional-rules'
import { applyDiffs } from './export-apply'
import { planFixes, getFixer } from '../lib/autofix/registry'
import { DEFAULT_RULES, RULE_COUNT, RULE_METADATA, OPTIONAL_RULE_IDS, getRuleLabel } from '../types'
import type { EditDiff } from '../types'

const file = (schema: string, lines: string[]) => [
  'ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');",
  "FILE_NAME('','',(),(),'','','');", `FILE_SCHEMA(('${schema}'));`, 'ENDSEC;', 'DATA;',
  "#10=IFCWALL('1aaaaaaaaaaaaaaaaaaaaa',$,'W10',$,$,$,$,$,$);",
  "#11=IFCWALL('1bbbbbbbbbbbbbbbbbbbbb',$,'W11',$,$,$,$,$,$);",
  ...lines, 'ENDSEC;', 'END-ISO-10303-21;', '',
].join('\n')

let api: IfcAPI
beforeAll(async () => { api = new IfcAPI(); await api.Init() })

function withModel<T>(text: string, fn: (id: number) => T): T {
  const id = api.OpenModel(new TextEncoder().encode(text))
  try { return fn(id) } finally { api.CloseModel(id) }
}

function exportWith(src: string, diffs: EditDiff[]): { text: string; skipped: number } {
  return withModel(src, (id) => {
    const skipped = applyDiffs(api, id, diffs)
    return { text: new TextDecoder().decode(api.SaveModel(id)), skipped }
  })
}

const lineIds = (text: string, type: number): number[] => withModel(text, (id) => {
  const v = api.GetLineIDsWithType(id, type)
  const out: number[] = []
  for (let i = 0; i < v.size(); i++) out.push(v.get(i))
  return out
})

const BOOL_FILE = file('IFC4', [
  "#20=IFCPROPERTYSINGLEVALUE('IsExternal',$,IFCLABEL('Yes'),$);",
  "#21=IFCPROPERTYSINGLEVALUE('LoadBearing',$,IFCTEXT('nein'),$);",
  "#22=IFCPROPERTYSINGLEVALUE('FireExit',$,IFCBOOLEAN(.T.),$);",
  "#23=IFCPROPERTYSINGLEVALUE('Reference',$,IFCLABEL('yes'),$);",
  "#24=IFCPROPERTYSINGLEVALUE('IsExternal',$,IFCLABEL('maybe'),$);",
  "#25=IFCPROPERTYSINGLEVALUE('IsExternal',$,IFCLABEL('Sí'),$);",
  "#30=IFCPROPERTYSET('2aaaaaaaaaaaaaaaaaaaaa',$,'Pset_WallCommon',$,(#20,#21,#22,#23,#24));",
  "#31=IFCPROPERTYSET('2bbbbbbbbbbbbbbbbbbbbb',$,'Custom_Props',$,(#25));",
  "#40=IFCRELDEFINESBYPROPERTIES('3aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#11,#10),#30);",
  "#41=IFCRELDEFINESBYPROPERTIES('3bbbbbbbbbbbbbbbbbbbbb',$,$,$,(#10),#31);",
])

describe('optional rules stay out of the core count', () => {
  it('RULE_COUNT stays 45 and optional ids are not in DEFAULT_RULES/RULE_METADATA', () => {
    expect(RULE_COUNT).toBe(45)
    for (const id of OPTIONAL_RULE_IDS) {
      expect(id in DEFAULT_RULES).toBe(false)
      expect(id in RULE_METADATA).toBe(false)
    }
    expect(getRuleLabel('RULE_EMPTY_PSET', 'es')).toBe('Property set vacío')
    expect(getRuleLabel('RULE_EMPTY_PSET', 'fr')).toBe('Empty property set')
  })
})

describe('parseBooleanText', () => {
  it('reads yes/no words case-insensitively', () => {
    for (const t of ['yes', 'TRUE', '1', 'si', 'Sí', 'ja', 'Oui']) expect(parseBooleanText(t)).toBe(true)
    for (const t of ['No', 'false', '0', 'NEIN', 'non']) expect(parseBooleanText(t)).toBe(false)
    expect(parseBooleanText('maybe')).toBeUndefined()
  })
})

describe('RULE_PSET_BOOLEAN_AS_TEXT', () => {
  it('flags only boolean Pset_*Common props stored as label/text', () => {
    const issues = withModel(BOOL_FILE, (id) => rulePsetBooleanAsText(api, id))
    expect(issues.map((i) => [i.propertyId, i.parsedBoolean, i.expressId])).toEqual([[20, true, 10], [21, false, 10]])
    expect(issues[0].globalId).toBe('1aaaaaaaaaaaaaaaaaaaaa')
  })

  it('fixer plans a typed SET_PROPERTY per property and export writes IfcBoolean', () => {
    const issues = withModel(BOOL_FILE, (id) => rulePsetBooleanAsText(api, id))
    expect(getFixer('RULE_PSET_BOOLEAN_AS_TEXT')?.safety).toBe('safe')
    const diffs = planFixes(issues)
    expect(diffs).toHaveLength(2) // same element, two properties: not deduped away
    expect(diffs[0]).toMatchObject({ type: 'SET_PROPERTY', propExpressId: 20, newValue: 'true', valueType: 'IfcBoolean' })
    const { text, skipped } = exportWith(BOOL_FILE, diffs)
    expect(skipped).toBe(0)
    expect(withModel(text, (id) => rulePsetBooleanAsText(api, id))).toHaveLength(0)
    expect(text).toMatch(/#20=IFCPROPERTYSINGLEVALUE\('IsExternal',\$,IFCBOOLEAN\(\.T\.\)/)
    expect(text).toMatch(/#21=IFCPROPERTYSINGLEVALUE\('LoadBearing',\$,IFCBOOLEAN\(\.F\.\)/)
  })
})

describe('RULE_EMPTY_PSET + DELETE', () => {
  const NON_SHARED = file('IFC4', [
    "#20=IFCPROPERTYSINGLEVALUE('Reference',$,IFCLABEL('x'),$);",
    "#30=IFCPROPERTYSET('2aaaaaaaaaaaaaaaaaaaaa',$,'Pset_Empty',$,());",
    "#31=IFCPROPERTYSET('2bbbbbbbbbbbbbbbbbbbbb',$,'Pset_Full',$,(#20));",
    "#40=IFCRELDEFINESBYPROPERTIES('3aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#10,#11),#30);",
    "#41=IFCRELDEFINESBYPROPERTIES('3bbbbbbbbbbbbbbbbbbbbb',$,$,$,(#10),#31);",
  ])

  it('detects the empty pset with its rels, and its fixer is safe', () => {
    const issues = withModel(NON_SHARED, (id) => ruleEmptyPset(api, id))
    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({ psetId: 30, relIds: [40], autoFixable: true, globalId: '2aaaaaaaaaaaaaaaaaaaaa' })
    expect(getFixer('RULE_EMPTY_PSET')?.safety).toBe('safe')
    expect(planFixes(issues)).toEqual([{ type: 'DELETE', expressId: 30, relIds: [40] }])
  })

  it('non-shared rel: deletes the rel and the pset', () => {
    const issues = withModel(NON_SHARED, (id) => ruleEmptyPset(api, id))
    const { text, skipped } = exportWith(NON_SHARED, planFixes(issues))
    expect(skipped).toBe(0)
    expect(lineIds(text, IFCPROPERTYSET)).toEqual([31])
    expect(lineIds(text, IFCRELDEFINESBYPROPERTIES)).toEqual([41])
    expect(withModel(text, (id) => ruleEmptyPset(api, id))).toHaveLength(0)
  })

  it('shared rel (IFC4 set): drops the pset from the definitions, keeps the rel', () => {
    const SHARED = file('IFC4', [
      "#20=IFCPROPERTYSINGLEVALUE('Reference',$,IFCLABEL('x'),$);",
      "#30=IFCPROPERTYSET('2aaaaaaaaaaaaaaaaaaaaa',$,'Pset_Empty',$,());",
      "#31=IFCPROPERTYSET('2bbbbbbbbbbbbbbbbbbbbb',$,'Pset_Full',$,(#20));",
      "#40=IFCRELDEFINESBYPROPERTIES('3aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#10,#11),(#30,#31));",
    ])
    const issues = withModel(SHARED, (id) => ruleEmptyPset(api, id))
    expect(issues[0]).toMatchObject({ psetId: 30, relIds: [40] })
    const { text, skipped } = exportWith(SHARED, planFixes(issues))
    expect(skipped).toBe(0)
    expect(lineIds(text, IFCPROPERTYSET)).toEqual([31])
    expect(lineIds(text, IFCRELDEFINESBYPROPERTIES)).toEqual([40])
    expect(text).not.toMatch(/#30=/)
    expect(text).toMatch(/#40=IFCRELDEFINESBYPROPERTIES\([^;]*#31[^;]*;/)
  })

  it('a set written IFCPROPERTYSETDEFINITIONSET((…)): each empty pset goes and nothing points at it', () => {
    const empty = (id: number) => `#${id}=IFCPROPERTYSET('2aaaaaaaaaaaaaaaaaaa${id}',$,'Pset_${id}',$,());`
    const full = (id: number) => `#${id}=IFCPROPERTYSET('2bbbbbbbbbbbbbbbbbbb${id}',$,'Pset_${id}',$,(#20));`
    const rest = (...sets: string[]) => file('IFC4', ["#20=IFCPROPERTYSINGLEVALUE('Reference',$,IFCLABEL('x'),$);", ...sets,
      "#40=IFCRELDEFINESBYPROPERTIES('3aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#10,#11),IFCPROPERTYSETDEFINITIONSET((#30,#31,#32,#33)));"])
    for (const [text0, kept] of [
      [rest(empty(30), full(31), empty(32), full(33)), [31, 33]],
      [rest(full(30), full(31), empty(32), empty(33)), [30, 31]],
      [rest(empty(30), empty(31), empty(32), empty(33)), []],
    ] as [string, number[]][]) {
      const issues = withModel(text0, (id) => ruleEmptyPset(api, id))
      expect(issues.every((i) => i.relIds?.[0] === 40 && i.autoFixable)).toBe(true)
      const { text, skipped } = exportWith(text0, planFixes(issues))
      expect(skipped).toBe(0)
      expect(lineIds(text, IFCPROPERTYSET).sort()).toEqual(kept)
      const given = [...text.matchAll(/IFCRELDEFINESBYPROPERTIES\('([^']+)',\$,\$,\$,\(#10,#11\),#(\d+)\)/g)]
      expect(given.map((m) => Number(m[2])).sort()).toEqual(kept)
      expect(new Set(given.map((m) => m[1])).size).toBe(kept.length)
      expect(lineIds(text, IFCRELDEFINESBYPROPERTIES)).toHaveLength(kept.length)
    }
  })

  it('together with a property edit for one element: no relation to what is deleted', () => {
    for (const all of ['IFCPROPERTYSETDEFINITIONSET((#30,#31,#32))', '(#30,#31,#32)']) {
      const src = file('IFC4', ["#20=IFCPROPERTYSINGLEVALUE('Reference',$,IFCLABEL('x'),$);", "#21=IFCPROPERTYSINGLEVALUE('Other',$,IFCLABEL('y'),$);",
        "#30=IFCPROPERTYSET('2aaaaaaaaaaaaaaaaaaa30',$,'Pset_A',$,(#20));", "#31=IFCPROPERTYSET('2aaaaaaaaaaaaaaaaaaa31',$,'Pset_Empty',$,());",
        "#32=IFCPROPERTYSET('2aaaaaaaaaaaaaaaaaaa32',$,'Pset_B',$,(#21));", `#40=IFCRELDEFINESBYPROPERTIES('3aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#10,#11),${all});`])
      const remove = planFixes(withModel(src, (id) => ruleEmptyPset(api, id)))
      const change: EditDiff = { type: 'SET_PROPERTY', expressId: 10, psetName: 'Pset_A', propName: 'Reference', propExpressId: 20, oldValue: 'x', newValue: 'z' }
      for (const diffs of [[change, ...remove], [...remove, change]]) {
        const { text, skipped } = exportWith(src, diffs)
        expect(skipped).toBe(0)
        const sets = lineIds(text, IFCPROPERTYSET)
        expect(sets).not.toContain(31)
        const rels = [...text.matchAll(/IFCRELDEFINESBYPROPERTIES\('([^']+)',\$,\$,\$,\(([^)]*)\),([^;]*)\);/g)]
        const given = rels.flatMap((m) => [...m[3].matchAll(/#(\d+)/g)].map((r) => Number(r[1])))
        expect(given.filter((id) => !sets.includes(id))).toEqual([])
        // Both walls keep both sets.
        for (const wall of ['#10', '#11']) expect(rels.filter((m) => m[2].split(',').includes(wall)).flatMap((m) => m[3].match(/#\d+/g))).toHaveLength(2)
        expect(new Set(rels.map((m) => m[1])).size).toBe(rels.length)
      }
    }
  })

  it('a pset a type object lists in HasPropertySets is report-only (no dangling ref)', () => {
    const ON_TYPE = file('IFC4', [
      "#30=IFCPROPERTYSET('2aaaaaaaaaaaaaaaaaaaaa',$,'Pset_Empty',$,());",
      "#40=IFCRELDEFINESBYPROPERTIES('3aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#10),#30);",
      "#50=IFCWALLTYPE('4aaaaaaaaaaaaaaaaaaaaa',$,'WT',$,$,(#30),$,$,$,.STANDARD.);",
    ])
    const issues = withModel(ON_TYPE, (id) => ruleEmptyPset(api, id))
    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({ psetId: 30, autoFixable: false })
    expect(planFixes(issues)).toEqual([])
  })

  it('a pset referenced by IfcRelDefinesByTemplate is report-only', () => {
    const ON_TEMPLATE = file('IFC4', [
      "#30=IFCPROPERTYSET('2aaaaaaaaaaaaaaaaaaaaa',$,'Pset_Empty',$,());",
      "#40=IFCRELDEFINESBYPROPERTIES('3aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#10),#30);",
      "#60=IFCPROPERTYSETTEMPLATE('5aaaaaaaaaaaaaaaaaaaaa',$,'Pset_Empty',$,.PSET_OCCURRENCEDRIVEN.,$,());",
      "#61=IFCRELDEFINESBYTEMPLATE('6aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#30),#60);",
    ])
    const issues = withModel(ON_TEMPLATE, (id) => ruleEmptyPset(api, id))
    expect(issues).toHaveLength(1)
    expect(issues[0]).toMatchObject({ psetId: 30, autoFixable: false })
    expect(planFixes(issues)).toEqual([])
  })
})
