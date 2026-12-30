// An issue made from a rule that the rules of now do not have: it says so, and never that it is fixed.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Issue } from '../../../../lib/workspace/issues/model'
import { checkKey, type Project, type ProjectCheck } from '../../../../lib/workspace/projects/model'

const kept = vi.hoisted(() => ({ rules: new Map<string, { name: string; xml: string }>() }))
vi.mock('../../../../lib/workspace/round/flag', () => ({ isRoundOn: () => true, useRoundOn: () => true }))
vi.mock('../../../../lib/workspace/round/store', () => ({ keptRules: async (k: string) => kept.rules.get(k) ?? null }))
import { CheckLine } from './shared'

const spec = (name: string, attribute: string): string => `<ids:specification name="${name}" ifcVersion="IFC4"><ids:applicability minOccurs="0" maxOccurs="unbounded"><ids:entity><ids:name><ids:simpleValue>IFCWALL</ids:simpleValue></ids:name></ids:entity></ids:applicability><ids:requirements><ids:attribute><ids:name><ids:simpleValue>${attribute}</ids:simpleValue></ids:name></ids:attribute></ids:requirements></ids:specification>`
const set = (name: string, ...specs: string[]): ProjectCheck & { kind: 'ids' } => ({ kind: 'ids', name, xml: `<ids:ids xmlns:ids="http://standards.buildingsmart.org/IDS"><ids:info><ids:title>${name}</ids:title></ids:info><ids:specifications>${specs.join('')}</ids:specifications></ids:ids>` })
const JAN = set('January', spec('Walls have a tag', 'Tag'), spec('Walls have a name', 'Name')), MAR = set('March', spec('Walls have a name', 'Name'))
const project = { id: 'p', name: 'House', check: MAR, deliveries: [{ id: 'a', label: 'v1', at: '2026-01-10T10:00:00Z', fileName: 'house.ifc', checkKey: checkKey(JAN) }, { id: 'b', label: 'v2', at: '2026-03-10T10:00:00Z', fileName: 'house.ifc', checkKey: checkKey(MAR) }] } as unknown as Project
const issue = (rule: string): Issue => ({ guid: 'g', projectId: 'p', elements: [], origin: { deliveryId: 'a', label: 'v1', rule: `ids:${rule}`, checkKey: checkKey(JAN) } }) as unknown as Issue

const box = document.createElement('div')
let root: ReturnType<typeof createRoot> | null = null
afterEach(() => { act(() => root?.unmount()); root = null; kept.rules.clear() })
const said = async (rule: string): Promise<string> => {
  root = createRoot(box)
  await act(async () => { root!.render(<CheckLine c={{ state: 'other-check', label: 'v2' }} i={issue(rule)} p={project} />) })
  await act(async () => { await vi.dynamicImportSettled(); await new Promise((r) => setTimeout(r, 20)) })
  return box.textContent ?? ''
}

describe('an issue and the rules of now', () => {
  it('says that they do not ask for it any more, and that it is not fixed', async () => {
    kept.rules.set(checkKey(JAN), JAN)
    expect(await said('Walls have a tag')).toBe('The requirements of v2 do not ask for this any more. It is not fixed: decide whether it is still needed.')
  })
  it('says only that they are others when it is still asked for, or the old ones are not here', async () => {
    kept.rules.set(checkKey(JAN), JAN)
    expect(await said('Walls have a name')).toBe('v2 was checked with other requirements')
    act(() => root?.unmount()); kept.rules.clear()
    expect(await said('Walls have a tag')).toBe('v2 was checked with other requirements')
  })
})
