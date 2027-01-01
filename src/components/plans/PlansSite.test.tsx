// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import '../../i18n'
import PlansSite from './PlansSite'

let host: HTMLDivElement
let root: Root
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  host = document.body.appendChild(document.createElement('div'))
  root = createRoot(host)
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); window.history.replaceState(null, '', '/') })

const show = (page: string) => { window.history.replaceState(null, '', `/plans/${page}`); act(() => root.render(<PlansSite onNavigateHome={() => {}} />)) }
const cta = () => host.querySelector<HTMLAnchorElement>('[data-plan-cta]')

describe('the plan button', () => {
  it.each([
    ['pro', 'Get Pro', '/billing/buy?plan=pro&interval=month&go=1&lang=en'],
    ['project', 'Write to us about Project', '/call'],
    ['api', 'Ask for a guided pilot', '/call'],
  ])('billing on, %s', (page, label, href) => {
    vi.stubEnv('VITE_BILLING_ENABLED', 'true')
    show(page)
    expect([cta()?.textContent, cta()?.getAttribute('href')]).toEqual([label, href])
    expect(host.textContent).not.toContain('Not on sale yet')
  })

  it.each([['pro', 'Get Pro'], ['project', 'Get Project'], ['api', 'Ask for a guided pilot']])('billing off, %s: asks for an email', (page, label) => {
    vi.stubEnv('VITE_BILLING_ENABLED', '')
    show(page)
    expect(cta()).toBeNull()
    act(() => [...host.querySelectorAll('button')].find((b) => b.textContent === label)!.click())
    expect(host.textContent).toContain('Not on sale yet')
    expect(host.querySelector('input[type=email]')).not.toBeNull()
  })
})
