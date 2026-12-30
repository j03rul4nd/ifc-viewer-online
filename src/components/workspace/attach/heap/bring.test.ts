// What went in before there were heaps goes in the same way: one model, several,
// photos, one plan, a folder of models, by whichever door: all of them
// use `bring`; what a heap does is in heap.test.ts.
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { folderOf } from '../../../../lib/workspace/heap/test-heap'
import type { Grabbed } from '../../sections/round/grab'

const site = vi.hoisted(() => ({ on: true }))
const ran = vi.hoisted(() => vi.fn(async () => undefined))
vi.mock('../../../../lib/evidence/flag', () => ({ isSiteOn: () => site.on }))
vi.mock('./run', () => ({ bringHeap: ran }))
const { bring } = await import('./bring'), { filesOf } = await import('../../sections/round/drop')

const file = (name: string): File => new File(['x'], name), loose = (...n: string[]): Grabbed => ({ plain: n.map(file), entries: [] })
/** The names that went in as always, or null when it was a heap. */
const how = async (g: Grabbed): Promise<string[] | null> => { let as: string[] | null = null; bring(g, 'p1', (l) => { as = l.map((f) => f.name) }); await vi.waitFor(() => { if (!as && !ran.mock.calls.length) throw new Error('wait') }, { timeout: 15000 }); return as }
beforeEach(() => { site.on = true; ran.mockClear(); history.replaceState(null, '', '/workspace/projects/p1') })

describe('as always', () => {
  it('one model, several, only photos, one plan', async () => {
    for (const l of [['a.ifc'], ['a.ifc', 'b.ifc', 'c.ifc'], ['1.jpg', '2.heic'], ['planta.dwg'], ['v.mp4']]) { expect(await how(loose(...l)), l.join()).toEqual(l); expect(ran).not.toHaveBeenCalled() }
  })
  it('a folder with only models, or only photos', async () => {
    for (const l of [['a.ifc', 'b.ifc'], ['1.jpg', '2.jpg'], ['planta.dwg']]) {
      const g = (): Grabbed => ({ plain: [], entries: [folderOf('Obra', l.map((n) => ({ path: n, data: new Uint8Array([120]) })))] })
      expect(await how(g()), l.join()).toEqual((await filesOf(g(), true)).map((f) => f.name)); expect(ran).not.toHaveBeenCalled()
    }
  })
  it('with the site off, everything', async () => { site.on = false; for (const l of [['a.zip'], ['a.ifc', 'b.docx'], ['a.pdf', 'b.pdf']]) expect(await how(loose(...l))).toEqual(l); expect(ran).not.toHaveBeenCalled() })
})
describe('a heap', () => {
  it('a ZIP, a mix, a folder with a mix', async () => {
    expect(await how(loose('todo.zip'))).toBeNull(); ran.mockClear()
    expect(await how(loose('a.ifc', '1.jpg'))).toBeNull(); ran.mockClear()
    expect(await how({ plain: [], entries: [folderOf('Obra', ['a.ifc', 'c.docx'].map((n) => ({ path: n, data: new Uint8Array([120]) })))] })).toBeNull()
  })
  it('dropped on another page of the project, its summary is shown where it lives', async () => {
    history.replaceState(null, '', '/workspace/projects/p1/site'); await how(loose('todo.zip')); expect(location.pathname).toBe('/workspace/projects/p1')
  })
})
