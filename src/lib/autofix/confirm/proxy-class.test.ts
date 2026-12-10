// @vitest-environment node
// F4b: proxy -> class suggestions (name, Revit category, shape), grouping,
// default selection, and the whole path probe -> plan -> export on real web-ifc.
import { describe, it, expect, beforeAll } from 'vitest'
import {
  IfcAPI, IFCWALL, IFCDOOR, IFCBUILDINGELEMENTPROXY, IFCDOORTYPE, IFCWALLTYPE, IFCBUILDINGELEMENTPROXYTYPE, IFCRELDEFINESBYTYPE,
} from 'web-ifc'
import {
  categoryTarget, defaultProxySelection, groupProxies, planProxyFixes, proxyFixer, resolveProxyPlan, shapeTarget, suggestProxyClass,
} from './proxy-class'
import { nameStem } from '../proxy'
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

  it('groups by name stem and class, counts typed/unmatched, high first', () => {
    const g = groupProxies(probe)
    expect(g.typed).toBe(1)
    expect(g.unmatched).toBe(1)
    // The typed proxy has no proxy type in the probe: left out, with a reason.
    expect(g.skipped).toEqual([{ reason: 'type-not-proxy', typeName: '#0', ids: [4] }])
    expect(g.groups.map((x) => [x.label, x.target, x.confidence, x.ids])).toEqual([
      ['Door', 'IFCDOOR', 'high', [1, 2]],
      ['Generic: beam piece', 'IFCBEAM', 'medium', [6]],
      ['Box', 'IFCCOLUMN', 'low', [3]],
    ])
    expect(g.groups[0].samples).toEqual(['Door:1', 'Door:2'])
  })

  it('only high groups are preselected', () => {
    expect(defaultProxySelection(groupProxies(probe)).groups).toEqual([{ key: 'door|IFCDOOR', target: 'IFCDOOR' }])
  })

  it('plans one RECLASSIFY per proxy of the confirmed groups, honouring an edited class', () => {
    const diffs = planProxyFixes(probe, { groups: [{ key: 'door|IFCDOOR', target: 'IFCDOOR' }, { key: 'box|IFCCOLUMN', target: 'IFCMEMBER' }] })
    expect(diffs).toEqual([
      { type: 'RECLASSIFY', expressId: 1, fromClass: 'IFCBUILDINGELEMENTPROXY', toClass: 'IFCDOOR' },
      { type: 'RECLASSIFY', expressId: 2, fromClass: 'IFCBUILDINGELEMENTPROXY', toClass: 'IFCDOOR' },
      { type: 'RECLASSIFY', expressId: 3, fromClass: 'IFCBUILDINGELEMENTPROXY', toClass: 'IFCMEMBER' },
    ])
    expect(planProxyFixes({ ...probe, schema: 'UNKNOWN' }, { groups: [{ key: 'door|IFCDOOR', target: 'IFCDOOR' }] })).toEqual([])
  })

  it('name stems: "Wall-01", "Wall 2", "wall_3" and "Wall:123" are one group', () => {
    const g = groupProxies({
      kind: 'proxy', schema: 'IFC4', truncated: false, proxies: [
        item({ id: 1, name: 'Wall-01' }), item({ id: 2, name: 'Wall 2' }),
        item({ id: 3, name: 'wall_3' }), item({ id: 4, name: 'Wall:123' }), item({ id: 5, name: 'Curtain wall 1' }),
      ],
    })
    expect(g.groups.map((x) => [x.key, x.ids])).toEqual([['wall|IFCWALL', [1, 2, 3, 4]], ['curtain wall|IFCWALL', [5]]])
    expect(nameStem('Door: 900')).toEqual({ key: 'door', label: 'Door' })
    expect(nameStem('42')).toEqual({ key: '42', label: '42' })
  })
})

describe('typed proxies (IfcBuildingElementProxyType)', () => {
  const typedProbe = (schema: ProxyProbeResult['schema'] = 'IFC4', related = [1, 2]): ProxyProbeResult => ({
    kind: 'proxy', schema, truncated: false,
    proxies: [
      item({ id: 1, name: 'Wall-01', typed: true, typeId: 50 }),
      item({ id: 2, name: 'Wall-02', typed: true, typeId: 50 }),
      item({ id: 3, name: 'Door-1', typed: true, typeId: 51 }),
      item({ id: 4, name: 'Column 1', typed: true, typeId: 52 }),
    ],
    types: [
      { id: 50, name: 'WT', proxyType: true, related },
      { id: 51, name: 'DT', proxyType: true, related: [3, 99] },
      { id: 52, name: 'CT', proxyType: false, related: [4] },
    ],
  })

  it('offers proxies whose type covers only read proxies; says why the others are skipped', () => {
    const g = groupProxies(typedProbe())
    expect(g.groups.map((x) => x.key)).toEqual(['wall|IFCWALL'])
    expect(g.skipped).toEqual([
      { reason: 'type-outside', typeName: 'DT', ids: [3] },
      { reason: 'type-not-proxy', typeName: 'CT', ids: [4] },
    ])
  })

  it('plans RECLASSIFY with the typeId when every proxy of the type goes to one class', () => {
    const plan = resolveProxyPlan(typedProbe(), { groups: [{ key: 'wall|IFCWALL', target: 'IFCWALL' }] })
    expect(plan.diffs).toEqual([
      { type: 'RECLASSIFY', expressId: 1, fromClass: 'IFCBUILDINGELEMENTPROXY', toClass: 'IFCWALL', typeId: 50 },
      { type: 'RECLASSIFY', expressId: 2, fromClass: 'IFCBUILDINGELEMENTPROXY', toClass: 'IFCWALL', typeId: 50 },
    ])
  })

  it('a type shared by proxies sent to different classes is skipped with type-mixed', () => {
    const probe: ProxyProbeResult = {
      ...typedProbe(), proxies: [
        item({ id: 1, name: 'Wall-01', typed: true, typeId: 50 }),
        item({ id: 2, name: 'Door 7', typed: true, typeId: 50 }),
      ], types: [{ id: 50, name: 'WT', proxyType: true, related: [1, 2] }],
    }
    const plan = resolveProxyPlan(probe, { groups: [{ key: 'wall|IFCWALL', target: 'IFCWALL' }, { key: 'door|IFCDOOR', target: 'IFCDOOR' }] })
    expect(plan.diffs).toEqual([])
    expect(plan.skipped).toEqual([{ reason: 'type-mixed', typeName: 'WT', ids: [1, 2] }])
    // Only one of the two confirmed: the other stays a proxy, so neither changes.
    const partial = resolveProxyPlan(probe, { groups: [{ key: 'wall|IFCWALL', target: 'IFCWALL' }] })
    expect(partial.diffs).toEqual([])
    expect(partial.skipped).toEqual([{ reason: 'type-partial', typeName: 'WT', ids: [1] }])
  })

  it('IFC2x3 has no IfcDoorType: a typed door proxy is skipped with type-no-class, a typed wall is not', () => {
    const probe: ProxyProbeResult = {
      kind: 'proxy', schema: 'IFC2X3', truncated: false,
      proxies: [item({ id: 1, name: 'Door 1', typed: true, typeId: 50 }), item({ id: 2, name: 'Wall 1', typed: true, typeId: 51 })],
      types: [{ id: 50, name: 'DT', proxyType: true, related: [1] }, { id: 51, name: 'WT', proxyType: true, related: [2] }],
    }
    const plan = resolveProxyPlan(probe, { groups: [{ key: 'door|IFCDOOR', target: 'IFCDOOR' }, { key: 'wall|IFCWALL', target: 'IFCWALL' }] })
    expect(plan.diffs.map((d) => d.type === 'RECLASSIFY' && [d.expressId, d.typeId])).toEqual([[2, 51]])
    expect(plan.skipped).toEqual([{ reason: 'type-no-class', typeName: 'DT', ids: [1] }])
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
  it('IFC4: Spanish door name and Revit "Walls" category; typed proxy goes with its type', () => {
    const { probe, text } = roundTrip(model('IFC4', ',.USERDEFINED.'))
    expect(probe.schema).toBe('IFC4')
    expect(probe.proxies.find((p) => p.id === 11)?.category).toBe('Walls')
    expect(probe.proxies.find((p) => p.id === 12)).toMatchObject({ typed: true, typeId: 30 })
    expect(probe.types).toEqual([{ id: 30, name: 'T', proxyType: true, related: [12] }])
    expect(text).toContain("#12=IFCDOOR('1ccccccccccccccccccccc',#5,'Door typed',$,'Door',$,$,$,$,$,.NOTDEFINED.,.NOTDEFINED.,$);")
    expect(text).toContain("#30=IFCDOORTYPE('5aaaaaaaaaaaaaaaaaaaaa',#5,'T',$,$,$,$,$,$,.NOTDEFINED.,.NOTDEFINED.,$,$);")
    expect(ids(text, IFCDOORTYPE)).toEqual([30])
    expect(ids(text, IFCBUILDINGELEMENTPROXYTYPE)).toEqual([])
    expect(text).toContain('(#12),#30);')
    expect(text).toContain("#10=IFCDOOR('1aaaaaaaaaaaaaaaaaaaaa',#5,'Puerta:1',$,'Puerta simple',$,$,$,$,$,.NOTDEFINED.,.NOTDEFINED.,$);")
    expect(text).toContain("#11=IFCWALL('1bbbbbbbbbbbbbbbbbbbbb',#5,'Element 7',$,$,$,$,$,.NOTDEFINED.);")
    expect(ids(text, IFCWALL)).toEqual([11])
    expect(ids(text, IFCDOOR).sort()).toEqual([10, 12])
    expect(ids(text, IFCBUILDINGELEMENTPROXY)).toEqual([13])
    expect(text).toContain('(#10,#11,#12,#13),#9);')
    expect(text).toContain('(#11),#22);')
  })

  it('IFC2x3: door gets [OverallHeight, OverallWidth], wall no PredefinedType', () => {
    const { text } = roundTrip(model('IFC2X3', ''))
    expect(text).toContain("#10=IFCDOOR('1aaaaaaaaaaaaaaaaaaaaa',#5,'Puerta:1',$,'Puerta simple',$,$,$,$,$);")
    expect(text).toContain("#11=IFCWALL('1bbbbbbbbbbbbbbbbbbbbb',#5,'Element 7',$,$,$,$,$);")
  })

  it('IFC4: two typed wall proxies sharing a USERDEFINED type → IfcWall + IfcWallType, link kept, re-parsed', () => {
    const src = file('IFC4', [
      '#5=IFCOWNERHISTORY($,$,$,$,$,$,$,0);',
      "#10=IFCBUILDINGELEMENTPROXY('1aaaaaaaaaaaaaaaaaaaaa',#5,'Wall-01',$,$,$,$,$,.NOTDEFINED.);",
      "#11=IFCBUILDINGELEMENTPROXY('1bbbbbbbbbbbbbbbbbbbbb',#5,'wall_2',$,$,$,$,$,.NOTDEFINED.);",
      "#30=IFCBUILDINGELEMENTPROXYTYPE('5aaaaaaaaaaaaaaaaaaaaa',#5,'WT',$,$,$,$,$,'Party wall',.USERDEFINED.);",
      "#31=IFCRELDEFINESBYTYPE('6aaaaaaaaaaaaaaaaaaaaa',#5,$,$,(#10,#11),#30);",
    ])
    const { text } = roundTrip(src)
    expect(text).toContain("#30=IFCWALLTYPE('5aaaaaaaaaaaaaaaaaaaaa',#5,'WT',$,$,$,$,$,'Party wall',.USERDEFINED.);")
    expect(ids(text, IFCWALL).sort()).toEqual([10, 11])
    expect(ids(text, IFCWALLTYPE)).toEqual([30])
    const id = api.OpenModel(new TextEncoder().encode(text))
    try {
      const rel = api.GetLine(id, ids(text, IFCRELDEFINESBYTYPE)[0])
      expect(rel.RelatingType.value).toBe(30)
      expect(rel.RelatedObjects.map((r: { value: number }) => r.value)).toEqual([10, 11])
      expect(api.GetLine(id, 30).PredefinedType.value).toBe('USERDEFINED')
    } finally { api.CloseModel(id) }
  })

  it('IFC2x3: typed door proxy stays (no IfcDoorType in IFC2x3), typed wall becomes IfcWallType', () => {
    const src = file('IFC2X3', [
      '#5=IFCOWNERHISTORY($,$,$,$,$,$,$,0);',
      "#10=IFCBUILDINGELEMENTPROXY('1aaaaaaaaaaaaaaaaaaaaa',#5,'Door 1',$,$,$,$,$,$);",
      "#11=IFCBUILDINGELEMENTPROXY('1bbbbbbbbbbbbbbbbbbbbb',#5,'Wall 1',$,$,$,$,$,$);",
      "#30=IFCBUILDINGELEMENTPROXYTYPE('5aaaaaaaaaaaaaaaaaaaaa',#5,'DT',$,$,$,$,$,$,.NOTDEFINED.);",
      "#31=IFCRELDEFINESBYTYPE('6aaaaaaaaaaaaaaaaaaaaa',#5,$,$,(#10),#30);",
      "#32=IFCBUILDINGELEMENTPROXYTYPE('5bbbbbbbbbbbbbbbbbbbbb',#5,'WT',$,$,$,$,$,$,.NOTDEFINED.);",
      "#33=IFCRELDEFINESBYTYPE('6bbbbbbbbbbbbbbbbbbbbb',#5,$,$,(#11),#32);",
    ])
    const { text } = roundTrip(src)
    expect(text).toContain("#32=IFCWALLTYPE('5bbbbbbbbbbbbbbbbbbbbb',#5,'WT',$,$,$,$,$,$,.NOTDEFINED.);")
    expect(text).toContain("#11=IFCWALL('1bbbbbbbbbbbbbbbbbbbbb',#5,'Wall 1',$,$,$,$,$);")
    expect(ids(text, IFCBUILDINGELEMENTPROXY)).toEqual([10])
    expect(ids(text, IFCBUILDINGELEMENTPROXYTYPE)).toEqual([30])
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
