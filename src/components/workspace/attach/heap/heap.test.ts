// @vitest-environment node
// "They sent me a ZIP with 60 things mixed up." The truth is in test-heap.ts,
// written by hand; here each thing is looked for one by one in the real stores,
// with the real engines, and undoing leaves them as they were.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { strToU8 } from 'fflate'
import { clearDbs, engines, everyRow, fullStores, installBrowser, storage } from '../../../../lib/workspace/round/test-kit'
import { adds } from '../../../../lib/workspace/heap/tally'
import { folderOf, makeZip, photo, SIXTY, theZip, TRUTH, type Truth } from '../../../../lib/workspace/heap/test-heap'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* the default of Node */ } }
  return { ...m, IfcAPI }
})
vi.mock('../../../../lib/evidence/flag', () => ({ isSiteOn: () => true }))

type Mods = typeof import('./run') & Omit<typeof import('../../../../lib/evidence/store'), 'keepFile'> & typeof import('../../../../lib/evidence/attach') & Omit<typeof import('../../../../lib/workspace/projects/store'), 'keepFile'> & typeof import('../../../../lib/workspace/projects/model') & Pick<typeof import('../../sections/round/session'), 'session'>
let m: Mods, P = ''
beforeAll(async () => {
  await installBrowser({ validator: () => import('../../../../workers/validator.worker'), ids: () => import('../../../../workers/ids.worker') })
  const jsdom = 'jsdom', { JSDOM } = (await import(/* @vite-ignore */ jsdom)) as { JSDOM: new () => { window: { DOMParser: unknown } } }
  vi.stubGlobal('DOMParser', new JSDOM().window.DOMParser)
  m = { ...await import('../../../../lib/evidence/store'), ...await import('../../../../lib/evidence/attach'), ...await import('../../../../lib/workspace/projects/model'), ...await import('../../../../lib/workspace/projects/store'), ...await import('./run'), session: (await import('../../sections/round/session')).session }
}, 60_000)
beforeEach(() => {
  for (const l of m.session.get()) m.session.close(l.id)
  if (P) m.closeHeap(P)
  clearDbs(); storage.clear(); m.changeProjects(() => []); clearDbs(); storage.clear(); engines.fail = {}; engines.hold = null; P = ''
  m.changeProjects((l) => { const [next, p] = m.createProject(l, { name: 'Casa', check: { kind: 'profile', id: 'quality' } }); P = p!.id; return next })
})

const loose = (...files: File[]) => ({ plain: files, entries: [] })
const until = async (f: () => boolean, ms = 60_000): Promise<void> => { const end = Date.now() + ms; while (!f()) { if (Date.now() > end) throw new Error('never'); await new Promise((r) => setTimeout(r, 10)) } }
const heap = () => m.heapOf(P)!
/** All in, and its models too. */
const all = async (): Promise<void> => { await until(() => heap()?.state === 'done' && !heap().rows.some((r) => r.line)); const t = m.tallyOf(heap()); expect(adds(t), 'each thing is counted once').toBe(t.came) }
const versions = () => m.loadProjects().find((p) => p.id === P)!.deliveries
const print = async (b: Uint8Array): Promise<string> => Buffer.from(await crypto.subtle.digest('SHA-256', b as BufferSource)).toString('hex')
/** All that this browser keeps, to compare. Not the day a project was last touched, nor how many times each text was saved (`#kept`, workspace/keep), nor that no issue was ever given a number: "0" and nothing are the same. */
const stores = async (): Promise<unknown> => {
  const plain = (v: unknown): unknown => (v && typeof v === 'object' && 'raw' in v ? { raw: (v as { raw: string }).raw } : v), rows = await Promise.all(everyRow().filter(([k, v]) => k !== 'ifc-workspace-issues/meta/last' || v).map(async ([k, v]) => [k, v instanceof Blob ? `blob ${await print(new Uint8Array(await v.arrayBuffer()))}` : plain(v)]))
  return JSON.parse(JSON.stringify({ rows, text: storage.dump().filter(([k]) => !k.endsWith('#kept')).sort() }).replace(/\\"updated\\":\\"[^"]*\\"/g, ''))
}

describe('a ZIP with 60 things mixed up', () => {
  it('each one goes to its place: none twice, none lost, and the numbers are the ones written by hand', async () => {
    await m.bringHeap(loose(theZip()), P); await all()
    const t = m.tallyOf(heap()), e = await m.evidenceOf(P)
    expect(SIXTY).toHaveLength(TRUTH.things)
    expect({ things: t.came, model: t.models, photo: t.photos, picture: t.pictures, pdf: t.pdf, table: t.tables, rules: t.rules, issues: t.issues, video: t.videos, unknown: t.unknown, empty: t.no.length, repeated: t.same, junk: t.junk, document: t.papers })
      .toEqual({ ...TRUTH })
    expect(t.had).toBe(0); expect(t.left).toBe(0); expect(t.no).toEqual([{ name: 'vacio.docx', why: 'empty' }])
    // One by one, by what they are and not by their name.
    const want = async (...is: Truth[]): Promise<string[]> => Promise.all(SIXTY.filter((x) => is.includes(x.is)).map((x) => print(x.data)))
    expect(e.proofs.map((p) => p.id).sort()).toEqual((await want('photo')).sort())
    expect(e.papers.map((p) => p.id).sort()).toEqual((await want('picture', 'pdf', 'table', 'document', 'rules', 'issues', 'video', 'unknown')).sort())
    expect(versions().map((d) => d.sha256).sort()).toEqual((await want('model')).sort())
    // Whole, with its own name, also the ones written in old letters or that wanted to climb.
    for (const x of SIXTY) if (!['model', 'empty', 'repeated', 'junk'].includes(x.is)) {
      const p = [...e.proofs, ...e.papers].find((y) => y.name === x.name); expect(p, x.name).toBeTruthy()
      expect(await print(new Uint8Array(await (await m.fileOf(p!.id, 'original'))!.arrayBuffer())), x.name).toBe(await print(x.data))
    }
    expect(heap().rows.filter((r) => r.wrong).map((r) => r.name)).toEqual(['Requisitos viejos.ids'])
    // And nothing is left in the queue of versions saying the same again.
    await until(() => !m.session.get().length)
  }, 110_000)

  it('undone, this browser has exactly what it had', async () => {
    // Something was here before: a version, a photo that comes again in the ZIP, a document with a link.
    const own = (n: string, d: Uint8Array): File => new File([d as BlobPart], n)
    m.session.take([own('CASA-IVO-ZZ-XX-M3-A-0001-P00.ifc', new Uint8Array(await (await import('node:fs/promises')).readFile(`${process.env.R ?? process.cwd()}/tests/fixtures/revision/F2/b.ifc`)))], { into: P })
    await until(() => m.session.get().some((l) => l.state === 'done')); for (const l of m.session.get()) m.session.close(l.id)
    await m.attachFiles(P, [own('first.jpg', photo(1)), own('Contract.pdf', strToU8('%PDF-1.4 contract'))], { to: 'issue', id: 'i1' }, 'Ana')
    const before = await stores()
    await m.bringHeap(loose(theZip()), P); await all()
    expect(versions()).toHaveLength(3); expect(m.tallyOf(heap())).toMatchObject({ photos: 16, had: 1, models: 2 })
    expect(await m.undoHeap(P)).toEqual([])
    expect(heap().state).toBe('undone'); expect(await stores()).toEqual(before)
  }, 110_000)

  it('what somebody has used since then stays, and is named', async () => {
    await m.bringHeap(loose(new File([makeZip([{ name: 'a.pdf', data: strToU8('%PDF-1 a') }, { name: 'b.docx.txt', data: strToU8('hello') }]) as BlobPart], 'z.zip')), P); await all()
    const a = (await m.evidenceOf(P)).papers.find((p) => p.name === 'a.pdf')!
    await m.link(P, 'Ana', [a.id], { to: 'element', id: 'wall' })
    expect(await m.undoHeap(P)).toEqual(['a.pdf']); expect((await m.evidenceOf(P)).papers.map((p) => p.name)).toEqual(['a.pdf'])
  })

  it('after the page is loaded again it can still be looked at, put right and undone', async () => {
    const own = (n: string, d: Uint8Array): File => new File([d as BlobPart], n), k = await import('./kept')
    await m.attachFiles(P, [own('Contract.pdf', strToU8('%PDF-1.4 contract'))], null, 'Ana')
    const before = await stores()
    await m.bringHeap(loose(new File([makeZip([{ name: 'Papers/Delivery notes/a.pdf', data: strToU8('%PDF-1 a') }, { name: 'Papers/b.txt', data: strToU8('hello') }, { name: 'Photos/1.jpg', data: photo(1) }]) as BlobPart], 'Of the site.zip')), P); await all(); await k.settled()
    expect((await m.evidenceOf(P)).papers.map((p) => [p.name, p.from ?? '']).sort()).toEqual([['Contract.pdf', ''], ['a.pdf', 'Of the site.zip/Papers/Delivery notes'], ['b.txt', 'Of the site.zip/Papers']])
    const [one] = await k.keptOf(P); expect(one).toMatchObject({ name: 'Of the site.zip', n: 3 }); expect(one.closed).toBeUndefined()
    // Its summary is closed: it does not come back alone, and it does when it is asked for.
    m.closeHeap(P); await k.settled(); await k.comeBack(P, null); expect(m.heapOf(P)).toBeNull(); expect((await k.keptOf(P))[0].closed).toBe(true)
    // One of them was deleted since: it is not counted as if it was here.
    await m.dropProofs(P, [(await m.evidenceOf(P)).papers.find((p) => p.name === 'b.txt')!.id])
    await k.comeBack(P, one.since); expect(m.tallyOf(heap())).toMatchObject({ came: 3, pdf: 1, photos: 1, out: 1 })
    expect(m.placesFor(heap().rows.find((x) => x.name === 'a.pdf')!)).toContain('none')
    expect(await (await heap().rows.find((x) => x.name === 'a.pdf')!.thing!.open()).text()).toBe('%PDF-1 a')
    expect(await m.undoHeap(P)).toEqual([]); expect(await k.keptOf(P)).toEqual([]); expect(await stores()).toEqual(before)
  })

  it('a folder and loose files, the same', async () => {
    const some = SIXTY.filter((x) => x.is !== 'model'), junk = some.filter((x) => x.is === 'junk').length
    await m.bringHeap({ plain: [], entries: [folderOf('Obra', some.map((x) => ({ ...x, path: x.path.replace(/^(\.\.\/)+/, '') })))] }, P); await all()
    expect(m.tallyOf(heap())).toMatchObject({ came: some.length, photos: TRUTH.photo, pdf: TRUTH.pdf, same: TRUTH.repeated, junk })
  }, 60_000)

  it('300 things: told a few times and not 300', async () => {
    const told = vi.fn(), off = m.onHeaps(told)
    await m.bringHeap(loose(new File([makeZip(Array.from({ length: 300 }, (_, i) => ({ name: `d/${i}.txt`, data: strToU8(`text ${i}`) }))) as BlobPart], 'z.zip')), P); await all(); off()
    expect(m.tallyOf(heap())).toMatchObject({ came: 300, papers: 300 }); expect(told.mock.calls.length).toBeLessThan(80)
  }, 60_000)
})

describe('when something goes wrong', () => {
  const zip = (...l: Parameters<typeof makeZip>[0]): File => new File([makeZip(l) as BlobPart], 'z.zip')
  it('with no room half way, what is in stays and the rest is named', async () => {
    const files = Array.from({ length: 12 }, (_, i) => ({ name: `${i}.txt`, data: strToU8(`text ${i}`) }))
    let n = 0; const off = m.onHeaps(() => { if (heap()?.at?.step === 'keep' && heap().at!.done >= 5 && !n++) fullStores.add('files') })
    await m.bringHeap(loose(zip(...files, { name: 'x.jpg', data: photo(3) })), P); await all(); off()
    const t = m.tallyOf(heap()), e = await m.evidenceOf(P)
    expect(t.papers).toBeGreaterThanOrEqual(5); expect(t.papers).toBeLessThan(12); expect(e.papers).toHaveLength(t.papers)
    expect(e.proofs).toEqual([]); expect(t.no.map((x) => x.why)).toEqual(new Array(13 - t.papers).fill('no-room')); expect(t.came).toBe(13)
    fullStores.clear(); await m.undoHeap(P); expect((await m.evidenceOf(P)).papers).toEqual([])
  })
  it('broken half way, what is in is known, and can be undone', async () => {
    const files = Array.from({ length: 12 }, (_, i) => ({ name: `${i}.txt`, data: strToU8(`text ${i}`) }))
    let n = 0; const off = m.onHeaps(() => { if (heap()?.at?.step === 'keep' && heap().at!.done >= 5 && !n++) throw new Error('something of ours') })
    await m.bringHeap(loose(zip(...files)), P); await all(); off()
    const t = m.tallyOf(heap()); expect(heap().stuck).toBe(true); expect(t.papers).toBeGreaterThan(0); expect(t.papers + t.left).toBe(12); expect((await m.evidenceOf(P)).papers).toHaveLength(t.papers)
    await m.undoHeap(P); expect((await m.evidenceOf(P)).papers).toEqual([])
  })
  it('stopped half way, it says how many were left out, and what is in can be undone', async () => {
    const files = Array.from({ length: 40 }, (_, i) => ({ name: `${i}.txt`, data: strToU8(`text ${i}`) }))
    const off = m.onHeaps(() => { if (heap()?.at?.step === 'keep' && heap().at!.done >= 10) m.stopHeap(P) })
    await m.bringHeap(loose(zip(...files)), P); await all(); off()
    const t = m.tallyOf(heap()); expect(t.left).toBeGreaterThan(0); expect(t.papers + t.left).toBe(40); expect((await m.evidenceOf(P)).papers).toHaveLength(t.papers)
    await m.undoHeap(P); expect((await m.evidenceOf(P)).papers).toEqual([])
  })
  it('a bomb is not opened: it is kept closed and said', async () => {
    const big = { name: 'zeros.txt', data: new Uint8Array(1000), says: 3_000_000_000 }
    await m.bringHeap(loose(zip(big)), P); await all()
    expect(m.tallyOf(heap())).toMatchObject({ came: 1, closed: [{ name: 'z.zip', why: 'too-much' }] }); expect((await m.evidenceOf(P)).papers.map((p) => p.name)).toEqual(['z.zip'])
  })
  it('with a password, or cut short: kept closed, with its reason', async () => {
    const whole = makeZip([{ name: 'a.txt', data: strToU8('a') }])
    await m.bringHeap(loose(new File([makeZip([{ name: 'a.txt', data: strToU8('a'), locked: true }]) as BlobPart], 'locked.zip'), new File([whole.slice(0, whole.length - 30) as BlobPart], 'cut.zip')), P); await all()
    expect(m.tallyOf(heap()).closed).toEqual([{ name: 'locked.zip', why: 'locked' }, { name: 'cut.zip', why: 'damaged' }]); expect((await m.evidenceOf(P)).papers).toHaveLength(2)
  })
})

describe('put right', () => {
  const zip = (...l: Parameters<typeof makeZip>[0]): File => new File([makeZip(l) as BlobPart], 'z.zip')
  const row = (n: string) => heap().rows.find((r) => r.name === n)!
  it('a photo that was a document, and back', async () => {
    await m.bringHeap(loose(zip({ name: 'scan of a letter.jpg', data: photo(9) }, { name: 'n.txt', data: strToU8('n') })), P); await all()
    expect((await m.evidenceOf(P)).proofs).toHaveLength(1)
    expect(await m.putRight(P, new Map([[row('scan of a letter.jpg').id, 'document'], [row('n.txt').id, 'none']]))).toEqual([])
    let e = await m.evidenceOf(P); expect([e.proofs.length, e.papers.map((p) => p.name)]).toEqual([0, ['scan of a letter.jpg']]); expect(m.tallyOf(heap())).toMatchObject({ came: 2, photos: 0, pictures: 1, out: 1 })
    expect(await m.putRight(P, new Map([[row('scan of a letter.jpg').id, 'photo']]))).toEqual([])
    e = await m.evidenceOf(P); expect([e.proofs.length, e.papers.length]).toEqual([1, 0])
    await m.undoHeap(P); expect((await m.evidenceOf(P)).proofs).toEqual([])
  })
  it('a version that was only a reference goes to the documents, and its version is not there', async () => {
    const ifc = SIXTY.find((x) => x.is === 'model')!
    await m.bringHeap(loose(zip({ name: ifc.name, data: ifc.data }, { name: 'n.txt', data: strToU8('n') })), P); await all(); expect(versions()).toHaveLength(1)
    expect(await m.putRight(P, new Map([[row(ifc.name).id, 'document']]))).toEqual([])
    expect(versions()).toEqual([]); expect((await m.evidenceOf(P)).papers).toHaveLength(2)
    expect(await m.putRight(P, new Map([[row(ifc.name).id, 'version']]))).toEqual([]); await all()
    expect(versions()).toHaveLength(1); expect((await m.evidenceOf(P)).papers.map((p) => p.name)).toEqual(['n.txt'])
  }, 60_000)
})
