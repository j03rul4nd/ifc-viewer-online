// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Issue } from '../../../../../lib/workspace/issues/model'
import type { Project } from '../../../../../lib/workspace/projects/model'

const kept: { issues: Issue[] | null } = { issues: null }
vi.mock('../../../../../lib/workspace/issues/store', async (real) => ({ ...(await real<object>()), useIssues: () => kept.issues }))
import HowItGoes from './HowItGoes'

const ago = (days: number): string => new Date(Date.now() - days * 86_400_000).toISOString()
const project = (n: number): Project => ({ id: 'p', name: 'House', discipline: 'A', deliveries: Array.from({ length: n }, (_, k) => ({ id: `d${k + 1}`, label: `v${k + 1}`, fileName: `house-${k + 1}.ifc`, at: ago(100 - k * 10) })) }) as unknown as Project
const issue = (n: number, from: number, closed?: number): Issue => ({ guid: `${n}`, n, title: `Door ${n}`, projectId: 'p', created: ago(from), status: closed === undefined ? 'open' : 'closed', elements: [], viewpoints: [], comments: [], origin: { deliveryId: 'd1', label: 'v1', rule: 'r', checkKey: 'k' },
  events: [{ at: ago(from), by: 'Ana', what: 'created' }, ...(closed === undefined ? [] : [{ at: ago(closed), by: 'Ana', what: 'status', to: 'closed' }])] }) as unknown as Issue

let root: Root, box: HTMLElement
const show = (n: number): string => { act(() => root.render(createElement(HowItGoes, { project: project(n) }))); return box.textContent! }
const byId = (id: string): HTMLElement | null => box.querySelector(`[data-testid=${id}]`)
const unfold = (): void => act(() => { const d = box.querySelector('details')!; d.open = true; d.dispatchEvent(new Event('toggle')) })
beforeEach(() => { (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true; kept.issues = []; box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(() => { act(() => root.unmount()); box.remove() })
describe('how it goes, on screen', () => {
  it('nothing while the issues are not read, and one sentence when there are none', () => {
    kept.issues = null; expect(show(1)).toBe(''); kept.issues = []; expect(show(2)).toContain('There are no issues yet')
  })
  it('what is open and finished, how many are missing to say how long, and the one that is still', () => {
    kept.issues = [issue(1, 90), issue(2, 95, 94)]; const all = show(2); expect(all).toContain('1 is open now'); expect(all).toContain('1 was finished'); expect(all).toContain('5 finished ones are needed. There are 1.')
    expect(byId('going-still')!.textContent).toContain('Nobody has touched “Door 1” for 90 days.'); unfold(); expect(byId('going-line')).toBeNull(); expect(box.textContent).toContain('From the fourth version')
  })
  it('with five finished it says how long, and with four versions it draws the line', () => {
    kept.issues = [1, 2, 3, 4, 9].map((d, n) => issue(n + 1, 99, 99 - d)); expect(show(4)).toContain('Half of them were finished in 3 days or less.'); expect(byId('going-still')).toBeNull()
    unfold(); expect(byId('going-line')!.textContent).toContain('v4: 0'); expect(box.querySelectorAll('tr')).toHaveLength(5)
  })
})
