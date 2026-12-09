// @vitest-environment node
// RULE_DUPLICATE_GUID covers every element class, e.g. Revit IfcFlowTerminal copies.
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

function ifc(schema: string, lines: string[]): ArrayBuffer {
  return new TextEncoder().encode([
    'ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');",
    "FILE_NAME('','',(''),(''),'','','');",
    `FILE_SCHEMA(('${schema}'));`, 'ENDSEC;', 'DATA;', ...lines, 'ENDSEC;', 'END-ISO-10303-21;',
  ].join('\n')).buffer as ArrayBuffer
}

let n = 0
async function dups(buffer: ArrayBuffer): Promise<ValidationIssue[]> {
  const id = `d${n++}`
  const handler = (globalThis as unknown as { onmessage: (e: { data: unknown }) => void }).onmessage
  handler({ data: { type: 'validate', id, buffer, rules: DEFAULT_RULES, skipTree: true } })
  for (let i = 0; i < 500; i++) {
    const r = replies.find((m) => m.id === id && (m.type === 'done' || m.type === 'error'))
    if (r?.type === 'error') throw new Error(r.message)
    if (r?.result) return r.result.issues.filter((x) => x.ruleId === 'RULE_DUPLICATE_GUID')
    await new Promise((res) => setTimeout(res, 20))
  }
  throw new Error(`no reply for ${id}`)
}

const G = "'0Gnp7yxhHARxBpwVZKVyM3'"
const terminals = [
  "#1=IFCPROJECT('0YvctVUKr0kugbFTf53O9L',$,'P',$,$,$,$,$,$);",
  `#10=IFCFLOWTERMINAL(${G},$,'F1',$,$,$,$,$);`,
  `#11=IFCFLOWTERMINAL(${G},$,'F2',$,$,$,$,$);`,
  `#12=IFCFLOWTERMINAL(${G},$,'F3',$,$,$,$,$);`,
  `#13=IFCFLOWTERMINAL(${G},$,'F4',$,$,$,$,$);`,
]

describe('RULE_DUPLICATE_GUID', () => {
  it('reports duplicated IfcFlowTerminal GlobalIds (IFC2X3)', async () => {
    const issues = await dups(ifc('IFC2X3', terminals))
    expect(issues.map((i) => i.expressId).sort()).toEqual([11, 12, 13])
  })
})
