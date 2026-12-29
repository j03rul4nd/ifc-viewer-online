// Sharing in sight: offered with the first building, asked for by who has none.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Project } from '../../../../lib/workspace/projects/model'

const s = vi.hoisted(() => ({ list: [] as object[] | null, mine: {} as Record<string, object>, own: [] as object[], people: [{ id: 'u1', name: 'Marta' }, { id: 'u2', name: 'Pablo' }], shared: [] as unknown[] }))
vi.mock('../../../../hooks/usePaidQuery', async (o) => ({ ...(await o<object>()), usePaidLive: () => true }))
vi.mock('../../../../lib/workspace/share/live', async (o) => ({ ...(await o<object>()), useSharing: () => ({ list: s.list, mine: s.mine, how: {}, company: 'org_abcdefgh1' }), shareNow: async (...a: unknown[]) => { s.shared.push(a); return 'fine' } }))
vi.mock('../../../../lib/workspace/live/together', async (o) => ({ ...(await o<object>()), useTogether: () => ({ people: s.people, me: 'u1', who: [], on: true }), togetherNow: () => ({ company: 'org_abcdefgh1', me: 'u1' }) }))
vi.mock('../../../../lib/workspace/projects/store', async (o) => ({ ...(await o<object>()), useProjects: () => s.own }))
const { default: ShareFirst } = await import('./ShareFirst'), { AskedToShare, AskToShare, askLink } = await import('./AskToShare')
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const house = (more: object = {}): Project => ({ id: 'p_1', name: 'House', created: '2026-01-02T10:00:00.000Z', deliveries: [{ id: 'd1' }], ...more }) as unknown as Project
let box: HTMLElement, root: Root
const show = async (x: React.ReactNode): Promise<void> => { await act(async () => root.render(x)) }, press = async (t: string): Promise<void> => { const b = [...document.querySelectorAll('button')].find((x) => x.textContent === t); expect(b, t).toBeTruthy(); await act(async () => { b!.click() }) }
beforeEach(() => { localStorage.clear(); history.replaceState(null, '', '/workspace/projects'); Object.assign(s, { list: [], mine: {}, own: [], people: [{ id: 'u1', name: 'Marta' }, { id: 'u2', name: 'Pablo' }], shared: [] }); box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(async () => { await act(async () => root.unmount()); box.remove() })

it('the first building is offered to the company, however old, and shared from there', async () => {
  await show(<ShareFirst project={house()} />); expect(box.textContent).toContain('Only you have this building.')
  await press('Share with your company'); await press('Share them too'); expect(s.shared).toEqual([['p_1', true]])
})
it('not to somebody alone, not with nothing in it, not the example, and not while the list is not known', async () => {
  await show(<ShareFirst project={house({ deliveries: [] })} />); expect(box.textContent).toBe(''); await show(<ShareFirst project={house({ example: true })} />); expect(box.textContent).toBe('')
  s.list = null; await show(<ShareFirst key="b" project={house()} />); expect(box.textContent).toBe(''); s.list = []; s.people = [{ id: 'u1', name: 'Marta' }]; await show(<ShareFirst key="c" project={house()} />); expect(box.textContent).toBe('')
})
it('when the company shares others, only one just made; and "Not now" is kept', async () => {
  s.list = [{ id: 'p_9' }]; await show(<ShareFirst project={house()} />); expect(box.textContent).toBe('')
  await show(<ShareFirst key="n" project={house({ created: new Date().toISOString() })} />); await press('Not now'); expect(box.textContent).toBe('')
  await show(<ShareFirst key="m" project={house({ created: new Date().toISOString() })} />); expect(box.textContent).toBe('')
})
it('an empty page says whom to ask, with a link that carries the company and no name', async () => {
  const copied: string[] = []; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t: string) => { copied.push(t) } } })
  await show(<AskToShare />); await press('Copy a message to ask for it'); expect(copied[0]).toContain(askLink('org_abcdefgh1')); const u = new URL(askLink('org_abcdefgh1')); expect([u.pathname, u.searchParams.get('share'), u.searchParams.get('c')]).toEqual(['/workspace/projects', '1', 'org_abcdefgh1'])
  s.own = [house()]; await show(<AskToShare key="x" />); expect(box.textContent).toBe('')
})
it('whoever opens it chooses which one; of another company it is said', async () => {
  history.replaceState(null, '', '/workspace/projects?share=1&c=org_abcdefgh1'); s.own = [house(), house({ id: 'p_2', name: 'Tower' }), house({ id: 'p_3', name: 'Shared', })]; s.mine = { p_3: {} }
  await show(<AskedToShare />); expect([...box.querySelectorAll('li')].map((x) => x.querySelector('button')!.textContent)).toEqual(['House', 'Tower'])
  await act(async () => { box.querySelector<HTMLButtonElement>('[aria-label="Share: Tower"]')!.click() }); await press('Keep them only on my computer'); expect(s.shared).toEqual([['p_2', false]])
  history.replaceState(null, '', '/workspace/projects?share=1&c=org_zzzzzzzz9'); await show(<AskedToShare key="o" />); expect(box.textContent).toContain('another company'); expect(box.querySelectorAll('li')).toHaveLength(0)
})
