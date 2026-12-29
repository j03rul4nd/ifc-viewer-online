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
vi.mock('../../../covers/Cover', () => ({ default: () => null }))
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
    await draw(); await type(box(/^Description$/), 'Mine'); keepDraft(`text:${now().guid}`, null); kept.issue = { ...now(), description: 'Theirs' }; await draw(); await shut(); expect(now().description).toBe('Theirs')
    await draw(); expect(box(/^Description$/).value).toBe('Mine'); expect(document.querySelector('[data-testid=text-twice]')).toBeTruthy()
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

describe('rules that found nothing to look at', () => {
  const p = { check: { kind: 'ids', name: 'Lifts', xml: '' }, minScore: null } as unknown as Project, d = (passed: number, failed: number, total: number) => ({ checkKey: checkKey(p.check), score: 90, ids: { passed, failed, total } }) as unknown as Delivery
  it('are never told to be met', () => {
    expect([verdict(p, d(0, 0, 1)), verdict(p, d(1, 0, 2)), verdict(p, d(0, 1, 2))]).toEqual(['unset', 'meets', 'below'])
    const j = ((t: string, v?: Record<string, unknown>) => t.replace(/\{\{(\w+)\}\}/g, (_, k: string) => String(v?.[k]))) as never
    expect(answerOf(p, d(0, 0, 1), j, 'en')).toMatchObject({ bad: false, blind: true })
  })
})
