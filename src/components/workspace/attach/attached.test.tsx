import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearDbs, installBrowser } from '../../../lib/workspace/round/test-kit'

await installBrowser({ validator: async () => undefined, ids: async () => undefined })
const { default: Attached, pageOf } = await import('./Attached'), { evidenceOf } = await import('../../../lib/evidence/store'), { spotsOf } = await import('../../../lib/evidence/spots'), { attachFiles, link } = await import('../../../lib/evidence/attach')
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const P = 'p1', issue = { to: 'issue' as const, id: 'i-9', name: 'Damp' }, file = (name: string, body = name): File => new File([body], name)
let box: HTMLElement, root: Root
const rest = async (): Promise<void> => { for (let i = 0; i < 8; i++) await act(async () => { await new Promise((r) => setTimeout(r, 15)) }) }
/** In a computer with a lot to do it takes longer than a fixed rest. */
const until = async (what: string): Promise<void> => { for (let i = 0; i < 40 && !box.querySelector(what); i++) await rest(); expect(box.querySelector(what), what).toBeTruthy() }
const show = async (): Promise<void> => { await act(async () => root.render(<div data-attach-host><p id="far">x</p><Attached projectId={P} spot={issue} /></div>)); await rest() }
const names = (): string[] => [...box.querySelectorAll('[data-testid="attached-file"] .min-w-0 > button.after\\:absolute')].map((b) => b.textContent ?? '')
const press = async (text: string | RegExp): Promise<void> => { const b = [...box.querySelectorAll('button')].find((x) => (typeof text === 'string' ? x.textContent === text : text.test(x.textContent ?? ''))); expect(b, String(text)).toBeTruthy(); await act(async () => { b!.click() }); await rest() }
const give = (type: string, files: File[], types = ['Files']): Event => Object.assign(new Event(type, { bubbles: true, cancelable: true }), { dataTransfer: { files, types }, clipboardData: { files, types } })

beforeEach(async () => { clearDbs(); box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(async () => { await act(async () => root.unmount()); box.remove() })

describe('the files of one place', () => {
  it('"Where else it is" opens a page that has it: a photo is not among the documents', () => {
    expect(pageOf('p1', { id: 'a', kind: 'photo' })).toBe('projects/p1/site?photo=a'); expect(pageOf('p1', { id: 'a', kind: 'video' })).toBe('projects/p1/site?photo=a')
    expect(pageOf('p1', { id: 'a', kind: 'document' })).toBe('projects/p1?tab=documents&doc=a'); expect(pageOf('p1', { id: 'a', kind: 'scan' })).toBe('projects/p1?tab=documents&doc=a')
  })
  it('dropped anywhere on its window they are attached, and the page under it does not take them too', async () => {
    const under = vi.fn(); document.body.addEventListener('drop', under); await show()
    await act(async () => { box.querySelector('#far')!.dispatchEvent(give('drop', [file('a.pdf'), file('b.xlsx')])) }); await rest()
    document.body.removeEventListener('drop', under)
    expect(under).not.toHaveBeenCalled(); expect(names().sort()).toEqual(['a.pdf', 'b.xlsx']); expect(box.querySelector('[data-testid="attach-done"]')?.textContent).toMatch(/^2 files/)
    await press('Undo'); expect(names()).toEqual([]); expect((await evidenceOf(P)).papers).toEqual([])
  })
  it('while they are being kept, leaving the page is asked about, and afterwards it is not', async () => {
    const leave = (): boolean => !dispatchEvent(new Event('beforeunload', { cancelable: true })), { bring } = await import('./bring'); await show(); expect(leave()).toBe(false)
    let mid = false; await act(async () => { bring(P, issue, [file('film.mp4')]); mid = leave() }); expect(mid).toBe(true); await rest(); expect(names()).toEqual(['film.mp4']); expect(leave()).toBe(false)
  })
  it('of a photo with something covered the first download is the covered one, and the original comes second and says what it shows', async () => {
    const S = await import('../../../lib/evidence/share'), Sh = await import('../sections/issues/shared'), C = await import('../../../lib/evidence/covered'), given: string[] = [], bytes: string[] = []
    const cover = vi.spyOn(S, 'copyToGive').mockImplementation(async () => new Blob(['COVERED'])), save = vi.spyOn(Sh, 'saveBlob').mockImplementation((n, b) => { given.push(n); void (b as Blob).text().then((x) => bytes.push(x)) })
    const E = await import('../../../lib/evidence/store'), ids = ['ph'], b = new Blob(['BARE'])
    await E.addProofs([{ v: 1, id: 'ph', projectId: P, kind: 'photo', name: 'face.png', type: 'image/png', bytes: 4, addedAt: '2026-12-01T10:00:00.000Z', by: 'M', read: { v: 1 }, said: [], kept: { work: true, original: true } } as never]); await E.keepFile(P, 'ph', { work: b, original: b }); await link(P, 'M', ids, issue)
    const menu = async (): Promise<string[]> => { await act(async () => { box.querySelector<HTMLElement>('[data-testid="attached-file"] [aria-haspopup]')!.click() }); await rest(); return [...document.querySelectorAll('button')].map((b) => b.textContent ?? '').filter((x) => /^Download/.test(x)) }
    const go = async (re: RegExp): Promise<void> => { await act(async () => { [...document.querySelectorAll('button')].find((b) => re.test(b.textContent ?? ''))!.click() }); await rest() }
    await show(); expect(await menu()).toEqual(['Download']); await go(/^Download$/); expect(bytes).toEqual(['BARE'])
    expect(await C.sayCovers(P, 'M', ids[0], [{ x0: 0, y0: 0, x1: 0.5, y1: 0.5 }])).toBe(true); await act(async () => root.render(null)); await show()
    expect(await menu()).toEqual(['DownloadWith what is covered painted over.', 'Download the originalIt shows what is covered, and can say where it was taken and with which camera.'])
    await go(/^DownloadWith/); await menu(); await go(/^Download the original/); expect([given, bytes]).toEqual([['face.png', 'face.jpg', 'face.png'], ['BARE', 'COVERED', 'BARE']])
    // Opened in a tab it can be saved from there: covered too.
    const { openFile } = await import('./open'), opened: Blob[] = [], tab = { opener: null, close: vi.fn(), location: { replace: vi.fn() } }, win = vi.spyOn(window, 'open').mockReturnValue(tab as never), url = vi.spyOn(URL, 'createObjectURL').mockImplementation((x) => { opened.push(x as Blob); return 'blob:x' }), it1 = { id: 'ph', projectId: P, kind: 'photo', name: 'face.png', kept: { work: true } } as never
    expect(await openFile(it1)).toBe('tab'); expect(await opened[0].text()).toBe('COVERED')
    cover.mockResolvedValue(null); await expect(openFile(it1)).rejects.toThrow(); expect(tab.close).toHaveBeenCalled(); expect(opened).toHaveLength(1); win.mockRestore(); url.mockRestore()
    // It cannot be painted: nothing goes, and it is said.
    cover.mockResolvedValue(null); await menu(); await go(/^DownloadWith/); expect(given).toHaveLength(3); expect(box.textContent).toContain('What is covered could not be painted over'); cover.mockRestore(); save.mockRestore()
  })
  it('a pasted file is attached; a text that brings a picture with it is a text', async () => {
    await show()
    const text = give('paste', [file('image.png')], ['text/plain', 'Files']); await act(async () => { box.dispatchEvent(text) }); await rest(); expect(text.defaultPrevented).toBe(false); expect(names()).toEqual([])
    await act(async () => { box.dispatchEvent(give('paste', [file('note.pdf')])) }); await rest(); expect(names()).toEqual(['note.pdf'])
  })
  it('asks once if it is a new version, and then the old one says it where it is', async () => {
    const day = { to: 'day' as const, id: '2026-12-02' }, a = await attachFiles(P, [file('Plan rev A.pdf')], issue, 'M'); await link(P, 'M', a.ids, day); await attachFiles(P, [file('Plan rev B.pdf')], day, 'M'); await show()
    // Only the new one asks, and it is not here: nothing is asked in this place.
    expect(box.querySelector('[data-testid="attached-same"]')).toBeNull()
    await attachFiles(P, [file('Plan rev B.pdf')], issue, 'M'); await rest(); expect(box.querySelectorAll('[data-testid="attached-same"]')).toHaveLength(1)
    await press('Yes, it is'); expect(box.querySelector('[data-testid="attached-same"]')).toBeNull(); expect(box.querySelector('[data-testid="attached-newer"]')).toBeNull()
  })
  it('two of the same name: nothing is supposed, what tells them apart is said, and whoever knows says which one is newer', async () => {
    localStorage.clear(); const a = await attachFiles(P, [file('albaran.pdf', 'sent in the morning, and corrected')], issue, 'M'), b = await attachFiles(P, [file('albaran.pdf', 'sent before')], issue, 'M'), { noteCame } = await import('../../../lib/workspace/pass/came'), { olderSaid } = await import('../../../lib/evidence/spots')
    // Kept the other way round of how they came.
    noteCame(a.ids, { at: '2026-12-27T11:20:00.000Z', from: 'u2' }); noteCame(b.ids, { at: '2026-12-27T08:05:00.000Z', from: 'u2' }); await show(); await until('[data-testid="attached-same"]')
    const asked = box.querySelector('[data-testid="attached-same"]')!, rows = [...asked.querySelectorAll('li')].map((x) => x.textContent ?? '')
    expect(asked.textContent).toContain('Two have the same name'); expect(rows.map((x) => /It came on/.test(x))).toEqual([true, true]); expect(rows[0]).toContain('11 B'); expect(rows[1]).toContain('34 B')
    await act(async () => { asked.querySelectorAll<HTMLButtonElement>('li button')[1].click() }); await rest(); await press('Yes, it is')
    const l = (await evidenceOf(P)).papers; expect(olderSaid(l.find((p) => p.id === a.ids[0])!)).toBe(b.ids[0]); expect(olderSaid(l.find((p) => p.id === b.ids[0])!)).toBeNull(); expect(box.querySelector('[data-testid="attached-same"]')).toBeNull()
  })
  it('the old one can give its place to the new one, and come back', async () => {
    const a = await attachFiles(P, [file('Plan rev A.pdf')], issue, 'M'), b = await attachFiles(P, [file('Plan rev B.pdf')], null, 'M'); const { joinVersions } = await import('../../../lib/evidence/attach'); await joinVersions(P, 'M', { id: a.ids[0], name: 'Plan rev A.pdf' }, { id: b.ids[0] }); await show()
    expect(box.querySelector('[data-testid="attached-newer"]')?.textContent).toContain('Plan rev B.pdf')
    await press('Put the new one here'); expect(names()).toEqual(['Plan rev B.pdf'])
    await press('Undo'); expect(names()).toEqual(['Plan rev A.pdf']); expect(spotsOf((await evidenceOf(P)).papers.find((p) => p.id === b.ids[0])!)).toEqual([])
  })
})
