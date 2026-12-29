import { describe, expect, it, vi } from 'vitest'
import type { Project } from '../../../lib/workspace/projects/model'

const wall = (g: string, name: string, storey = 'Planta baja'): unknown => ({ expressId: 1, globalId: g, ifcClass: 'IfcWall', name, storey })
vi.mock('../../../lib/workspace/round/store', () => ({ getSnapshot: async (id: string) => (id === 'v2' ? { elements: [wall('a', 'Muro del baño:123456'), wall('b', 'Muro este'), wall('c', 'Muro este'), wall('d', 'Muro este', 'Planta primera'), wall('e', '')] } : id === 'v1' ? { elements: [wall('old', 'Muro del baño viejo')] } : null) }))
const project = { id: 'p', name: 'Casa', updated: '2026-12-01', deliveries: [{ id: 'v1', label: 'v1', at: '2026-12-01' }, { id: 'v2', label: 'v2', at: '2026-12-02' }] } as unknown as Project
const { findPieces, piecesOf } = await import('./pieces')

describe('a piece by its name', () => {
  it('is found with its accents or without them, with its words in any order, and with its storey', async () => {
    const l = await piecesOf([project], null), names = (q: string): string[] => findPieces(l, q, 'es').map((x) => x.el.g)
    expect(names('muro del baño')).toEqual(['a']); expect(names('bano muro')).toEqual(['a']); expect(names('este primera')).toEqual(['d']); expect(names('sharepoint')).toEqual([]); expect(names('mu')).toEqual([])
    expect(findPieces(l, 'baño', 'es')[0]).toMatchObject({ label: 'Muro del baño', hint: 'muro · Planta baja · Casa', delivery: { id: 'v2' } })
  })
  it('the ones that are called alike in one storey are one line, and only the version of now counts', async () => {
    const l = await piecesOf([project], 'p'); expect(findPieces(l, 'muro este', 'es').map((x) => x.el.g)).toEqual(['b', 'd']); expect(findPieces(l, 'viejo', 'es')).toEqual([])
    expect(await piecesOf([{ ...project, id: 'q', archived: true } as Project], null)).toEqual([])
  })
})
