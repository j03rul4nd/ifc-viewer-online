// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { clearDbs, installBrowser } from '../workspace/round/test-kit'
import { joinRows, placesOf, rowsIn, rowsOut, type Row } from '../evidence/rows'
import { buildSceneDoc } from '../scene-doc/scene-doc'
import type { ShownDoc } from '../scene-doc/scene-show'
import { alwaysOf, copyScene, deleteScene, markAlways, orderScenes, renameScene, saveScene, scenesIn, undoScene, updateScene, type Scene } from './scenes'

const doc = (n = 1): ShownDoc => ({ ...buildSceneDoc({ meta: { title: 'x' }, models: [], layers: [{ name: 'Buses', source: { type: 'url', url: 'https://a.eu/b?token=S3CR3T&f=1' }, headers: { K: 'S3CR3T' } }], twin: null, view: {} }), show: { models: [{ m: 'a', name: 'CASA.ifc', stream: '', delivery: 'd1', visible: true, opacity: 1 }, { m: 'b', name: 'E.ifc', stream: 'S', visible: true, opacity: n / 10 }], see: [] } })
const list = async (p: string): Promise<Scene[]> => scenesIn((await placesOf(p)).rows)
const PIC = 'data:image/webp;base64,AAAA'
/** What another computer has, brought here. */
const other = async (p: string): Promise<unknown[]> => JSON.parse(JSON.stringify(await rowsOut(p))) as unknown[]
const wait = (): Promise<void> => new Promise((r) => setTimeout(r, 3))

beforeEach(async () => { await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs() })
describe('scenes of a project', () => {
  it('saves, updates, names, orders and deletes, and takes each one back', async () => {
    const p = 'p1'
    await saveScene(p, 'Marta', { name: '  Sin   techos ', stream: '', order: 1, doc: doc(), picture: PIC }); await wait(); await saveScene(p, 'Marta', { name: 'Noche', stream: '', order: 2, doc: doc(2) })
    let l = await list(p); expect(l.map((s) => s.name)).toEqual(['Sin techos', 'Noche']); expect(l[0]).toMatchObject({ by: 'Marta', picture: PIC, twin: false })
    await wait(); const up = await updateScene(l[0], 'Iván', { doc: doc(5) }); l = await list(p); expect(l).toHaveLength(2); expect(l[0].doc.show.models[1].opacity).toBe(0.5); expect(l[0].by).toBe('Iván')
    await undoScene(p, up!); l = await list(p); expect(l).toHaveLength(2); expect(l[0].doc.show.models[1].opacity).toBe(0.1)
    await orderScenes([l[1], l[0]], 'Marta'); expect((await list(p)).map((s) => s.name)).toEqual(['Noche', 'Sin techos'])
    l = await list(p); const gone = await deleteScene(l[0], 'Marta'); expect((await list(p)).map((s) => s.name)).toEqual(['Sin techos'])
    await undoScene(p, gone!); expect(await list(p)).toHaveLength(2)
    await wait(); await renameScene((await list(p))[0], 'Marta', 'De noche'); expect((await list(p))[0].name).toBe('De noche')
    expect(await saveScene(p, 'Marta', { name: '  ', stream: '', order: 3, doc: doc() })).toBeNull()
  })
  it('no key is written, nor goes in the copy', async () => {
    await saveScene('pk', 'Marta', { name: 'x', stream: '', order: 1, doc: doc() })
    expect(JSON.stringify(await rowsOut('pk'))).not.toContain('S3CR3T'); expect(JSON.stringify(await rowsOut('pk'))).toContain('f=1')
  })
  it('two people save the same one at once: both are there, and it is the same for both', async () => {
    const p = 'p2'; await saveScene(p, 'Marta', { name: 'Obra', stream: 'S', order: 1, doc: doc() })
    // Iván has a copy of the project from before Marta saves again.
    const base = await other(p), here = (await list(p))[0]
    await wait(); await updateScene(here, 'Marta', { doc: doc(3) })
    const theirs = 'p2-ivan'; await rowsIn(theirs, base); await wait(); await updateScene((await list(theirs))[0], 'Iván', { doc: doc(7) })
    const a = (await placesOf(p)).rows[0], b = (await placesOf(theirs)).rows[0]
    const ab = scenesIn([joinRows(a, b) as Row]), ba = scenesIn([joinRows(b, a) as Row]); expect(ab.map((s) => [s.view, s.twin])).toEqual(ba.map((s) => [s.view, s.twin]))
    expect(ab.map((s) => [s.by, s.twin, s.doc.show.models[1].opacity])).toEqual([['Iván', false, 0.7], ['Marta', true, 0.3]]); expect(new Set(ab.map((s) => s.key)).size).toBe(2)
    await rowsIn(p, await other(theirs)); let l = await list(p); expect(l).toHaveLength(2)
    // Saving over the first one does not hide the second, and naming the second makes it one of its own.
    await updateScene(l[0], 'Marta', { doc: doc(9) }); l = await list(p); expect(l.map((s) => s.twin)).toEqual([false, true])
    await renameScene(l[1], 'Marta', 'Obra de Marta'); l = await list(p); expect(l.map((s) => [s.name, s.twin]).sort()).toEqual([['Obra de Marta', false], ['Obra', false]])
  })
  it('one deletes and the other saves: it stays', async () => {
    const p = 'p3'; await saveScene(p, 'Marta', { name: 'Obra', stream: '', order: 1, doc: doc() }); const base = await other(p), s = (await list(p))[0]
    await rowsIn('p3-ivan', base); await updateScene((await list('p3-ivan'))[0], 'Iván', { doc: doc(7) }); await wait(); await deleteScene(s, 'Marta'); expect(await list(p)).toEqual([])
    await rowsIn(p, await other('p3-ivan')); expect((await list(p)).map((x) => x.by)).toEqual(['Iván'])
  })
  it('always like this is one for each discipline, the last one marked', async () => {
    const p = 'p4'; for (const n of ['A', 'B']) await saveScene(p, 'Marta', { name: n, stream: '', order: 1, doc: doc() })
    const [a, b] = await list(p); await markAlways(a, 'Marta', true); await wait(); await markAlways(b, 'Iván', true)
    expect(alwaysOf(await list(p), '')!.name).toBe(b.name); expect(alwaysOf(await list(p), 'S')).toBeNull()
    await wait(); await markAlways((await list(p)).find((s) => s.id === b.id)!, 'Iván', false); expect(alwaysOf(await list(p), '')!.name).toBe(a.name)
  })
  it('in another project it is of its own model, and the ones beside it say where they are from', async () => {
    const p = 'p5'; await saveScene(p, 'Marta', { name: 'Obra', stream: '', order: 1, doc: doc() }); await copyScene((await list(p))[0], 'Marta', { projectId: 'p6', stream: 'A', order: 4 })
    const [c] = await list('p6'); expect(c.stream).toBe('A'); expect(c.doc.show.models[0]).toEqual({ m: 'a', name: 'CASA.ifc', stream: 'A', visible: true, opacity: 1 }); expect(c.doc.show.models[1]).toMatchObject({ project: 'p5', stream: 'S' })
    expect(await list(p)).toHaveLength(1)
  })
})
