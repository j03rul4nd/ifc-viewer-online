// @vitest-environment jsdom
// A connected account never sees the sample where the server does not answer.
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { PaidSource } from '../../hooks/usePaidQuery'
import type { PaidErrorCode } from '../../lib/cloud/paid-client'
import { Connected, useTellSource, useWhy } from './Connected'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let box: HTMLElement, root: Root, tell: (s: PaidSource, code?: PaidErrorCode) => void = () => {}
beforeEach(() => { box = document.createElement('div'); document.body.append(box); root = createRoot(box) })
afterEach(() => { act(() => root.unmount()); box.remove() })

function Page({ first = 'loading' }: { first?: PaidSource }) {
  const [now, setNow] = useState<{ s: PaidSource; code?: PaidErrorCode }>({ s: first })
  tell = (s, code) => act(() => setNow({ s, ...(code ? { code } : {}) }))
  if (now.code === 'conflict') return <p id="gate">counted here</p>
  return <Notice s={now.s} code={now.code} />
}
function Notice({ s, code }: { s: PaidSource; code?: PaidErrorCode }) { useTellSource(s, code ? { code } : null); return <p id="laura">Laura Mas</p> }
const see = (instead?: string): void => act(() => root.render(<Connected title="Team" instead={instead && <p id="mine">{instead}</p>}><Page /></Connected>))
const laura = (): boolean => { const e = box.querySelector('#laura'); return !!e && !e.closest('[hidden]') }

describe('a page of a connected account', () => {
  it('waits without showing the sample, and shows what came', () => {
    see(); expect(laura()).toBe(false)
    tell('live'); expect(laura()).toBe(true)
  })
  it('a part that is off says so', () => {
    see(); tell('error', 'service_disabled')
    expect([laura(), !!box.querySelector('[data-testid=not-connected]'), box.querySelectorAll('button').length]).toEqual([false, true, 0])
  })
  it('or it says what is in this browser', () => {
    see('my people'); tell('error', 'service_disabled')
    expect([laura(), box.querySelector('#mine')?.textContent]).toEqual([false, 'my people'])
  })
  it('one that could not be read can be tried again, and never with the sample', () => {
    see('my people'); tell('error', 'network'); expect([laura(), box.querySelector('#mine')]).toEqual([false, null])
    act(() => box.querySelector('button')!.click()); expect(laura()).toBe(false)
    tell('live'); expect(laura()).toBe(true)
  })
  it('a page that goes on with what is in this browser is not left covered', () => {
    see(); tell('error', 'conflict'); const e = box.querySelector('#gate'); expect([!!e, !!e?.closest('[hidden]')]).toEqual([true, false])
  })
  it('one that is only a design is not on; without a connected account nothing changes', () => {
    act(() => root.render(<Connected title="AI"><Page first="sample" /></Connected>)); expect(laura()).toBe(false)
    act(() => root.render(<Page first="sample" />)); expect(laura()).toBe(true)
  })
})
it('why something was not saved is said in words', () => {
  function Why() { const w = useWhy(); return <>{(['service_disabled', 'cloud_disabled', 'plan_required', 'forbidden', 'not_a_member', 'unauthorized', 'network'] as const).map((c) => <i key={c}>{w(c)}</i>)}</> }
  act(() => root.render(<Why />)); const l = [...box.querySelectorAll('i')].map((e) => e.textContent ?? '')
  expect(l).toHaveLength(7); for (const x of l) expect(x).toMatch(/ .*[^.]$/)
})
