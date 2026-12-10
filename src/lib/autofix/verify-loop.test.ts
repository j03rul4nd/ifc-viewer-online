// @vitest-environment node
// The verified-fix loop on a tiny hand-written IFC, through the real web-ifc
// writer (export-apply) and the real validator worker module.
import { describe, it, expect, beforeAll, vi } from 'vitest'
import { IfcAPI, IFCPROPERTYSET, IFCRELDEFINESBYPROPERTIES } from 'web-ifc'
import { DEFAULT_RULES } from '../../types'
import type { EditDiff, RulesConfig, ValidationResult } from '../../types'
import { appendAuditPset, applyDiffs, AUTOFIX_PSET_NAME, type AutoFixAudit } from '../../workers/export-apply'
import { applyAndRevalidate, planFixerBatches, verifyLoopGate, type FixerBatch } from './verify-loop'
import { getFixer } from './registry'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})
vi.mock('../ifc-type-names', async () => {
  const m = await vi.importActual<Record<string, unknown>>('web-ifc')
  const byCode = new Map<number, string>()
  for (const [k, v] of Object.entries(m)) if (k.startsWith('IFC') && typeof v === 'number') byCode.set(v, k)
  return { ifcClassNameFromCode: (c: number) => byCode.get(c) }
})

type Reply = { type: string; id: string; result?: ValidationResult; message?: string }
const replies: Reply[] = []
let api: IfcAPI
beforeAll(async () => {
  const g = globalThis as unknown as { self: unknown; postMessage: (m: Reply) => void }
  g.self = globalThis
  g.postMessage = (m) => { replies.push(m) }
  await import('../../workers/validator.worker')
  api = new IfcAPI()
  await api.Init()
})

const RULES = { ...DEFAULT_RULES, RULE_PSET_BOOLEAN_AS_TEXT: true } as RulesConfig

let n = 0
async function validate(bytes: Uint8Array): Promise<ValidationResult> {
  const id = `v${n++}`
  const handler = (globalThis as unknown as { onmessage: (e: { data: unknown }) => void }).onmessage
  handler({ data: { type: 'validate', id, buffer: bytes.slice().buffer, rules: RULES, skipTree: true } })
  for (let i = 0; i < 1000; i++) {
    const r = replies.find((m) => m.id === id && (m.type === 'done' || m.type === 'error'))
    if (r?.type === 'error') throw new Error(r.message)
    if (r?.result) {
      // The worker streams issues as partials; 'done' carries them all too.
      return r.result
    }
    await new Promise((res) => setTimeout(res, 10))
  }
  throw new Error(`no reply for ${id}`)
}

async function exportFn(buffer: ArrayBuffer, diffs: EditDiff[], audit: AutoFixAudit | undefined) {
  const id = api.OpenModel(new Uint8Array(buffer.slice(0)))
  try {
    const skippedDiffs = applyDiffs(api, id, diffs)
    if (audit) appendAuditPset(api, id, audit)
    return { bytes: api.SaveModel(id), skippedDiffs }
  } finally { api.CloseModel(id) }
}

const FILE = [
  'ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION(('ViewDefinition [CoordinationView]'),'2;1');",
  "FILE_NAME('t.ifc','2026-01-01T00:00:00',('a'),('o'),'','','');",
  "FILE_SCHEMA(('IFC4'));", 'ENDSEC;', 'DATA;',
  "#1=IFCPROJECT('0YvctVUKr0kugbFTf53O9L',$,'P',$,$,$,$,$,$);",
  "#2=IFCSITE('0YvctVUKr0kugbFTf53O9M',$,'Site',$,$,$,$,$,.ELEMENT.,$,$,$,$,$);",
  "#3=IFCBUILDING('0YvctVUKr0kugbFTf53O9N',$,'B',$,$,$,$,$,.ELEMENT.,$,$,$);",
  '#40=IFCCARTESIANPOINT((0.,0.,0.));', '#41=IFCAXIS2PLACEMENT3D(#40,$,$);', '#42=IFCLOCALPLACEMENT($,#41);',
  "#4=IFCBUILDINGSTOREY('0YvctVUKr0kugbFTf53O9O',$,'L0',$,$,#42,$,$,.ELEMENT.,0.);",
  "#6=IFCRELAGGREGATES('0YvctVUKr0kugbFTf53O9Q',$,$,$,#1,(#2));",
  "#7=IFCRELAGGREGATES('0YvctVUKr0kugbFTf53O9R',$,$,$,#2,(#3));",
  "#8=IFCRELAGGREGATES('0YvctVUKr0kugbFTf53O9S',$,$,$,#3,(#4));",
  '#50=IFCCARTESIANPOINT((0.,0.,1.));', '#51=IFCAXIS2PLACEMENT3D(#50,$,$);', '#52=IFCLOCALPLACEMENT(#42,#51);',
  // Duplicate GUID on two contained walls
  "#10=IFCWALL('1aaaaaaaaaaaaaaaaaaaaa',$,'W10',$,$,#52,$,$,$);",
  "#11=IFCWALL('1aaaaaaaaaaaaaaaaaaaaa',$,'W11',$,$,#52,$,$,$);",
  // Orphan placed under L0
  "#12=IFCWALL('1ccccccccccccccccccccc',$,'W12',$,$,#52,$,$,$);",
  "#9=IFCRELCONTAINEDINSPATIALSTRUCTURE('0YvctVUKr0kugbFTf53O9T',$,$,$,(#10,#11),#4);",
  // Boolean as text
  "#20=IFCPROPERTYSINGLEVALUE('IsExternal',$,IFCLABEL('Yes'),$);",
  "#30=IFCPROPERTYSET('2aaaaaaaaaaaaaaaaaaaaa',$,'Pset_WallCommon',$,(#20));",
  "#31=IFCRELDEFINESBYPROPERTIES('3aaaaaaaaaaaaaaaaaaaaa',$,$,$,(#10),#30);",
  'ENDSEC;', 'END-ISO-10303-21;', '',
].join('\n')
const BUFFER = new TextEncoder().encode(FILE).buffer as ArrayBuffer

let guidN = 0
const guid = (): string => `0Fix${String(guidN++).padStart(18, '0')}`
const DEPS = { exportFn, validateFn: validate, generateGuid: guid, now: () => new Date('2026-12-09T00:00:00Z') }

async function batchesFor(before: ValidationResult): Promise<FixerBatch[]> {
  const batches = planFixerBatches(before.issues, { generateGuid: guid })
  // The orphan fixer is 'confirm' (not batch): plan it explicitly here.
  const orphan = before.issues.find((i) => i.ruleId === 'RULE_ORPHAN_ELEMENT' && i.expressId === 12)
  if (orphan) batches.push({ ruleId: orphan.ruleId, diffs: getFixer(orphan.ruleId)!.plan(orphan, { generateGuid: guid }) })
  return batches
}

describe('applyAndRevalidate', () => {
  it('resolves duplicate GUID, orphan and boolean-as-text issues', async () => {
    const before = await validate(new Uint8Array(BUFFER))
    const batches = await batchesFor(before)
    const rules = batches.map((b) => b.ruleId).sort()
    expect(rules).toEqual(['RULE_DUPLICATE_GUID', 'RULE_ORPHAN_ELEMENT', 'RULE_PSET_BOOLEAN_AS_TEXT'])

    const r = await applyAndRevalidate(BUFFER, batches, { before, mode: 'full' }, DEPS)
    expect(r.rejected).toEqual([])
    for (const id of rules) {
      expect(r.before.issueCountsByRule[id]).toBeGreaterThan(0)
      expect(r.after.issueCountsByRule[id] ?? 0).toBe(0)
      expect(r.perFixer.find((p) => p.ruleId === id)?.resolved).toBeGreaterThan(0)
    }
    expect(r.after.score).toBeGreaterThanOrEqual(r.before.score)
    expect(r.introduced).toEqual([])
    expect(r.resolved.length).toBeGreaterThanOrEqual(3)
  }, 60000)

  it('rolls back a fixer that introduces new issues and keeps the rest', async () => {
    const before = await validate(new Uint8Array(BUFFER))
    const good = planFixerBatches(before.issues, { generateGuid: guid }).filter((b) => b.ruleId === 'RULE_PSET_BOOLEAN_AS_TEXT')
    const bad: FixerBatch = {
      ruleId: 'RULE_FAKE',
      diffs: [{ type: 'RENAME', expressId: 11, field: 'Name', oldValue: 'W11', newValue: '' }],
    }
    const exportSpy = vi.fn(exportFn)
    const r = await applyAndRevalidate(BUFFER, [...good, bad], { before, mode: 'full' }, { ...DEPS, exportFn: exportSpy })
    expect(exportSpy).toHaveBeenCalledTimes(2)
    expect(r.rejected).toEqual(['RULE_FAKE'])
    expect(r.perFixer.find((p) => p.ruleId === 'RULE_FAKE')).toMatchObject({ status: 'rejected' })
    expect(r.perFixer.find((p) => p.ruleId === 'RULE_FAKE')!.introduced).toBeGreaterThan(0)
    expect(r.perFixer.find((p) => p.ruleId === 'RULE_PSET_BOOLEAN_AS_TEXT')).toMatchObject({ status: 'accepted', resolved: 1 })
    expect(r.introduced).toEqual([])
    // The second export ran without the rejected diffs.
    expect(exportSpy.mock.calls[1][1]).toEqual(good[0].diffs)
    expect(new TextDecoder().decode(r.patchedBuffer!)).toContain("'W11'")
  }, 60000)

  it('writes an IFCVO_AutoFix pset on the project that parses back', async () => {
    const before = await validate(new Uint8Array(BUFFER))
    const batches = await batchesFor(before)
    const r = await applyAndRevalidate(BUFFER, batches, { before, mode: 'full' }, DEPS)
    const id = api.OpenModel(r.patchedBuffer!)
    try {
      const psets = api.GetLineIDsWithType(id, IFCPROPERTYSET)
      let audit: { Name: { value: string }; HasProperties: { value: number }[] } | null = null
      for (let i = 0; i < psets.size(); i++) {
        const p = api.GetLine(id, psets.get(i))
        if (p.Name?.value === AUTOFIX_PSET_NAME) audit = p
      }
      expect(audit).not.toBeNull()
      const props = new Map(audit!.HasProperties.map((h) => {
        const l = api.GetLine(id, h.value)
        return [l.Name.value as string, l.NominalValue.value as string | number]
      }))
      expect(props.get('AppliedAt')).toBe('2026-12-09T00:00:00.000Z')
      expect(props.get('FixCount')).toBe(batches.reduce((s, b) => s + b.diffs.length, 0))
      expect(String(props.get('RulesFixed')).split(',').sort()).toEqual(batches.map((b) => b.ruleId).sort())
      expect(String(props.get('ToolVersion'))).toMatch(/^IFC Viewer Online /)
      const rels = api.GetLineIDsWithType(id, IFCRELDEFINESBYPROPERTIES)
      let onProject = false
      for (let i = 0; i < rels.size(); i++) {
        const rel = api.GetLine(id, rels.get(i))
        if (rel.RelatingPropertyDefinition?.value === audit!.HasProperties.length + audit!.HasProperties[0].value) {
          onProject = rel.RelatedObjects.some((o: { value: number }) => o.value === 1)
        }
      }
      expect(onProject).toBe(true)
    } finally { api.CloseModel(id) }
    // The audit pset itself adds no issue.
    expect(r.introduced).toEqual([])
  }, 60000)
})

describe('verifyLoopGate', () => {
  const MB = 1024 * 1024
  it('runs full on desktop, lean on constrained devices, and blocks what would not fit', () => {
    expect(verifyLoopGate(50 * MB, false)).toEqual({ mode: 'full' })
    expect(verifyLoopGate(250 * MB, false)).toEqual({ mode: 'full' })
    expect(verifyLoopGate(301 * MB, false)).toEqual({ mode: 'blocked', reason: 'too_large' })
    expect(verifyLoopGate(10 * MB, true)).toEqual({ mode: 'lean' })
    expect(verifyLoopGate(80 * MB, true)).toEqual({ mode: 'blocked', reason: 'device_too_large' })
  })
  it('refuses a detached model buffer with a no-model error, before any worker', async () => {
    const gone = new ArrayBuffer(16)
    structuredClone(gone, { transfer: [gone] })
    const exportSpy = vi.fn(exportFn)
    await expect(applyAndRevalidate(gone, [], { mode: 'lean' }, { ...DEPS, exportFn: exportSpy }))
      .rejects.toMatchObject({ name: 'FixNoModelError' })
    expect(exportSpy).not.toHaveBeenCalled()
  })
  it('refuses to run when blocked', async () => {
    await expect(applyAndRevalidate(BUFFER, [], { mode: 'blocked' }, DEPS)).rejects.toThrow(/too large/)
  })
})

describe('lean mode (phones)', () => {
  it('transfers the bytes to the check, flags a regressing fixer as review, never re-runs the check', async () => {
    const before = await validate(new Uint8Array(BUFFER))
    const good = planFixerBatches(before.issues, { generateGuid: guid }).filter((b) => b.ruleId === 'RULE_PSET_BOOLEAN_AS_TEXT')
    const bad: FixerBatch = { ruleId: 'RULE_FAKE', diffs: [{ type: 'RENAME', expressId: 11, field: 'Name', oldValue: 'W11', newValue: '' }] }
    const exportSpy = vi.fn(exportFn)
    const validateSpy = vi.fn((bytes: Uint8Array, _o: { transfer: boolean }) => validate(bytes))
    const r = await applyAndRevalidate(BUFFER, [...good, bad], { before, mode: 'lean' },
      { ...DEPS, exportFn: exportSpy, validateFn: validateSpy })
    expect(validateSpy).toHaveBeenCalledTimes(1)
    expect(validateSpy.mock.calls[0][1]).toEqual({ transfer: true })
    expect(r.mode).toBe('lean')
    expect(r.rejected).toEqual([])
    expect(r.review).toEqual(['RULE_FAKE'])
    expect(r.perFixer.find((p) => p.ruleId === 'RULE_FAKE')?.status).toBe('review')
    expect(r.patchedBuffer).toBeNull()
    expect(exportSpy).toHaveBeenCalledTimes(1)
    // The fixer under review stays out of the file to download.
    expect(r.finalDiffs).toEqual(good[0].diffs)
    expect(r.finalAudit?.rulesFixed).toEqual(["RULE_PSET_BOOLEAN_AS_TEXT"])
  }, 60000)
})

describe('pending edits', () => {
  it('writes earlier pending edits into the fixed file and never judges them', async () => {
    const before = await validate(new Uint8Array(BUFFER))
    const good = planFixerBatches(before.issues, { generateGuid: guid }).filter((b) => b.ruleId === 'RULE_PSET_BOOLEAN_AS_TEXT')
    // A pending edit that by itself adds an issue (empty name): kept, not blamed.
    const pending: EditDiff[] = [
      { type: 'RENAME', expressId: 10, field: 'Name', oldValue: 'W10', newValue: 'Kept edit' },
      { type: 'RENAME', expressId: 11, field: 'Name', oldValue: 'W11', newValue: '' },
    ]
    const exportSpy = vi.fn(exportFn)
    const r = await applyAndRevalidate(BUFFER, good, { before, baseDiffs: pending, mode: 'full' }, { ...DEPS, exportFn: exportSpy })
    expect(r.rejected).toEqual([])
    expect(r.perFixer[0]).toMatchObject({ ruleId: 'RULE_PSET_BOOLEAN_AS_TEXT', status: 'accepted', resolved: 1 })
    expect(r.introduced).toEqual([])
    const text = new TextDecoder().decode(r.patchedBuffer!)
    expect(text).toContain("'Kept edit'")
    expect(text).toContain('IFCBOOLEAN(.T.)')
    expect(r.finalDiffs.slice(0, 2)).toEqual(pending)
    for (const call of exportSpy.mock.calls) expect(call[1].slice(0, 2)).toEqual(pending)
  }, 60000)
})
