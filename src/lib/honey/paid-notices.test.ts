import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NOTICE_PAUSE_MS, PAID_MOMENTS, claimNotice, closeNotice, noticeTurn, takeNoticeTurn, type NoticeContext } from './offer-gate'

const surface = { route: 'viewer', embedded: false, embedParam: false, clientMode: false, tourPlaying: false, studioOpen: false, quiet: false }
const ctx = (over: Partial<NoticeContext> = {}): NoticeContext => ({ surface, free: true, billing: false, now: 1e12, ...over })

beforeEach(() => { sessionStorage.clear(); localStorage.clear() })
afterEach(() => { document.body.innerHTML = ''; vi.restoreAllMocks() })

describe('one gate for every paid notice', () => {
  it('one a session, whatever it is about; the same one may come back with its panel', () => {
    expect(claimNotice('score_low', ctx())).toBe('new')
    for (const m of PAID_MOMENTS) expect(noticeTurn(m, ctx()), m).toBe(m === 'score_low' ? 'again' : null)
  })
  it.each(['certified_send', 'measure_report'] as const)('%s: not again on the next export', (m) => {
    expect(claimNotice(m, ctx())).toBe('new')
    expect(claimNotice(m, ctx())).toBeNull()
  })
  it('asking does not use the turn', () => {
    expect(noticeTurn('ids_fail', ctx())).toBe('new')
    expect(claimNotice('score_low', ctx())).toBe('new')
  })
  it('closing one stops all of them for 14 days, new sessions included', () => {
    claimNotice('score_low', ctx())
    closeNotice(1e12)
    expect(noticeTurn('score_low', ctx())).toBeNull()
    sessionStorage.clear()
    for (const m of PAID_MOMENTS) expect(noticeTurn(m, ctx({ now: 1e12 + NOTICE_PAUSE_MS - 1 })), m).toBeNull()
    expect(NOTICE_PAUSE_MS).toBe(14 * 24 * 60 * 60 * 1000)
    expect(noticeTurn('score_low', ctx({ now: 1e12 + NOTICE_PAUSE_MS }))).toBe('new')
  })
  it('the large-file answer uses up the turn, even after another notice', () => {
    claimNotice('score_low', ctx())
    takeNoticeTurn('large_file')
    expect(noticeTurn('score_low', ctx())).toBeNull()
  })
  it('never on a paid plan, or while the plan is unknown', () => {
    expect(claimNotice('score_low', ctx({ free: false }))).toBeNull()
  })
  it.each([
    ['iframe', { embedded: true }], ['?embed=1 and the SDK', { embedParam: true }], ['client mode', { clientMode: true }],
    ['tour', { tourPlaying: true }], ['studio', { studioOpen: true }], ['quiet', { quiet: true }], ['another page', { route: 'landing' }],
    ['over a modal', { modalOpen: true }],
  ])('never in: %s', (_, over) => {
    expect(claimNotice('score_low', ctx({ surface: { ...surface, ...over } }))).toBeNull()
    expect(sessionStorage.length).toBe(0)
  })
  it('never before the viewer says where it is', () => {
    expect(claimNotice('score_low', ctx({ surface: null }))).toBeNull()
  })
  it('never on top of an open dialog, unless it is part of it', () => {
    document.body.innerHTML = '<div role="dialog"></div>'
    expect(noticeTurn('score_low', ctx())).toBeNull()
    expect(noticeTurn('certified_send', ctx({ hosted: true }))).toBe('new')
  })
  it('with storage blocked nothing shows: we could not keep our word', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked') })
    expect(claimNotice('score_low', ctx())).toBeNull()
  })
  it('payments open: what is in no plan is not offered', () => {
    expect(PAID_MOMENTS.filter((m) => noticeTurn(m, ctx({ billing: true })))).toEqual(['large_file', 'score_low', 'ids_fail', 'measure_report'])
    expect(PAID_MOMENTS.filter((m) => noticeTurn(m, ctx()))).toEqual([...PAID_MOMENTS])
  })
})
