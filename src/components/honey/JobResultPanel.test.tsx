import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string, o?: Record<string, unknown>) => (o ? `${k}:${JSON.stringify(o)}` : k), i18n: { language: 'en' } }),
}))
vi.mock('../account/ProReserve', () => ({ ProReserveBlock: () => <div data-testid="pro-reserve">waitlist</div> }))

import { JobResultPanel, DELIVERABLES_PATH } from './JobResultPanel'
import type { JobKind, JobResult } from '../../lib/honey/jobs-client'

const render = (result: JobResult, kind: JobKind = 'honey_compare') =>
  renderToStaticMarkup(<JobResultPanel result={result} kind={kind} onRetry={() => {}} onClose={() => {}} />)

describe('JobResultPanel', () => {
  it('success: share link, copy, open and a link to My deliverables', () => {
    const html = render({ ok: true, jobId: 'j', shareId: 's', shareUrl: 'https://jobs.test/s/s', expiresAt: Date.UTC(2027, 0, 1), status: 'done' })
    expect(html).toContain('data-state="success"')
    expect(html).toContain('result.sent')
    expect(html).toContain('value="https://jobs.test/s/s"')
    expect(html).toContain('panel.copy')
    expect(html).toContain('href="https://jobs.test/s/s"')
    expect(html).toContain(`href="${DELIVERABLES_PATH}"`)
    expect(html).toContain('panel.expires')
    expect(html).not.toContain('pro-reserve')
  })

  it('sign_in: offers sign-in, nothing else', () => {
    const html = render({ ok: false, reason: 'sign_in', action: 'sign_in' })
    expect(html).toContain('data-state="sign_in"')
    expect(html).toContain('result.signIn')
    expect(html).toContain('panel.signIn')
    expect(html).not.toContain('panel.retry')
    expect(html).not.toContain('pro-reserve')
  })

  it.each(['upgrade', 'capacity', 'paused'] as const)('%s: waitlist path, never a dead end', (reason) => {
    const html = render({ ok: false, reason, action: 'waitlist' })
    expect(html).toContain('data-state="waitlist"')
    expect(html).toContain('pro-reserve')
    expect(html).not.toContain('panel.signIn')
  })

  it('capacity uses the server message when present', () => {
    expect(render({ ok: false, reason: 'capacity', action: 'waitlist', message: 'Back at 9' })).toContain('Back at 9')
  })

  it('retry: network / upload errors offer try again', () => {
    for (const reason of ['network', 'upload_failed', 'rate'] as const) {
      const html = render({ ok: false, reason, action: 'retry' })
      expect(html).toContain('data-state="retry"')
      expect(html).toContain('panel.retry')
    }
  })

  it.each([['sign_in', 'signIn', 'sign_in'], ['paused', 'paused', 'waitlist'], ['upgrade', 'upgrade', 'waitlist'], ['failed', 'failed', 'retry']] as const)(
    'conversion, %s: speaks of converting, not of sending to a team', (reason, key, action) => {
      const result = { ok: false, reason, action } as JobResult
      expect(render(result, 'large_frag')).toContain(`convertResult.${key}`)
      expect(render(result)).not.toContain('convertResult')
    })

  it('conversion, capacity: uses the translated text, not the English server message', () => {
    const html = render({ ok: false, reason: 'capacity', action: 'waitlist', message: 'Back at 9' }, 'large_frag')
    expect(html).toContain('result.capacity')
    expect(html).not.toContain('Back at 9')
  })

  it.each(['en', 'es', 'ca', 'de', 'fr', 'it', 'ja', 'pt', 'th', 'zh'])('%s: has every conversion text', (l) => {
    const { convertResult } = JSON.parse(readFileSync(`src/locales/${l}/honey-jobs.json`, 'utf8')) as { convertResult: Record<string, string> }
    for (const k of ['signIn', 'paused', 'upgrade', 'failed']) expect(convertResult[k]).toBeTruthy()
  })
})
