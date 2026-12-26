import { beforeEach, describe, expect, it } from 'vitest'
import { strToU8, unzipSync, zipSync } from 'fflate'
import { asSeenHere, isZip, makeFullBackup, mergeTree, mergeWork, restoreFullBackup, zipEntries } from './full-backup'
import { memoryCdeStore } from '../cde/store'
import { addFile, emptyState, ensurePath } from '../cde/model'
import { comment, createWork, patchWork, setAssignees, setDue, setState } from '../work/model'
import { loadPerson, savePerson } from './gate'
import { addDelivery, createProject, type Project } from './model'
import { changeProjects, loadProjects } from './store'

const form = { name: 'Library', client: '', discipline: '', check: { kind: 'health' } } as unknown as Parameters<typeof createProject>[1]
const task = (title: string, at: string) => createWork([], { title, author: 'me' }, at)[0][0]
const here = async () => {
  const [a, dir] = ensurePath(emptyState(), null, ['Plans']), [tree, id] = addFile(a, dir, { name: 'façade/1.ifc', size: 5, by: 'me' })
  const store = memoryCdeStore(tree)
  await store.putBlob(id, new Blob(['HELLO'])); await store.putBlob('view:v1', new Blob(['JPEG']))
  localStorage.setItem('ifc:workspace-file-scenes:v1', JSON.stringify([{ id: 's1', name: 'Tower', fileIds: [id], views: [{ id: 'v1' }] }]))
  localStorage.setItem('ifc:workspace-work:v1', JSON.stringify([task('Check it', '2026-12-01')]))
  changeProjects((l) => createProject(l, form)[0])
  return { store, id, dir }
}
beforeEach(() => { localStorage.clear(); changeProjects(() => []); localStorage.clear() })

describe('full backup', () => {
  it('takes everything to an empty browser, and a second time changes nothing', async () => {
    const { store, id } = await here(), b = (await makeFullBackup(store))!
    expect(await isZip(b.blob)).toBe(true)
    // Any ZIP tool opens it, and the files keep their names.
    expect(Object.keys(unzipSync(new Uint8Array(await b.blob.arrayBuffer())))).toContain(`files/${id}/façade-1.ifc`)
    localStorage.clear()
    const there = memoryCdeStore()
    expect(await restoreFullBackup(b.blob, there)).toEqual({ ok: true, projects: 1, deliveries: 0, files: 1 })
    expect(await (await there.getBlob(id))!.text()).toBe('HELLO')
    expect(await (await there.getBlob('view:v1'))!.text()).toBe('JPEG')
    expect(await there.load()).toEqual(await store.load())
    const after = { ...localStorage }
    expect(await restoreFullBackup(b.blob, there)).toEqual({ ok: true, projects: 0, deliveries: 0, files: 0 })
    expect({ ...localStorage }).toEqual(after)
    expect([loadProjects().length, JSON.parse(after['ifc:workspace-work:v1']).length, JSON.parse(after['ifc:workspace-file-scenes:v1'])[0].name]).toEqual([1, 1, 'Tower'])
  })
  it('remembers when each message was copied: "no answer in 10 days" is true on the other computer too', async () => {
    const { copiedOf, joinCopied, readCopied, took } = await import('../round-send/copied'), known = new Set(['d1'])
    took('d1', 'Marta', 'message', '2026-12-10T10:00:00.000Z'); took('d9', 'Eva', 'mail', '2026-12-11T10:00:00.000Z')
    const out = JSON.parse(JSON.stringify(copiedOf(['d1', 'd2'])))
    expect(Object.keys(out)).toEqual(['d1'])
    took('d1', 'Marta', 'mail', '2026-12-20T10:00:00.000Z')
    joinCopied(readCopied({ ...out, d5: { x: { at: 'z', how: 'message' } }, d1: { ...out.d1, 'pedro ruiz': { at: '2026-12-09T10:00:00.000Z', how: 'bcf' }, bad: { at: 3 } } }, known))
    expect(copiedOf(['d1', 'd5', 'd9'])).toEqual({ d1: { [Object.keys(out.d1)[0]]: { at: '2026-12-20T10:00:00.000Z', how: 'mail' }, 'pedro ruiz': { at: '2026-12-09T10:00:00.000Z', how: 'bcf' } }, d9: expect.anything() })
    expect(readCopied('nope', known)).toEqual({})
  })
  it('a file this browser no longer has is named when the copy is made and when it is opened, and is not counted', async () => {
    const { store, id } = await here(), [more, gone] = addFile((await store.load())!, null, { name: 'gone.ifc', size: 9, by: 'me' })
    await store.save(more)
    const b = (await makeFullBackup(store))!, there = memoryCdeStore()
    expect(b.hollow).toEqual(['gone.ifc'])
    localStorage.clear()
    expect(await restoreFullBackup(b.blob, there)).toMatchObject({ ok: true, files: 1, hollow: ['gone.ifc'] })
    // Added again: nothing to say.
    await there.putBlob(gone, new Blob(['BACK']))
    const again = await restoreFullBackup(b.blob, there)
    expect(again).toMatchObject({ ok: true, files: 0 }); expect(again).not.toHaveProperty('hollow')
    expect(await there.getBlob(id)).not.toBeNull()
  })
  it('when the files do not fit nothing changes', async () => {
    const { store, id } = await here(), b = (await makeFullBackup(store))!
    localStorage.clear()
    const there = memoryCdeStore(), small = { ...there, putBlob: async () => undefined }
    expect(await restoreFullBackup(b.blob, small)).toEqual({ ok: false, why: 'no-room' })
    expect([localStorage.length, (await there.load())?.nodes, await there.getBlob(id)]).toEqual([0, {}, null])
  })
  it('opens one that was zipped again, and refuses one cut short or of somebody else', async () => {
    const { store } = await here(), bytes = new Uint8Array(await (await makeFullBackup(store))!.blob.arrayBuffer())
    localStorage.clear()
    expect((await restoreFullBackup(new Blob([zipSync(unzipSync(bytes), { level: 6 }) as BlobPart]), memoryCdeStore())).ok).toBe(true)
    const no = { ok: false, why: 'not-a-backup' }
    expect(await restoreFullBackup(new Blob([bytes.slice(0, bytes.length - 40)]), memoryCdeStore())).toEqual(no)
    expect(await restoreFullBackup(new Blob([zipSync({ 'a.txt': strToU8('x') }) as BlobPart]), memoryCdeStore())).toEqual(no)
    expect(await zipEntries(new Blob(['PK']))).toBeNull()
  })
  it('a task made elsewhere with a number already taken gets the next one', () => {
    const a = task('Mine', '2026-12-01'), b = task('Theirs', '2026-12-02')
    expect(mergeWork([a], [b, a]).map((i) => [i.n, i.title])).toEqual([[1, 'Mine'], [2, 'Theirs']])
  })
  it('keeps the tree here, and a file whose folder is nowhere goes to the top', () => {
    const n = { id: 'f', kind: 'file', name: 'x', parent: 'gone', size: 1 }
    const { state, added } = mergeTree({ nodes: { a: { id: 'a', kind: 'folder', name: 'Mine', parent: null, created: '' } } }, { nodes: { a: { id: 'a', kind: 'folder', name: 'Theirs', parent: null }, f: n, bad: { id: 'other' } } })
    expect([state.nodes.a.name, state.nodes.f.parent, added.length, Object.keys(state.nodes)]).toEqual(['Mine', null, 1, ['a', 'f']])
  })
  it('a colleague’s copy keeps their tasks theirs and what they gave you yours; your own on another computer is still you', async () => {
    savePerson('Ana')
    const { store } = await here()
    localStorage.setItem('ifc:workspace-work:v1', JSON.stringify(createWork(createWork([], { title: 'Hers', author: 'm1', assignees: ['m1'] }, '2026-12-01')[0], { title: 'For Joan', author: 'm1', assignees: ['joan'] }, '2026-12-02')[0]))
    const b = (await makeFullBackup(store))!, work = () => JSON.parse(localStorage.getItem('ifc:workspace-work:v1')!) as Array<{ title: string; author: string; assignees: string[] }>
    localStorage.clear()
    await restoreFullBackup(b.blob, memoryCdeStore())
    expect([loadPerson(), work().find((i) => i.title === 'Hers')!.assignees]).toEqual(['Ana', ['m1']])
    localStorage.clear(); savePerson('Joan')
    await restoreFullBackup(b.blob, memoryCdeStore())
    expect([loadPerson(), ...['Hers', 'For Joan'].map((t) => { const i = work().find((x) => x.title === t)!; return [i.author, i.assignees[0]] })]).toEqual(['Joan', ['Ana', 'Ana'], ['Ana', 'm1']])
  })
  it('changes only who, never a title or an empty name', () => {
    expect(asSeenHere({ title: 'm1', by: 'm1', assignee: '' }, 'Ana', '')).toEqual({ title: 'm1', by: 'Ana', assignee: '' })
  })
})

describe('one project, to give it to somebody', () => {
  const two = async () => {
    const [a, dir] = ensurePath(emptyState(), null, ['Plans']), [b, f1] = addFile(a, dir, { name: '1.ifc', size: 5, by: 'me' }), [tree, f2] = addFile(b, null, { name: 'secret.ifc', size: 6, by: 'me' }), store = memoryCdeStore(tree)
    await store.putBlob(f1, new Blob(['HELLO'])); await store.putBlob(f2, new Blob(['SECRET']))
    const with1 = (l: readonly Project[], name: string, id: string, fileId: string): Project[] => { const [x, q] = createProject([...l], { ...form, name }); return addDelivery(x, q!.id, { id, fileId, fileName: `${id}.ifc`, size: 5, sha256: `sha-${id}`, score: 90, total: 0, errors: 0, warnings: 0, byRule: {}, checkKey: 'health' }, null)[0] }
    changeProjects((l) => with1(with1(l, 'Library', 'd-first', f1), 'Other client', 'd-second', f2))
    const p = loadProjects().find((x) => x.name === 'Library')!, q = loadProjects().find((x) => x.name === 'Other client')!
    localStorage.setItem('ifc:workspace-work:v1', JSON.stringify(createWork(createWork([], { title: 'Mine', author: 'm1', projectId: p.id }, '2026-12-01')[0], { title: 'Not yours', author: 'm1', projectId: q.id }, '2026-12-02')[0]))
    localStorage.setItem('ifc:client-pages:v1', JSON.stringify([{ id: 'c1', name: 'Page of another client' }]))
    return { store, p, f1, dir }
  }
  it('takes its files and its tasks, and not a word of another client', async () => {
    const { store, p, f1, dir } = await two(), b = (await makeFullBackup(store, p.id))!, zip = unzipSync(new Uint8Array(await b.blob.arrayBuffer()))
    const said = Object.entries(zip).map(([n, v]) => n + new TextDecoder().decode(v)).join('\n')
    for (const x of ['SECRET', 'secret.ifc', 'Other client', 'Not yours', 'another client', 'd-second']) expect(said).not.toContain(x)
    expect(said).toContain('HELLO')
    localStorage.clear(); changeProjects(() => []); localStorage.clear()
    const there = memoryCdeStore()
    expect(await restoreFullBackup(b.blob, there)).toMatchObject({ ok: true, projects: 1, deliveries: 1, files: 1 })
    expect(Object.keys((await there.load())!.nodes).sort()).toEqual([dir, f1].sort())
  })
  it('who opens it in an empty browser is not who made it, and it is not their last backup', async () => {
    savePerson('Ana')
    const { store, p } = await two(), b = (await makeFullBackup(store, p.id))!
    localStorage.clear(); changeProjects(() => []); localStorage.clear()
    await restoreFullBackup(b.blob, memoryCdeStore())
    const { lastBackup } = await import('./last-backup')
    expect([loadPerson(), JSON.parse(localStorage.getItem('ifc:workspace-work:v1')!)[0].author, lastBackup()]).toEqual(['', 'Ana', null])
  })
})

describe('the same task in two copies', () => {
  const [[made]] = createWork([], { title: 'Check the shaft', author: 'me', assignees: ['Ana'], checklist: [{ text: 'measure', done: false }] }, '2026-12-01T08:00:00Z')
  const hers = comment([made], 1, 'Later, from here', 'me', '2026-12-05T08:00:00Z'), his = patchWork(setAssignees(setState(setDue([made], 1, '2027-01-08', 'Jorge', '2026-12-02T08:00:00Z'), 1, 'doing', 'Jorge', '2026-12-02T09:00:00Z'), 1, ['Jorge'], 'Jorge', '2026-12-02T10:00:00Z'), 1, { checklist: [{ text: 'measure', done: true }] }, '2026-12-02T11:00:00Z')

  it('keeps what each one did, in whatever order they are joined', () => {
    for (const [a, b] of [[hers, his], [his, hers]]) {
      const [x, ...more] = mergeWork(a, b)
      expect(more).toEqual([])
      expect(x).toMatchObject({ n: 1, state: 'doing', due: '2027-01-08', assignees: ['Jorge'], checklist: [{ done: true }] })
      expect(x.events.filter((e) => e.what === 'comment').map((e) => e.body)).toEqual(['Later, from here'])
      expect(mergeWork([x], b)).toEqual([x])
    }
  })
  it('an old copy does not undo what was done since', () => {
    const now = setDue(setState([made], 1, 'done', 'me', '2026-12-06T08:00:00Z'), 1, undefined, 'me', '2026-12-06T09:00:00Z')
    expect(mergeWork(now, [made])).toEqual(now)
  })
})
