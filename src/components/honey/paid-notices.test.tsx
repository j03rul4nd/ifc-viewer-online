// @vitest-environment jsdom
// Each paid notice as a person meets it, with payments open and closed.
import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from 'i18next'
import '../../i18n'

const notices = vi.hoisted(() => vi.fn())
const subscribe = vi.hoisted(() => vi.fn())
vi.mock('../../lib/analytics', async (orig) => ({ ...(await orig<object>()), trackPaidNotice: notices }))
vi.mock('../../lib/subscribe', () => ({ subscribeEmail: subscribe }))

import { setOfferSurface } from '../../lib/honey/offer-gate'
import { useCloudAccountStore, type CloudAccountStatus } from '../../stores/cloudAccountStore'
import { useRevisionStore } from '../compare/revisionStore'
import PainUpgradeCard from '../pro/PainUpgradeCard'
import { ReportOffer, useReportOffer } from '../measure/ReportOffer'
import { AutoFixOffer } from './AutoFixOffer'
import CertifiedSendOffer from './CertifiedSendOffer'
import RevisionReportOffer from './RevisionReportOffer'

const viewer = { route: 'viewer', embedded: false, embedParam: false, clientMode: false, tourPlaying: false, studioOpen: false, quiet: false }
const issues = [{ ruleId: 'RULE_DUPLICATE_GUID', severity: 'error' }]
const onJump = vi.fn()
function Measure() {
  const n = useReportOffer()
  return <><button id="export" onClick={() => { n.show() }}>x</button>{n.open && <ReportOffer notice={n} />}</>
}
const pain = <PainUpgradeCard kind="score_low" score={40} failed={3} />
const autoFix = (score: number) => <AutoFixOffer issues={issues} contributions={[]} language="en" onJumpToRule={onJump} score={score} />

let host: HTMLDivElement
let root: Root
const session = (status: CloudAccountStatus, plan: 'free' | 'pro' | null = null) => useCloudAccountStore.setState({
  status, userId: status === 'signed-in' ? 'u1' : null, email: status === 'signed-in' ? 'a@b.co' : null, planCache: plan ? { plan, planStatus: 'active' } : null,
})
const show = (el: ReactElement) => act(async () => { root.render(el) })
const fresh = async () => { await act(async () => root.unmount()); root = createRoot(host) }
const at = (id: string) => host.querySelector<HTMLElement>(`[data-testid="${id}"]`)
const click = (el: Element | null | undefined) => act(async () => { (el as HTMLElement).click() })
const byText = (text: string) => [...host.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)

beforeEach(async () => {
  await i18n.loadNamespaces(['validation', 'measurement', 'honey-send', 'honey-compare'])
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubEnv('VITE_BILLING_ENABLED', '')
  sessionStorage.clear(); localStorage.clear(); notices.mockReset(); onJump.mockReset(); subscribe.mockReset().mockResolvedValue({ ok: true })
  setOfferSurface(viewer); session('anonymous')
  useRevisionStore.setState({ source: 'own' })
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(async () => { await act(async () => root.unmount()); host.remove(); setOfferSurface(null); session('disabled'); vi.unstubAllGlobals(); vi.unstubAllEnvs() })

describe('a model that fails', () => {
  it('payments closed: leaves an email, and says when it opens', async () => {
    await show(pain)
    expect(host.textContent).toContain('Project opens in January')
    expect(at('pain-call')).toBeNull()
    const seen = { moment: 'score_low', billing: false, plan: 'anonymous' }
    expect(notices.mock.calls).toEqual([['shown', seen]])
    const input = host.querySelector<HTMLInputElement>('input[type=email]')!
    await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, 'x@y.co'); input.dispatchEvent(new Event('input', { bubbles: true })) })
    await act(async () => { host.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })) })
    expect(host.textContent).toContain("We'll email you when it opens.")
    await fresh(); sessionStorage.clear(); await show(pain)
    expect(at('pain-card')).toBeNull()
  })
  it('payments open: the price of Project and a call, no email', async () => {
    vi.stubEnv('VITE_BILLING_ENABLED', 'true')
    await show(pain)
    expect(host.textContent).toContain('€149')
    expect(at('pain-call')!.getAttribute('href')).toBe('/call')
    expect(host.querySelector('input')).toBeNull()
    await click(at('pain-call'))
    expect(notices).toHaveBeenLastCalledWith('clicked', { moment: 'score_low', billing: true, plan: 'anonymous' })
  })
  it('closed: gone, counted, and it stays away', async () => {
    await show(pain)
    await click(host.querySelector('[aria-label="Dismiss"]'))
    expect(at('pain-card')).toBeNull()
    expect(notices).toHaveBeenLastCalledWith('dismissed', { moment: 'score_low', billing: false, plan: 'anonymous' })
    await fresh(); sessionStorage.clear(); await show(pain)
    expect(at('pain-card')).toBeNull()
  })
  it('waits for the plan: nobody on Pro sees it, not even for a moment', async () => {
    session('loading'); await show(pain)
    expect(at('pain-card')).toBeNull()
    await act(async () => session('signed-in')) // the plan is still being asked
    expect(at('pain-card')).toBeNull()
    await act(async () => session('signed-in', 'pro'))
    expect(at('pain-card')).toBeNull()
    await act(async () => session('signed-in', 'free'))
    expect(at('pain-card')).not.toBeNull()
    expect(notices.mock.calls).toEqual([['shown', { moment: 'score_low', billing: false, plan: 'free' }]])
  })
  it('leaves when the person starts presenting to a client', async () => {
    await show(pain)
    setOfferSurface({ ...viewer, clientMode: true })
    await show(<PainUpgradeCard kind="score_low" score={41} failed={3} />)
    expect(at('pain-card')).toBeNull()
  })
})

describe('after exporting a measurement report', () => {
  it.each([['', 'Project opens in January.'], ['true', 'Project, €149 a month for your company.']])('payments %s', async (billing, text) => {
    vi.stubEnv('VITE_BILLING_ENABLED', billing)
    await show(<Measure />)
    expect(at('measure-report-offer')).toBeNull()
    await click(host.querySelector('#export'))
    expect(at('measure-report-offer')!.textContent).toContain(text)
    await click(host.querySelector('#export')) // while it is there it is the same one
    expect(notices).toHaveBeenCalledTimes(1)
  })
})

describe('blocking problems in a model', () => {
  it.each([['one notice was already shown', () => sessionStorage.setItem('ifc.notice.turn', 'large_file')], ['payments open', () => vi.stubEnv('VITE_BILLING_ENABLED', 'true')], ['on Pro', () => session('signed-in', 'pro')]])(
    '%s: the free list and the free fix stay, the paid pack does not', async (_, given) => {
      given()
      await show(autoFix(90))
      expect(at('auto-fix-offer')).not.toBeNull()
      expect(byText('Fix everything + certificate ready to send')).toBeUndefined()
      await click(byText('Fix them here for free, one by one'))
      expect(onJump).toHaveBeenCalledWith('RULE_DUPLICATE_GUID')
      expect(notices).not.toHaveBeenCalled()
    })
  it('payments closed and nothing shown yet: the pack is offered too', async () => {
    await show(autoFix(90))
    expect(byText('Fix everything + certificate ready to send')).toBeDefined()
  })
  it('at a failing score one paid notice, the delivery one', async () => {
    await show(<>{autoFix(40)}{pain}</>)
    expect(byText('Fix everything + certificate ready to send')).toBeUndefined()
    expect(at('pain-card')).not.toBeNull()
    expect(notices).toHaveBeenCalledTimes(1)
  })
})

describe.each([
  ['certified send', <CertifiedSendOffer key="c" surface="report_export" />, 'honey-certified-send'],
  ['change report', <RevisionReportOffer key="r" />, 'honey-revision-offer'],
])('%s', (_, el, id) => {
  it('payments closed: an email; open: not there, no plan has it', async () => {
    await show(el)
    expect(at(id)).not.toBeNull()
    await fresh(); sessionStorage.clear()
    vi.stubEnv('VITE_BILLING_ENABLED', 'true')
    await show(el)
    expect(at(id)).toBeNull()
  })
})
