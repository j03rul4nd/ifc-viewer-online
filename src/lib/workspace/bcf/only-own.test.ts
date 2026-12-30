// A BCF only carries what its own issues refer to. Truth, by hand: a 3.0 of another office with three issues and five documents
// (hers: A has acta.pdf and foto-1.jpg, B has foto-2.jpg and acta.pdf, C has foto-3.jpg) and one that nobody names, foto-5.jpg.
import { strFromU8, strToU8, unzipSync } from 'fflate'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearDbs, installBrowser } from '../round/test-kit'
import { jpeg } from '../../evidence/photo-fixture'
import type { Came } from './bring'
import type { Ver } from './kept'
import type { Issue } from '../issues/model'

vi.mock('../../evidence/share', async (real) => ({ ...(await real<object>()), copyToGive: async () => new Blob([jpeg({ size: [100, 50] }) as BlobPart], { type: 'image/jpeg' }) }))
let F: typeof import('./test-file'), B: typeof import('./bring'), I: typeof import('../issues/store'), P: typeof import('../issues/papers'), W: typeof import('../issues/bcf-file'), E: typeof import('../../evidence/store'), S: typeof import('./store'), R: typeof import('../round-send/parts'), D: typeof import('../../evidence/deleted'), N: typeof import('./named')
beforeAll(async () => {
  await installBrowser({ validator: async () => undefined, ids: async () => undefined }); vi.stubEnv('VITE_FEATURE_SITE', '1')
  F = await import('./test-file'); B = await import('./bring'); I = await import('../issues/store'); P = await import('../issues/papers'); W = await import('../issues/bcf-file'); E = await import('../../evidence/store'); S = await import('./store'); R = await import('../round-send/parts'); D = await import('../../evidence/deleted'); N = await import('./named')
})
beforeEach(() => clearDbs())

const id = (n: number, k = '0'): string => `a1b2c3d4-0000-4000-8000-00000000${k}00${n}`, photo = (n: number): Uint8Array => jpeg({ main: { 0x10f: 'Maker', 0x110: `Model ${n}` }, size: [400 + n, 300] } as never), bare = (n: number): Uint8Array => jpeg({ size: [400 + n, 300] })
const DOCS: Record<string, Uint8Array> = { 'acta.pdf': strToU8('ACTA'), 'foto-1.jpg': photo(1), 'foto-2.jpg': photo(2), 'foto-3.jpg': photo(3), 'foto-5.jpg': photo(5) }, NAMES = Object.keys(DOCS)
const OF: string[][] = [['acta.pdf', 'foto-1.jpg'], ['foto-2.jpg', 'acta.pdf'], ['foto-3.jpg']]
const doc = (n: string): string => id(NAMES.indexOf(n) + 1, 'd')
const topic = (n: number, refs: string): string => `<Markup><Topic Guid="${id(n)}" TopicType="Issue" TopicStatus="Open"><Title>Issue ${n}</Title><CreationDate>2026-12-01T10:00:00Z</CreationDate><CreationAuthor>ana@example.com</CreationAuthor>${refs}</Topic></Markup>`
const file30 = (): Record<string, Uint8Array> => ({
  'bcf.version': strToU8('<Version VersionId="3.0" />'), 'project.bcfp': strToU8('<ProjectInfo><Project ProjectId="P"><Name>Casa</Name></Project></ProjectInfo>'), 'extensions.xml': strToU8('<Extensions><TopicStatuses><TopicStatus>Open</TopicStatus></TopicStatuses></Extensions>'),
  'documents.xml': strToU8(`<DocumentInfo><Documents>${NAMES.map((n) => `<Document Guid="${doc(n)}"><Filename>${n}</Filename><Description>De ${n}</Description></Document>`).join('')}</Documents></DocumentInfo>`), ...Object.fromEntries(NAMES.map((n) => [`documents/${doc(n)}`, DOCS[n]])),
  // One program writes the codes in capitals, another does not.
  ...Object.fromEntries(OF.map((l, k) => [`${id(k + 1)}/markup.bcf`, strToU8(topic(k + 1, `<DocumentReferences>${l.map((n, x) => `<DocumentReference Guid="${id(k * 3 + x, 'e')}"><DocumentGuid>${k === 1 ? doc(n).toUpperCase() : doc(n)}</DocumentGuid></DocumentReference>`).join('')}</DocumentReferences>`))])),
})
/** In 2.1 they may be beside the folders, for several issues to name them. */
const file21 = (): Record<string, Uint8Array> => ({ 'bcf.version': strToU8('<Version VersionId="2.1" />'), ...Object.fromEntries(NAMES.map((n) => [`docs/${n}`, DOCS[n]])), ...Object.fromEntries(OF.map((l, k) => [`${id(k + 1)}/markup.bcf`, strToU8(topic(k + 1, l.map((n) => `<DocumentReference isExternal="false"><ReferencedDocument>../docs/${n}</ReferencedDocument></DocumentReference>`).join('')))])) })
const read = async (z: Record<string, Uint8Array>, name: string): Promise<Came> => { const x = await F.bring(z); return { name, version: '3.0', topics: x.topics, kept: x.kept.map((k) => (k.whole ? { ...k, whole: name } : k)), whole: x.whole && { ...x.whole, id: name }, left: [] } }
const comes = async (z: Record<string, Uint8Array>, name = 'a.bcf'): Promise<void> => { const c = await read(z, name), p = (await B.plan(c))!, l = await P.newPapers(c, p.rows, p.wholes), r = await B.bring(c, p, new Set(), 'Emil', 'p1'); if (!r.ok) throw new Error(); await P.attachCame(l, 'Emil') }
/** What is in the finished file, by its words: which of the five are in it, by their bytes or by their name. */
const has = (z: Record<string, Uint8Array>): string[] => { const all = Object.values(z).map((b) => strFromU8(b, true)); return NAMES.filter((n) => all.some((s) => s.includes(strFromU8(DOCS[n], true)) || (/jpg/.test(n) && s.includes(strFromU8(bare(Number(n[5])), true))) || s.includes(n))) }
const open = async (l: readonly Issue[], v: Ver, take?: boolean): Promise<Record<string, Uint8Array>> => { const m = await W.writeBcf(l, v, take); await m.given(); expect(m.missing).toEqual([]); return unzipSync(new Uint8Array(await m.blob.arrayBuffer())) }
const files = (z: Record<string, Uint8Array>): Uint8Array[] => Object.entries(z).flatMap(([p, b]) => (/markup\.bcf$|\.(bcfp|xml|xsd|version)$/.test(p) ? [] : [b]))

describe.each([['3.0', file30], ['2.1', file21]] as const)('from a %s', (from, made) => {
  it.each(['3.0', '2.1'] as const)('one issue goes with its own and nothing of the others: %s', async (v) => {
    await comes(made()); const all = await I.allIssues()
    for (const [k, own] of OF.entries()) for (const take of [true, undefined]) expect([k, has(await open(all.filter((i) => i.guid === id(k + 1)), v, take))]).toEqual([k, NAMES.filter((n) => own.includes(n))])
    expect(has(await open(all, v, true))).toEqual(['acta.pdf', 'foto-1.jpg', 'foto-2.jpg', 'foto-3.jpg']); expect(has(await open(all, v, false))).toEqual([])
  })
  it.each(['3.0', '2.1'] as const)('the number that is said is the one of the file: %s', async (v) => {
    await comes(made()); const all = await I.allIssues()
    for (const l of [all.slice(0, 1), all.slice(0, 2), all]) { const z = await open(l, v, true), its = files(z); expect(await W.papersInIt(l, v)).toEqual({ n: its.length, bytes: its.reduce((n, b) => n + b.length, 0) }) }
    expect((await W.papersInIt(all, v)).n).toBe(v === '2.1' && from === '3.0' ? 5 : 4) // The one of two issues is in each folder, unless it came beside them.
  })
  it('the one of each person has only what is theirs', async () => {
    await comes(made()); const all = await I.allIssues(), project = { id: 'p1', name: 'Casa', deliveries: [] } as never
    for (const version of ['2.1', '3.0'] as const) { const l = await R.partsBcf([{ who: 'Ana', issues: [all[2]] }, { who: 'Dieter', issues: [all[1]] }] as never, { project, delivery: { label: 'v1', discipline: 'ARQ' } as never, nobody: '-', tr: ((x: string) => x) as never, version }); expect(await Promise.all(l.map(async (x) => has(unzipSync(new Uint8Array(await x.blob.arrayBuffer())))))).toEqual([['foto-3.jpg'], ['acta.pdf', 'foto-2.jpg']]) }
  })
  it('one deleted from the project never goes again, by no way: exported, sent, copied or shared', async () => {
    await comes(made()); const e = await E.evidenceOf('p1'), gone = [...e.papers, ...e.proofs].filter((p) => ['acta.pdf', 'foto-1.jpg'].includes(p.name)); expect(gone).toHaveLength(2)
    for (const p of gone) expect(await D.deleteFile('p1', 'Emil', p.id)).toBeTruthy()
    const all = await I.allIssues(), left = ['foto-2.jpg', 'foto-3.jpg']
    for (const v of ['2.1', '3.0'] as const) for (const take of [true, undefined]) expect(has(await open(all, v, take))).toEqual(left)
    const copy = await S.bcfOut(all.map((i) => i.guid), (r, w) => P.withoutDeleted(all, r, w)), opened = Object.assign({}, ...(await Promise.all(copy!.map(async ([n, b]) => Object.fromEntries(Object.entries(unzipSync(new Uint8Array(await b.arrayBuffer()))).filter(([p]) => p !== 'k.json').map(([p, x]) => [`${n}/${p}`, x])))))) as Record<string, Uint8Array>
    expect(has(opened)).toEqual(left)
    // And it does not come back with the same file.
    await comes(made(), 'b.bcf'); const now = await E.evidenceOf('p1'); expect([...now.papers, ...now.proofs].map((p) => p.name).sort()).toEqual(left); expect(has(await open(await I.allIssues(), '3.0', true))).toEqual(left)
  })
})
it('one deleted that was also loose in the folder, with no line that names it, does not go; the picture of a view does', async () => {
  const z = { ...F.FILE21, [`${F.T1}/copia.pdf`]: F.FILE21[`${F.T1}/nota.pdf`] }; await comes(z); await D.deleteFile('p1', 'Emil', (await E.evidenceOf('p1')).papers[0].id)
  for (const v of ['2.1', '3.0'] as const) { const out = await open(await I.allIssues(), v, true); expect(Object.values(out).some((b) => strFromU8(b) === 'PDF')).toBe(false); expect(Object.keys(out).some((p) => p.endsWith('/Foto.png'))).toBe(true) }
})
it('when what is attached cannot be read, what may have been taken off stays, and is named', async () => {
  await comes(file30()); const m = await vi.spyOn(E, 'evidenceOf'); m.mockResolvedValue({ papers: [], proofs: [], ok: false } as never)
  try { const out = await W.writeBcf(await I.allIssues(), '3.0', true); expect(out.missing).toContain('acta.pdf'); expect(has(unzipSync(new Uint8Array(await out.blob.arrayBuffer())))).toEqual([]) } finally { m.mockRestore() }
})
it('one that no issue of the file names is known when it comes in', async () => { const c = await read(file30(), 'a'); expect(N.namedByNobody(c.whole!, N.namedIn(c.kept.map((k) => [{ p: 'markup.bcf', b: strToU8(k.markup) }, ...k.files])))).toEqual(['foto-5.jpg']) })
it('two copies of the same file, each with the documents of its own issues, are joined and nothing is lost', async () => {
  const c = await read(file30(), 'a'), of = (k: number) => N.onlyNamed(c.whole!, N.namedIn([[{ p: 'markup.bcf', b: strToU8(c.kept[k].markup) }]])), l = N.joinWhole(of(0), of(1)), names = (w: typeof l): string[] => [...new Set([...strFromU8(w.files.find((f) => f.p === 'documents.xml')!.b).matchAll(/<Filename>([^<]+)/g)].map((m) => m[1]))].sort()
  expect(names(of(0))).toEqual(['acta.pdf', 'foto-1.jpg']); expect(names(l)).toEqual(['acta.pdf', 'foto-1.jpg', 'foto-2.jpg']); expect(l.files.filter((f) => f.p.startsWith('documents/'))).toHaveLength(3); expect(N.joinWhole(l, of(0))).toBe(l)
})
