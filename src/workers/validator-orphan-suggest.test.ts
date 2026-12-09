// @vitest-environment node
// RULE_ORPHAN_ELEMENT suggests a storey (placement chain, else elevation range)
// on real web-ifc with a hand-written file.
import { describe, it, expect, beforeAll, vi } from 'vitest'
import { DEFAULT_RULES } from '../types'
import type { ValidationIssue, ValidationResult } from '../types'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})
vi.mock('../lib/ifc-type-names', async () => {
  const m = await vi.importActual<Record<string, unknown>>('web-ifc')
  const byCode = new Map<number, string>()
  for (const [k, v] of Object.entries(m)) if (k.startsWith('IFC') && typeof v === 'number') byCode.set(v, k)
  return { ifcClassNameFromCode: (c: number) => byCode.get(c) }
})

type Reply = { type: string; id: string; result?: ValidationResult; message?: string }
const replies: Reply[] = []
beforeAll(async () => {
  const g = globalThis as unknown as { self: unknown; postMessage: (m: Reply) => void }
  g.self = globalThis
  g.postMessage = (m) => { replies.push(m) }
  await import('./validator.worker')
})

function ifc(lines: string[]): ArrayBuffer {
  return new TextEncoder().encode([
    'ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');",
    "FILE_NAME('t.ifc','2026-01-01T00:00:00',(''),(''),'','','');",
    "FILE_SCHEMA(('IFC4'));", 'ENDSEC;', 'DATA;', ...lines, 'ENDSEC;', 'END-ISO-10303-21;',
  ].join('\n')).buffer as ArrayBuffer
}

let n = 0
async function orphans(buffer: ArrayBuffer): Promise<ValidationIssue[]> {
  const id = `o${n++}`
  const handler = (globalThis as unknown as { onmessage: (e: { data: unknown }) => void }).onmessage
  handler({ data: { type: 'validate', id, buffer, rules: DEFAULT_RULES, skipTree: true } })
  for (let i = 0; i < 500; i++) {
    const r = replies.find((m) => m.id === id && (m.type === 'done' || m.type === 'error'))
    if (r?.type === 'error') throw new Error(r.message)
    if (r?.result) return r.result.issues.filter((x) => x.ruleId === 'RULE_ORPHAN_ELEMENT')
    await new Promise((res) => setTimeout(res, 20))
  }
  throw new Error(`no reply for ${id}`)
}

const pt = (id: number, z: number) => `#${id}=IFCCARTESIANPOINT((0.,0.,${z.toFixed(1)}));`
const ax = (id: number, p: number) => `#${id}=IFCAXIS2PLACEMENT3D(#${p},$,$);`
const lp = (id: number, rel: number | null, a: number) => `#${id}=IFCLOCALPLACEMENT(${rel === null ? '$' : `#${rel}`},#${a});`

const BASE = [
  "#1=IFCPROJECT('0YvctVUKr0kugbFTf53O9L',$,'P',$,$,$,$,$,$);",
  "#2=IFCSITE('0YvctVUKr0kugbFTf53O9M',$,'Site',$,$,$,$,$,.ELEMENT.,$,$,$,$,$);",
  "#3=IFCBUILDING('0YvctVUKr0kugbFTf53O9N',$,'B',$,$,$,$,$,.ELEMENT.,$,$,$);",
  pt(40, 0), ax(41, 40), lp(42, null, 41),
  pt(43, 3), ax(44, 43), lp(45, 42, 44),
  "#4=IFCBUILDINGSTOREY('0YvctVUKr0kugbFTf53O9O',$,'L0',$,$,#42,$,$,.ELEMENT.,0.);",
  "#5=IFCBUILDINGSTOREY('0YvctVUKr0kugbFTf53O9P',$,'L1',$,$,#45,$,$,.ELEMENT.,3.);",
  "#6=IFCRELAGGREGATES('0YvctVUKr0kugbFTf53O9Q',$,$,$,#1,(#2));",
  "#7=IFCRELAGGREGATES('0YvctVUKr0kugbFTf53O9R',$,$,$,#2,(#3));",
  "#8=IFCRELAGGREGATES('0YvctVUKr0kugbFTf53O9S',$,$,$,#3,(#4,#5));",
]

describe('RULE_ORPHAN_ELEMENT storey suggestion', () => {
  it('suggests the storey the placement hangs off, and by height otherwise', async () => {
    const issues = await orphans(ifc([
      ...BASE,
      // #10 placed relative to L0's placement but 4 m up: the chain wins -> L0
      pt(50, 4), ax(51, 50), lp(52, 42, 51),
      "#10=IFCWALL('1aaaaaaaaaaaaaaaaaaaaa',$,'W10',$,$,#52,$,$,$);",
      // #11 absolute at 4.5 m -> L1 by elevation
      pt(53, 4.5), ax(54, 53), lp(55, null, 54),
      "#11=IFCWALL('1bbbbbbbbbbbbbbbbbbbbb',$,'W11',$,$,#55,$,$,$);",
      // #12 below every storey -> no suggestion
      pt(56, -2), ax(57, 56), lp(58, null, 57),
      "#12=IFCWALL('1ccccccccccccccccccccc',$,'W12',$,$,#58,$,$,$);",
    ]))
    const by = new Map(issues.map((i) => [i.expressId, i]))
    expect(by.get(10)?.suggestedContainerId).toBe(4)
    expect(by.get(10)?.autoFixable).toBe(true)
    expect(by.get(11)?.suggestedContainerId).toBe(5)
    expect(by.get(12)?.suggestedContainerId).toBeUndefined()
    expect(by.get(12)?.autoFixable).toBe(false)
  }, 60000)
})
