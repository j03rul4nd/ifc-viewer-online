// @vitest-environment jsdom
// The page for the client, on the screen: what goes in the paper is only what its
// sender ticked, and what is left out is said to them and not to the client.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { beforeEach, expect, it, vi } from 'vitest'
import type { Issue } from '../../../../../lib/workspace/issues/model'
import type { Project } from '../../../../../lib/workspace/projects/model'

const day = 86_400_000, ago = (n: number): string => new Date(Date.now() - n * day).toISOString()
const issue = (guid: string, title: string, status: string, at: string): Issue => ({ guid, title, status, projectId: 'p', createdAt: at, updatedAt: at, events: [{ at, by: 'Ana', what: 'created' }, { at, by: 'Ana', what: 'status', to: status }] }) as unknown as Issue
const issues = [issue('a', 'The duct crosses the column', 'resolved', ago(1)), issue('b', 'The door is too narrow', 'closed', ago(2)), issue('c', 'Still going on', 'open', ago(1)), issue('d', 'Long ago', 'closed', ago(60))]
const none: never[] = [], empty = new Map()
vi.mock('../../../../../lib/workspace/issues/store', async (o) => ({ ...(await o<object>()), useIssues: () => issues, issuesBlocked: () => false }))
vi.mock('../../../../../lib/workspace/decide/log', async (o) => ({ ...(await o<object>()), useDecisions: () => none }))
vi.mock('../../all-work/data', () => ({ useAll: () => ({ entries: none, extras: { goal: empty }, today: new Date().toISOString().slice(0, 10), name: (x: string) => x }) }))
vi.mock('./ProjectMinutes', () => ({ readNow: async () => ({ now: new Map() }) }))
vi.mock('./ClientPhotos', () => ({ default: () => null, useSitePhotos: () => ({ list: [], ready: [], making: false }) }))
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const project = { id: 'p', name: 'Corner house', client: '', deliveries: [], lines: [{ id: '~oB', end: { what: 'chosen', at: ago(3), by: 'Ana', why: 'more light' } }, { id: '~oC', end: { what: 'chosen', at: ago(2), by: 'Ana', why: 'it costs 400 € less' } }], disciplines: [], check: { kind: 'profile', id: 'quality' } } as unknown as Project
const paper = (): string => new DOMParser().parseFromString(document.querySelector('iframe')!.getAttribute('srcdoc')!, 'text/html').body.textContent!
const tick = (text: string): HTMLInputElement => [...document.querySelectorAll('label')].find((l) => l.textContent!.includes(text))!.querySelector('input')!
const type = (el: HTMLInputElement, v: string): void => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
beforeEach(async () => {
  localStorage.clear(); document.body.innerHTML = '<div id="r"></div>'
  const { default: OnePage } = await import('./OnePage')
  await act(async () => { createRoot(document.getElementById('r')!).render(<OnePage project={project} />) })
})

it('offers what the review solved and what was closed, and tells only what is ticked', async () => {
  const side = document.body.textContent!
  expect(side).toContain('The duct crosses the column'); expect(side).toContain('The door is too narrow')
  expect(side).not.toContain('Still going on'); expect(side).not.toContain('Long ago')
  expect(paper()).not.toMatch(/duct|door/)
  await act(async () => { tick('The duct crosses').click() })
  expect(paper()).toContain('The duct crosses the column'); expect(paper()).not.toContain('narrow')
  await act(async () => { tick('The duct crosses').click() })
  expect(paper()).not.toContain('duct')
})
it('what comes next is written with its day, seen beside with it, and taken off', async () => {
  await act(async () => { type(document.querySelector('input[aria-label="What comes next"]')!, 'The windows go in') })
  await act(async () => { type(document.querySelector('input[type=date]')!, '2027-01-15') })
  await act(async () => { document.querySelector<HTMLInputElement>('input[type=date]')!.form!.requestSubmit() })
  expect(paper()).toMatch(/15[^:]*2027: The windows go in|January 15, 2027: The windows go in/)
  const line = [...document.querySelectorAll('li')].find((x) => x.textContent!.includes('The windows go in'))!
  expect(line.textContent).toContain('2027')
  await act(async () => { line.querySelector('button')!.click() })
  expect(paper()).not.toContain('windows')
})

it('what was chosen between options is offered as a sentence, goes only when it is ticked, and never with an amount in its reason', async () => {
  const side = [...document.querySelectorAll('label')].map((l) => l.textContent!).filter((t) => t.includes('was chosen on')); expect(side).toHaveLength(2)
  expect(side[0]).toMatch(/Option C/); expect(side[0]).not.toContain('400'); expect(side[1]).toContain('Why: “more light”'); expect(paper()).not.toContain('was chosen on')
  await act(async () => { tick('more light').click() }); expect(paper()).toMatch(/What has been decided.*Option B.*was chosen on.*more light/s); expect(paper()).not.toContain('Option C')
})
