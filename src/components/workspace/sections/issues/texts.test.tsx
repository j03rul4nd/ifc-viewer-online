// What is typed in an issue: closed with the cursor inside, reloaded, or changed meanwhile in another tab, no text goes
// away without a word.
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { newIssue, type Issue } from '../../../../lib/workspace/issues/model'
import { answerOf } from '../projects/report'
import { checkKey, verdict, type Delivery, type Project } from '../../../../lib/workspace/projects/model'

const kept = vi.hoisted(() => ({ issue: null as unknown }))
vi.mock('../round/on', () => ({ useRoundOn: () => true }))
const cover = vi.hoisted(() => ({ is: 'here' as 'here' | 'none' }))
vi.mock('../../../covers/Cover', () => ({ default: (p: { below?: (a: unknown) => unknown; otherwise?: unknown }) => (cover.is === 'here' ? createElement('div', { 'data-testid': 'cover' }, p.below?.({}) as never) : p.otherwise ?? null) }))
vi.mock('../../../../lib/workspace/issues/store', async (real) => ({ ...(await real<object>()), getPictures: async () => ({}), changeIssue: async (_: string, f: (x: unknown) => unknown) => { kept.issue = f(kept.issue); return true } }))
const { default: IssueDialog } = await import('./IssueDialog')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let root: Root | null = null
const now = (): Issue => kept.issue as Issue, wait = (): Promise<void> => act(async () => { await new Promise((r) => setTimeout(r, 30)) })
const draw = async (): Promise<void> => { if (!root) { const box = document.createElement('div'); document.body.append(box); root = createRoot(box) } await act(async () => { root!.render(createElement(IssueDialog, { issue: now(), issues: [now()], projects: [], can3d: false, onView: () => undefined, onClose: () => undefined })) }); await wait(); for (let i = 0; i < 100 && !box(/^Write a comment$/); i++) await wait() }
const shut = async (): Promise<void> => { await act(async () => root?.unmount()); root = null; document.body.innerHTML = ''; await wait() }
const box = (name: RegExp): HTMLInputElement | HTMLTextAreaElement => [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input, textarea')].find((x) => name.test(x.getAttribute('aria-label') ?? x.closest('label')?.textContent ?? ''))!
const type = (el: HTMLInputElement | HTMLTextAreaElement, v: string): Promise<void> => act(async () => { Object.getOwnPropertyDescriptor(el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) })
beforeEach(() => { localStorage.clear(); localStorage.setItem('ifc:workspace-person', 'Marta'); kept.issue = newIssue({ title: 'Wall', description: 'First' }, 1, 'Marta') })
afterEach(shut)

describe('the texts of an issue', () => {
  it('a description closed with the cursor inside is kept', async () => {
    await draw(); await type(box(/^Description$/), 'Second'); await shut(); expect(now().description).toBe('Second')
  })
  it('changed meanwhile in another tab: it asks, and the text of the other is not lost', async () => {
    await draw(); await type(box(/^Description$/), 'Mine'); kept.issue = { ...now(), description: 'Theirs' }; await draw()
    expect(document.querySelector('[data-testid=text-twice]')!.textContent).toContain('Theirs'); await shut(); expect(now().description).toBe('Theirs')
    // What was being written is still there when it opens again.
    await draw(); expect(box(/^Description$/).value).toBe('Mine'); expect(document.querySelector('[data-testid=text-twice]')).toBeTruthy()
  })
  it('the other tab saves its text and takes away only its own draft', async () => {
    const { keepDraft } = await import('../../../../lib/workspace/keep/draft')
    await draw(); await type(box(/^Description$/), 'Mine'); keepDraft(`text:i-${now().guid}`, null); kept.issue = { ...now(), description: 'Theirs' }; await draw(); await shut(); expect(now().description).toBe('Theirs')
    await draw(); expect(box(/^Description$/).value).toBe('Mine'); expect(document.querySelector('[data-testid=text-twice]')).toBeTruthy()
  })
  it('two windows that save in the same instant: the second text is not written over the first, and the title that goes away is in the history', async () => {
    await draw(); await type(box(/^Description$/), 'Mine'); kept.issue = { ...now(), description: 'Theirs' }; await act(async () => { box(/^Description$/).focus(); box(/^Description$/).blur() }); await wait(); expect(now().description).toBe('Theirs')
    await draw(); expect(document.querySelector('[data-testid=text-twice]')!.textContent).toContain('Theirs'); expect(box(/^Description$/).value).toBe('Mine')
    await type(box(/^Title$/), 'Wall of mine'); kept.issue = { ...now(), title: 'Wall of the kitchen' }; await act(async () => { box(/^Title$/).focus(); box(/^Title$/).blur() }); await wait()
    expect(now().title).toBe('Wall of mine'); expect(now().events.some((e) => e.what === 'title' && e.was === 'Wall of the kitchen')).toBe(true)
  })
  it('what was half written in the page of before is still there', async () => {
    const { keepDraft } = await import('../../../../lib/workspace/keep/draft'); keepDraft(`text:issue:${now().guid}`, { text: 'Half of before', base: 'First' }); keepDraft(`note:${now().guid}`, 'And a comment')
    // Written and never left, it is kept as it opens.
    await draw(); await wait(); expect(now().description).toBe('Half of before'); expect(box(/^Write a comment$/).value).toBe('And a comment')
  })
  it('a title that another tab changed is not put back by closing', async () => {
    await draw(); kept.issue = { ...now(), title: 'Wall of the kitchen' }; await draw(); await act(async () => { [...document.querySelectorAll('button')].filter((b) => /Close/.test(b.textContent ?? '')).pop()!.click() }); await wait()
    expect(now().title).toBe('Wall of the kitchen')
  })
  it('a comment half written comes back, and goes when it is said', async () => {
    await draw(); await type(box(/^Write a comment$/), 'Ask the site'); await shut(); await draw(); expect(box(/^Write a comment$/).value).toBe('Ask the site')
    await act(async () => { box(/^Write a comment$/).closest('form')!.requestSubmit() }); await wait(); expect(now().comments.map((c) => c.text)).toEqual(['Ask the site']); await shut(); await draw(); expect(box(/^Write a comment$/).value).toBe('')
  })
})

describe('the picture of an issue that comes from a crossing', () => {
  const home = { id: 'p', name: 'Home', deliveries: [], check: { kind: 'none' } } as unknown as Project
  const open = async (more: object): Promise<void> => {
    kept.issue = { ...newIssue({ title: 'Column', projectId: 'p' }, 1, 'Marta')!, elements: [{ g: 'a' }, { g: 'b' }], viewpoints: [{ guid: 'v1' }], ...more }
    const at = document.createElement('div'); document.body.append(at); root = createRoot(at); await act(async () => { root!.render(createElement(IssueDialog, { issue: now(), issues: [now()], projects: [home], can3d: true, onView: () => undefined, onClose: () => undefined } as never)) }); await wait()
  }
  it('is the drawn one, and the view through the walls waits in a fold; when it cannot be drawn, that view is seen', async () => {
    await open({ clash: { pairs: ['a|b'] } }); expect(document.querySelectorAll('[data-testid=cover]')).toHaveLength(1); expect(document.querySelector('[data-testid=issue-views]')).toBeTruthy()
    await shut(); cover.is = 'none'; await open({ clash: { pairs: ['a|b'] } }); expect(document.querySelector('[data-testid=issue-views]')).toBeNull(); expect(document.querySelectorAll('section[aria-label="Saved views"]')).toHaveLength(1); cover.is = 'here'
  })
  it('a view that a person kept in any other issue is where it was', async () => {
    await open({}); expect(document.querySelector('[data-testid=cover]')).toBeNull(); expect(document.querySelectorAll('section[aria-label="Saved views"]')).toHaveLength(1)
  })
})

describe('rules that found nothing to look at', () => {
  const p = { check: { kind: 'ids', name: 'Lifts', xml: '' }, minScore: null } as unknown as Project, d = (passed: number, failed: number, total: number) => ({ checkKey: checkKey(p.check), score: 90, ids: { passed, failed, total } }) as unknown as Delivery
  it('are never told to be met', () => {
    expect([verdict(p, d(0, 0, 1)), verdict(p, d(1, 0, 2)), verdict(p, d(0, 1, 2))]).toEqual(['unset', 'meets', 'below'])
    const j = ((t: string, v?: Record<string, unknown>) => t.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(v?.[k]))) as never
    expect(answerOf(p, d(0, 0, 1), j, 'en')).toMatchObject({ bad: false, blind: true })
  })
})
