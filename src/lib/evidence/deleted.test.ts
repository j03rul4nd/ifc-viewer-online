// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { clearDbs, installBrowser } from '../workspace/round/test-kit'
import { attachFiles, joinVersions, link } from './attach'
import { deleteFile } from './deleted'
import { newestOf, spotsOf } from './spots'
import { addProofs, evidenceOf, fileOf, keepFile } from './store'
import type { Proof } from './types'

await installBrowser({ validator: async () => undefined, ids: async () => undefined })
const P = 'p1', file = (name: string, body = name): File => new File([body], name)
const photo = (id: string, projectId = P): Proof => ({ v: 1, id, projectId, kind: 'photo', name: `${id}.jpg`, type: 'image/jpeg', bytes: 3, addedAt: '2026-12-01T10:00:00.000Z', by: 'Omar', read: { v: 1 }, said: [], kept: { work: false, original: false } }) as unknown as Proof
const textOf = async (id: string, z: 'thumb' | 'work' | 'original'): Promise<string | null> => (await fileOf(id, z))?.text() ?? null

describe('a file that is deleted', () => {
  beforeEach(() => { clearDbs() })
  it('comes back as it was, with its pictures and with what it was attached to', async () => {
    await addProofs([photo('a')]); await keepFile(P, 'a', { thumb: new Blob(['t']), work: new Blob(['w']), original: new Blob(['o']) }); await link(P, 'Omar', ['a'], { to: 'issue', id: 'i-1', name: 'Marco' })
    const was = (await evidenceOf(P)).proofs[0], back = await deleteFile(P, 'Omar', 'a')
    expect((await evidenceOf(P)).proofs).toEqual([]); expect(await textOf('a', 'work')).toBeNull()
    expect(await back!()).toBe(true)
    expect((await evidenceOf(P)).proofs).toEqual([was]); expect([await textOf('a', 'thumb'), await textOf('a', 'work'), await textOf('a', 'original')]).toEqual(['t', 'w', 'o'])
  })
  it('what another project has of it is not touched', async () => {
    await addProofs([photo('a')]); await addProofs([photo('a', 'p2')]); await keepFile(P, 'a', { work: new Blob(['w']) })
    const back = await deleteFile(P, 'Omar', 'a'); expect(await textOf('a', 'work')).toBe('w'); expect(await back!()).toBe(true); expect((await evidenceOf('p2')).proofs).toHaveLength(1)
  })
  it('a version in the middle goes back between the other two', async () => {
    const ids: string[] = []; for (const n of ['A', 'B', 'C']) ids.push((await attachFiles(P, [file(`Plan ${n}.pdf`)], null, 'M')).ids[0])
    await joinVersions(P, 'M', { id: ids[0], name: 'A' }, { id: ids[1] }); await joinVersions(P, 'M', { id: ids[1], name: 'B' }, { id: ids[2] })
    const back = await deleteFile(P, 'M', ids[1]); let l = (await evidenceOf(P)).papers; expect(l).toHaveLength(2); expect(newestOf(l, ids[0])?.id).toBe(ids[2])
    await back!(); l = (await evidenceOf(P)).papers; expect(l).toHaveLength(3)
    const older = (id: string) => l.find((p) => p.id === id)!.said.filter((s) => s.what === 'link' && !s.undone).map((s) => (s as { value: { id: string } }).value.id)
    expect(older(ids[2])).toEqual([ids[1]]); expect(older(ids[1])).toEqual([ids[0]])
  })
  it('one that is not here is not said to be deleted', async () => { expect(await deleteFile(P, 'M', 'x')).toBeNull() })
})

describe('a task has files like an issue', () => {
  beforeEach(() => { clearDbs() })
  it('its place is the moment it was made; a version of before that does not know it keeps it', async () => {
    const at = '2026-12-01T10:00:00.001Z', { ids } = await attachFiles(P, [file('a.pdf')], { to: 'task', id: at, name: 'Medir' }, 'Omar'), [p] = (await evidenceOf(P)).papers
    expect(spotsOf(p)).toEqual([{ to: 'task', id: at, name: 'Medir' }])
    // What the version of before does with it: it reads the kinds it knows, and writes the whole record back.
    const known = ['version', 'element', 'issue', 'zone', 'day'], old = p.said.filter((s) => s.what === 'link' && known.includes(s.value.to)); expect(old).toEqual([])
    await link(P, 'Omar', ids, { to: 'day', id: '2026-12-02' }); expect(spotsOf((await evidenceOf(P)).papers[0]).map((s) => s.to)).toEqual(['task', 'day'])
  })
})
