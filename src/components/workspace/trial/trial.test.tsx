// @vitest-environment jsdom
// The free trial on screen, and which plan the door looks at.
import { readFileSync, readdirSync } from 'node:fs'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { companyIs, planInUse, type EntitlementResponse } from '../../../lib/cloud/account-client'
import { useCloudAccountStore } from '../../../stores/cloudAccountStore'
import { DICT, trialT } from './strings'
import { isTrialLink } from './TrialPage'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const sent = vi.hoisted(() => ({ list: [] as unknown[], ok: true }))
vi.mock('../../../lib/cloud/paid-client', async (o) => ({ ...(await o<object>()), paidApi: { answerTrial: async (a: unknown) => { sent.list.push(a); return sent.ok ? { ok: true, value: { trial: { state: 'running', endsAt: '2027-04-01', asksAt: '2027-02-01', dueAt: '2027-02-08' } } } : { ok: false, error: { code: 'network' } } } } }))
const { Paused, TrialBar } = await import('./Questions')

const DIR = 'src/components/workspace/trial/'
describe('words of the trial', () => {
  it('has the nine other languages in every row, with the same gaps, and no text missing or left over', () => {
    const gaps = (s: string): string[] => [...new Set(s.match(/\{\{\w+\}\}/g) ?? [])].sort(), asked = new Set<string>()
    for (const [en, rest] of Object.entries(DICT)) { expect(rest, en).toHaveLength(9); for (const x of rest) { expect(x.trim(), en).not.toBe(''); expect(gaps(x), `${en} → ${x}`).toEqual(gaps(en)) } }
    for (const f of readdirSync(DIR).filter((x) => /\.tsx$/.test(x) && !x.includes('.test.'))) for (const m of readFileSync(DIR + f, 'utf8').matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)) { expect(DICT[m[1]], `${f}: ${m[1]}`).toBeDefined(); asked.add(m[1]) }
    expect(Object.keys(DICT).filter((k) => !asked.has(k))).toEqual([])
    expect(trialT('es', 'Start today')).toBe('Empezar hoy')
  })
})

describe('whose plan counts', () => {
  const e = (org: Partial<NonNullable<EntitlementResponse['org']>> | null, plan: EntitlementResponse['plan'] = 'free'): EntitlementResponse => ({ plan, planStatus: 'active', graceUntil: null, orgId: org ? 'org_a' : null, orgRole: null, org: org && { id: 'org_a', plan: 'free', status: 'active', seats: 5, ...org } })
  it('a company that pays opens the door to its people, who have no plan of their own', () => {
    expect(planInUse(e({ plan: 'reception' }))).toEqual({ plan: 'reception', planStatus: 'active' })
    expect(planInUse(e({ plan: 'reception', status: 'past_due' }, 'pro'))).toEqual({ plan: 'reception', planStatus: 'past_due' })
  })
  it('without one, theirs; and a company that stopped paying still opens while it can be read', () => {
    expect(planInUse(e({}, 'pro'))).toEqual({ plan: 'pro', planStatus: 'active' })
    expect(planInUse(e(null, 'pro'))).toEqual({ plan: 'pro', planStatus: 'active' })
    expect(planInUse(e({ plan: 'reception', status: 'canceled', readUntil: '2027-04-01' }))).toEqual({ plan: 'reception', planStatus: 'active' })
    expect(planInUse(e({ status: 'canceled' }))).toEqual({ plan: 'free', planStatus: 'canceled' })
    expect(planInUse(e({}))).toEqual({ plan: 'free', planStatus: 'active' })
    expect(companyIs(e({ plan: 'reception' }))).toEqual({ readUntil: null, trial: null })
  })
})

describe('the questions', () => {
  let box: HTMLElement, root: Root
  const trial = (state: 'running' | 'asked' | 'paused' | 'ended') => ({ state, endsAt: new Date(Date.now() + 40 * 86_400_000).toISOString(), asksAt: '2027-01-18T00:00:00Z', dueAt: '2027-01-25T00:00:00Z' })
  const show = (node: React.ReactNode, company: object | null) => { useCloudAccountStore.setState({ company: company as never }); act(() => root.render(node)) }
  beforeEach(() => { sessionStorage.clear(); sent.list = []; sent.ok = true; box = document.createElement('div'); document.body.append(box); root = createRoot(box) })
  afterEach(() => { act(() => root.unmount()); box.remove() })
  const type = (el: Element, v: string) => act(() => { Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) })
  const press = async (el: Element) => { await act(async () => { (el as HTMLElement).click() }) }
  const button = (re: RegExp) => [...box.querySelectorAll('button')].find((b) => re.test(b.textContent!))!

  it('nothing is said while there is nothing to do', () => { show(<TrialBar />, { readUntil: null, trial: trial('running') }); expect(box.textContent).toBe(''); show(<TrialBar />, null); expect(box.textContent).toBe('') })
  it('paused: the questions in front, one press away from the work, and answering opens it', async () => {
    show(<Paused onNavigateHome={() => {}}><p>THE WORK</p></Paused>, { readUntil: '2027-06-01', trial: trial('paused') })
    expect(box.textContent).not.toContain('THE WORK')
    await press(button(/^Send$/)); expect(box.querySelector('[role=alert]')!.textContent).toContain('Answer the three'); expect(sent.list).toEqual([])
    const [a, b] = box.querySelectorAll('textarea'); type(a, 'Structure'); type(b, 'Nothing'); await press(box.querySelectorAll('input[type=radio]')[1])
    sent.ok = false; await press(button(/^Send$/)); expect(box.textContent).toContain('What you wrote is still here'); expect(a.value).toBe('Structure')
    sent.ok = true; await press(button(/^Send$/)); expect(sent.list[sent.list.length - 1]).toEqual({ used_for: 'Structure', missing: 'Nothing', would_pay: 'not_yet' })
    expect(box.textContent).toContain('THE WORK')
  })
  it('and it can be looked at without answering', async () => {
    show(<Paused onNavigateHome={() => {}}><TrialBar /><p>THE WORK</p></Paused>, { readUntil: '2027-06-01', trial: trial('paused') })
    await press(button(/Only look/)); expect(box.textContent).toContain('THE WORK'); expect(box.textContent).toContain('answer three questions')
  })
  it('a plan that ended says until when it can be read', () => { show(<TrialBar />, { readUntil: '2027-06-01T10:00:00Z', trial: null }); expect(box.textContent).toMatch(/Your plan has ended.*June 1|1 June/) })
  it('its address', () => { expect(isTrialLink('/es/workspace/trial')).toBe(true); expect(isTrialLink('/workspace/trials')).toBe(false) })
})
