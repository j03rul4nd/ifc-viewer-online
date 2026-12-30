// An issue that was made here goes with what the standard asks for: from where its elements are looked at, the words in use, the IFC it is about.
import { strFromU8, strToU8, unzipSync } from 'fflate'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearDbs, installBrowser } from '../round/test-kit'
import type { SnapElement } from '../../compare/types'
import type { Project } from '../projects/model'
import type { Issue } from '../issues/model'
import { eyeOn } from './eye'

const has = vi.hoisted(() => ({ d1: [] as unknown[] }))
vi.mock('../round/store', async (real) => ({ ...(await real<object>()), getSnapshot: async (id: string) => (id === 'd1' ? { elements: has.d1 } : null) }))

const drawn = vi.hoisted(() => ({ on: false }))
vi.mock('../round/flag', async (real) => ({ ...(await real<object>()), isRoundOn: () => true }))
vi.mock('../../covers/covers', () => ({ keptPicture: async () => (drawn.on ? { image: new Blob([F.PNG as BlobPart], { type: 'image/png' }), chosen: { way: { azimuth: 0, up: 0.5 } } } : null) }))

let I: typeof import('../issues/store'), M: typeof import('../issues/model'), W: typeof import('../issues/bcf-file'), P: typeof import('../projects/store'), F: typeof import('./test-file')
beforeAll(async () => {
  await installBrowser({ validator: async () => undefined, ids: async () => undefined }); vi.stubEnv('VITE_FEATURE_SITE', '1')
  F = await import('./test-file'); I = await import('../issues/store'); M = await import('../issues/model'); W = await import('../issues/bcf-file'); P = await import('../projects/store')
})
const WALL = '3PdB7CsOLuFMTHHDjU2s$a', FAR = '3PdB7CsOLuFMTHHDjU2s$b', GID = '0h$ksovXH3Jeg0w$H7a1Xc'
const el = (g: string, m: [number, number, number], s: [number, number, number]): SnapElement => ({ globalId: g, ifcClass: 'IFCWALL', name: g, geo: { h: 'x', c: m, m, s } }) as unknown as SnapElement
beforeEach(() => {
  clearDbs(); P.changeProjects(() => [{ id: 'p1', name: 'Casa', deliveries: [{ id: 'd1', label: 'v1', at: '2027-01-01T10:00:00Z', fileName: 'Casa & patio.ifc', gid: GID, byRule: {} }] } as unknown as Project])
  has.d1 = [el(WALL, [430000, 0, -4582000], [6, 3, 0.2]), { ...el(FAR, [0, 0, 0], [1, 1, 1]), geo: null }]
})
const make = (over: Partial<Issue> = {}): Issue => ({ ...M.newIssue({ title: 'Muro & <tubo>', priority: 'high', assignee: 'Marta', projectId: 'p1', elements: [{ g: WALL }] } as never, 1, 'Paula', '2027-01-02T10:00:00.000Z'), ...over }) as Issue
const out = async (l: Issue[], v: '2.1' | '3.0') => { const m = await W.writeBcf(l, v), z = unzipSync(new Uint8Array(await m.blob.arrayBuffer())); return { m, z: Object.fromEntries(Object.entries(z).map(([p, b]) => [p, strFromU8(b)])) } }

it('eyeOn looks at all of it, from outside and above', () => {
  const e = eyeOn([{ min: [430000, 0, -4582000], max: [430006, 3, -4581999.8] }])!, p = e.cameraPosition!, d = e.cameraDirection!, u = e.cameraUp!; expect(p.y).toBeGreaterThan(3); expect(d.y).toBeLessThan(0)
  expect(Math.hypot(d.x, d.y, d.z)).toBeCloseTo(1); expect(d.x * u.x + d.y * u.y + d.z * u.z).toBeCloseTo(0); expect(u.y).toBeGreaterThan(0)
  // The middle of the wall is in front, and near the axis.
  const to = [430003 - p.x, 1.5 - p.y, -4581999.9 - p.z], far = Math.hypot(...to); expect(far).toBeLessThan(20); expect((to[0] * d.x + to[1] * d.y + to[2] * d.z) / far).toBeGreaterThan(0.98)
  expect(eyeOn([])).toBeNull(); expect(eyeOn([{ min: [0, 0, 0], max: [0.01, 0.01, 0.01] }])!.cameraPosition!.y).toBeGreaterThan(0.5)
})
describe.each(['2.1', '3.0'] as const)('in %s', (v) => {
  it('it has its camera, its lists and its file', async () => {
    const i = M.patchIssue(make({ labels: ['MEP'] }), { status: 'closed' }, 'Gael', '2027-01-03T10:00:00.000Z'), { z, m } = await out([i], v), mark = z[`${i.guid}/markup.bcf`], view = Object.entries(z).filter(([p]) => p.endsWith('.bcfv'))
    expect(m.lost).toEqual({}); expect(view).toHaveLength(1); expect(view[0][1]).toContain('<PerspectiveCamera>'); expect(view[0][1]).toContain(WALL); const at = /<CameraViewPoint><X>([\d.-]+)<\/X><Y>([\d.-]+)<\/Y><Z>([\d.-]+)/.exec(view[0][1])!.slice(1).map(Number); expect(at[0]).toBeGreaterThan(429900); expect(at[1]).toBeGreaterThan(4581900); expect(at[2]).toBeGreaterThan(3)
    expect(mark).toContain(`IfcProject="${GID}"`); expect(mark).toContain('<Filename>Casa &amp; patio.ifc</Filename>'); expect(mark.indexOf('<Header>')).toBeLessThan(mark.indexOf('<Topic ')); expect(mark).toContain('<ModifiedAuthor>Gael</ModifiedAuthor>')
    const lists = z[v === '3.0' ? 'extensions.xml' : 'extensions.xsd']; for (const w of ['Closed', 'Issue', 'High', 'MEP', 'Marta', 'Paula', 'Gael']) expect(lists, w).toMatch(new RegExp(v === '3.0' ? `>${w}<` : `value="${w}"`)); if (v === '2.1') expect(z['project.bcfp']).toContain('extensions.xsd')
    expect(await (await W.beforeWriting([i])).views(v)).toEqual({ cameras: 1, bare: 1 })
  })
  it('and it is the same with the scene moved in the viewer that is open', async () => {
    const { setSceneDatumProvider } = await import('../../bcf-viewpoint'), eye = async (): Promise<string> => /<CameraViewPoint>.*?<\/CameraViewPoint>/.exec(Object.entries((await out([make()], v)).z).find(([p]) => p.endsWith('.bcfv'))![1].replace(/>\s+</g, '><'))![0], was = await eye(); setSceneDatumProvider(() => ({ x: -430000, y: 0, z: 4582000 })); try { expect(await eye()).toBe(was) } finally { setSceneDatumProvider(() => null) }
  })
  it('when nobody knows where its elements are, that is not made up', async () => {
    const i = make({ elements: [{ g: FAR }] }), { z, m } = await out([i], v), views = Object.keys(z).filter((p) => p.endsWith('.bcfv')), g = await W.beforeWriting([i])
    expect(views).toHaveLength(v === '3.0' ? 0 : 1); expect(z[`${i.guid}/markup.bcf`]).not.toContain(v === '3.0' ? '<Viewpoint' : 'CameraViewPoint'); expect(m.lost).toEqual(v === '3.0' ? { camera: 1 } : {}); expect(await g.lostIn(v)).toEqual(m.lost); expect((await g.views(v)).cameras).toBe(0)
  })
  it('a view that came with no camera gets one, or none is written in 3.0', async () => {
    const files = (g: string) => ({ ...F.FILE21, [`${F.T1}/Vista.bcfv`]: new TextEncoder().encode(F.VIEW21.replace(/<OrthogonalCamera>.*<\/OrthogonalCamera>/, '').split(F.G).join(g)) })
    const B = await import('./bring'); for (const g of [WALL, FAR]) {
      const x = await F.bring(files(g)), c = { name: 'a', version: '2.1', topics: x.topics, kept: x.kept, whole: x.whole, left: [] }; await B.bring(c, (await B.plan(c))!, new Set(), 'yo', 'p1')
      const { z, m } = await out(await I.allIssues(), v), view = z[`${F.T1}/Vista.bcfv`]; if (v === '2.1') expect(view).toBe(new TextDecoder().decode(files(g)[`${F.T1}/Vista.bcfv`])); else if (g === WALL) { expect(view).toMatch(/<\/Components><PerspectiveCamera>|<\/Components>\s*<PerspectiveCamera>/); expect(m.lost.camera).toBeUndefined() } else { expect(view).toBeUndefined(); expect(m.lost.camera).toBe(1); expect(z[`${F.T1}/markup.bcf`]).toContain('<Snapshot>') }
      clearDbs()
    }
  })
  it('the picture that is seen of it goes, and the view looks from its side', async () => {
    const i = make(); expect(await (await W.beforeWriting([i])).views(v)).toEqual({ cameras: 1, bare: 1 }); drawn.on = true
    try {
      expect(await (await W.beforeWriting([i])).views(v)).toEqual({ cameras: 1, bare: 0 }); const m = await W.writeBcf([i], v), z = unzipSync(new Uint8Array(await m.blob.arrayBuffer())), pic = Object.keys(z).filter((p) => p.endsWith('.png')); expect(pic).toHaveLength(1); expect(z[pic[0]]).toEqual(F.PNG)
      const view = strFromU8(z[Object.keys(z).find((p) => p.endsWith('.bcfv'))!]), d = /<CameraDirection><X>([\d.e-]+)<\/X><Y>([\d.e-]+)/.exec(view.replace(/>\s+</g, '><'))!; expect(Number(d[1])).toBeCloseTo(-Math.cos(0.5)); expect(Number(d[2])).toBeCloseTo(0)
      // Written twice it is the same view, and not one more for who gets it.
      const guid = (b: Uint8Array): string => /<View[pP]oints? Guid="([^"]+)/.exec(strFromU8(b))![1], again = unzipSync(new Uint8Array(await (await W.writeBcf([i], v)).blob.arrayBuffer())); expect(guid(again[`${i.guid}/markup.bcf`])).toBe(guid(z[`${i.guid}/markup.bcf`]))
    } finally { drawn.on = false }
  })
})

// Truth, by hand: #1 has only elements and goes with one view, that we make to tell them; #2 has a saved view and an element that is not in it, and goes with two.
it.each([['2.1', '2.1'], ['3.0', '3.0'], ['2.1', '3.0'], ['3.0', '2.1']] as const)('the views that left come back in an edited file and go on leaving: %s, then %s', async (v, w) => {
  const B = await import('./bring'), saved = { guid: 'b1b2c3d4-0000-4000-8000-0000000000b1', cameraPosition: { x: 1, y: 2, z: 3 }, cameraDirection: { x: 0, y: 0, z: -1 }, cameraUp: { x: 0, y: 1, z: 0 }, fieldOfView: 50, aspectRatio: 1.5 }, a = make(), b = make({ n: 2, viewpoints: [saved] } as never); await I.changeIssues(() => ({ issues: [a, b] }))
  const send = async (x: '2.1' | '3.0'): Promise<Record<string, Uint8Array>> => { const m = await W.writeBcf(await I.allIssues(), x); await m.given(); return unzipSync(new Uint8Array(await m.blob.arrayBuffer())) }
  const views = async (z: Record<string, Uint8Array>): Promise<number[]> => { const c = await F.bring(z); return [a, b].map((i) => c.topics.find((t) => t.guid === i.guid)!.viewpoints.filter((x) => x.cameraPosition).length) }
  let z = await send(v); expect(await views(z)).toEqual([1, 2])
  for (const [n, x] of [v, w, w].entries()) {
    const back = Object.fromEntries(Object.entries(z).map(([p, t]) => [p, p.endsWith('markup.bcf') ? strToU8(strFromU8(t).replace(/<Title>[^<]*/, `<Title>Editado ${n}`).replace(/<\/CreationAuthor>(<ModifiedDate>[^<]*<\/ModifiedDate>)?/, `</CreationAuthor><ModifiedDate>2027-02-0${n + 1}T10:00:00Z</ModifiedDate>`)) : t]))
    const c = await F.bring(back), came = { name: 'a.bcf', version: v, topics: c.topics, kept: c.kept, whole: c.whole, left: [] }, r = await B.bring(came, (await B.plan(came))!, new Set(), 'Gael'); expect(r).toMatchObject({ ok: true, changed: 2 })
    z = await send(x); expect([n, await views(z)]).toEqual([n, [1, 2]])
  }
  // The one that somebody takes off here goes, and only that one.
  await I.changeIssue(b.guid, (i) => M.removeView(i, saved.guid)); expect(await views(await send(w))).toEqual([1, 1])
})
