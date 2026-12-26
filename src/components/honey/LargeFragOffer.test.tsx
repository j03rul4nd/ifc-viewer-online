import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'

const session = vi.hoisted(() => ({ status: 'anonymous', email: null as string | null, getToken: null }))
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'en' } }) }))
vi.mock('../../stores/cloudAccountStore', () => ({ useCloudAccountStore: (pick: (s: typeof session) => unknown) => pick(session) }))
const job = vi.hoisted(() => ({ status: 'failed', shareId: null, errorKind: 'timeout', counted: true }))
const quota = vi.hoisted(() => ({ maxIfcMb: 150, calls: 0 }))
vi.mock('../../lib/honey/jobs-client', async (orig) => ({
  ...(await orig<typeof import('../../lib/honey/jobs-client')>()),
  getJob: () => Promise.resolve({ ok: true, value: job }),
  getQuota: () => { quota.calls++; return Promise.resolve({ ok: true, value: { maxIfcMb: quota.maxIfcMb } }) },
}))
vi.mock('../../lib/honey/large-frag', async (orig) => ({
  ...(await orig<typeof import('../../lib/honey/large-frag')>()),
  sendLargeFrag: () => Promise.resolve({ ok: true, jobId: 'j1', status: 'queued', shareId: null }),
}))
vi.mock('./JobResultPanel', () => ({ JobResultPanel: () => null, SendQuota: () => null, DELIVERABLES_PATH: '/' }))
vi.mock('../pricing/NotifyMeForm', () => ({ default: () => null }))

import LargeFragOffer from './LargeFragOffer'
import { LARGE_POLL_MS } from '../../lib/honey/large-frag'

const render = (): string => {
  const file = new File(['x'], 'tower.ifc')
  Object.defineProperty(file, 'size', { value: 90 * 1_048_576 })
  return renderToStaticMarkup(<LargeFragOffer file={file} source="failure" />)
}

const LOCALES = ['en', 'es', 'ca', 'de', 'fr', 'it', 'ja', 'pt', 'th', 'zh']
const read = (l: string): { large: Record<string, string> } => JSON.parse(readFileSync(`src/locales/${l}/honey-jobs.json`, 'utf8'))

describe('the conversion offer', () => {
  it('asks to sign in only when there is no session', () => {
    session.status = 'anonymous'
    expect(render()).toMatch(/large\.offer(?!SignedIn)/)
    session.status = 'signed-in'
    expect(render()).toContain('large.offerSignedIn')
    expect(render()).not.toMatch(/large\.offer(?!SignedIn)/)
  })

  it.each(LOCALES)('%s: signed-in copy exists, keeps the parameters and does not ask to sign in', (l) => {
    const { offer, offerSignedIn } = read(l).large
    expect(offerSignedIn).toBeTruthy()
    expect(offerSignedIn).not.toBe(offer)
    for (const p of ['{{name}}', '{{size}}', '{{max}}']) expect(offerSignedIn).toContain(p)
    expect(offerSignedIn).not.toMatch(/sign in|inicia ses|inicia la ses|melden sie sich|connectez-vous|accedi|サインイン|ログイン|inicie sess|เข้าสู่ระบบ|登录/i)
  })

  it('says before the button that the file is uploaded, with or without a session', () => {
    for (const status of ['anonymous', 'signed-in']) {
      session.status = status
      const html = render()
      expect(html.indexOf('large.uploadNote')).toBeGreaterThan(-1)
      expect(html.indexOf('large.uploadNote')).toBeLessThan(html.indexOf('large.convert'))
    }
  })

  it('over 150 MB: a plan that allows it gets the offer, the rest the waitlist', async () => {
    ;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
    const stateFor = async (mb: number, status: string, maxIfcMb: number) => {
      session.status = status; quota.maxIfcMb = maxIfcMb; quota.calls = 0
      const file = new File(['x'], 'tower.ifc')
      Object.defineProperty(file, 'size', { value: mb * 1_048_576 })
      const host = document.createElement('div'); const root = createRoot(host)
      await act(async () => { root.render(<LargeFragOffer file={file} source="precheck" />) })
      const state = host.querySelector('[data-testid=large-frag-offer]')?.getAttribute('data-state')
      await act(async () => { root.unmount() })
      return [state, quota.calls]
    }
    expect(await stateFor(300, 'signed-in', 500)).toEqual(['idle', 1])
    expect(await stateFor(501, 'signed-in', 500)).toEqual(['waitlist', 1])
    expect(await stateFor(300, 'signed-in', 150)).toEqual(['waitlist', 1])
    expect(await stateFor(300, 'anonymous', 500)).toEqual(['waitlist', 0])
    expect(await stateFor(90, 'signed-in', 500)).toEqual(['idle', 0])
  })

  it('says that a file was too heavy, and that it counted only when it did', async () => {
    ;(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true
    vi.useFakeTimers()
    session.status = 'signed-in'
    const seen = async (errorKind: string, counted: boolean): Promise<string> => {
      Object.assign(job, { errorKind, counted })
      const host = document.createElement('div'); const root = createRoot(host)
      await act(async () => { root.render(<LargeFragOffer file={new File(['x'], 'tower.ifc')} source="failure" />) })
      await act(async () => { host.querySelector('button')!.click() })
      await act(async () => { await vi.advanceTimersByTimeAsync(LARGE_POLL_MS) })
      const text = host.querySelector('[role=alert]')?.textContent ?? ''
      await act(async () => { root.unmount() })
      return text
    }
    try {
      expect(await seen('timeout', true)).toBe('large.tooHeavy large.counted')
      expect(await seen('oom', false)).toBe('large.tooHeavy')
      expect(await seen('convert_error', false)).toBe('large.failed')
    } finally { vi.useRealTimers() }
  })

  it.each(LOCALES)('%s: both upload notices are translated', (l) => {
    const j = read(l) as { uploadNote?: string; large: Record<string, string> }
    expect(j.uploadNote).toBeTruthy()
    expect(j.large.uploadNote).toContain('IFC')
  })
})
