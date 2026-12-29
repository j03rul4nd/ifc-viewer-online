// @vitest-environment node
// Who gets a cover, in what order, under what name, and what goes with a project.

import { beforeEach, describe, expect, it } from 'vitest'
import { clearDbs, installBrowser, rowsOf, shutDbs } from '../workspace/round/test-kit'
import type { Issue } from '../workspace/issues/model'
import type { Delivery, Project } from '../workspace/projects/model'
import { COVER_LOOK, hourOf, keyOf, short } from './keys'
import { allowed, together } from './plan'
import { ASKED, createQueue, LATER, SEEN, SOON } from './queue'
import { blockedOf, CHANGED, INK, isService, nameOf, recipeOf, rulesOf } from './recipes'
import { GROUP_COLOUR } from '../compare/revision-view'
import { COVERS_DB, dropCovers, dropOwners, getPicture, onView, printOf, putPicture, setView, viewOf, type Picture } from './store'

const MB = 1024 * 1024
await installBrowser({ validator: async () => undefined, ids: async () => undefined })
beforeEach(() => clearDbs())

describe('the name of a picture', () => {
  const base = { kind: 'model', prints: ['aa'], theme: 'light' }
  it('is the same for the same file, and another one for anything that changes the drawing', () => {
    expect(keyOf(base)).toBe(keyOf({ ...base }))
    const all = [base, { ...base, theme: 'dark' }, { ...base, prints: ['bb'] }, { ...base, prints: ['aa', 'bb'] }, { ...base, focus: 'x' }, { ...base, view: 'x' }, { ...base, kind: 'rules' }, { ...base, prints: ['a', 'b', 'c'] }, { ...base, prints: ['c', 'b', 'a'] }]
    expect(new Set(all.map(keyOf)).size).toBe(all.length)
  })
  it('does not repeat short names in ten thousand texts', () => { expect(new Set(Array.from({ length: 10_000 }, (_, i) => short(`guid-${i}`))).size).toBe(10_000) })
})

describe('what each computer gets', () => {
  it('a big computer: clip at once, later, or none', () => {
    expect(allowed(20 * MB, { memory: 8 })).toEqual({ photo: true, clip: 'soon' })
    expect(allowed(100 * MB, { memory: 8 })).toEqual({ photo: true, clip: 'later' })
    expect(allowed(200 * MB, { memory: 8 })).toEqual({ photo: false, clip: 'never' })
  })
  it('a small one, or without a graphics card: only photos, and only of small files', () => {
    for (const m of [{ memory: 4 }, { touch: true }, { memory: 8, slow: true }]) { expect(allowed(20 * MB, m)).toEqual({ photo: true, clip: 'never' }); expect(allowed(41 * MB, m).photo).toBe(false) }
  })
  it('no clip for who asked for less movement or data', () => { expect(allowed(1 * MB, { memory: 8, saving: true })).toEqual({ photo: true, clip: 'never' }) })
  it('of many files, the building goes in before its services, in the order they came', () => {
    const f = (id: string, bytes: number, services = false) => ({ id, bytes, services }), l = [f('hvac', 40, true), f('arq', 70), f('str', 50), f('elec', 20, true)], r = together(l, 145)
    expect([r.in.map((x) => x.id), r.out.map((x) => x.id)]).toEqual([['arq', 'str', 'elec'], ['hvac']])
  })
})

describe('the queue', () => {
  const later = () => { let go = (): void => undefined; const p = new Promise<void>((r) => { go = r }); return { p, go } }
  it('makes one at a time, and what a person points at goes first', async () => {
    const done: string[] = []; let most = 0, now = 0
    const q = createQueue(async () => undefined), first = later(), run = (n: string, hold?: Promise<void>) => async () => { most = Math.max(most, ++now); await hold; done.push(n); now-- }
    const a = q.add('a', SEEN, run('a', first.p)); await Promise.resolve(); await Promise.resolve()
    const rest = [q.add('clip', SOON, run('clip')), q.add('b', SEEN, run('b')), q.add('late', LATER, run('late')), q.add('c', SEEN, run('c'))]; rest[3].hurry(ASKED); rest[3].hurry(LATER)
    first.go(); await Promise.all([a, ...rest].map((t) => t.done))
    expect(done).toEqual(['a', 'c', 'b', 'clip', 'late']); expect(most).toBe(1); expect(q.size()).toBe(0)
  })
  it('paints the elements of one rule: the one with the fewest, and more than one', () => {
    const f = (r: string, ...g: string[]) => g.map((x) => ({ r, g: x }))
    expect(rulesOf([...f('type', 'a', 'b', 'c', 'd'), ...f('name', 'a', 'b', 'b'), ...f('one', 'z')])).toEqual([['a', 'b'], ['a', 'b', 'c', 'd'], ['z']])
    expect(rulesOf([{ r: 'x' }])).toEqual([])
  })
  it('of the same rank, the cheap ones do not wait for the dear one', async () => {
    const done: string[] = [], q = createQueue(async () => undefined), f = (n: string) => async () => { done.push(n) }
    await Promise.all([q.add('project', SEEN, f('project'), 150), q.add('b', SEEN, f('b'), 20), q.add('c', SEEN, f('c'), 5)].map((t) => t.done)); expect(done).toEqual(['c', 'b', 'project'])
  })
  it('what a person asks for does not wait behind one that waits for the open model', async () => {
    const done: string[] = [], asked = (async () => { await new Promise((r) => setTimeout(r, 20)); return q.add('mine', ASKED, async () => { done.push('mine') }).done })
    let open = true
    const q = createQueue(async (rank, best) => { while (rank !== ASKED && open && best() !== ASKED) await new Promise((r) => setTimeout(r, 5)) }), other = q.add('list', SEEN, async () => { done.push('list') })
    await asked(); expect(done).toEqual(['mine'])
    open = false; await other.done; expect(done).toEqual(['mine', 'list'])
  })
  it('goes on after one that fails, and forgets one that nobody waits for', async () => {
    const done: string[] = [], q = createQueue(async () => undefined), a = q.add('a', SEEN, async () => { throw new Error('no') }), b = q.add('b', SEEN, async () => { done.push('b') }), c = q.add('c', SEEN, async () => { done.push('c') })
    b.leave(); await Promise.all([a.done, b.done, c.done]); expect(done).toEqual(['c'])
  })
  it('a clip that nobody asked for gives its place to a photo, and is made after it', async () => {
    const done: string[] = [], q = createQueue(async () => undefined); let turns = 0
    const clip = q.add('clip', SOON, async (signal) => { turns++; await new Promise<void>((r) => { if (turns > 1) r(); else signal.addEventListener('abort', () => r(), { once: true }) }); if (!signal.aborted) done.push('clip') })
    while (!turns) await Promise.resolve()
    const photo = q.add('photo', SEEN, async () => { done.push('photo') }); await Promise.all([clip.done, photo.done]); expect(done).toEqual(['photo', 'clip']); expect(turns).toBe(2)
  })
  it('asked twice, it is made once', async () => { let n = 0; const q = createQueue(async () => undefined), f = async (): Promise<void> => { n++ }; await Promise.all([q.add('a', SEEN, f).done, q.add('a', SOON, f).done]); expect(n).toBe(1) })
})

const picture = (key: string, owners: string[], at = 1): Picture => ({ key, image: new Blob(['x']), w: 1, h: 1, about: { shape: 'block', cut: false, lost: 0, seen: 1 }, owners, at })
const K = (n: string): string => `${COVER_LOOK}|model|${n}||light|`

describe('what is kept', () => {
  it('goes with its project or its file, unless another one shows it too', async () => {
    await putPicture(picture(K('one'), ['project:p1'])); await putPicture(picture(K('both'), ['project:p1', 'project:p2'])); await putPicture(picture(K('file'), ['file:f1']))
    await setView('project:p1 d1', { azimuth: 1, up: 0.3, near: 1 }); await setView('project:p2 ', { azimuth: 1, up: 0.3, near: 1 })
    await dropCovers({ projects: ['p1'] })
    expect([...rowsOf(COVERS_DB, 'pictures').keys()]).toEqual([K('both'), K('file')]); expect((await getPicture(K('both')))?.owners).toEqual(['project:p2'])
    expect([...rowsOf(COVERS_DB, 'views').keys()]).toEqual(['project:p2 '])
    await printOf('f1', async () => new Blob(['abc'])); await dropCovers({ files: ['f1'] })
    expect([...rowsOf(COVERS_DB, 'pictures').keys()]).toEqual([K('both')]); expect(rowsOf(COVERS_DB, 'prints').size).toBe(0)
  })
  it('the ones of an older drawing go when a new one is kept', async () => { await putPicture(picture(`${COVER_LOOK - 1}|old`, ['file:a'])); await putPicture(picture(K('new'), ['file:a'])); expect([...rowsOf(COVERS_DB, 'pictures').keys()]).toEqual([K('new')]) })
  it('with the database shut there is no cover, and no error', async () => { shutDbs.add(COVERS_DB); await putPicture(picture(K('a'), [])); expect(await getPicture(K('a'))).toBeNull(); await dropOwners(() => true); expect(await viewOf('x')).toBeNull() })
  it('a chosen view is told at once, can go back, and a broken one does not count', async () => {
    let n = 0; const off = onView('file:a', () => { n++ })
    await setView('file:a', { azimuth: 2, up: 0.3, near: 0.8 }); expect(await viewOf('file:a')).toEqual({ azimuth: 2, up: 0.3, near: 0.8 }); await setView('file:a', null); expect(await viewOf('file:a')).toBeNull(); expect(n).toBe(2); off()
    await setView('file:a', { azimuth: NaN, up: 0.3, near: 1 }); expect(await viewOf('file:a')).toBeNull(); expect(n).toBe(2)
  })
  it('the print of a file is its SHA-256, worked out once', async () => { let n = 0; const b = async (): Promise<Blob> => { n++; return new Blob(['abc']) }; expect(await printOf('f', b)).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'); await printOf('f', b); expect(n).toBe(1) })
})

describe('a cover says only what there is', () => {
  const d = { id: 'd1', label: 'P01', fileName: 'a.ifc', sha256: 'aa', size: 10, at: '2026-01-01', errors: 0, warnings: 0 } as unknown as Delivery
  const p = { id: 'p1', name: 'House', discipline: 'ARQ', deliveries: [d] } as unknown as Project, none = { ...p, deliveries: [] } as Project
  it('nothing for a project without versions, or without its file', async () => { expect(await recipeOf({ kind: 'project', project: none })).toEqual({ none: 'nothing' }); expect(await recipeOf({ kind: 'project', project: p })).toEqual({ none: 'no-file' }) })
  it('no clash, no change and no failure that was not worked out', async () => {
    for (const o of [{ kind: 'clash', project: p }, { kind: 'changes', project: p, delivery: d }, { kind: 'rules', project: p, delivery: d }, { kind: 'issue', project: p, issue: { guid: 'g', updated: 'x', elements: [] } as unknown as Issue }] as const) expect(await recipeOf(o), o.kind).toEqual({ none: 'nothing' })
  })
  it('knows what is inside the walls by its discipline and, without one, by its name', () => {
    const f = (fileName: string, stream?: string) => isService({ ...d, fileName, stream } as Delivery)
    expect([f('arc_ifc4.ifc', '~p2'), f('elec_ifc4.ifc'), f('HOTEL-M3-0001.ifc'), f('x.ifc', 'M'), f('x.ifc', 'S'), f('x.ifc', 'F~p2')]).toEqual([false, true, false, true, false, true])
  })
  it('what happened to a thing has one colour, the one of the comparison, and what fails has another', () => {
    const hex = (c: readonly number[]): string => `#${c.map((x) => Math.round(x * 255).toString(16).padStart(2, '0')).join('')}`.toUpperCase()
    for (const g of ['added', 'removed', 'moved', 'reshaped', 'properties'] as const) expect(hex(CHANGED[g]), g).toBe(GROUP_COLOUR[g])
    expect(new Set([...Object.values(CHANGED), INK.bad].map(hex)).size).toBe(7)
  })
  it('an element is another cover with the version before it', () => { const e = { kind: 'element', project: p, delivery: d, guid: 'g' } as const; expect(nameOf(e)).not.toBe(nameOf({ ...e, before: { ...d, id: 'd0' } })) })
  it('the same version beside the same ones is another picture when what stands out is other', () => { const e = { kind: 'side' as const, project: p, delivery: d, all: [d] }, m = (sign: string) => nameOf({ ...e, marks: { sign, of: [] } }); expect(new Set([nameOf(e), m('a'), m('b')]).size).toBe(3) })
  it('of a door with a column in front it is the door that is looked at, whichever comes first; of a duct and a beam, neither', () => {
    const door = { c: 'IFCDOOR', g: 'd' }, column = { c: 'IFCCOLUMN', g: 'c' }; expect([blockedOf(door, column), blockedOf(column, door), blockedOf({ c: 'IFCDUCTSEGMENT', g: 'k' }, { c: 'IFCBEAM', g: 'b' })]).toEqual(['d', 'd', undefined])
  })
  it('each project has one light, always the same, and there are four', () => { expect(hourOf('abc')).toBe(hourOf('abc')); expect(new Set(Array.from({ length: 60 }, (_, i) => hourOf(`p${i * 7}`))).size).toBe(4) })
  it('a new version is another cover', () => { expect(nameOf({ kind: 'project', project: p })).not.toBe(nameOf({ kind: 'project', project: { ...p, deliveries: [{ ...d, id: 'd2' }] } })) })
})
