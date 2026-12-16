// E-PROJECT P9: cross-model confirm fixes on the real hotel-vela federation.
// Mutate the M model (georef / uniform storey offset), plan against the
// reference, apply with the export writer, save, reopen: the M model must
// carry the reference values and the X-finding must be gone.
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { IfcAPI } from 'web-ifc'
import disciplines from '../../knowledge/disciplines.json'
import expectations from '../../knowledge/project-expectations.json'
import signatures from '../../knowledge/signatures.json'
import sourcesPack from '../../knowledge/sources.json'
import type { SignaturesPack } from '../../knowledge/types'
import { collectContextSummary } from '../context/collect'
import type { ContextSummaryV2 } from '../context/types'
import { probeGeo, type GeoProbeResult } from '../../workers/probes/geo'
import { applyDiffs } from '../../workers/export-apply'
import { buildProjectContext } from './build'
import { runCrossModelChecks } from './checks'
import { crossFixBatches, FIXABLE_CHECKS, planCrossModelFix, planGeorefAlign, planStoreyAlign } from './fix-plan'
import type { DisciplinesPack, ProjectExpectationsPack, ProjectPacks } from './types'

const packs: ProjectPacks = {
  disciplines: disciplines as unknown as DisciplinesPack,
  expectations: expectations as unknown as ProjectExpectationsPack,
  signatures: signatures as unknown as SignaturesPack,
}
const srcs = (sourcesPack as unknown as { sources: Record<string, { verified: boolean }> }).sources
const verifiedSources = new Set(Object.entries(srcs).filter(([, v]) => v.verified).map(([k]) => k))

const read = (d: string) => readFileSync(resolve(__dirname, '../../../public/models/hotel-vela', `BCN-IVO-ZZ-XX-M3-${d}-0002.ifc`), 'utf8')
const ROT = 2 // degrees
const mutateGeoref = (t: string) => t
  .replace("IFCPROJECTEDCRS('EPSG:25831'", "IFCPROJECTEDCRS('EPSG:25830'")
  .replace(/IFCMAPCONVERSION\(#10,#63,[^)]*\)/, `IFCMAPCONVERSION(#10,#63,432294.67,4580001.72,3.1,${Math.cos(ROT * Math.PI / 180)},${Math.sin(ROT * Math.PI / 180)},1.)`)
const shiftStoreys = (t: string, dz: number) => t.replace(/(IFCBUILDINGSTOREY\([^\n]*,)(-?[\d.E+-]+)\);/g, (_m, head: string, v: string) => `${head}${Number((Number(v) + dz).toFixed(4))});`)
/** Move every storey for real: Elevation AND its placement point Z (storeys sit under a Z=0 building). */
function shiftStoreys3d(t: string, dz: number): string {
  const lines = new Map(t.split('\n').map((l) => [l.slice(0, l.indexOf('=')), l] as const))
  let out = shiftStoreys(t, dz)
  for (const l of t.split('\n').filter((x) => x.includes('IFCBUILDINGSTOREY('))) {
    const lp = l.split(',')[5]
    const axis = lines.get(lp)!.match(/\(#\d+,(#\d+)\)/)![1]
    const pt = lines.get(axis)!.match(/\((#\d+)/)![1]
    out = out.replace(new RegExp(`^${pt}=IFCCARTESIANPOINT\\(\\(([^,]+),([^,]+),([^)]+)\\)\\);`, 'm'),
      (_m, x: string, y: string, z: string) => `${pt}=IFCCARTESIANPOINT((${x},${y},${Number((Number(z) + dz).toFixed(4))}));`)
  }
  return out
}

let api: IfcAPI
let texts: Record<string, string>
beforeAll(async () => {
  api = new IfcAPI()
  await api.Init()
  texts = { A: read('A'), S: read('S'), M: read('M') }
}, 60_000)

function withModel<T>(text: string, fn: (id: number) => T): T {
  const id = api.OpenModel(new TextEncoder().encode(text))
  try { return fn(id) } finally { api.CloseModel(id) }
}
const probe = (text: string): GeoProbeResult => withModel(text, (id) => probeGeo(api, id, { lean: false }))
const summary = (text: string) => withModel(text, (id) => {
  const buffer = new TextEncoder().encode(text).buffer as ArrayBuffer
  return collectContextSummary({ api, modelId: id, buffer, schema: api.GetModelSchema(id) }) as ContextSummaryV2
})

function findings(set: Record<string, string>) {
  const inputs = Object.entries(set).map(([d, t]) => ({ modelId: `hotel-vela-${d}`, summary: summary(t) }))
  const ctx = buildProjectContext(inputs, packs)
  return { ctx, f: runCrossModelChecks(ctx, new Map(inputs.map((x) => [x.modelId, x.summary])), { verifiedSources, disciplines: packs.disciplines }) }
}

/** Plan against the reference, apply to M, save and return the new text. */
function fixM(check: string, mText: string, refText: string): string {
  const plan = planCrossModelFix(check, probe(mText), probe(refText), () => '0P9GUID000000000000000')
  expect(plan?.ok).toBe(true)
  if (!plan?.ok) throw new Error('no plan')
  const batches = crossFixBatches(plan.fix)
  return withModel(mText, (id) => {
    const errors: string[] = []
    const skipped = applyDiffs(api, id, batches.flatMap((b) => b.diffs), (_d, e) => errors.push(String(e)))
    expect(errors).toEqual([])
    expect(skipped).toBe(0)
    return new TextDecoder().decode(api.SaveModel(id))
  })
}

describe('P9 X-02 align georeference (hotel-vela M)', () => {
  it('copies the reference MapConversion + CRS; the reopened file matches and X-02 disappears', () => {
    const m = mutateGeoref(texts.M)
    const before = findings({ A: texts.A, S: texts.S, M: m })
    expect(before.f.some((x) => x.id === 'X-02' && x.modelId === 'hotel-vela-M')).toBe(true)
    const refText = texts[before.ctx.relations.reference.replace('hotel-vela-', '')]

    const fixed = fixM('X-02', m, refText)
    const got = probe(fixed).mapConversion!
    const want = probe(refText).mapConversion!
    expect(got.crsName).toBe(want.crsName)
    for (const k of ['eastings', 'northings', 'orthogonalHeight', 'xAxisAbscissa', 'xAxisOrdinate'] as const) {
      expect(got[k] ?? 0).toBeCloseTo(want[k] ?? 0, 6)
    }
    expect(got.scale ?? 1).toBeCloseTo(want.scale ?? 1, 9)

    const after = findings({ A: texts.A, S: texts.S, M: fixed })
    expect(after.f.filter((x) => x.id === 'X-02')).toEqual([])
  })

  it('rescales Scale when the target is in millimetres', () => {
    const ref = probe(texts.A)
    const mm = { ...probe(mutateGeoref(texts.M)), unit: { ...ref.unit, prefix: 'MILLI', factor: 0.001 } } as GeoProbeResult
    const plan = planGeorefAlign(mm, ref)
    expect(plan.ok && plan.fix.diffs[0]).toMatchObject({ type: 'SET_MAP_CONVERSION', mode: 'update', scale: 0.001 })
  })

  it('refuses when already aligned or when the reference has no map conversion', () => {
    expect(planGeorefAlign(probe(texts.M), probe(texts.A))).toEqual({ ok: false, reason: 'alreadyAligned' })
    const noGeo = { ...probe(texts.A), mapConversion: null }
    expect(planGeorefAlign(probe(texts.M), noGeo)).toEqual({ ok: false, reason: 'noReferenceGeoref' })
  })
})

describe('P9 X-01 align storeys (hotel-vela M)', () => {
  it('attribute-only +0.15 m mismatch (placement Z at the reference): Elevations reset to the reference; the reopened file matches and X-01 disappears', () => {
    const m = shiftStoreys(texts.M, 0.15)
    const before = findings({ A: texts.A, S: texts.S, M: m })
    expect(before.f.some((x) => x.id === 'X-01' && x.modelId === 'hotel-vela-M')).toBe(true)
    const refText = texts[before.ctx.relations.reference.replace('hotel-vela-', '')]

    const plan = planStoreyAlign(probe(m), probe(refText))
    expect(plan.ok && plan.fix.offsetM).toBeCloseTo(0.15, 6)

    const fixed = fixM('X-01', m, refText)
    const byName = (p: GeoProbeResult) => p.storeys!.map((s) => [s.name, s.elevation]).sort((a, b) => String(a[0]).localeCompare(String(b[0])))
    const got = byName(probe(fixed))
    const want = byName(probe(refText))
    expect(got).toEqual(want)
    // Everything else on the storey line survives (GlobalId, placement, LongName).
    expect(fixed).toContain("IFCBUILDINGSTOREY('1urbScwuvL0PEeXy_aDsZf',$,'Ground',$,$,#78,$,'Ground floor - lobby, arrival and beach frontage',.ELEMENT.,0.")

    const after = findings({ A: texts.A, S: texts.S, M: fixed })
    expect(after.f.filter((x) => x.id === 'X-01')).toEqual([])
  })

  it('real 3D offset (Elevation = placement Z, both +0.15 m): no fix, explained as a physical offset', () => {
    const m = shiftStoreys3d(texts.M, 0.15)
    const before = findings({ A: texts.A, S: texts.S, M: m })
    expect(before.f.some((x) => x.id === 'X-01' && x.modelId === 'hotel-vela-M')).toBe(true)
    const p = probe(m)
    const orig = new Map(probe(texts.M).storeys!.map((s) => [s.id, s.placementZ ?? NaN]))
    expect(p.storeys!.every((s) => Math.abs((s.placementZ ?? NaN) - orig.get(s.id)! - 0.15) < 1e-6)).toBe(true)
    expect(planStoreyAlign(p, probe(texts.A))).toEqual({ ok: false, reason: 'physicalOffset', offsetM: 0.15 })
  })

  it('a non-uniform 3D offset is refused without a fix', () => {
    const p = probe(shiftStoreys3d(texts.M, 0.15))
    p.storeys![0] = { ...p.storeys![0], elevation: p.storeys![0].elevation + 0.2, placementZ: (p.storeys![0].placementZ ?? 0) + 0.2 }
    expect(planStoreyAlign(p, probe(texts.A))).toEqual({ ok: false, reason: 'notUniform' })
  })

  it('refuses when a storey has no namesake in the reference', () => {
    const renamed = shiftStoreys(texts.M, 0.15).replace("'Level 03',", "'Mezzanine',")
    expect(planStoreyAlign(probe(renamed), probe(texts.A))).toEqual({ ok: false, reason: 'unmatchedStoreys' })
  })
})

describe('P9 scope', () => {
  it('only X-01 and X-02 are fixable; X-03..X-07 stay report-only', () => {
    expect(FIXABLE_CHECKS).toEqual(['X-01', 'X-02'])
    const p = probe(texts.M)
    for (const c of ['X-03', 'X-04', 'X-05', 'X-06', 'X-07']) expect(planCrossModelFix(c, p, p)).toBeNull()
  })
})
