import { createHash } from 'node:crypto'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { unzipSync } from 'fflate'
import { clearDbs, installBrowser, rowsOf, storage } from '../../../../../lib/workspace/round/test-kit'

await installBrowser({ validator: async () => undefined, ids: async () => undefined })
vi.stubEnv('VITE_FEATURE_SITE', '1')
const { BackupBar, FullBackup } = await import('../RealProjects'), { default: GiveCopy } = await import('../../round/GiveCopy'), { addProofs, keepFile } = await import('../../../../../lib/evidence/store'), { changeProjects, loadProjects } = await import('../../../../../lib/workspace/projects/store'), { createProject } = await import('../../../../../lib/workspace/projects/model'), { kept } = await import('../../../../../lib/workspace/keep/keep'), { lastBackup } = await import('../../../../../lib/workspace/projects/last-backup'), { prepareCopy } = await import('../../../../../lib/workspace/projects/copy/parts')
const { createWork, setDue, setState } = await import('../../../../../lib/workspace/work/model'), { loadWork, saveWork } = await import('../../../../../lib/workspace/work/store'), { savePerson } = await import('../../../../../lib/workspace/projects/gate')
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let box: HTMLElement, root: Root, saved: Array<{ name: string; blob: Blob }>, id = ''
const rest = async (n = 12): Promise<void> => { for (let i = 0; i < n; i++) await act(async () => { await new Promise((r) => setTimeout(r, 15)) }) }
const show = async (e: JSX.Element): Promise<void> => { await act(async () => root.render(e)); await rest() }
const button = (t: string): HTMLButtonElement | undefined => [...box.querySelectorAll('button')].reverse().find((x) => x.textContent === t)
const press = async (t: string): Promise<void> => { const b = button(t); expect(b, t).toBeTruthy(); await act(async () => { b!.click() }); await rest() }
const names = (z: Blob): Promise<string[]> => z.arrayBuffer().then((b) => Object.keys(unzipSync(new Uint8Array(b))))
const put = async (sel: string, files: File[]): Promise<void> => { await act(async () => { const i = box.querySelector<HTMLInputElement>(sel)!; Object.defineProperty(i, 'files', { value: files, configurable: true }); i.dispatchEvent(new Event('change', { bubbles: true })) }); await rest() }
const table = (): string[] => [...box.querySelectorAll('[data-testid="copy-sizes"] tr')].map((r) => [...r.children].map((c) => c.firstChild?.textContent ?? '').join('|'))

const READ = { v: 1, at: null, zone: null, gpsAt: null, place: null, altM: null, look: null, focal35: null, fov: null, orientation: 1, make: null, model: null, drone: null, pano: null }
const body = (c: string): string => c.repeat(30_000), hex = (c: string): string => createHash('sha256').update(body(c)).digest('hex')
beforeEach(async () => {
  clearDbs(); storage.clear(); saved = []; box = document.body.appendChild(document.createElement('div')); root = createRoot(box)
  changeProjects(() => createProject([], { name: 'Hall', client: '', discipline: '', check: { kind: 'profile', id: 'quality' } } as unknown as Parameters<typeof createProject>[1])[0]); id = loadProjects()[0].id
  const p = (c: string, kind: string, name: string): never => ({ v: 1, id: hex(c), projectId: id, kind, name, type: '', bytes: 30_000, addedAt: '2026-12-02T10:00:00.000Z', by: 'N', read: READ, said: [], kept: { work: false, original: false } }) as never
  await addProofs([p('a', 'photo', 'IMG_1.jpg'), p('b', 'document', 'Plan.pdf'), p('c', 'document', 'walk.mp4'), p('d', 'document', 'Lost.pdf')])
  await keepFile(id, hex('a'), { work: new Blob(['work']), original: new Blob([body('a')]) }); await keepFile(id, hex('b'), { original: new Blob([body('b')]) }); await keepFile(id, hex('c'), { original: new Blob([body('c')]) })
  await kept()
  const urls = new Map<string, Blob>(); let n = 0
  URL.createObjectURL = (b) => { urls.set(`blob:${n}`, b as Blob); return `blob:${n++}` }; URL.revokeObjectURL = () => undefined
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { saved.push({ name: this.download, blob: urls.get(this.getAttribute('href')!)! }) })
})
afterEach(async () => { await act(async () => root.unmount()); box.remove(); vi.restoreAllMocks() })

describe('the window of the full copy', () => {
  it('says how much of each kind before it is made, and what stays out by its name', async () => {
    await show(<FullBackup onNote={() => undefined} />); expect(box.querySelector('[role="dialog"]')).toBeNull(); await press('Full copy, with files')
    const t = table(); expect(t.slice(0, 3)).toEqual(['Photos|1|29.3 KB', 'Documents|1|29.3 KB', 'Videos and scans|1|29.3 KB']); expect(t.some((x) => x.startsWith('Models'))).toBe(false); expect(t[3]).toMatch(/^Everything else\|\|[\d.]+ KB$/); expect(t[4]).toMatch(/^Total\|\|9\d(\.\d)? KB$/)
    expect(box.querySelector('[data-testid="copy-left"]')?.textContent).toContain('Lost.pdf'); expect(box.textContent).not.toContain('It goes in'); expect(saved).toEqual([])
  })
  it('without the originals of the photos it is smaller, and only they stay out', async () => {
    await show(<FullBackup onNote={() => undefined} />); await press('Full copy, with files')
    expect(box.textContent).toContain('Photos: 1. The copy is 29.3 KB smaller.')
    await act(async () => { box.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click() }); await rest(); expect(table()[0]).toBe('Photos|1|4 B')
    await press('Make the copy'); expect(saved).toHaveLength(1); expect(saved[0].name).toMatch(/^ifc-workspace \d{4}-\d\d-\d\d\.zip$/)
    const l = (await names(saved[0].blob)).filter((n) => n.startsWith('photos/')).sort(); expect(l).toEqual([`photos/${hex('a')}/work`, `photos/${hex('b')}/original`, `photos/${hex('c')}/original`].sort())
    expect(new TextDecoder().decode(unzipSync(new Uint8Array(await saved[0].blob.arrayBuffer()))['left.csv'])).toMatch(/Lost\.pdf[^]*IMG_1\.jpg/); expect(lastBackup()).toBeTruthy()
    await press('Save it again'); expect(saved).toHaveLength(2)
  })
  it('one project, to give it, is the same window, and does not count as the copy of all', async () => {
    await show(<GiveCopy project={loadProjects()[0]} onClose={() => undefined} />); expect(box.textContent).toContain('Give it only to somebody who may see it all.'); expect(table()[0]).toBe('Photos|1|29.3 KB')
    await press('Make the copy'); expect(saved[0].name).toMatch(/^Hall \d{4}-\d\d-\d\d\.zip$/); expect(lastBackup()).toBeNull()
  })
  it('one that cannot be made is said, and can be made again', async () => {
    await show(<FullBackup onNote={() => undefined} />); await press('Full copy, with files'); const real = URL.createObjectURL
    URL.createObjectURL = () => { throw new Error('no room') }; await press('Make the copy'); expect(box.querySelector('[data-testid="copy-parts"]')?.textContent).toContain('could not be made'); expect(lastBackup()).toBeNull()
    URL.createObjectURL = real; await press('Save it again'); expect(box.querySelector('[data-testid="copy-parts"]')?.textContent).toContain('sent to your downloads'); expect(lastBackup()).toBeTruthy()
  })
  it('with the site switched off the button makes the copy at once, as always', async () => {
    vi.stubEnv('VITE_FEATURE_SITE', ''); await show(<FullBackup onNote={() => undefined} />); await press('Full copy, with files'); vi.stubEnv('VITE_FEATURE_SITE', '1')
    expect(box.querySelector('[role="dialog"]')).toBeNull(); expect(saved).toHaveLength(1)
  })
})

describe('a copy that comes back', () => {
  let notes: string[] = []
  const Bar = (): JSX.Element => <BackupBar note={null} onNote={(x) => { if (x) notes.push(x) }} />
  /** Chosen, and waits until it has said how it went. */
  const open = async (sel: string, l: File[]): Promise<string> => { notes = []; await put(sel, l); for (let i = 0; i < 100 && !notes.length; i++) await rest(2); await rest(); return notes.join() }
  const three = async (): Promise<File[]> => { const c = await prepareCopy({ most: 36_000 }), l: File[] = []; for (const p of c.parts) l.push(new File([await c.make(p.part)], `p${p.part}.zip`)); expect(l).toHaveLength(3); await kept(); clearDbs(); storage.clear(); loadProjects(); return l }
  it('with a part missing says which one and what was in it, and takes it from there', async () => {
    const l = await three(), pdf = (await Promise.all(l.map((f) => names(f)))).findIndex((n) => n.includes(`photos/${hex('b')}/original`)); await show(<Bar />)
    await open('#projects-backup', l.filter((_, i) => i !== pdf)); const says = box.querySelector('[data-testid="copy-lacks"]')?.textContent
    expect(says).toContain(`File ${pdf + 1} of 3 is missing`); expect(says).toContain('Documents: 1'); expect(says).toContain('Plan.pdf'); expect(rowsOf('ifc-workspace-evidence', 'files').has(`${hex('b')}|original`)).toBe(false)
    await open('[role="dialog"] input[type="file"]', [l[pdf]]); expect(box.querySelector('[data-testid="copy-lacks"]')).toBeNull(); expect(rowsOf('ifc-workspace-evidence', 'files').has(`${hex('b')}|original`)).toBe(true)
  })
  it('restored from a page that goes away when the first project comes, the window stays, and the line says it too', async () => {
    const { default: Lacks } = await import('./Lacks'), { useHost } = await import('./what-lacks'), { useProjects } = await import('../../../../../lib/workspace/projects/store')
    const Shell = (): JSX.Element => { useHost(); return useProjects().length ? <Lacks /> : <><Lacks /><Bar /></> }
    const l = await three(); await show(<Shell />)
    const said = await open('#projects-backup', [l[1]]); expect(loadProjects().length).toBeGreaterThan(0); expect(box.querySelector('#projects-backup')).toBeNull()
    expect(said).toMatch(/^The copy has not come in whole\. File 1 of 3 is missing, File 3 of 3 is missing\. Restored/); expect(box.querySelectorAll('[data-testid="copy-lacks"]')).toHaveLength(2); expect(box.querySelectorAll('[role="dialog"]')).toHaveLength(1)
    // The rest is given to it there, with its page gone.
    await put('[role="dialog"] input[type="file"]', [l[0], l[2]]); for (let i = 0; i < 100 && box.querySelector('[data-testid="copy-lacks"]'); i++) await rest(2)
    expect(box.querySelector('[data-testid="copy-lacks"]')).toBeNull(); expect(rowsOf('ifc-workspace-evidence', 'files').has(`${hex('b')}|original`)).toBe(true)
  })
  it('of two copies, or a file that is no copy, nothing changes and it is said', async () => {
    const a = await prepareCopy({ most: 36_000 }), b = await prepareCopy({ most: 36_000 }), l = [new File([await a.make(1)], 'a.zip'), new File([await b.make(2)], 'b.zip')]; await kept(); clearDbs(); storage.clear(); loadProjects(); await show(<Bar />)
    expect(await open('#projects-backup', l)).toContain('two different copies'); expect(loadProjects()).toEqual([])
    expect(await open('#projects-backup', [new File(['{}'], 'x.json')])).toContain('not a projects backup'); expect(loadProjects()).toEqual([])
  })
  it('whole, only the document that already had no file is said', async () => {
    const l = await three(); await show(<Bar />); expect(await open('#projects-backup', [l[1], l[2], l[0]])).toMatch(/^Restored\..*New documents: 2\. New videos and scans: 1\./); const d = box.querySelector('[role="dialog"]'); expect(d?.querySelector('[data-testid="copy-not-in-copy"]')?.textContent).toContain('Lost.pdf'); expect(d?.querySelectorAll('[data-testid]')).toHaveLength(1); expect(rowsOf('ifc-workspace-evidence', 'files').size).toBeGreaterThanOrEqual(4)
  })
})

describe('a copy of somebody who changed the same thing', () => {
  it('says what was here and what it is now, and what was here can stay', async () => {
    const T = (n: number): string => `2026-12-2${n}T10:00:00.00${n}Z`
    let l: Parameters<typeof saveWork>[0] = []; for (const [n, title] of [[1, 'Room stamps'], [2, 'Only mine'], [3, 'Doors']] as const) [l] = createWork(l, { author: 'm1', title, due: '2026-12-30' } as never, T(n))
    const mine = setDue(l, 1, '2027-01-05', 'm1', '2026-12-26T09:00:00.000Z'); saveWork(l); savePerson('Sabine')
    // She changes the day later than I did, ends another one and writes a new one.
    let hers = setDue(l, 1, '2027-01-13', 'm1', '2026-12-26T11:00:00.000Z'); hers = setState(hers, 3, 'done', 'm1', '2026-12-26T12:00:00.000Z'); [hers] = createWork(hers, { author: 'm1', title: 'New of hers' } as never, T(4)); saveWork(hers)
    const c = await prepareCopy(), f = new File([await c.make(1)], 'hers.zip'); savePerson('Katrin'); saveWork(mine)
    const notes: string[] = []; await show(<BackupBar note={null} onNote={(x) => { if (x) notes.push(x) }} />); await put('#projects-backup', [f]); for (let i = 0; i < 100 && !notes.length; i++) await rest(2); await rest(6)
    expect(notes.join()).toContain('New tasks: 1.'); expect(notes.join()).toContain('Of what you had, changed: 2.')
    const row = (t: string): Element => [...document.querySelectorAll('[data-testid="copy-changed"]')].find((x) => x.textContent!.includes(t))!
    // First what did not come in; then this.
    await press('Close')
    for (let i = 0; i < 200 && !document.querySelector('[data-testid="copy-changed"]'); i++) await rest(2)
    expect(document.querySelectorAll('[data-testid="copy-changed"]')).toHaveLength(2); expect(row('Room stamps').textContent).toMatch(/Day: .*5.* → .*13/i); expect(row('Room stamps').textContent).toContain('Changed by Sabine'); expect(row('Doors').textContent).toContain('To do → Done')
    await act(async () => { row('Room stamps').querySelector('button')!.click() }); await rest(4); expect(row('Room stamps').textContent).toContain('It is as you had it.')
    const now = loadWork()!; expect(now.find((x) => x.title === 'Room stamps')!.due).toBe('2027-01-05'); expect(now.find((x) => x.title === 'Doors')!.state).toBe('done')
    // Her copy once more: what I said last stays.
    await put('#projects-backup', [f]); await rest(20); expect(loadWork()!.find((x) => x.title === 'Room stamps')!.due).toBe('2027-01-05')
  })
})
