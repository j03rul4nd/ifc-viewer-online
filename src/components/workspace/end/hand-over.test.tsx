// The window of whoever hands over the job, from its two doors to the file.
import { Blob as NodeBlob, File as NodeFile } from 'node:buffer'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { unzipSync } from 'fflate'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearDbs, installBrowser } from '../../../lib/workspace/round/test-kit'

// The ones of this window cannot be read back in pieces.
Object.assign(globalThis, { Blob: NodeBlob, File: NodeFile })
const saved = vi.hoisted(() => [] as Array<[string, Blob]>)
vi.mock('../../../lib/evidence/flag', () => ({ isSiteOn: () => true }))
vi.mock('../sections/projects/RealProjects', async (old) => ({ ...await old<object>(), save: (n: string, b: Blob) => { saved.push([n, b]) } }))
await installBrowser({ validator: async () => undefined, ids: async () => undefined })
const { default: HandOver } = await import('./HandOver'), { CONTRACT, madeUp } = await import('../../../lib/workspace/end/made-up'), { loadProjects, changeProjects } = await import('../../../lib/workspace/projects/store'), { createProject } = await import('../../../lib/workspace/projects/model'), make = await import('../../../lib/workspace/end/make')
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })

let box: HTMLElement, root: Root
const closed = vi.fn(), text = (): string => document.body.textContent ?? ''
const until = (f: () => void): Promise<void> => vi.waitFor(async () => { await act(async () => { await new Promise((r) => setTimeout(r, 15)) }); f() }, { timeout: 20_000, interval: 5 })
const press = (name: string | RegExp): void => { const b = [...document.querySelectorAll('button')].find((x) => (typeof name === 'string' ? x.textContent === name : name.test(x.textContent ?? ''))); expect(b, String(name)).toBeTruthy(); act(() => b!.click()) }
const box1 = (name: string): HTMLInputElement => [...document.querySelectorAll('label')].find((l) => l.textContent?.startsWith(name))!.querySelector('input')!
const open = async (): Promise<void> => { act(() => root.render(<HandOver project={loadProjects()[0]} onClose={closed} />)); await until(() => expect(text()).not.toBe('')); await until(() => expect(document.querySelector('[data-testid=end-kinds]') ?? document.querySelector('[role=alert]')).toBeTruthy()) }
beforeEach(() => { clearDbs(); localStorage.clear(); saved.length = 0; closed.mockClear(); vi.stubGlobal('createImageBitmap', async () => { throw new Error('no picture') }); box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(async () => { await act(async () => root.unmount()); document.body.innerHTML = ''; vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('handing over the job', () => {
  it('everything is ticked with how much there is, what is private is not, and what does not go is said', async () => {
    await madeUp(); await open()
    const kinds = [...document.querySelectorAll('[data-testid=end-kinds] label')].map((l) => l.textContent!.replace(/ · .*/, ''))
    expect(kinds).toEqual(['Models3', 'Photos12', 'Documents4 of 9', 'Issues4', 'Rules2', 'Plans1']); expect([...document.querySelectorAll<HTMLInputElement>('[data-testid=end-kinds] input')].every((i) => i.checked)).toBe(true)
    expect([...document.querySelectorAll('[data-testid=end-private] label')].map((l) => l.textContent)).toEqual(['The exact point where each photo was taken: 1', 'What your team wrote between yourselves in the issues: 1', 'The note that your team wrote in the versions: 1']); expect([...document.querySelectorAll<HTMLInputElement>('[data-testid=end-private] input')].some((i) => i.checked)).toBe(false)
    const left = (): string => document.querySelector('[data-testid=end-left]')?.textContent ?? ''
    expect(left()).toContain('Messages that the team wrote between themselves in the issues: 1.'); expect(left()).toContain('Issues that were still open: 2.#3 ')
    act(() => box1('What your team wrote').click()); expect(left()).not.toContain('between themselves'); act(() => box1('Rules').click()); expect(left()).toContain('Not chosen by whoever made this folder: Rules (2).')
    // Without its photos, there is nothing to tick about them.
    act(() => box1('Photos').click()); expect(document.querySelector('[data-testid=end-private]')?.textContent).not.toContain('exact point')
  })
  it('the documents are chosen one by one: what hangs from nothing and what says where it was recorded wait for a tick', async () => {
    await madeUp(); await open(); expect(document.querySelector('[data-testid=end-papers]')).toBeNull(); press('Choose')
    const rows = (): string[] => [...document.querySelectorAll('[data-testid=end-papers] label')].map((l) => l.textContent!), left = (): string => document.querySelector('[data-testid=end-left]')?.textContent ?? '', line = (): string => [...document.querySelectorAll('[data-testid=end-kinds] label')].map((l) => l.textContent!).find((x) => x.startsWith('Documents'))!
    const row = (n: string): HTMLInputElement => [...document.querySelectorAll('[data-testid=end-papers] label')].find((l) => l.textContent!.includes(n))!.querySelector('input')!
    expect(rows()).toHaveLength(9); expect(rows().find((x) => x.startsWith('Damp report.pdf'))).toContain('Issue 1: Damp in the slab'); expect(rows().find((x) => x.startsWith(CONTRACT))).toContain('Linked to nothing')
    for (const n of ['DJI_0007.MP4', 'DJI_0007.SRT', 'crane.mov']) { expect(rows().find((x) => x.startsWith(n))).toContain('It can say where it was recorded'); expect(row(n).checked).toBe(false) }
    expect(row(CONTRACT).checked).toBe(false); expect(row('Damp report').checked).toBe(true); expect(left()).toContain(CONTRACT); expect(left()).toContain('DJI_0007.SRT'); expect(document.querySelector('[data-testid=end-whole]')).toBeNull(); expect(document.querySelector('[data-testid=end-papers] input[type=search]')).toBeNull()
    // A video never goes with the others: only by its own box.
    press('All'); expect(line()).toContain('6 of 9'); expect(row(CONTRACT).checked).toBe(true); expect(row('DJI_0007.MP4').checked).toBe(false)
    act(() => row('DJI_0007.MP4').click()); expect(line()).toContain('7 of 9'); expect(document.querySelector('[data-testid=end-whole]')?.textContent).toContain('where they were recorded')
    press('None'); expect(line()).toContain('0 of 9'); expect(left()).toContain('Damp report.pdf'); act(() => row('CON.pdf').click()); press('Close the list'); expect(document.querySelector('[data-testid=end-papers]')).toBeNull(); expect(line()).toContain('1 of 9')
    press('Choose'); expect(row('CON.pdf').checked).toBe(true); press('Make the folder'); await until(() => expect(saved).toHaveLength(1))
    expect(Object.keys(unzipSync(new Uint8Array(await saved[0][1].arrayBuffer()))).filter((x) => x.startsWith('3 '))).toEqual(['3 Documents/CON_.pdf'])
    // The next one starts like it, and says it.
    await act(async () => root.unmount()); document.body.innerHTML = ''; box = document.body.appendChild(document.createElement('div')); root = createRoot(box); await open(); expect(line()).toContain('1 of 9'); press('Start again'); expect(line()).toContain('4 of 9')
  })
  it('with more than ten there is a search, and "None" is only of what it shows', async () => {
    const up = await madeUp(), ev = await import('../../../lib/evidence/store'), one = (await ev.evidenceOf(up.projectId)).papers.find((p) => p.name === CONTRACT)!
    const more = Array.from({ length: 3 }, (_, i) => ({ ...one, id: String(i).repeat(64), name: `Señal ${i}.pdf` })); await ev.addProofs(more); for (const m of more) await ev.keepFile(up.projectId, m.id, { original: new Blob(['x']) })
    await open(); press('Choose'); const find = document.querySelector<HTMLInputElement>('[data-testid=end-papers] input[type=search]')!, rows = (): string[] => [...document.querySelectorAll('[data-testid=end-papers] label')].map((l) => l.textContent!)
    const write = (v: string): void => act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(find, v); find.dispatchEvent(new Event('input', { bubbles: true })) })
    write('senal'); expect(rows()).toHaveLength(3); press('All'); write('damp in the'); expect(rows().map((x) => x.slice(0, 4)).sort()).toEqual(['DJI_', 'DJI_', 'Damp']); press('None'); write(''); expect([...document.querySelectorAll<HTMLInputElement>('[data-testid=end-papers] input[type=checkbox]')].filter((i) => i.checked)).toHaveLength(6); write('zzz'); expect(text()).toContain('No document has those words.')
  })
  it('one button makes the ZIP, in the language of whoever receives it, and says what could not go', async () => {
    await madeUp(); await open()
    act(() => { const s = document.querySelector('select')!; expect(s.options).toHaveLength(10); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(s, 'es'); s.dispatchEvent(new Event('change', { bubbles: true })) })
    press('Make the folder'); await until(() => expect(saved).toHaveLength(1))
    expect(saved[0][0]).toMatch(/^Casa -Mar- -b-& hijos-b- \d{4}-\d\d-\d\d\.zip$/); const files = Object.keys(unzipSync(new Uint8Array(await saved[0][1].arrayBuffer())))
    expect(files).toContain('1 Modelos/Arquitectura/ARQ.ifc'); expect(files).toContain('index.html'); expect(text()).toContain('Saved in your downloads'); expect(text()).toContain('Photos that could not be cleaned of what must not be seen: IMG_0002.jpg.')
    press('Close'); expect(closed).toHaveBeenCalledTimes(1)
  })
  it('several ZIPs have a button each; a failure is said, and stopping makes nothing', async () => {
    await madeUp(); await open(); const real = make.makeFolder, spy = vi.spyOn(make, 'makeFolder')
    spy.mockImplementationOnce((j, c, o) => real(j, c, { ...o, max: 45_000 })); press('Make the folder'); await until(() => expect(text()).toMatch(/It came out in \d+ ZIP files/)); expect(saved).toEqual([]); press(/^Save part 2 of/); expect(saved.map(([n]) => n)).toEqual([expect.stringMatching(/ 2-\d\.zip$/)]); expect(text()).toContain('Saved: part 2 of')
    spy.mockRejectedValueOnce(new Error('no room')); press('Change what goes in it'); press('Make the folder'); await until(() => expect(document.querySelector('[role=alert]')?.textContent).toContain('Nothing changed in the project'))
    saved.length = 0; press('Make the folder'); press('Cancel'); await until(() => expect(text()).toContain('Make the folder')); await act(async () => { await new Promise((r) => setTimeout(r, 200)) }); expect(saved).toEqual([]); expect(closed).not.toHaveBeenCalled()
  })
  it('a project with nothing says so, and one that cannot be read makes no folder', async () => {
    changeProjects((l) => createProject(l, { name: 'Empty', check: { kind: 'profile', id: 'quality' } })[0]); act(() => root.render(<HandOver project={loadProjects()[0]} onClose={closed} />)); await until(() => expect(text()).toContain('There is nothing to hand over yet'))
    expect([...document.querySelectorAll('button')].find((b) => b.textContent === 'Make the folder')!.disabled).toBe(true)
    const { shutDbs } = await import('../../../lib/workspace/round/test-kit'); shutDbs.add('ifc-workspace-evidence'); await act(async () => root.unmount()); root = createRoot(box); act(() => root.render(<HandOver project={loadProjects()[0]} onClose={closed} />)); await until(() => expect(document.querySelector('[role=alert]')?.textContent).toContain('would be a lie'))
  })
})
describe('what was chosen in it', () => {
  const again = async (): Promise<void> => { await act(async () => root.unmount()); document.body.innerHTML = ''; box = document.body.appendChild(document.createElement('div')); root = createRoot(box); await open() }
  const labels = (at: string): HTMLLabelElement[] => [...document.querySelectorAll<HTMLLabelElement>(`[data-testid=${at}] label`)], ticked = (at: string): string[] => labels(at).filter((l) => l.querySelector('input')!.checked).map((l) => l.textContent!.replace(/( · |\d| of |:).*/, '')).sort()
  const row = (n: string): HTMLInputElement => labels('end-papers').find((l) => l.textContent!.startsWith(n))!.querySelector('input')!
  const more = async (l: Array<{ id: string; name: string; said?: object[] }>): Promise<string> => { const ev = await import('../../../lib/evidence/store'), id = loadProjects()[0].id, one = (await ev.evidenceOf(id)).papers.find((p) => p.name === CONTRACT)!; await ev.addProofs(l.map((x) => ({ ...one, id: x.id.repeat(64), name: x.name, addedAt: '2026-12-20T10:00:00.000Z', said: (x.said ?? []) as never }))); for (const x of l) await ev.keepFile(id, x.id.repeat(64), { original: new Blob(['x']) }); return id }
  const to = (kind: string, id: string): object => ({ id: `${kind}${id}`, at: '2026-12-20T10:00:00.000Z', by: 'Laia', what: 'link', from: 'person', value: { to: kind, id } })

  it('is there when the window is opened again, and the next folder starts like the one that was made, and says it; what came later follows its rule and what is gone says nothing', async () => {
    await madeUp(); await open(); act(() => box1('Rules').click()); act(() => box1('What your team wrote').click()); act(() => { const s = document.querySelector('select')!; Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')!.set!.call(s, 'fr'); s.dispatchEvent(new Event('change', { bubbles: true })) })
    press('Choose'); act(() => row('CON.pdf').click()); act(() => row(CONTRACT).click()); act(() => row('crane.mov').click())
    const id = await more([{ id: 'a', name: 'Later.pdf', said: [to('day', '2026-12-02')] }, { id: 'b', name: 'Loose.pdf' }]), ev = await import('../../../lib/evidence/store'); await ev.dropProofs(id, (await ev.evidenceOf(id)).papers.filter((p) => p.name === 'Damp report.pdf').map((p) => p.id))
    await again(); expect(document.querySelector('select')!.value).toBe('fr'); expect(ticked('end-kinds')).toEqual(['Documents', 'Issues', 'Models', 'Photos', 'Plans']); expect(ticked('end-private')).toEqual(['What your team wrote between yourselves in the issues'])
    press('Choose'); expect(['CON.pdf', CONTRACT, 'crane.mov', 'Later.pdf', 'Loose.pdf', 'Cálculo'].map((n) => row(n).checked)).toEqual([false, true, true, true, false, true]); expect(document.querySelector('[data-testid=end-left]')!.textContent).toContain('Loose.pdf')
    press('Make the folder'); await until(() => expect(saved).toHaveLength(1)); await again(); expect(document.querySelector('[data-testid=end-again]')!.textContent).toMatch(/^Chosen as in the folder of [A-Z][a-z]+ \d+, 20\d\d\./); expect(ticked('end-kinds')).not.toContain('Rules'); expect(ticked('end-private')).toEqual([])
    press('Start again'); expect(ticked('end-kinds')).toContain('Rules'); expect(document.querySelector('[data-testid=end-again]')).toBeNull(); expect(Object.keys(localStorage).filter((k) => k.startsWith('ifc:workspace-draft:'))).toEqual([])
  })
  it('a tick of something private does not let out what was written after it', async () => {
    await madeUp(); await open(); act(() => box1('What your team wrote').click()); act(() => box1('The note that your team').click())
    const { changeIssues } = await import('../../../lib/workspace/issues/store'), { addComment } = await import('../../../lib/workspace/issues/model'); await changeIssues((l) => ({ issues: l.map((i) => (i.n === 2 ? addComment(i, 'One more', 'Marc') : i)) }))
    await again(); expect(ticked('end-private')).toEqual(['The note that your team wrote in the versions']); expect(text()).toContain('It changed since you ticked it'); act(() => box1('What your team wrote').click()); expect(text()).not.toContain('It changed since'); await again(); expect(ticked('end-private')).toHaveLength(2)
  })
  it('a document that was ticked and now has a newer version waits for another tick, and says which one it is', async () => {
    await madeUp(); await more([{ id: 'a', name: 'Offer.pdf' }]); await open(); press('Choose'); act(() => row('Offer.pdf').click()); await more([{ id: 'b', name: 'Offer final.pdf', said: [to('proof', 'a'.repeat(64)), to('day', '2026-12-02')] }]); await again(); press('Choose')
    expect(row('Offer.pdf').checked).toBe(false); expect(row('Offer final.pdf').checked).toBe(true); expect(row('Offer.pdf').closest('label')!.textContent).toBe('Offer.pdfThere is a newer version: Offer final.pdf (December 20, 2026). This one goes only if you tick it here.')
    act(() => row('Offer.pdf').click()); await again(); press('Choose'); expect(row('Offer.pdf').checked).toBe(true)
  })
  it('a draft that nobody understands is as none', async () => { await madeUp(); localStorage.setItem(`ifc:workspace-draft:end:${loadProjects()[0].id}`, JSON.stringify({ at: new Date().toISOString(), v: { off: 'x', on: [1], told: 7, lang: 'xx' } })); await open(); expect(ticked('end-kinds')).toHaveLength(6); expect(document.querySelector('select')!.value).toBe('en') })
  it('says in how many finished issues the comments stay out, and not when they go', async () => {
    await madeUp(); await open(); const said = 'Finished issues with comments that stay out: 1;'; expect(text()).toContain(said); expect(document.getElementById(box1('What your team wrote').getAttribute('aria-describedby')!)!.textContent).toContain(said)
    act(() => box1('What your team wrote').click()); expect(text()).not.toContain('comments that stay out')
  })
  it('a table joined with the model says so in the list, and is not ticked: it may have prices', async () => { await madeUp(); await more([{ id: 'a', name: 'Rows.xlsx', said: [{ id: 't', at: '2026-12-20T10:00:00.000Z', by: 'Laia', what: 'table', value: { sheet: '', head: 1, column: 'Name', by: 'name' } }] }]); await open(); press('Choose'); expect(row('Rows.xlsx').checked).toBe(false); expect(row('Rows.xlsx').closest('label')!.textContent).toBe('Rows.xlsxPieces of the model, by its rowsIt may have prices. It goes only if you tick it here.') })
})
describe('its doors', () => {
  const page = async (sub = ''): Promise<void> => {
    const [{ default: ProjectPage }, { RoundContext }, { ThemeProvider }] = await Promise.all([import('../sections/round/ProjectPage'), import('../sections/round/on'), import('../../../theme')])
    changeProjects((l) => createProject(l, { name: 'Casa', check: { kind: 'profile', id: 'quality' } })[0]); history.replaceState(null, '', `/workspace/projects/${loadProjects()[0].id}${sub}`)
    act(() => root.render(<ThemeProvider><RoundContext.Provider value><ProjectPage project={loadProjects()[0]} onBack={() => undefined} /></RoundContext.Provider></ThemeProvider>)); await until(() => expect(text()).toContain('Casa'))
  }
  it('one in "More" and one in its settings, and both open the same', async () => {
    await page(); press('More'); await until(() => expect(text()).toContain('Hand over the job')); press('Hand over the job'); await until(() => expect(document.querySelector('[role=dialog]')?.textContent).toContain('One folder for the client'))
    await act(async () => root.unmount()); document.body.innerHTML = ''; box = document.body.appendChild(document.createElement('div')); root = createRoot(box); await page('?tab=settings'); await until(() => expect(text()).toContain('Hand over the job')); press('Make the folder'); await until(() => expect(document.querySelector('[role=dialog]')?.textContent).toContain('One folder for the client'))
  })
})
