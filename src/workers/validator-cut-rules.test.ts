// @vitest-environment node
// The clash rule lists 100 issues. The result must say what it found, survive
// the schema that strips unknown fields, and stay silent under the cap.
import { describe, it, expect, beforeAll, vi } from 'vitest'
import { DEFAULT_RULES } from '../types'
import type { RulesConfig, ValidationResult } from '../types'
import { ValidatorOutMsgSchema } from '../lib/worker-schemas'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})

type Reply = { type: string; id: string; result?: ValidationResult; message?: string }
const replies: Reply[] = []

beforeAll(async () => {
  const g = globalThis as unknown as { self: unknown; postMessage: (m: Reply) => void }
  g.self = globalThis
  g.postMessage = (m) => { replies.push(m) }
  await import('./validator.worker')
})

/** `n` walls in the same place: n(n-1)/2 clashes. */
function file(n: number): ArrayBuffer {
  const walls = Array.from({ length: n }, (_, i) =>
    `#${100 + i}=IFCWALL('1aaaaaaaaaaaaaaaaaa${String(i).padStart(3, '0')}',$,'W${i}',$,$,#12,#24,$,$);`)
  return new TextEncoder().encode([
    'ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');",
    "FILE_NAME('t.ifc','2026-01-01T00:00:00',(''),(''),'','','');", "FILE_SCHEMA(('IFC4'));", 'ENDSEC;', 'DATA;',
    '#2=IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.);', '#3=IFCUNITASSIGNMENT((#2));',
    '#10=IFCCARTESIANPOINT((0.,0.,0.));', '#11=IFCAXIS2PLACEMENT3D(#10,$,$);', '#12=IFCLOCALPLACEMENT($,#11);',
    "#13=IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-05,#11,$);",
    "#1=IFCPROJECT('0YvctVUKr0kugbFTf53O9L',$,'P',$,$,$,$,(#13),#3);",
    '#19=IFCCARTESIANPOINT((0.,0.));', '#20=IFCAXIS2PLACEMENT2D(#19,$);',
    '#21=IFCRECTANGLEPROFILEDEF(.AREA.,$,#20,2.,1.);', '#22=IFCDIRECTION((0.,0.,1.));',
    '#23=IFCEXTRUDEDAREASOLID(#21,#11,#22,3.);',
    "#25=IFCSHAPEREPRESENTATION(#13,'Body','SweptSolid',(#23));", '#24=IFCPRODUCTDEFINITIONSHAPE($,$,(#25));',
    ...walls, 'ENDSEC;', 'END-ISO-10303-21;', '',
  ].join('\n')).buffer as ArrayBuffer
}

async function check(n: number): Promise<ValidationResult> {
  const id = `cut-${n}`
  const rules = Object.fromEntries(Object.keys(DEFAULT_RULES).map((k) => [k, k === 'RULE_ELEMENT_CLASH'])) as unknown as RulesConfig
  const handler = (globalThis as unknown as { onmessage: (e: { data: unknown }) => void }).onmessage
  handler({ data: { type: 'validate', id, buffer: file(n), rules, skipTree: true } })
  for (let i = 0; i < 1000; i++) {
    const r = replies.find((m) => m.id === id && (m.type === 'done' || m.type === 'error'))
    if (r?.type === 'error') throw new Error(r.message)
    if (r) {
      const parsed = ValidatorOutMsgSchema.parse(r)
      if (parsed.type === 'done') return parsed.result as ValidationResult
    }
    await new Promise((res) => setTimeout(res, 10))
  }
  throw new Error('no reply')
}

describe('RULE_ELEMENT_CLASH cut list', () => {
  it('lists 100 of 190 clashes and reports the 190', async () => {
    const r = await check(20)
    expect(r.issues.filter((i) => i.ruleId === 'RULE_ELEMENT_CLASH')).toHaveLength(100)
    expect(r.metadata?.cutRules).toEqual({ RULE_ELEMENT_CLASH: { found: 190 } })
  }, 60000)

  it('reports nothing under the cap', async () => {
    const r = await check(5)
    expect(r.issues.filter((i) => i.ruleId === 'RULE_ELEMENT_CLASH')).toHaveLength(10)
    expect(r.metadata?.cutRules).toBeUndefined()
  }, 60000)
})
