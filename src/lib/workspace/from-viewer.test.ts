import { describe, expect, it } from 'vitest'
import { buildManifest, parseManifest, serializeManifest } from '../federation-manifest'
import type { FederationView } from '../federation'
import { planRestore, viewsFromManifest } from '../federation-session'
import { reconcile } from '../federation-reconcile'
import type { Placing } from '../evidence/fit'
import type { Row } from '../evidence/rows'
import { broughtOf, isSetName, markSet, sayingOf, whoIsHere, type Brought, type Landed } from './from-viewer'
import { lookOf, togetherOf, withoutTwins } from './open-together'
import type { Delivery } from './projects/model'

const P = (dx: number, turnDeg = 0): Placing => ({ dx, dy: 0, dz: 0, turnDeg, pivot: [0, 0] }), file = (n: string): File => new File(['x'], n)
const manifest = buildManifest({ id: 'f1', name: 'Set', now: '2026-12-24T10:00:00Z', colorByDiscipline: true, activeViewId: 'v', models: [{ key: 'a', fileName: 'A.ifc', size: 1, visible: true, parked: false, opacity: 1 }, { key: 's', fileName: 'S.ifc', size: 1, visible: false, parked: false, opacity: 0.4, discipline: 'S' }], views: [{ id: 'v', name: 'V', visible: { a: true, s: false }, opacity: { s: 0.4 } }] })
const set = (o: Partial<Brought> = {}): Brought => ({ name: 'Set', manifest, measure: 'm1', odd: [], places: new Map([['m2', P(3, 12)]]), files: [{ ref: 'm1', file: file('A.ifc') }, { ref: 'm2', file: file('S.ifc') }], ...o })
const got = (o: Record<string, string> = { m1: 'A', m2: 'S' }): Map<string, Landed> => new Map(Object.entries(o).map(([r, s]) => [r, { projectId: 'p', deliveryId: `d${s}`, stream: s }]))
const row = (kind: string, id: string, set: object, at = '1'): Row => ({ v: 1, id, projectId: 'p', kind, said: [{ id: at, at, by: '', from: 'person', set }] }) as unknown as Row
const del = (s: string, v = 1): Delivery => ({ id: `d${s}${v}`, stream: s, fileName: `${s}-v${v}.ifc`, size: 10 * v }) as unknown as Delivery

describe('the set of the viewer in a project', () => {
  it('the position of each one that was moved, and the look with its disciplines', () => {
    const l = sayingOf(set(), 'p', got(), [])!
    expect(l.map((x) => x.id)).toEqual(['po:S', 'lk:f1']); expect(l[0].set).toMatchObject({ stream: 'S', from: 'dS', dx: 3, turnDeg: 12, why: 'viewer' }); expect(l[1].set).toMatchObject({ of: { m1: 'A', m2: 'S' }, name: 'Set' })
  })
  it('one that did not come in is not said, and nothing of it is a project without any', () => {
    expect(sayingOf(set(), 'p', got({ m1: 'A' }), [])!.map((x) => x.id)).toEqual(['lk:f1']); expect((sayingOf(set(), 'p', got({ m1: 'A' }), [])![0].set as { manifest: typeof manifest }).manifest.models).toHaveLength(1); expect(sayingOf(set(), 'q', got(), [])).toBeNull()
  })
  it('the project had the measuring one moved: the others go with it', () => {
    const l = sayingOf(set(), 'p', got(), [row('position', 'po:A', { stream: 'A', from: 'x', why: 'seen', ...P(10) })])!; expect(l[0].set).toMatchObject({ dx: 13 }); expect(l.map((x) => x.id)).not.toContain('po:A')
  })
  it('one that the project had already is not moved: it is asked, and only when it is somewhere else', () => {
    const had = new Set(['S']), l = sayingOf(set(), 'p', got(), [], had)!; expect(l.map((x) => x.id)).toEqual(['lk:f1']); expect(l[0].set).toMatchObject({ asked: [{ stream: 'S', from: 'dS', dx: 3, turnDeg: 12 }] })
    // It went to the viewer from there, and came back with its last figures changed.
    const same = sayingOf(set(), 'p', got(), [row('position', 'po:S', { stream: 'S', from: 'x', why: 'seen', ...P(3.0004, 12.0001) })], had)!; expect(same.map((x) => x.id)).toEqual(['lk:f1']); expect(same[0].set).not.toHaveProperty('asked')
  })
  it('two versions of one discipline were open: the last one is what is said', () => { const l = sayingOf(set({ places: new Map([['m1', P(1)], ['m2', P(3)]]), measure: null }), 'p', got({ m1: 'A', m2: 'A' }), [])!; expect(l.map((x) => [x.id, (x.set as { dx?: number }).dx])).toEqual([['po:A', 3], ['lk:f1', undefined]]) })
  it('one that was stretched goes where its file says, and it is told', () => { const l = sayingOf(set({ odd: ['m2'] }), 'p', got(), [])!; expect(l.map((x) => x.id)).toEqual(['lk:f1']); expect(l[0].set).toMatchObject({ odd: ['S'] }) })
})
describe('all of them together, opened again', () => {
  const look = lookOf([row('look', 'lk:0', { name: 'old', manifest, of: {} }, '1'), row('look', 'lk:f1', sayingOf(set(), 'p', got(), [])!.slice(-1)[0].set, '2')])
  it('the last look, on the versions of today, each one where it goes', () => {
    expect(look?.name).toBe('Set')
    const m = togetherOf({ id: 'p', name: 'P' }, [del('S', 2), del('A'), del('M')], look, new Map([['S', P(3, 12)], ['A', P(0)]]), 'now')
    expect(m.models.map((x) => [x.fileName, x.visible, x.opacity, x.placing?.dx])).toEqual([['S-v2.ifc', false, 0.4, 3], ['A-v1.ifc', true, 1, undefined], ['M-v1.ifc', true, 1, undefined]])
    expect(m.presentation).toMatchObject({ colorByDiscipline: true, activeViewId: 'pj:p:v' }); expect(m.presentation.views[0]).toMatchObject({ visible: { m2: true, m1: false }, opacity: { m1: 0.4 } })
    const plan = planRestore(m, reconcile(m, m.models.map((x) => ({ name: x.fileName, size: x.size })))); expect(plan.missing).toEqual([]); expect(plan.loads.find((x) => x.refId === 'm1')?.apply).toMatchObject({ visible: false, opacity: 0.4, placing: { dx: 3, turnDeg: 12 } })
  })
  it('without a look, everything is seen; and a file of the viewer never says where a project puts it', () => {
    expect(togetherOf({ id: 'p', name: 'P' }, [del('A')], null, new Map(), 'now').models[0]).toMatchObject({ visible: true, opacity: 1 }); expect(planRestore(manifest, reconcile(manifest, [{ name: 'A.ifc', size: 1 }, { name: 'S.ifc', size: 1 }])).loads.some((x) => 'placing' in x.apply)).toBe(false)
  })
})
describe('a view that the viewer has and the project too', () => {
  const at = { position: [1, 2, 3], target: [0, 0, 0], projection: 'perspective' as const }, cam = (x: number): typeof at => ({ ...at, position: [x, 2, 3] })
  const m = { ...manifest, presentation: { ...manifest.presentation, activeViewId: 'pj:p:as-it-was', views: [{ id: 'pj:p:as-it-was', name: 'As it was', visible: { m1: true, m2: false }, opacity: {} }, { id: 'pj:p:v1', name: 'Corner', visible: { m1: true, m2: true }, opacity: { m1: 1 }, camera: cam(1) as never }] } }
  const there = (o: object = {}): FederationView[] => [{ id: 'v1', name: 'Corner', visible: { 'S.ifc': true, 'A.ifc': true }, opacity: {}, colorByDiscipline: true, createdAt: 1, camera: cam(1.0001) as never, ...o }], ids = (l: FederationView[]): string[] => withoutTwins(m, l, viewsFromManifest(m)).presentation.views.map((v) => v.id)
  it('is there once, and one with the same name that looks somewhere else is another one', () => {
    expect(ids(there())).toEqual(['pj:p:as-it-was']); expect(ids(there({ camera: cam(9) }))).toHaveLength(2); expect(ids(there({ visible: { 'A.ifc': true } }))).toHaveLength(2); expect(ids([])).toHaveLength(2)
    // The one to open with always comes.
    expect(ids(viewsFromManifest(m).slice(0, 1))).toHaveLength(2)
  })
})
describe('the file of a set, dropped with its models', () => {
  const moved = buildManifest({ id: 'f2', name: 'Nave', now: '2026-12-24T10:00:00Z', colorByDiscipline: false, views: [], models: [{ key: 'a', fileName: 'A.ifc', size: 1, visible: true, parked: false, opacity: 1 }, { key: 's', fileName: 'S.ifc', size: 1, visible: true, parked: false, opacity: 1, transform: { position: { x: 3, y: 0, z: 0 }, rotation: { x: 0, y: 12, z: 0 }, scale: 1 } }] })
  const files = [{ file: file('S.ifc') }, { file: file('A.ifc') }], bytes = new TextEncoder().encode('x')
  it('says the print of each one and what it was drawn with, and is read back as it was written', async () => {
    const m = await markSet(moved, () => ({ bytes, c: null })), back = parseManifest(serializeManifest(m)); expect(back.ok && back.value).toEqual(m); expect(m.models[0]).toMatchObject({ coordination: { x: 0, y: 0, z: 0 } }); expect(m.models[0].sha256).toMatch(/^2d711642/)
  })
  it('each one goes where it was', async () => {
    const m = await markSet(moved, () => ({ bytes, c: null })), b = broughtOf(m, files.map((f) => ({ ...f, sha256: m.models[0].sha256 }))); expect(b.places.get('m2')).toMatchObject({ dx: 3, turnDeg: 12 }); expect([b.measure, b.lost, b.files.map((f) => f.file.name).sort()]).toEqual(['m1', undefined, ['A.ifc', 'S.ifc']])
  })
  it('an old file does not say from where it was moved: it is told, not guessed', () => { const b = broughtOf(moved, files); expect([b.places.size, b.lost]).toEqual([0, ['m2']]); expect(sayingOf(b, 'p', got(), [])!.slice(-1)[0].set).toMatchObject({ lost: ['S'] }) })
  it('another version with the same name does not inherit the place', async () => { const m = await markSet(moved, () => ({ bytes, c: null })), b = broughtOf(m, files.map((f) => ({ ...f, sha256: 'other' }))); expect([b.places.size, b.lost]).toEqual([0, ['m2']]) })
  it('which ones are not here, and the ones that are not of the set come along', () => {
    expect(whoIsHere(moved, [files[1]]).map((r) => r.status)).toEqual(['matched', 'missing']); expect(broughtOf(moved, [files[1], { file: file('Z.ifc') }]).files.map((f) => f.ref)).toEqual(['m1', 'more1']); expect([isSetName('Nave.ifcfed.json'), isSetName('a.json')]).toEqual([true, false])
  })
})
