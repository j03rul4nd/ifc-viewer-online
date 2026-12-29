// ─── For the tests only: a workspace with one thing of every kind ────────────
// In every store there is, made with the code that makes it for real where that
// is possible. Whoever adds a store puts something of it here, or whole.test.ts
// fails: a thing that nobody puts here is a thing that nobody knows is not in the
// full copy.

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Proof } from '../../../evidence/types'
import type { SiteModel } from '../../../evidence/store'
import { rowsOf, storage } from '../../round/test-kit'

const load = async () => ({
  ...await import('../../round/prepare'), ...await import('../../round/store'), clash: await import('../../round-clash/store'), ...await import('../store'), ...await import('../model'), ...await import('../gate'), ...await import('../../keep/keep'), ...await import('../../cde/store'), ...await import('../../cde/model'),
  issue: await import('../../issues/model'), ...await import('../../issues/store'), log: await import('../../decide/log'), work: await import('../../work/model'), ...await import('../../round-send/copied'), brand: await import('../../../brand/company-brand'),
  ev: await import('../../../evidence/store'), rows: await import('../../../evidence/rows'), cuts: await import('../../../evidence/cuts'), covers: await import('../../../covers/store'), look: await import('../../../covers/keys'), bcf: await import('../../bcf/store'), folders: await import('../../round/folder-store'), doing: await import('../../../../components/workspace/sections/round/doing'),
})
export type House = Awaited<ReturnType<typeof load>>
let m: House | null = null
/** After `installBrowser`. */
export const houseMods = async (): Promise<House> => (m ??= await load())

export const text = (w: 'a' | 'b'): string => readFileSync(join(process.cwd(), 'tests/fixtures/revision/F2', `${w}.ifc`), 'latin1')
const file = (w: 'a' | 'b'): File => new File([Buffer.from(text(w), 'latin1')], `hall_${w}.ifc`)
export const print = (t: string): string => createHash('sha256').update(t).digest('hex')
const READ = { v: 1, at: '2026-12-01T09:00:00', zone: null, gpsAt: null, place: null, altM: null, look: null, focal35: 26, fov: null, orientation: 1, make: null, model: null, drone: null, pano: null } as Proof['read']
const RULES = (name: string): string => `<ids><info><title>${name}</title></info><specifications/></ids>`

/** Rows put as they are, in a database that has its own maker. */
export const raw = (db: string, store: string, key: string, v: unknown): void => { rowsOf(db, store).set(key, v) }
const make = (db: string, stores: readonly string[]): Promise<void> => new Promise((res) => { const r = indexedDB.open(db, 1); r.onupgradeneeded = () => { for (const s of stores) r.result.createObjectStore(s) }; r.onsuccess = () => { r.result.close(); res() } })

export interface Built { id: string; other: string; v1: string; v2: string; /** By their original. */ ids: { photo: string; heic: string; around: string; pdf: string; video: string; scan: string; odd: string }; issue: string }
/** Two projects: one with two versions, and the file of the first one gone from the browser. */
export async function fullHouse(): Promise<Built> {
  const h = await houseMods()
  h.savePerson('Nuria')
  // Projects, versions, their problems, their rounds, what was read of each and their ids: as a person makes them.
  const rules = { kind: 'ids' as const, name: 'Rules of before', xml: RULES('Rules of before') }
  const a = await h.prepareRound({ opened: await h.openFile(file('a')), to: { newProject: { name: 'Hall', check: { kind: 'profile', id: 'quality' } } }, by: 'me', droppedAt: Date.now() }); if (!a.ok) throw a.why
  const b = await h.prepareRound({ opened: await h.openFile(file('b')), to: { projectId: a.projectId, stream: '' }, by: 'me', droppedAt: Date.now() }); if (!b.ok) throw b.why
  const id = a.projectId, v1 = a.delivery.id, v2 = b.delivery.id, sheet = { ...h.loadProjects()[0] }
  h.changeProjects((l) => h.createProject(l, { ...sheet, name: 'Bridge', client: '', discipline: '', minScore: null } as unknown as Parameters<House['createProject']>[1])[0])
  const other = h.loadProjects().find((p) => p.name === 'Bridge')!.id
  // Checked before with other rules, that are kept; its file is not here any more.
  await h.keepRules(rules)
  const was = { ...h.loadProjects().find((p) => p.id === id)!.deliveries.find((d) => d.id === v1)!, checkKey: h.checkKey(rules) }
  h.changeProjects((l) => l.map((p) => (p.id === id ? { ...p, deliveries: p.deliveries.map((d) => (d.id === v1 ? { ...d, was: [was as never] } : d)) } : p)))
  await h.putIssues(h.pastFindings(v1, was.checkKey), [{ r: 'R', c: 'IfcWall', n: 'W', m: 'was', s: 'error', g: null } as never])
  await h.keepKnownIds(v1)
  rowsOf('ifc-workspace-cde', 'blobs').delete(h.loadProjects().find((p) => p.id === id)!.deliveries.find((d) => d.id === v1)!.fileId)
  const round = (await h.getRound(v2))!
  await h.putRoundBefore({ ...round, projectId: other }); await h.putShot(`${v2}/i/a`, 'data:image/jpeg;base64,AAAA')
  // Of one whose round was not made here: only what it remembers.
  await h.forgetRound(v1); raw('ifc-workspace-rounds', 'rounds', `${v1}#memory`, { fromId: null, proposals: [], renamed: { g1: 'h1' } })
  await h.clash.keepClashRun({ v: (await import('../../round-clash/types')).CLASH_RUN_VERSION, id: v2, projectId: id, at: '2026-12-02T10:00:00.000Z', sides: [], clashes: [], total: 0, causes: [], notChecked: [], noShape: 0 } as never, { files: new Map([['S', { times: new Map([['g1', 2]]), noShape: new Set(['g2']) }]]), normal: new Set(['x']) })

  // The files: another one that is no model, in a folder, with its miniature; and a scene with a view.
  const tree = (await h.localCdeStore.load())!, [withDir, dir] = h.ensurePath(tree, null, ['Papers']), [next, note] = h.addFile(withDir, dir, { name: 'contract.docx', size: 8, by: 'm1' })
  await h.localCdeStore.save(next, tree); await h.localCdeStore.putBlob(note, new Blob(['CONTRACT'])); await h.localCdeStore.putCover(note, 1, { kind: 'none' } as never); await h.localCdeStore.putBlob('view:w1', new Blob(['JPEG'], { type: 'image/jpeg' }))

  // Issues with a picture, one that was deleted, a topic as it came, and what was decided.
  let issue = ''
  await h.changeIssues((l, n) => { const i = h.issue.newIssue({ title: 'Damp', projectId: id }, n(), 'me')!; issue = i.guid; return { issues: [...l, { ...i, viewpoints: [{ guid: 'vp1' } as never] }], pictures: { vp1: 'data:image/png;base64,BBBB' } } })
  await h.changeIssues((l, n) => ({ issues: [...l, h.issue.newIssue({ title: 'By mistake', projectId: id }, n(), 'me')!] })); await h.changeIssues((l) => ({ issues: l.filter((i) => i.guid === issue) }))
  const topic = { guid: issue, title: 'Damp', viewpoints: [], comments: [] } as never, bytes = (t: string): Uint8Array => new TextEncoder().encode(t)
  await h.bcf.putRows([{ guid: issue, known: [{ at: 5, t: topic }], papers: ['p1'], kept: { guid: issue, v: '2.1', dir: issue, markup: '<Markup/>', files: [{ p: 'note.pdf', b: bytes('NOTE') }], left: [{ p: 'film.mp4', size: 9 }], base: topic, whole: 'w1' } }], [{ id: 'w1', v: '2.1', files: [{ p: 'extensions.xsd', b: bytes('<xsd/>') }], left: [] }])
  await h.log.decide([{ projectId: id, stream: '', deliveryId: v2, label: 'v2', by: 'Nuria', what: 'accept', why: 'As agreed', prints: [{ k: 'problem', rule: 'R', key: 'R|g1', g: 'g1', n: 'Beam', c: 'IfcBeam', m: 'no Name' }] }])
  await h.log.joinDecisions([{ v: 99, id: 'later', projectId: id, deliveryId: v2, more: 'of a newer version' }])

  // The site: a photo in its three sizes, one that this browser cannot draw, a whole turn, a document, a film, a scan, and one of a newer version with no print.
  const T = { photo: 'photo', heic: 'heic', around: 'around', pdf: 'pdf', video: 'video', scan: 'scan' }, ids = { ...Object.fromEntries(Object.entries(T).map(([k, t]) => [k, print(`${t} original`)])), odd: 'odd/1 ñ' } as Built['ids']
  const proof = (k: keyof typeof T, kind: Proof['kind'], name: string, type: string, said: Proof['said'] = []): Proof => ({ v: 1, id: ids[k], projectId: id, kind, name, type, bytes: `${T[k]} original`.length, addedAt: '2026-12-02T10:00:00.000Z', by: 'Nuria', read: READ, said, kept: { work: false, original: false } })
  const say = { id: 's1', at: '2026-12-03T10:00:00.000Z', by: 'Nuria' }
  await h.ev.addProofs([proof('photo', 'photo', 'IMG_1.jpg', 'image/jpeg', [{ ...say, what: 'storey', value: 'L1', how: 'by-hand' }, { ...say, id: 's2', what: 'note', value: 'Taken off', undone: '2026-12-04T10:00:00.000Z' }]), proof('heic', 'photo', 'IMG_2.heic', 'image/heic'), proof('around', 'panorama', 'R0010.jpg', 'image/jpeg'),
    proof('pdf', 'document', 'Plan rev B.pdf', 'application/pdf', [{ ...say, what: 'link', value: { to: 'issue', id: issue, name: 'Damp', at: { page: 2, x: 0.5, y: 0.25 } }, from: 'person' }, { ...say, id: 's3', what: 'apart', value: 'other' }, { ...say, id: 's4', what: 'table', value: { sheet: 'Doors', head: 1, column: 'Tag', by: 'tag' } }]), proof('video', 'document', 'walk.mp4', 'video/mp4'), proof('scan', 'document', 'hall.e57', 'application/octet-stream')])
  for (const k of ['photo', 'around'] as const) await h.ev.keepFile(id, ids[k], { thumb: new Blob([`${k} thumb`]), work: new Blob([`${k} work`]) })
  for (const k of Object.keys(T) as Array<keyof typeof T>) await h.ev.keepFile(id, ids[k], { original: new Blob([`${T[k]} original`]) })
  raw('ifc-workspace-evidence', 'proofs', `${id}|${ids.odd}`, { v: 9, id: ids.odd, projectId: id, name: 'of tomorrow', kept: { work: true, original: true } })
  raw('ifc-workspace-evidence', 'files', `${ids.odd}|original`, new Blob(['ODD']))
  raw('ifc-workspace-evidence', 'notes', 'n1', { id: 'n1', projectId: id, text: 'The visit' })
  await h.ev.setMap(id, { base: { id: 'nat-cat-orto', opacity: 0.6 }, zones: [{ id: 'z1', name: 'Hall', storey: 'L1', ring: [0, 0, 1, 0, 1, 1], d: v2, at: say.at, by: 'Nuria' }] })
  const model = { v: 1, storeys: [], rooms: [], geo: null, plans: [{ v: 1, storey: { key: 'L1', name: 'L1', z: 0 }, cut: 1, origin: [0, 0], lines: Float32Array.of(0.5, 1, 2, 3), of: Uint16Array.of(0), elements: [{ g: 'g', n: 'n', c: 'c' }] }] } as unknown as SiteModel
  await h.ev.keepSiteModel(v1, model); await h.ev.keepSiteModel(v2, model)
  await h.rows.tellRows(id, 'Nuria', 'person', [{ id: 'lv1', kind: 'level', set: { name: 'Hall', z: -5 } }, { id: 'ax1', kind: 'axis', set: {} }]); await h.rows.tellRows('-', 'Nuria', 'person', [{ id: 'room:1', kind: 'room', set: {} }])
  await h.cuts.keepCut(ids.scan, 1, { png: new Blob(['PNG']), tall: 1, facts: { floors: [], wide: 1 } as never, walls: Float32Array.of(1), ground: Float32Array.of(1) })

  // The covers: one made by itself, a view that a person chose, and a print.
  await h.covers.putPicture({ key: `${h.look.COVER_LOOK}|x`, image: new Blob(['COVER']), w: 1, h: 1, about: {} as never, owners: [`project:${id}`], at: 1 }); raw('ifc-covers', 'pictures', 'x', { key: 'x' })
  await h.covers.setView(`project:${id} v`, { azimuth: 1, up: 0.5, near: 1.5 }); raw('ifc-covers', 'prints', note, 'abc')

  // Work on its way, and the folder that a project looks at.
  await h.doing.changeRow('t1', () => ({ id: 't1' })); await h.folders.saveFolder({ id, handle: { kind: 'directory' } as never, name: 'Models', no: ['x'] })

  // The site work of the viewer: rows and a picture.
  await make('ifc-site-snags', ['snags', 'photos']); raw('ifc-site-snags', 'snags', 'a.ifc|s1', { id: 's1', title: 'Crack' }); raw('ifc-site-snags', 'photos', 'a.ifc|f1', { id: 'f1', width: 4, blob: new Blob(['CRACK'], { type: 'image/webp' }) })
  for (const [db, stores] of [['ifc-site-daily', ['reports']], ['ifc-site-inspections', ['inspections', 'templates']], ['ifc-site-progress', ['projects']], ['ifc-site-handovers', ['handovers']], ['ifc-site-units', ['projects']], ['ifc-site-report', ['projects']]] as const) { await make(db, stores); for (const s of stores) raw(db, s, 'a.ifc', { of: `${db}/${s}` }) }

  // The texts.
  const put = (k: string, v: unknown): void => storage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v))
  const tasks = h.work.createWork([], { title: 'Ask the client', author: 'm1', projectId: id } as never, '2026-12-01T10:00:00.000Z')[0]
  put('ifc:workspace-work:v1', h.work.comment(tasks, 1, 'm1', 'On Monday', '2026-12-03T10:00:00.000Z'))
  put('ifc:workspace-file-scenes:v1', [{ id: 's1', name: 'Tower', fileIds: [note], views: [{ id: 'w1', name: 'North' }] }])
  for (const k of ['ifc:client-pages:v1', 'ifc-ws-workflow-runs', 'ifc-ws-workflow-templates', 'ifc-ws-checklists', 'ifc-ws-goals', 'ifc-ws-client-templates']) put(k, [{ id: 'one', name: `of ${k}` }])
  put('ifc:workspace-gate-log:v1', { v: 1, events: [{ at: '2026-12-05', type: 'published', by: 'Nuria', projectId: id, deliveryId: v2 }] })
  put('ifc-gate-policy:house', { minScore: 80 }); put('ifc-gate-waivers:house:abc', [{ why: 'agreed' }])
  put('ifc:workspace-person-names', [{ name: 'Omar', at: '' }, { name: 'Nuria', at: '2026-12-01T00:00:00.000Z' }]); put('ifc-ws-own-grounds', [{ id: 'g1', name: 'Survey', url: 'https://maps.example/{z}/{x}/{y}?key={key}', attribution: '', maxZoom: 20, side: 256 }]); put('ifc-ws-map-keys', { a: ['SECRET-KEY'] })
  h.took(v2, 'Marta', 'mail', '2026-12-10T10:00:00.000Z'); h.brand.saveCompanyBrand({ name: 'Hall & Co' } as never)
  put('ifc:workspace-rules:v1', { v: 1, sets: [{ id: 'set1', name: 'Ours', discipline: 'S', comments: [], versions: [{ version: 1, date: '2026-12-01', author: 'Nuria', note: '', rules: [], status: 'approved' }] }] })
  await h.kept()
  return { id, other, v1, v2, ids, issue }
}
