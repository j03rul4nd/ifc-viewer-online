// @vitest-environment jsdom
// Something passed and taken back: some seconds to think again for who does it,
// and for the other one a line that says it, in the bell and on the copy.
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ApiNotice, ApiPassed, ApiTogether } from '../../../lib/cloud/together-api'

const srv = vi.hoisted(() => ({ waits: [] as unknown[], passed: [] as unknown[], back: [] as string[], kept: [] as string[], copy: false, me: 'q' }))
vi.mock('../../../lib/cloud/paid-client', async (real) => ({ ...(await real<object>()), paidApi: {
  together: async () => ({ ok: true, value: { company: 'c', me: srv.me, now: new Date().toISOString(), people: [{ id: 'q', name: 'Quim' }, { id: 'b', name: 'Berta' }], socket: false, settings: { projects: {}, quiet_until: null, hidden: false }, waits: srv.waits } as unknown as ApiTogether }),
  passedWith: async () => ({ ok: true, value: { passed: srv.passed } }), noticesDone: async () => ({ ok: true, value: {} }), shared: async () => ({ ok: false, error: { code: 'network' } }),
  passBack: async (id: string) => { srv.back.push(id); return { ok: true, value: { taken_back: true, opened: true, kept: srv.kept } } }, passKept: async (id: string) => { srv.kept.push(id); return { ok: true, value: {} } },
} }))
vi.mock('../../../lib/evidence/store', async (real) => ({ ...(await real<object>()), evidenceOf: async () => ({ papers: srv.copy ? [{ id: 'hash1' }] : [], proofs: [] }) }))
vi.mock('../../../lib/workspace/projects/store', async (real) => ({ ...(await real<object>()), loadProjects: () => [{ id: 'p', name: 'Casa', deliveries: [] }] }))
const together = await import('../../../lib/workspace/live/together'), box = await import('../../../lib/workspace/pass/outbox'), { startBack, takenBack } = await import('../../../lib/workspace/pass/back'), { noteCame } = await import('../../../lib/workspace/pass/came')
const { default: PassDock } = await import('./PassDock'), { BackRows, CameBack, useBackLines } = await import('./TookBack')

const at = '2026-12-28T08:00:00.000Z', passed = (o: Partial<ApiPassed> = {}): ApiPassed => ({ id: 'pass1', from: 'q', note: '', things: [], at, sent: true, until: at, taken_back: false, over: false, edited: false, to: [{ id: 'b', opened_at: null }], files: [{ h: 'hash1', n: 'albaran.pdf', s: 3 }], ...o })
const notice = (): ApiNotice => ({ id: 'n1', kind: 'passed', from: 'q', project: '', thing: null, title: 'albaran.pdf', body: '', key: 'k', times: 1, at, passed: passed() })
let root: Root, host: HTMLElement
const Bell = (): React.ReactNode => createElement(BackRows, { l: useBackLines(), people: together.togetherNow().people })
const show = (e: React.ReactNode): Promise<void> => act(async () => root.render(e)), beat = (ms = 30): Promise<void> => act(async () => { await new Promise((r) => setTimeout(r, ms)) }), read = (): Promise<void> => act(async () => { await together.readTogether(); await new Promise((r) => setTimeout(r, 20)) }), press = (t: string): Promise<void> => act(async () => { [...document.querySelectorAll('button')].find((b) => b.textContent === t)!.click() })
beforeEach(() => { (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true; host = document.body.appendChild(document.createElement('div')); root = createRoot(host); Object.assign(srv, { waits: [], passed: [], back: [], kept: [], copy: false }) })
afterEach(async () => { vi.useRealTimers(); await act(async () => root.unmount()); host.remove() })

it('whoever passed it can undo it for some seconds, and what the other one kept is said', async () => {
  srv.me = 'q'; await read(); vi.useFakeTimers(); await show(createElement(PassDock))
  const it = { id: 'pass1', to: ['b'], note: '', things: [], files: ['albaran.pdf'] }
  await act(async () => box.takeBackSoon(it)); expect(host.textContent).toMatch(/Taking it back from Berta/); await press('Undo'); await act(async () => { await vi.advanceTimersByTimeAsync(20_000) }); expect(srv.back).toEqual([]); expect(host.textContent).toBe('')
  srv.kept = ['b']; await act(async () => box.takeBackSoon(it)); await act(async () => { await vi.advanceTimersByTimeAsync(box.UNDO_MS + 50) }); expect(srv.back).toEqual(['pass1']); expect(host.textContent).toMatch(/Taken back\. Berta kept a copy, and it stays/)
  // A page closed in those seconds: it is taken back when it is opened again, and not forgotten.
  localStorage.setItem('ifc:workspace-taking:v1', JSON.stringify([{ id: 'pass2', at: Date.now() - 60_000 }])); const off = box.startOutbox(); await act(async () => { await vi.advanceTimersByTimeAsync(50) }); off(); expect(srv.back).toEqual(['pass1', 'pass2']); expect(localStorage.getItem('ifc:workspace-taking:v1')).toBe('[]')
})
it('the other one: the notice is not simply gone, it says who took it back and at what time', async () => {
  srv.me = 'b'; srv.waits = [notice()]; const off = startBack(); await read(); await show(createElement(Bell)); expect(host.textContent).toBe('')
  srv.waits = []; srv.passed = [passed({ taken_back: true, files: [] })]; await read(); await beat()
  expect(host.textContent).toMatch(/Quim took back “albaran\.pdf”\..*\d\d:\d\d/); await read(); expect(takenBack()).toHaveLength(1)
  await press('Understood'); expect(host.textContent).toBe(''); off()
})
it('one that this person took out of the list is not told, and the copy that is kept says it and whoever passed it knows of it', async () => {
  srv.me = 'b'; const other = (id: string): ApiNotice => ({ ...notice(), id: `n-${id}`, passed: passed({ id }) }); srv.waits = [other('a'), other('c')]; const off = startBack(); await read()
  await act(async () => { await together.markDone(['n-a'], true) }); srv.waits = [other('c')]; srv.passed = [passed({ id: 'a', taken_back: true }), passed({ id: 'c', taken_back: true })]; await read(); expect(takenBack().some((x) => x.id === 'a')).toBe(false)
  srv.copy = true; noteCame(['other'], { at, from: 'q', id: 'z' }); srv.waits = [{ ...notice(), id: 't', kind: 'taken', key: 'taken:z', passed: undefined }]; await read(); await beat()
  expect(srv.kept).toEqual(['c']); await show(createElement('div', null, createElement(CameBack, { id: 'hash1' }), createElement(CameBack, { id: 'other' }), createElement(CameBack, { id: 'none' })))
  expect(host.querySelectorAll('[data-testid=came-back]')).toHaveLength(2); expect(host.textContent).toMatch(/Quim took this back on .*This copy stays/); off()
})
