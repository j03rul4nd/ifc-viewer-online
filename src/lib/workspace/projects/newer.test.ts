import { describe, expect, it } from 'vitest'
import type { Delivery, Project } from './model'
import { newerFile, newestFirst } from './newer'

const d = (id: string, fileId: string, stream = 'arq'): Delivery => ({ id, fileId, stream, label: id, fileName: `${fileId}.ifc`, at: id } as unknown as Delivery), p = (id: string, deliveries: Delivery[]): Project => ({ id, name: id, deliveries } as unknown as Project)
const house = p('casa', [d('v1', 'P01'), d('v1f', 'F01', 'fon'), d('v2', 'P02')])
describe('a file that is an old version', () => {
  it('says which one is the last, and the last one says nothing', () => {
    expect(newerFile([house], 'P01')).toMatchObject({ project: { id: 'casa' }, d: { id: 'v1' }, last: { id: 'v2', fileId: 'P02' } })
    for (const f of ['P02', 'F01', 'loose']) expect(newerFile([house], f)).toBeNull()
  })
  it('that is the last one in another project is not old, nor one that came back as the last', () => { expect(newerFile([house, p('otra', [d('v1', 'P01')])], 'P01')).toBeNull(); expect(newerFile([p('x', [d('v1', 'A'), d('v2', 'B'), d('v3', 'A')])], 'A')).toBeNull() })
  it('is under the last one in the list, and the rest does not move', () => { expect(newestFirst(['A', 'P01', 'P02', 'Z', 'F01'].map((id) => ({ id })), [house]).map((x) => x.id)).toEqual(['A', 'P02', 'P01', 'Z', 'F01']) })
})
