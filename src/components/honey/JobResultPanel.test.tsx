import { describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { renderToStaticMarkup } from 'react-dom/server'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string, o?: Record<string, unknown>) => (o ? `${k}:${JSON.stringify(o)}` : k), i18n: { language: 'en' } }),
}))
vi.mock('../account/ProReserve', () => ({ ProReserveBlock: () => <div data-testid="pro-reserve">waitlist</div> }))

import { JobResultPanel, DELIVERABLES_PATH, resultTextParams } from './JobResultPanel'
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

  it('the month is used up: says when it starts again, in the date format of the language', () => {
    const resetsAt = Date.UTC(2027, 1, 1, 12)
    const r = { ok: false, reason: 'monthly_cap', action: 'none', limit: 20, resetsAt } as const
    expect(render(r, 'large_frag')).toContain('convertResult.monthlyCap')
    expect(resultTextParams(r, 'es')).toEqual({ limit: 20, date: '1 de febrero de 2027' })
    expect(resultTextParams(r, 'de')).toEqual({ limit: 20, date: '1. Februar 2027' })
    expect(resultTextParams(r, 'en').date).toBe('February 1, 2027')
  })

  it('the day is used up: says when it opens again, in the time of the reader', () => {
    const resetsAt = new Date(2027, 1, 1, 1, 0).getTime()
    const r = { ok: false, reason: 'daily_cap', action: 'none', limit: 10, resetsAt } as const
    expect(render(r)).toContain('result.dailyCap:')
    expect(render({ ...r, company: true }, 'large_frag')).toContain('result.dailyCapCompany:')
    const { limit, date } = resultTextParams(r, 'es')
    expect(limit).toBe(10)
    expect(date).toMatch(/^1 de febrero.*0?1:00$/)
  })

  it('too many uploads at once: says when one ends, and leads to where they are cancelled', () => {
    const r = { ok: false, reason: 'uploads_open', action: 'none', limit: 2, resetsAt: new Date(2027, 1, 1, 9, 5).getTime() } as const
    expect(render(r, 'large_frag')).toContain('result.uploadsOpen:')
    expect(render(r)).toContain(`href="${DELIVERABLES_PATH}"`)
    expect(resultTextParams(r, 'es')).toMatchObject({ limit: 2, date: expect.stringMatching(/^1 de febrero.*0?9:05$/) })
  })

  it('the storage is full: says how much, and leads to where results are deleted', () => {
    const r = { ok: false, reason: 'storage_full', action: 'none', usedBytes: 1020 * 1_048_576, limitBytes: 1024 * 1_048_576 } as const
    expect(resultTextParams(r, 'en')).toEqual({ used: 1020, limit: 1024 })
    const html = render(r)
    expect(html).toContain('result.storageFull:')
    expect(html).toContain(`href="${DELIVERABLES_PATH}"`)
    expect(html).not.toContain('pro-reserve')
    expect(render({ ...r, company: true })).toContain('result.storageFullCompany:')
  })

  it.each(['capacity', 'paused'] as const)('%s for a paying customer: come back later, no waitlist', (reason) => {
    const html = renderToStaticMarkup(<JobResultPanel result={{ ok: false, reason, action: 'waitlist' }} kind="large_frag" paid onRetry={() => {}} onClose={() => {}} />)
    expect(html).toContain('convertResult.laterPaid')
    expect(html).toContain('panel.retry')
    expect(html).not.toContain('pro-reserve')
  })

  it.each(['en', 'es', 'ca', 'de', 'fr', 'it', 'ja', 'pt', 'th', 'zh'])('%s: has every conversion text', (l) => {
    const { convertResult } = JSON.parse(readFileSync(`src/locales/${l}/honey-jobs.json`, 'utf8')) as { convertResult: Record<string, string> }
    for (const k of ['signIn', 'paused', 'upgrade', 'failed']) expect(convertResult[k]).toBeTruthy()
  })
})
