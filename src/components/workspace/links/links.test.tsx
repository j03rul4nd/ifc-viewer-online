// What a person sees when copying a link and when opening one (docs/LINKS.md).
import { act, createElement, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Issue } from '../../../lib/workspace/issues/model'
import { linkTo } from '../../../lib/workspace/links/link'
import type { Sharing } from '../../../lib/workspace/share/live'
import { createProject, newId } from '../../../lib/workspace/projects/model'
import { changeProjects, loadProjects } from '../../../lib/workspace/projects/store'
import { clearDbs, installBrowser } from '../../../lib/workspace/round/test-kit'
import { createWork } from '../../../lib/workspace/work/model'
import { saveWork } from '../../../lib/workspace/work/store'
import { useCloudAccountStore } from '../../../stores/cloudAccountStore'
import { setSingleKeys } from '../../../lib/workspace/single-keys'

const EMPTY: Sharing = { company: '', list: null, mine: {}, how: {} }
const on = vi.hoisted(() => ({ live: false, sharing: null as unknown, issues: [] as unknown[], bring: null as null | ((id: string) => Promise<string>), shared: [] as string[], subs: new Set<() => void>() }))
vi.mock('../sections/round/on', () => ({ useRoundOn: () => true }))
vi.mock('../../../hooks/usePaidQuery', () => ({ usePaidLive: () => on.live }))
vi.mock('../../../lib/workspace/share/live', async () => { const { useSyncExternalStore } = await import('react'); return { useSharing: () => useSyncExternalStore((f) => { on.subs.add(f); return () => on.subs.delete(f) }, () => on.sharing), againNow: () => undefined, shareNow: async (id: string) => { on.shared.push(id); return 'fine' }, stopNow: async () => 'fine', bringNow: (id: string) => on.bring!(id) } })
vi.mock('../../../lib/workspace/issues/store', async (real) => ({ ...(await real<object>()), useIssues: () => on.issues }))
const { default: CopyLink } = await import('./CopyLink'), { default: LinkDoor } = await import('./LinkDoor')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const ORG = 'org_2abcDEF345ghi', G = '3f2a9c10-7b1e-4c55-9d1e-0a1b2c3d4e5f', NAME = 'Hospital <Norte>'
let root: Root | null = null, P = '', written: Array<Record<string, string>> = []
const show = async (e: ReactElement): Promise<void> => { const box = document.createElement('div'); document.body.append(box); root = createRoot(box); await act(async () => { root!.render(e) }) }
const page = (): string => document.body.textContent ?? ''
const until = async (f: () => boolean): Promise<void> => { for (let n = 0; n < 200 && !f(); n++) await act(async () => { await new Promise((r) => setTimeout(r, 10)) }); expect(f(), page()).toBe(true) }
const button = (name: RegExp): HTMLElement | undefined => [...document.querySelectorAll<HTMLElement>('button, a')].find((b) => name.test(b.getAttribute('aria-label') ?? b.textContent ?? ''))
const press = async (name: RegExp): Promise<void> => { await until(() => !!button(name)); await act(async () => { button(name)!.click() }) }
const sharing = (s: Partial<Sharing>): void => { on.sharing = { ...EMPTY, ...s }; on.subs.forEach((f) => f()) }
const joined = (now = 'fine'): void => sharing({ company: ORG, list: [{ id: P, updated_by: 'Marta', by_me: false }] as never, mine: { [P]: {} as never }, how: { [P]: { now: now as 'fine', pct: 100 } } })
const session = (status: 'disabled' | 'loading' | 'anonymous' | 'signed-in'): void => useCloudAccountStore.setState({ status })
class Item { constructor(public parts: Record<string, Blob>) {} }
const board = (write: boolean, text: boolean): void => {
  vi.stubGlobal('ClipboardItem', write ? Item : undefined)
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { ...(write ? { write: async ([i]: Item[]) => { written.push(Object.fromEntries(await Promise.all(Object.entries(i.parts).map(async ([k, b]) => [k, await b.text()])))) } } : {}), writeText: async (t: string) => { if (!text) throw new Error('no'); written.push({ 'text/plain': t }) } } })
}
const agent = (s: string): void => { Object.defineProperty(navigator, 'userAgent', { configurable: true, value: s }) }
beforeEach(async () => {
  await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs(); localStorage.clear(); written = []; on.live = false; on.issues = []; on.shared = []; on.sharing = EMPTY; session('disabled'); board(true, true); agent('Mozilla/5.0 (X11; Linux x86_64) Chrome/140.0 Safari/537.36')
  const [all, p] = createProject([], { name: NAME, check: { kind: 'profile', id: 'quality' } }); P = p!.id; changeProjects(() => all); history.replaceState(null, '', '/workspace/projects')
})
afterEach(() => { act(() => root?.unmount()); root = null; document.body.innerHTML = ''; vi.unstubAllGlobals() })
const issue = (): ReactElement => createElement(CopyLink, { of: { kind: 'issue', project: P, id: G }, name: 'The door does not fit', facts: ['Doing', '3 Jun'] })

describe('copying', () => {
  it('C1, C2: rich and plain, with its kind, its project and its state; and none of it in the address', async () => {
    on.live = true; joined(); await show(issue()); await press(/Copy the link/); await until(() => /Link copied/.test(page()))
    const [w] = written, a = new DOMParser().parseFromString(w['text/html'], 'text/html'), href = a.querySelector('a')!.getAttribute('href')!
    expect(a.body.textContent).toBe(`The door does not fit · Problem · ${NAME} · Doing · 3 Jun`); expect(w['text/plain']).toBe(`The door does not fit\n${href}`)
    expect(href).toBe(`${location.origin}${linkTo({ kind: 'issue', project: P, id: G }, ORG)}`); expect(decodeURIComponent(href)).not.toMatch(/door|Hospital|Norte/)
  })
  it('C5: in this browser alone it says that only you can open it, and offers nothing for others', async () => {
    await show(issue()); await press(/Copy the link/); await until(() => /Only you can open it: your projects are in this browser/.test(page()))
    expect(button(/Teams/)).toBeUndefined(); expect(button(/Share/)).toBeUndefined(); expect(written[0]['text/plain']).not.toContain('org_')
  })
  it('C5, L5: not shared yet, one press shares it; and it is said again who can open it', async () => {
    on.live = true; sharing({ company: ORG, list: [] }); await show(issue()); await press(/Copy the link/); await until(() => /Only you can open it until you share/.test(page())); expect(button(/Teams/)).toBeUndefined(); expect(written[0]['text/plain']).not.toContain('org_')
    await press(/Share the project/); await press(/Keep them only on my computer/); expect(on.shared).toEqual([P]); await act(async () => joined()); await until(() => /Only people of your company/.test(page()))
  })
  it('C5: what has not gone up is said, and so is what is not known', async () => {
    on.live = true; joined('no-net'); await show(issue()); await press(/Copy the link/); await until(() => /has not reached your company/.test(page())); expect(button(/Teams/)).toBeUndefined()
    await act(async () => sharing({ company: ORG })); await until(() => /could not check/.test(page()))
  })
  it('C6: Teams, only with the link', async () => {
    on.live = true; joined(); await show(issue()); await press(/Copy the link/); await until(() => !!button(/Teams/)); const u = new URL((button(/Teams/) as HTMLAnchorElement).href)
    expect([...u.searchParams.keys()]).toEqual(['href', 'preview']); expect(u.searchParams.get('href')).toBe(written[0]['text/plain'].split('\n')[1]); expect(button(/Teams/)!.getAttribute('rel')).toContain('noreferrer')
  })
  it('C6: and not in a browser where Microsoft says that it does not work', async () => { agent('Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Firefox/140.0'); on.live = true; joined(); await show(issue()); await press(/Copy the link/); await until(() => /Link copied/.test(page())); expect(button(/Teams/)).toBeUndefined() })
  it('C4: without ClipboardItem it is copied plain, and if nothing works the address is there to copy', async () => {
    board(false, true); await show(issue()); await press(/Copy the link/); await until(() => /Link copied/.test(page())); expect(written[0]['text/plain']).toContain('/workspace/go/i/')
    board(false, false); await press(/Copy the link/); await until(() => /does not let us copy/.test(page())); expect(page()).not.toMatch(/Link copied/); expect(document.querySelector<HTMLInputElement>('[data-testid=link-said] input')!.value).toContain('/workspace/go/i/')
  })
  it('C7: with y, the one that is over the others; not while writing, nor with Ctrl, nor with the keys off, nor under a window', async () => {
    const key = async (at: Element, o: object = {}): Promise<number> => { const n = written.length; await act(async () => { at.dispatchEvent(new KeyboardEvent('keydown', { key: 'y', bubbles: true, cancelable: true, ...o })); await new Promise((r) => setTimeout(r, 20)) }); return written.length - n }
    await show(createElement('div', null, createElement(CopyLink, { of: { kind: 'project', project: P }, name: NAME }), createElement(CopyLink, { row: true, of: { kind: 'plan', project: P, id: G }, name: 'Row' }), createElement('input', null), issue()))
    expect(await key(document.body)).toBe(1); expect(written[0]['text/plain']).toContain('/go/i/')
    expect(await key(document.querySelector('input')!)).toBe(0); expect(await key(document.body, { ctrlKey: true })).toBe(0); setSingleKeys(false); expect(await key(document.body)).toBe(0); setSingleKeys(true)
    const w = document.createElement('div'); w.setAttribute('aria-modal', 'true'); document.body.append(w); expect(await key(document.body)).toBe(0); w.remove(); expect(await key(document.body)).toBe(1)
  })
  it('L2: what has no address without a name has no button', async () => { await show(createElement(CopyLink, { of: { kind: 'project', project: 'torre-norte' }, name: 'x' })); expect(document.querySelector('button')).toBeNull() })
})

describe('opening', () => {
  const says = (): string | null => document.querySelector('[data-testid=link-door]')?.getAttribute('data-says') ?? null
  const come = async (url: string): Promise<void> => { history.replaceState(null, '', url); await show(createElement(LinkDoor)) }
  const theIssue = { guid: G, n: 41, title: 'The door does not fit', projectId: '' } as unknown as Issue
  it('D7, D8: here it opens at once, by its name and not by the number of here, and the way back is not the door', async () => {
    on.issues = [{ ...theIssue, projectId: P }]; const n = history.length; await come(linkTo({ kind: 'issue', project: P, id: G })!); await until(() => location.pathname === `/workspace/issues/${G}`); expect(history.length).toBe(n)
  })
  it('D7: a task', async () => { const [w] = createWork([], { title: 'Doors', author: 'm1', projectId: P }, '2026-06-01T10:00:00.001Z'); saveWork(w); await come(linkTo({ kind: 'task', project: P, id: 't-2026-06-01T10:00:00.001Z' })!); await until(() => location.pathname === '/workspace/work'); expect(new URLSearchParams(location.search).get('open')).toBe('t-2026-06-01T10:00:00.001Z') })
  it('D1: without a session, to sign in and back to the same address', async () => {
    session('anonymous'); const url = linkTo({ kind: 'issue', project: P, id: G }, ORG, { round: '1' })!; on.issues = [{ ...theIssue, projectId: P }]; await come(url); await until(() => says() === 'sign-in'); expect(location.pathname + location.search).toBe(url)
    expect(page()).not.toMatch(/Hospital|door does not fit|Problem/)
  })
  it('D2: of another company, it says nothing of what it is, though it is in this browser', async () => {
    session('signed-in'); on.live = true; joined(); on.issues = [{ ...theIssue, projectId: P }]; await come(linkTo({ kind: 'issue', project: P, id: G }, 'org_9zzzYYY888xxx')!); await until(() => says() === 'closed')
    expect(document.body.innerHTML).not.toMatch(/Hospital|Norte|door does not fit|Problem|Issue|Marta|p_/); expect(location.pathname).toContain('/go/')
  })
  it('D3: until the company is known it waits, without a word of what it is', async () => { session('signed-in'); on.live = true; await come(linkTo({ kind: 'photo', project: P, id: G }, ORG)!); expect(says()).toBe('wait'); expect(page()).not.toMatch(/Photo|Hospital/); expect(location.pathname).toContain('/go/') })
  it('D4: shared and not here: one press brings it and it opens there', async () => {
    const all = loadProjects(); changeProjects(() => []); session('signed-in'); on.live = true; sharing({ company: ORG, list: [{ id: P, updated_by: 'Marta', by_me: false }] as never })
    on.bring = async () => { changeProjects(() => all); on.issues = [{ ...theIssue, projectId: P }]; joined(); return 'fine' }
    await come(linkTo({ kind: 'issue', project: P, id: G }, ORG)!); await until(() => says() === 'bring'); await press(/Bring it and open/); await until(() => location.pathname === `/workspace/issues/${G}`)
  })
  it('D4: and if it could not be brought, it is said and can be tried again', async () => {
    changeProjects(() => []); session('signed-in'); on.live = true; sharing({ company: ORG, list: [{ id: P, updated_by: null, by_me: false }] as never }); on.bring = async () => 'no-net'
    await come(linkTo({ kind: 'project', project: P }, ORG)!); await press(/Bring it and open/); await until(() => /could not be reached/.test(page())); expect(says()).toBe('bring')
  })
  it('D5: not shared: where it is and who can share it, never that it does not exist', async () => {
    const other = newId('p'); await come(linkTo({ kind: 'project', project: other })!); await until(() => says() === 'away'); expect(page()).toMatch(/not in this browser/); expect(page()).toMatch(/person who sent you the link/); expect(page()).not.toMatch(/exist/)
  })
  it('D5: in a company, who can and how', async () => { session('signed-in'); on.live = true; sharing({ company: ORG, list: [] }); await come(linkTo({ kind: 'project', project: newId('p') }, ORG)!); await until(() => says() === 'away'); expect(page()).toMatch(/Whoever sent you the link can: in the project, More/) })
  it('D6: the project is here and that is not: both reasons, who touched it, and another look', async () => {
    session('signed-in'); on.live = true; joined(); await come(linkTo({ kind: 'issue', project: P, id: G }, ORG)!); await until(() => says() === 'missing'); expect(page()).toMatch(/deleted, or not have arrived/); expect(page()).toMatch(/Marta/); expect(button(/Look again/)).toBeTruthy()
  })
  it('broken, it says so', async () => { await come('/workspace/go/i/xx'); await until(() => says() === 'broken') })
})
