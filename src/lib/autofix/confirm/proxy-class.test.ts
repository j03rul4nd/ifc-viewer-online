// @vitest-environment node
// F4b: proxy -> class suggestions (name, Revit category, shape), grouping,
// default selection, and the whole path probe -> plan -> export on real web-ifc.
import { describe, it, expect, beforeAll } from 'vitest'
import { IfcAPI, IFCWALL, IFCDOOR, IFCBUILDINGELEMENTPROXY } from 'web-ifc'
import {
  categoryTarget, defaultProxySelection, groupProxies, planProxyFixes, proxyFixer, shapeTarget, suggestProxyClass,
} from './proxy-class'
import { probeProxy, type ProxyProbeItem, type ProxyProbeResult } from '../../../workers/probes/proxy'
import { applyDiffs } from '../../../workers/export-apply'
import { getConfirmFixer } from '../registry'
import type { ValidationIssue } from '../../../types'

const item = (over: Partial<ProxyProbeItem>): ProxyProbeItem => ({ id: 1, name: '', objectType: '', typed: false, ...over })

describe('suggestProxyClass', () => {
  it.each([
    ['Door: Single 900', 'IFCDOOR', 'high'],
    ['Puerta abatible', 'IFCDOOR', 'high'],
    ['Fenster 120x140', 'IFCWINDOW', 'high'],
    ['Barandilla vidrio', 'IFCRAILING', 'high'],
    ['Poutre HEA200', 'IFCBEAM', 'high'],
    ['Pilar HEB300', 'IFCCOLUMN', 'high'],
    ['Mur béton 200', 'IFCWALL', 'high'],
    ['Solaio 25', 'IFCSLAB', 'high'],
    ['Generic: steel beam', 'IFCBEAM', 'medium'],
  ])('name %s → %s (%s)', (name, target, confidence) => {
    expect(suggestProxyClass(item({ objectType: name }))).toEqual({ target, confidence, source: 'name' })
  })

  it('uses Name when ObjectType is empty, and the family as a fallback', () => {
    expect(suggestProxyClass(item({ name: 'Ventana corredera:123' }))?.target).toBe('IFCWINDOW')
    expect(suggestProxyClass(item({ name: 'X-1', family: 'Stair: precast' }))?.target).toBe('IFCSTAIR')
  })

  it.each([
    ['Walls', 'IFCWALL'], ['Floors', 'IFCSLAB'], ['Structural Framing', 'IFCBEAM'], ['Structural Columns', 'IFCCOLUMN'],
    ['Columns', 'IFCCOLUMN'], ['Doors', 'IFCDOOR'], ['Windows', 'IFCWINDOW'], ['Railings', 'IFCRAILING'],
    ['Stairs', 'IFCSTAIR'], ['Roofs', 'IFCROOF'], ['Ceilings', 'IFCCOVERING'], ['Furniture', 'IFCFURNISHINGELEMENT'],
    ['Muros', 'IFCWALL'], ['OST_Doors', 'IFCDOOR'],
  ])('Revit category %s → %s (high)', (category, target) => {
    expect(suggestProxyClass(item({ name: 'X-1', category }))).toEqual({ target, confidence: 'high', source: 'category' })
  })

  it('Generic Models suggests nothing', () => {
    expect(categoryTarget('Generic Models')).toBeNull()
    expect(suggestProxyClass(item({ name: 'Thing', category: 'Generic Models' }))).toBeNull()
  })

  it('category wins over a disagreeing name, at medium', () => {
    expect(suggestProxyClass(item({ objectType: 'Wall panel', category: 'Doors' }))).toEqual({ target: 'IFCDOOR', confidence: 'medium', source: 'category' })
    expect(suggestProxyClass(item({ objectType: 'Door 1', category: 'Doors' }))?.confidence).toBe('high')
  })

  it('shape gives low confidence only', () => {
    expect(shapeTarget([0.3, 3, 0.3])).toBe('IFCCOLUMN')
    expect(shapeTarget([6, 0.5, 0.3])).toBe('IFCBEAM')
    expect(shapeTarget([8, 0.25, 6])).toBe('IFCSLAB')
    expect(shapeTarget([10, 3, 0.2])).toBe('IFCWALL')
    expect(shapeTarget([1, 1, 1])).toBeNull()
    expect(suggestProxyClass(item({ name: 'X', bbox: [0.3, 3, 0.3] }))).toEqual({ target: 'IFCCOLUMN', confidence: 'low', source: 'shape' })
  })
})

describe('groupProxies / planProxyFixes', () => {
  const probe: ProxyProbeResult = {
    kind: 'proxy', schema: 'IFC4', truncated: false, proxies: [
      item({ id: 1, name: 'Door:1', objectType: 'Door: 900' }),
      item({ id: 2, name: 'Door:2', objectType: 'Door: 900' }),
      item({ id: 3, name: 'Box', bbox: [0.3, 3, 0.3] }),
      item({ id: 4, name: 'Typed door', objectType: 'Door: 900', typed: true }),
      item({ id: 5, name: 'Blob' }),
      item({ id: 6, objectType: 'Generic: beam piece' }),
    ],
  }

  it('groups by label and class, counts typed/unmatched, high first', () => {
    const g = groupProxies(probe)
    expect(g.typed).toBe(1)
    expect(g.unmatched).toBe(1)
    expect(g.groups.map((x) => [x.label, x.target, x.confidence, x.ids])).toEqual([
      ['Door: 900', 'IFCDOOR', 'high', [1, 2]],
      ['Generic: beam piece', 'IFCBEAM', 'medium', [6]],
      ['Box', 'IFCCOLUMN', 'low', [3]],
    ])
    expect(g.groups[0].samples).toEqual(['Door:1', 'Door:2'])
  })

  it('only high groups are preselected', () => {
    expect(defaultProxySelection(groupProxies(probe)).groups).toEqual([{ key: 'Door: 900|IFCDOOR', target: 'IFCDOOR' }])
  })

  it('plans one RECLASSIFY per proxy of the confirmed groups, honouring an edited class', () => {
    const diffs = planProxyFixes(probe, { groups: [{ key: 'Door: 900|IFCDOOR', target: 'IFCDOOR' }, { key: 'Box|IFCCOLUMN', target: 'IFCMEMBER' }] })
    expect(diffs).toEqual([
      { type: 'RECLASSIFY', expressId: 1, fromClass: 'IFCBUILDINGELEMENTPROXY', toClass: 'IFCDOOR' },
      { type: 'RECLASSIFY', expressId: 2, fromClass: 'IFCBUILDINGELEMENTPROXY', toClass: 'IFCDOOR' },
      { type: 'RECLASSIFY', expressId: 3, fromClass: 'IFCBUILDINGELEMENTPROXY', toClass: 'IFCMEMBER' },
    ])
    expect(planProxyFixes({ ...probe, schema: 'UNKNOWN' }, { groups: [{ key: 'Door: 900|IFCDOOR', target: 'IFCDOOR' }] })).toEqual([])
  })

  it('is registered for RULE_PROXY_OVERUSE as a paid candidate, probing the issue ids', () => {
    expect(getConfirmFixer('RULE_PROXY_OVERUSE')).toBe(proxyFixer)
    expect(proxyFixer.paidCandidate).toBe(true)
    const issues = [{ ruleId: 'RULE_PROXY_OVERUSE', expressId: 7 }, { ruleId: 'RULE_X', expressId: 8 }] as ValidationIssue[]
    expect(proxyFixer.probeIds?.(issues)).toEqual([7])
  })
})

// ── Real web-ifc: probe → plan → export → reopen ─────────────────────────────

let api: IfcAPI
beforeAll(async () => { api = new IfcAPI(); await api.Init() })

const file = (schema: 'IFC4' | 'IFC2X3', lines: string[]) => [
  'ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');",
  "FILE_NAME('','',(),(),'','','');", `FILE_SCHEMA(('${schema}'));`, 'ENDSEC;', 'DATA;',
  ...lines, 'ENDSEC;', 'END-ISO-10303-21;', '',
].join('\n')

const model = (schema: 'IFC4' | 'IFC2X3', tail: string) => file(schema, [
  '#5=IFCOWNERHISTORY($,$,$,$,$,$,$,0);',
  "#9=IFCBUILDINGSTOREY('0aaaaaaaaaaaaaaaaaaaaa',#5,'L1',$,$,$,$,$,.ELEMENT.,3.);",
  `#10=IFCBUILDINGELEMENTPROXY('1aaaaaaaaaaaaaaaaaaaaa',#5,'Puerta:1',$,'Puerta simple',$,$,$${tail});`,
  `#11=IFCBUILDINGELEMENTPROXY('1bbbbbbbbbbbbbbbbbbbbb',#5,'Element 7',$,$,$,$,$${tail});`,
  `#12=IFCBUILDINGELEMENTPROXY('1ccccccccccccccccccccc',#5,'Door typed',$,'Door',$,$,$${tail});`,
  `#13=IFCBUILDINGELEMENTPROXY('1ddddddddddddddddddddd',#5,'Thing',$,$,$,$,$${tail});`,
  "#20=IFCRELCONTAINEDINSPATIALSTRUCTURE('2aaaaaaaaaaaaaaaaaaaaa',#5,$,$,(#10,#11,#12,#13),#9);",
  "#21=IFCPROPERTYSINGLEVALUE('Category',$,IFCLABEL('Walls'),$);",
  "#22=IFCPROPERTYSET('3aaaaaaaaaaaaaaaaaaaaa',#5,'Other',$,(#21));",
  "#23=IFCRELDEFINESBYPROPERTIES('4aaaaaaaaaaaaaaaaaaaaa',#5,$,$,(#11),#22);",
  "#30=IFCBUILDINGELEMENTPROXYTYPE('5aaaaaaaaaaaaaaaaaaaaa',#5,'T',$,$,$,$,$,$,.NOTDEFINED.);",
  "#31=IFCRELDEFINESBYTYPE('6aaaaaaaaaaaaaaaaaaaaa',#5,$,$,(#12),#30);",
])

function roundTrip(src: string, lean = false) {
  const id = api.OpenModel(new TextEncoder().encode(src))
  let probe: ProxyProbeResult
  let text: string
  try {
    probe = probeProxy(api, id, { lean })
    const grouping = groupProxies(probe)
    const diffs = planProxyFixes(probe, { groups: grouping.groups.map((g) => ({ key: g.key, target: g.target })) })
    const skipped = applyDiffs(api, id, diffs, () => {})
    expect(skipped).toBe(0)
    text = new TextDecoder().decode(api.SaveModel(id))
  } finally { api.CloseModel(id) }
  return { probe, text }
}

function ids(text: string, type: number): number[] {
  const id = api.OpenModel(new TextEncoder().encode(text))
  try {
    const v = api.GetLineIDsWithType(id, type)
    const out: number[] = []
    for (let i = 0; i < v.size(); i++) out.push(v.get(i))
    return out
  } finally { api.CloseModel(id) }
}

describe('probe → RECLASSIFY on real files', () => {
  it('IFC4: Spanish door name and Revit "Walls" category; typed proxy left alone', () => {
    const { probe, text } = roundTrip(model('IFC4', ',.USERDEFINED.'))
    expect(probe.schema).toBe('IFC4')
    expect(probe.proxies.find((p) => p.id === 11)?.category).toBe('Walls')
    expect(probe.proxies.find((p) => p.id === 12)?.typed).toBe(true)
    expect(text).toContain("#10=IFCDOOR('1aaaaaaaaaaaaaaaaaaaaa',#5,'Puerta:1',$,'Puerta simple',$,$,$,$,$,.NOTDEFINED.,.NOTDEFINED.,$);")
    expect(text).toContain("#11=IFCWALL('1bbbbbbbbbbbbbbbbbbbbb',#5,'Element 7',$,$,$,$,$,.NOTDEFINED.);")
    expect(ids(text, IFCWALL)).toEqual([11])
    expect(ids(text, IFCDOOR)).toEqual([10])
    expect(ids(text, IFCBUILDINGELEMENTPROXY).sort()).toEqual([12, 13])
    expect(text).toContain('(#10,#11,#12,#13),#9);')
    expect(text).toContain('(#11),#22);')
  })

  it('IFC2x3: door gets [OverallHeight, OverallWidth], wall no PredefinedType', () => {
    const { text } = roundTrip(model('IFC2X3', ''))
    expect(text).toContain("#10=IFCDOOR('1aaaaaaaaaaaaaaaaaaaaa',#5,'Puerta:1',$,'Puerta simple',$,$,$,$,$);")
    expect(text).toContain("#11=IFCWALL('1bbbbbbbbbbbbbbbbbbbbb',#5,'Element 7',$,$,$,$,$);")
  })

  it('lean caps the probe at 200 proxies and computes no bbox', () => {
    const many = Array.from({ length: 250 }, (_, i) =>
      `#${100 + i}=IFCBUILDINGELEMENTPROXY('${String(i).padStart(22, 'x')}',#5,'P${i}',$,$,$,$,$,.NOTDEFINED.);`)
    const id = api.OpenModel(new TextEncoder().encode(file('IFC4', ['#5=IFCOWNERHISTORY($,$,$,$,$,$,$,0);', ...many])))
    try {
      const p = probeProxy(api, id, { lean: true })
      expect(p.proxies).toHaveLength(200)
      expect(p.truncated).toBe(true)
      expect(p.proxies.every((x) => x.bbox === undefined)).toBe(true)
    } finally { api.CloseModel(id) }
  })
})
