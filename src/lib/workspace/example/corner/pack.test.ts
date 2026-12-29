// @vitest-environment node
// What travels is the building of today with the work of the truth on it, it fits
// in what was promised, and taking it away leaves the browser as it was.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
// @ts-expect-error plain .mjs, no types
import { FILES as MADE } from '../../../../../scripts/example/building.mjs'
import { install } from '../../decide/truth/kit'
import { clearDbs, rowsOf, storage } from '../../round/test-kit'
import { COVER_LOOK } from '../../../covers/keys'
import { openZip } from '../../projects/copy/zip'
import { checkKey } from '../../projects/model'
import { againstOf } from './pack.kit'
import { localDay, readPack, said } from './pack'
import { MARKS } from './words'

const truth = JSON.parse(readFileSync('fixtures/example/expected.json', 'utf8')) as { limits: { bytes: number }; site: { photos: number; days: number; people: string[] }; plan: { plans: number; endMovedDays: number } }
const bytes = readFileSync('src/lib/workspace/example/corner/corner.zip'), pack = (): Blob => new Blob([bytes])
const sha = (b: Uint8Array | string): string => createHash('sha256').update(b).digest('hex')
const WORDS = { name: 'x', material: 'y', unnamed: 'z', locale: 'es' }
const KEYS = ['ifc:workspace-projects:v1', 'ifc:workspace-cde:v1', 'ifc:workspace-work:v1', 'ifc:workspace-rules:v1', 'ifc:workspace-gate-log:v1', 'ifc:workspace-person', 'ifc:workspace-agenda:v1']
const DBS: Array<[string, string]> = [['ifc-workspace-cde', 'blobs'], ['ifc-workspace-projects', 'issues'], ['ifc-workspace-rounds', 'rounds'], ['ifc-workspace-rounds', 'snapshots'], ['ifc-workspace-issues', 'issues'], ['ifc-workspace-round-clash', 'runs'], ['ifc-workspace-evidence', 'proofs'], ['ifc-workspace-evidence', 'files'], ['ifc-workspace-places', 'rows'], ['ifc-covers', 'pictures']]
// What a version was checked with is kept by what it says, for whoever asks the same: two kilobytes that no screen shows.
const HIDDEN = /^(#kept:|#rules:|last$)/
const bare = (v: string | null): unknown => { const x: unknown = v ? JSON.parse(v) : null, l = x && typeof x === 'object' ? Object.values(x).find((y) => y && typeof y === 'object') ?? x : x; return l && typeof l === 'object' && !Object.keys(l).length ? null : l }
const all = (): unknown => [KEYS.map((k) => [k, bare(storage.getItem(k))]), DBS.map(([d, s]) => [s, [...rowsOf(d, s).keys()].filter((k) => !HIDDEN.test(String(k))).sort()])]

vi.stubEnv('VITE_FEATURE_SITE', '1')
beforeAll(async () => { await install() }, 60_000)
beforeEach(() => { clearDbs(); storage.clear(); vi.stubGlobal('fetch', async () => new Response(bytes)) })
afterEach(() => { vi.unstubAllGlobals() })

describe('the pack', () => {
  it('has the building of today, whole, and weighs what was promised', async () => {
    expect(bytes.length).toBeLessThan(truth.limits.bytes)
    const z = (await openZip(pack()))!, files = await Promise.all([...z.entries].filter(([n]) => n.startsWith('files/')).map(async ([, get]) => sha(new Uint8Array(await (await get()).arrayBuffer()))))
    // It fails here when the building changed and nobody made the pack again: node scripts/example/make-pack.mjs
    expect(files.sort()).toEqual(Object.values(MADE as Record<string, [string, () => string]>).map(([, make]) => sha(make())).sort())
    expect([...z.entries.keys()].filter((n) => n.startsWith('photos/') && n.endsWith('/work'))).toHaveLength(truth.site.photos + 1)
  })
  it('its pictures are the ones that the covers would make today', async () => {
    const r = await readPack(pack(), 'en'); expect(r.pictures.length).toBeGreaterThan(9)
    for (const x of r.pictures) expect(Number(x.picture.key.split('|')[0])).toBe(COVER_LOOK)
  })
  it('every mark has its word, and none is left in any language', async () => {
    const z = (await openZip(pack()))!; for (const [n, get] of z.entries) if (/\.json$/.test(n)) for (const m of (await (await get()).text()).matchAll(/§([^§]*)§/g)) expect(MARKS, n).toContain(m[1])
    for (const l of ['en', 'es', 'ja']) { const r = await readPack(pack(), l); expect(await (await r.entries.get('projects.json')!()).text()).not.toContain('§') }
  })
  it('in another language its storeys are called in it, and the files say the same as what was read of them', async () => {
    const r = await readPack(pack(), 'ja'), all: string[] = [], files = new Map<string, number>()
    for (const [n, get] of r.entries) {
      const b = await get(); if (n.startsWith('files/')) { const u = new Uint8Array(await b.arrayBuffer()); files.set(sha(u), u.length); expect(new TextDecoder().decode(u)).toContain("'\\X2\\30EC30D930EB\\X0\\ 1'") }
      else if (!n.startsWith('photos/')) { const u = new Uint8Array(await b.arrayBuffer()); all.push(u[0] === 0x1f ? gunzipSync(u).toString('utf8') : new TextDecoder().decode(u)) }
    }
    const text = all.join('\n'); expect(text).not.toMatch(/"(Level -?\d|Roof)"/); expect(text).toContain('"レベル 1"')
    for (const [h, size] of files) { expect(text).toContain(h); expect(text).toMatch(new RegExp(`"size":${size}\\b`)) }
    // And the pictures are found by who looks for the ones of those files.
    const shas = [...files.keys()]; for (const { picture } of r.pictures) for (const h of picture.key.match(/[0-9a-f]{64}/g) ?? []) expect(shas).toContain(h)
    const names = (x: typeof r): string[] => x.pictures.map((y) => y.picture.key), one = names(r), other = names(await readPack(pack(), 'en')); one.forEach((k, i) => expect(k).not.toBe(other[i]))
    const english = await readPack(pack(), 'en'); expect(await (await english.entries.get('projects.json')!()).text()).toContain(sha((MADE as Record<string, [string, () => string]>).A1[1]()))
  })
  it('moves its days and not the ones of the files', () => {
    expect(said('{"a":"2026-12-16T09:00:00Z","b":"2026-12-10","c":"<date>2026-01-05</date>","r":["0123456789abcdefghijk_",20000,20010]}', (k) => k, 20)).toBe('{"a":"2027-01-05T09:00:00Z","b":"2026-12-30","c":"<date>2026-01-05</date>","r":["0123456789abcdefghijk_",20020,20030]}')
  })
})

describe('the example that opens at once', () => {
  it('is a whole project: nothing of it is still to come, and nothing is late by a check of its own', async () => {
    const { addExample } = await import('../example'), { loadProjects } = await import('../../projects/store'), { storedIssues } = await import('../../issues/store'), { loadClashRun } = await import('../../round-clash/store'), { evidenceOf } = await import('../../../evidence/store'), { loadWork } = await import('../../work/store')
    const made = (await addExample(WORDS))!, [p] = loadProjects(), today = localDay()
    expect(p).toMatchObject({ id: made.projectId, example: true, name: 'Ejemplo: edificio en esquina' }); expect(p.deliveries.map((d) => [d.stream ?? '', d.label])).toEqual([['', 'v1'], ['S', 'v1'], ['M', 'v1'], ['', 'v2'], ['S', 'v2']])
    // What it was checked with is what the project asks today: nobody is told that its rules changed.
    for (const d of p.deliveries) { expect(d.checkKey).toBe(checkKey(p.check)); expect(d.at.slice(0, 10) < today).toBe(true) }
    expect((await loadClashRun(made.deliveryId))!.total).toBe(4)
    const issues = (await storedIssues())!; expect(issues.map((i) => i.status).sort()).toEqual(['closed', 'closed', 'open', 'open', 'open']); expect([...new Set(issues.map((i) => i.assignee))].sort()).toEqual([...truth.site.people].sort())
    expect(loadWork()!.map((w) => w.assignees[0]).filter((x, i, l) => l.indexOf(x) === i).sort()).toEqual([...truth.site.people].sort())
    const e = await evidenceOf(p.id); expect(e.proofs).toHaveLength(truth.site.photos); expect(new Set(e.proofs.map((x) => x.read.at!.slice(0, 10))).size).toBe(truth.site.days); for (const x of e.proofs) expect(x.kept).toEqual({ work: true, original: true })
    expect(await againstOf(p.id)).toEqual({ plans: truth.plan.plans, endMovedDays: truth.plan.endMovedDays })
    // Nobody's name was touched: who opens it signs as nobody until they say so.
    const { loadPerson } = await import('../../projects/gate'); expect(loadPerson()).toBe('')
  }, 60_000)
  it('taking it away leaves the browser as it was, with the work of the person in it', async () => {
    const { addExample, removeExample } = await import('../example'), { changeIssues, storedIssues } = await import('../../issues/store'), { newIssue } = await import('../../issues/model'), { createWork } = await import('../../work/model'), { loadWork, saveWork } = await import('../../work/store')
    await changeIssues((l, next) => ({ issues: [...l, newIssue({ title: 'Mine' }, next(), 'me')!] })); saveWork(createWork([], { title: 'My task', author: 'm1' })[0])
    const before = structuredClone(all()), made = (await addExample(WORDS))!; expect(all()).not.toEqual(before)
    saveWork(createWork(loadWork()!, { title: 'Mine, of the example', author: 'm1', projectId: made.projectId })[0])
    expect(await removeExample()).toBe(true); expect(loadWork()!.map((w) => w.title).sort()).toEqual(['Mine, of the example', 'My task']); saveWork(loadWork()!.filter((w) => w.title === 'My task'))
    expect(all()).toEqual(before)
    // And the next issue is the second one, and not the seventh.
    await changeIssues((l, next) => ({ issues: [...l, newIssue({ title: 'Next' }, next(), 'me')!] })); expect((await storedIssues())!.find((i) => i.title === 'Next')!.n).toBe(2)
  }, 60_000)
  it('without the network it is the small house, that is made here', async () => {
    vi.stubGlobal('fetch', async () => { throw new TypeError('offline') }); const { addExample } = await import('../example'), { loadProjects } = await import('../../projects/store')
    expect(await addExample({ ...WORDS, name: 'Small house' })).toBeTruthy(); expect(loadProjects().map((p) => p.name)).toEqual(['Small house'])
  }, 120_000)
})
