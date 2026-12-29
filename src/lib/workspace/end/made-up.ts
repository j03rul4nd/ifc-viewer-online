// ─── A job that never was ────────────────────────────────────────────────────
// For the tests, and to write its folder to disk and open it in a browser: two
// disciplines, three versions, three days of photos and names that make trouble.
// It goes in through the stores of the app, as if somebody had worked in it.

import { jpeg } from '../../evidence/photo-fixture'
import type { Proof, Said } from '../../evidence/types'
import type { Tags } from '../../evidence/write'
import type { Issue } from '../issues/model'
import type { ProjectCheck } from '../projects/model'

export const PROJECT = 'Casa "Mar" <b>& hijos</b>', CLIENT = "Ana O'Neil & Co"
export const GPS = { lat: 41.40363, lon: 2.17436 }, SECRET = 'Between us: the pump was ours', VERSION_NOTE = 'Sent late again: talk to them about the price', TOLD = 'The pump works again and the slab is dry'
/** What is drawn in each photo, so that a real picture can be asked for. `tags`: its data goes in front. */
export type Picture = (name: string, tags: Tags, small?: boolean) => Promise<Uint8Array>

/** No two are alike, as no two photos are. */
let made = 0
const tagged: Picture = async (_, tags, small) => jpeg({ ...tags, size: small ? [320, 200 + made++ % 200] : [4000, 3000 + made++ % 500] })
const degrees = (v: number): { rational: Array<[number, number]> } => ({ rational: [[Math.floor(v), 1], [Math.floor((v % 1) * 60), 1], [Math.round((((v % 1) * 60) % 1) * 6000), 100]] })
const camera = (at: string | null, place: boolean): Tags => ({ main: { 0x10f: 'SecretMaker', 0x110: 'SecretPhone 9' }, ...(at ? { photo: { 0x9003: at.replace(/-/g, ':').replace('T', ' ') } } : {}), ...(place ? { gps: { 1: 'N', 2: degrees(GPS.lat), 3: 'E', 4: degrees(GPS.lon) } } : {}) })
const idsOf = (name: string, version: string, date: string): string => `<?xml version="1.0" encoding="UTF-8"?>\n<ids xmlns="http://standards.buildingsmart.org/IDS"><info><title>${name}</title><version>${version}</version><date>${date}</date></info><specifications/></ids>\n`
const RULES = (name: string, version: string, date: string): ProjectCheck & { kind: 'ids' } => ({ kind: 'ids', name, xml: idsOf(name, version, date) })
export const OLD_RULES = RULES('Delivery rules v1', '1', '2026-08-01'), NEW_RULES = RULES('Delivery rules v2', '2', '2026-11-10')

const hex = async (b: Uint8Array): Promise<string> => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', b as BufferSource)), (x) => x.toString(16).padStart(2, '0')).join('')
let turn = 0
const say = <T extends object>(what: T): Said => ({ id: `s${turn++}`, at: '2026-12-02T12:00:00.000Z', by: 'Olga', ...what }) as unknown as Said
const link = (to: string, id: string, name?: string, d?: string): Said => say({ what: 'link', from: 'person', value: { to, id, ...(name ? { name } : {}), ...(d ? { d } : {}) } })
const floor = (value: string): Said => say({ what: 'storey', value, how: 'by-hand' }), note = (value: string): Said => say({ what: 'note', value })

export const CONTRACT = 'Contract with Pérez.pdf', TRACK = '1\n00:00:00,000 --> 00:00:01,000\n2026-12-02 10:00:00.120\n[latitude: 41.403630] [longitude: 2.174360] [rel_alt: 52.100 abs_alt: 120.4]\n'
export interface MadeUp { projectId: string; issues: Issue[]; /** Ids of the photos by the name they came with; the second one of a name has a 2. */ photo: Record<string, string>; versions: string[] }

export async function madeUp(o: { picture?: Picture; ifc?: (name: string) => Promise<Uint8Array>; /** What its model looks like. */ cover?: () => Promise<Uint8Array>; pdf?: (text: string) => Uint8Array } = {}): Promise<MadeUp> {
  const picture = o.picture ?? tagged, text = (s: string): Uint8Array => new TextEncoder().encode(s), ifc = o.ifc ?? (async (n) => text(`ISO-10303-21; /* ${n} */`)), pdf = o.pdf ?? ((s) => text(`%PDF-1.4 ${s}`))
  const [{ changeProjects, keepFile: keepModel, loadProjects }, { addDelivery, checkKey, createProject }, { keepRules }, { changeIssues }, im, ev, { sayCovers }] = await Promise.all([import('../projects/store'), import('../projects/model'), import('../round/store'), import('../issues/store'), import('../issues/model'), import('../../evidence/store'), import('../../evidence/covered')])

  // ── The project and its three versions ──────────────────────────────────────
  let id = ''; const versions: string[] = []
  changeProjects((l) => { const [all, p] = createProject(l, { name: PROJECT, client: CLIENT, discipline: 'ARQ + EST', check: NEW_RULES }, '2026-08-30T10:00:00.000Z'); id = p!.id; return all })
  await keepRules(OLD_RULES); await keepRules(NEW_RULES)
  for (const v of [
    { file: 'ARQ.ifc', body: 'architecture one', at: '2026-09-01T10:00:00.000Z', stream: '', rules: OLD_RULES, ids: { passed: 10, failed: 2, total: 12, failing: [] }, errors: 7, warnings: 3 },
    { file: 'EST.ifc', body: 'structure', at: '2026-10-05T10:00:00.000Z', stream: 'S', rules: OLD_RULES, ids: { passed: 12, failed: 0, total: 12, failing: [] }, errors: 0, warnings: 1 },
    { file: 'ARQ.ifc', body: 'architecture two', at: '2026-11-20T10:00:00.000Z', stream: '', rules: NEW_RULES, ids: { passed: 14, failed: 0, total: 14, failing: [] }, errors: 1, warnings: 0 },
  ]) {
    const b = await ifc(v.body), fileId = await keepModel({ name: 'Casa' }, new File([b as BlobPart], v.file), 'Olga'), sha256 = await hex(b)
    changeProjects((l) => { const [all, d] = addDelivery(l, id, { fileName: v.file, size: b.length, sha256, score: 90, total: v.errors + v.warnings, errors: v.errors, warnings: v.warnings, byRule: {}, ids: v.ids, checkKey: checkKey(v.rules), rules: v.rules.name, ...(v.body === 'structure' ? { note: VERSION_NOTE } : {}), ...(fileId ? { fileId } : {}), ...(v.stream ? { stream: v.stream } : {}) }, null, v.at); versions.push(d!.id); return all })
  }

  // Of one of its models there is a picture, and of the other one nobody has looked at it.
  const { keptKeys } = await import('../../covers/covers'), { putPicture } = await import('../../covers/store'), now = loadProjects().find((p) => p.id === id)!
  for (const key of (await keptKeys({ kind: 'version', project: now, delivery: now.deliveries[2] })).slice(0, 1)) await putPicture({ key, image: new Blob([(o.cover ? await o.cover() : jpeg({ size: [960, 600] })) as BlobPart]), w: 960, h: 600, about: { shape: 'block', cut: true, lost: 0, seen: 1 }, owners: [`project:${id}`], at: Date.now() })

  // ── Four issues: two of them ended ──────────────────────────────────────────
  const make = (n: number, title: string, at: string, more: object = {}): Issue => im.newIssue({ title, projectId: id, ...more }, n, 'Marc', at)!
  let damp = make(1, 'Damp in the slab', '2026-12-02T09:00:00.000Z', { description: 'Water comes out next to the kitchen.', assignee: 'Olga', due: '2026-12-09', elements: [{ g: '1hqIFTRjfV6AWq_bMtnZwI', n: 'Slab S-1', c: 'IfcSlab' }] })
  damp = im.addComment(damp, SECRET, 'Marc', '2026-12-03T09:00:00.000Z')
  damp = { ...damp, said: [{ id: 'a1', at: '2026-12-08T09:00:00.000Z', by: 'Olga', what: 'done', label: 'v2', deliveryId: versions[2], note: TOLD }] }
  damp = im.patchIssue(im.addComment(damp, 'Seen on the site. Thank you.', 'Marc', '2026-12-09T09:00:00.000Z', undefined, 'a1'), { status: 'closed' }, 'Marc', '2026-12-10T09:00:00.000Z')
  const duct = im.patchIssue(make(2, 'Beam through the duct <script>alert(1)</script>', '2026-10-06T09:00:00.000Z', { assignee: 'Olga' }), { status: 'resolved' }, 'Olga', '2026-11-20T11:00:00.000Z')
  const issues = [damp, duct, make(3, 'The door opens the wrong way', '2026-11-21T09:00:00.000Z', { assignee: 'Pau', due: '2026-12-31' }), im.patchIssue(make(4, 'Is the fire rating missing?', '2026-11-22T09:00:00.000Z'), { status: 'in_progress' }, 'Marc', '2026-11-23T09:00:00.000Z')]
  await changeIssues((l, next) => { for (let k = 0; k < 4; k++) next(); return { issues: [...l, ...issues] } })

  // ── Twelve photos on three days ─────────────────────────────────────────────
  await ev.setMap(id, { zones: [{ id: 'z-kitchen', name: 'Kitchen', storey: 'Level 1', ring: [0, 0, 5, 0, 5, 5, 0, 5], d: versions[2], at: '2026-11-01T09:00:00.000Z', by: 'Olga' }] })
  const REBAR = 'Reinforcement of the slab, before it was poured', photo: Record<string, string> = {}
  const day = (d: string, h: string): string => `${d}T${h}:00`, A = '2026-11-12', B = '2026-11-13', C = '2026-12-02'
  const photos: Array<{ name: string; at: string | null; gps?: true; said: Said[] }> = [
    { name: 'IMG_0001.jpg', at: day(A, '09:00'), said: [floor('Level 1'), link('zone', 'z-kitchen', 'Kitchen'), link('element', '1hqIFTRjfV6AWq_bMtnZwI', 'Slab S-1', versions[1]), note(REBAR)] },
    { name: 'IMG_0002.jpg', at: day(A, '09:05'), said: [floor('Level 1'), note(REBAR)] },
    { name: 'IMG_0003.jpg', at: day(A, '09:10'), gps: true, said: [floor('Level 1')] },
    { name: 'IMG_0004.HEIC', at: day(A, '09:15'), said: [] },
    // It came through a chat: it says nothing of itself, and somebody wrote its day.
    { name: 'photo.jpg', at: null, said: [say({ what: 'when', value: A, how: 'by-hand' })] },
    { name: 'IMG_0101.jpg', at: day(B, '08:00'), said: [floor('Level 1'), note('The slab is poured')] },
    { name: 'IMG_0102.jpg', at: day(B, '08:10'), said: [] }, { name: 'IMG_0103.jpg', at: day(B, '08:20'), said: [] }, { name: 'img_0103.JPG', at: day(B, '08:30'), said: [] },
    { name: 'IMG_0201.jpg', at: day(C, '10:00'), said: [floor('Level 1'), link('zone', 'z-kitchen', 'Kitchen'), link('issue', damp.guid, damp.title), note('Damp in the slab')] },
    { name: 'IMG_0202.jpg', at: day(C, '10:05'), said: [link('version', versions[1], 'v1')] }, { name: 'IMG_0203.jpg', at: day(C, '10:10'), said: [] },
  ]
  const proof = (x: Partial<Proof> & Pick<Proof, 'id' | 'name' | 'kind'>): Proof => ({ v: 1, projectId: id, type: '', bytes: 0, addedAt: '2026-12-02T12:00:00.000Z', by: 'Olga', read: { v: 1, at: null, zone: null, gpsAt: null, place: null, altM: null, look: null, focal35: null, fov: null, orientation: 1, make: null, model: null, drone: null, pano: null } as Proof['read'], said: [], kept: { work: false, original: false }, ...x })
  for (const [k, p] of photos.entries()) {
    const b = await picture(p.name, camera(p.at, !!p.gps)), pid = await hex(new Uint8Array([...b.subarray(0, 40), k])), empty = proof({ id: pid, name: p.name, kind: 'photo' })
    photo[p.name] = pid
    await ev.addProofs([{ ...empty, type: 'image/jpeg', bytes: b.length, said: p.said, read: { ...empty.read, at: p.at, ...(p.gps ? { place: { ...GPS, errorM: 5 } } : {}), make: 'SecretMaker', model: 'SecretPhone 9' } }])
    // With its data still in it, that a copy of ours does not have: what goes out has to be clean whatever is kept.
    await ev.keepFile(id, pid, { work: new Blob([b as BlobPart], { type: 'image/jpeg' }), thumb: new Blob([await picture(p.name, camera(p.at, !!p.gps), true) as BlobPart], { type: 'image/jpeg' }) })
  }
  await sayCovers(id, 'Olga', photo['IMG_0002.jpg'], [{ x0: 0.1, y0: 0.2, x1: 0.3, y1: 0.4 }])

  // ── Five documents and a plan; and what nobody wants to give without knowing it ──
  for (const p of [
    { name: 'Minutes.pdf', body: 'minutes of the first day', at: '2026-11-01', said: [] },
    { name: 'Minutes.pdf', body: 'minutes of the second day', at: '2026-11-15', said: [link('version', versions[1], 'v1')] },
    { name: 'Cálculo: losa <1>.pdf', body: 'calculation', at: '2026-11-20', said: [link('element', '1hqIFTRjfV6AWq_bMtnZwI', '=SUM(1)*Slab', versions[1])] },
    { name: 'Damp report.pdf', body: 'damp', at: '2026-12-05', said: [link('issue', damp.guid, damp.title)] },
    { name: 'CON.pdf', body: 'reserved', at: '2026-12-06', said: [link('day', B)] },
    { name: 'Level 1.pdf', body: 'plan', at: '2026-09-02', said: [] },
    { name: CONTRACT, body: 'contract', at: '2026-10-01', said: [] },
    // Attached as documents, that is how a video and its track come in by the paper clip.
    { name: 'DJI_0007.MP4', body: 'film', at: '2026-12-02', said: [link('issue', damp.guid, damp.title)] },
    { name: 'DJI_0007.SRT', body: TRACK, at: '2026-12-02', said: [link('issue', damp.guid, damp.title)] },
    { name: 'crane.mov', body: 'crane', at: '2026-12-02', said: [link('version', versions[1], 'v1')], kind: 'video' as const },
  ]) {
    const b = 'kind' in p || /^DJI/.test(p.name) ? text(p.body) : pdf(p.body), pid = await hex(b)
    await ev.addProofs([proof({ id: pid, name: p.name, kind: 'kind' in p ? p.kind! : 'document', type: '', bytes: b.length, addedAt: `${p.at}T10:00:00.000Z`, said: p.said })])
    await ev.keepFile(id, pid, { original: new Blob([b as BlobPart]) })
    if (p.body === 'plan') await ev.setMap(id, { over: [{ id: 'o1', proof: pid, page: 1, name: 'Level 1', storey: 'Level 1', d: versions[2], pairs: [], opacity: 1, on: true, at: '2026-09-02T10:00:00.000Z', by: 'Olga' }] })
  }
  return { projectId: id, issues, photo, versions }
}
