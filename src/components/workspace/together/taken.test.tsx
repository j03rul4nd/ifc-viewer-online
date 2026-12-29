// @vitest-environment jsdom
// The notice of something that went away while it was open, or being written, here.
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ApiNotice } from '../../../lib/cloud/together-api'
import type { Taken } from '../../../lib/workspace/share/taken'

const on = vi.hoisted(() => ({ l: [] as unknown[], left: [] as unknown[], opened: [] as unknown[], away: [] as Array<{ id: string; name: string }>, waits: [] as unknown[], asked: [] as string[], here: [{ id: 'q', name: 'Casa de los huecos', deliveries: [] }] }))
vi.mock('../../../lib/workspace/share/taken', async (real) => ({ ...(await real<object>()), useTaken: () => on.l, leaveTaken: (x: unknown) => { on.left.push(x) } }))
vi.mock('./usePassed', () => ({ openThing: (t: unknown) => { on.opened.push(t); return true } }))
vi.mock('../../../lib/workspace/projects/store', async (real) => ({ ...(await real<object>()), loadProjects: () => on.here, useProjects: () => on.here }))
vi.mock('../../../lib/workspace/live/together', async (real) => { const r = await real<{ togetherNow: () => object }>(); return { ...r, useTogether: () => ({ ...r.togetherNow(), waits: on.waits }) } })
vi.mock('../../../lib/workspace/share/live', async (real) => { const r = await real<{ sharingNow: () => object }>(); return { ...r, useSharing: () => ({ ...r.sharingNow(), list: on.away }), bringNow: async (id: string) => { on.asked.push(id); return 'fine' } } })
vi.mock('../../../hooks/usePaidQuery', async (real) => ({ ...(await real<object>()), usePaidLive: () => true }))
const { default: TakenAway } = await import('./TakenAway'), { ToBring, toBring } = await import('./NotHere'), { notOut } = await import('./Away')
let box: HTMLElement, root: Root
const show = (e: React.ReactElement): Promise<void> => act(async () => root.render(e)), buttons = (): string[] => [...box.querySelectorAll('button')].map((b) => b.getAttribute('aria-label') ?? b.textContent ?? ''), press = (t: string): Promise<void> => act(async () => { [...box.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === t)!.click() })
beforeEach(() => { (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true; box = document.body.appendChild(document.createElement('div')); root = createRoot(box); Object.assign(on, { l: [], left: [], opened: [], away: [], waits: [], asked: [] }) })
afterEach(async () => { await act(async () => root.unmount()); box.remove() })

it('moved to another project of the company: who, to which, and only "Open"', async () => {
  const x: Taken = { key: 't-1', title: 'Doors', by: 'Dolors Pi', project: 'q', to: 'q', text: 'half a sentence' }; on.l = [x]; await show(createElement(TakenAway))
  expect(box.textContent).toContain('Dolors moved “Doors” to Casa de los huecos.'); expect(box.textContent).toContain('What you were writing is in it.'); expect(box.textContent).not.toMatch(/took|deleted/); expect(buttons()).toEqual(['Close', 'Open'])
  await press('Open'); expect(on.opened).toEqual([{ kind: 'task', project: 'q', id: 't-1' }]); expect(on.left).toEqual([x])
})
it('moved while it is open here: it is only told, and it goes away by itself', async () => {
  vi.useFakeTimers(); const { isOpenHere } = await import('../../../lib/workspace/keep/place'); isOpenHere('t-1')
  const x: Taken = { key: 't-1', title: 'Doors', by: 'Dolors Pi', project: 'q', to: 'q', text: 'half a sentence' }; on.l = [x]; await show(createElement(TakenAway))
  expect(buttons()).toEqual(['Close']); expect(box.textContent).not.toContain('What you were writing'); await act(async () => { vi.advanceTimersByTime(9000) }); expect(on.left).toEqual([x])
  isOpenHere(''); vi.useRealTimers()
})
it('deleted while it was being written: the words can be copied', async () => {
  let copied = ''; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => { copied = t } } })
  on.l = [{ key: 't-1', title: 'Doors', by: 'Dolors Pi', project: 'q', text: 'half a sentence', gone: { id: 't-1-1', at: '', by: 'Dolors Pi', title: 'Doors', projectId: 'q', project: '' } }]; await show(createElement(TakenAway))
  expect(buttons()).toEqual(['Bring it back', 'Leave it deleted', 'Copy what you wrote']); await press('Copy what you wrote'); expect(copied).toBe('half a sentence'); expect(box.textContent).toContain('Copied')
})
it('beside "Mine": what somebody gave in a project that is not here, each thing once, and it comes with a press', async () => {
  const n = (kind: string, project: string, id: string): ApiNotice => ({ id: `${kind}${project}${id}${on.waits.length}`, kind, project, thing: { kind: 'task', project, id }, from: 'd', title: '', body: '', key: '', times: 1, at: '' }) as ApiNotice
  on.waits = [n('given', 'p', '1'), n('given', 'p', '1'), n('given', 'p', '2'), n('named', 'p', '3'), n('given', 'q', '4')]; on.away = [{ id: 'p', name: 'Casa del muro' }, { id: 'q', name: 'Casa de los huecos' }]
  expect(toBring(on.waits as ApiNotice[], new Set(['p']))).toEqual({ n: 2, projects: ['p'] })
  await show(createElement(ToBring)); expect(buttons()).toEqual(['2 to bring']); await press('2 to bring'); expect(on.asked).toEqual(['p'])
  on.away = []; await show(createElement(ToBring, { key: 'b' })); expect(box.textContent).toBe('')
})
it('the mark of what has not gone out is also on what was noted by somebody who may not change it any more', () => {
  expect([...notOut([{ thing: 't|1', title: '' }], { p: { held: [{ thing: 'i|2', title: 'Crack' }] }, q: {} } as never)]).toEqual(['t|1', 'i|2'])
})
