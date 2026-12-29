// The scene of the issues: it opens the models of each one, hides the ones of the one before and opens none twice.
import { expect, it, vi } from 'vitest'
vi.mock('../../../../lib/workspace/cde/store', () => ({ localCdeStore: { getBlob: async (id: string) => (id === 'gone' ? null : new Blob([id])) } }))
vi.mock('../../../../lib/workspace/projects/store', () => ({ keptFile: async (id?: string) => (id && id !== 'gone' ? { id, name: `${id}.ifc`, size: id.startsWith('big') ? 130e6 : 1 } : null) }))
import type { CdeFile } from '../../../../lib/workspace/cde/model'
import type { Issue } from '../../../../lib/workspace/issues/model'
import type { Project } from '../../../../lib/workspace/projects/model'
import { Models, needOf } from './open-models'

const file = (id: string): CdeFile => ({ id, name: `${id}.ifc`, size: 1 }) as CdeFile
const house = { id: 'p', name: 'Casa', deliveries: ['A', 'F', 'S'].map((s) => ({ id: `d${s}`, stream: s, discipline: s, label: 'v1', at: '2026-12-01T10:00:00Z', fileId: s, fileName: `${s}.ifc` })) } as unknown as Project
const IN: Record<string, string[]> = { dA: ['wall'], dF: ['pipe'], dS: ['beam'] }, ids = async (id: string) => new Set(IN[id])
const issue = (...g: string[]): Issue => ({ guid: 'i', elements: g.map((x) => ({ g: x })), viewpoints: [] }) as unknown as Issue

it('an issue of two disciplines opens both, and not the newest file', async () => {
  const need = async (i: Issue, p: Project | undefined = house) => (await needOf(i, p, file('S'), ids)).need.map((n) => n.file.id)
  expect(await need(issue('wall', 'pipe'))).toEqual(['A', 'F']); expect(await need(issue('nowhere'))).toEqual(['S']); expect(await need(issue())).toEqual(['S', 'A', 'F'])
  expect(await need({ ...issue(), models: ['F', 'A'] } as Issue)).toEqual(['F', 'A'])
  const heavy = { ...house, deliveries: house.deliveries.map((d) => (d.stream === 'S' ? d : { ...d, fileId: `big${d.stream}` })) }; expect(await need(issue(), heavy)).toEqual(['S'])
  expect((await needOf(issue('wall'), undefined, file('S'), ids)).need.map((n) => n.file.id)).toEqual(['S'])
})
it('what is seen is what the issue asks for, and each model is read once', async () => {
  const said: string[] = [], send = async (type: string, b: Record<string, unknown> = {}) => { said.push([type, b.name ?? b.modelId ?? '', b.visible ?? ''].join(' ').trim()); return { ok: b.name !== 'gone.ifc', modelId: `m${String(b.name)[0]}` } }
  const m = new Models(send as never, '#fff')
  expect(await m.show([{ file: file('A') }, { file: file('F') }], house)).toBe(true)
  expect(said).toEqual(['load-bytes A.ifc', 'set-background', 'load-bytes F.ifc']); said.length = 0
  await m.show([{ file: file('S') }], house); expect(said).toEqual(['load-bytes S.ifc', 'set-background', 'model-visible mA false', 'model-visible mF false']); said.length = 0
  await m.show([{ file: file('F') }], house); expect(said).toEqual(['model-visible mF true', 'model-visible mS false'])
  expect(await m.show([{ file: file('gone') }], house)).toBe(false)
})
