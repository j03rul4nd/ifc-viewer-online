import { describe, expect, it } from 'vitest'
// @ts-expect-error untyped .mjs script
import { parseCampaign, campaignLabel, refGroup, aggregateSessionsByRef, scorePql, rowsToObjects, renderMarkdown } from './pql-report.mjs'

describe('campaign parsing', () => {
  it('reads ref and utm from the entry url', () => {
    expect(parseCampaign('https://ifcvieweronline.eu/?ref=rr-abc&utm_source=x')).toEqual({ ref: 'rr-abc', utm_source: 'x' })
    expect(campaignLabel('https://ifcvieweronline.eu/app?ref=noam-2')).toBe('ref=noam-2')
    expect(campaignLabel('/?utm_source=li&utm_campaign=w1')).toBe('utm=li/w1')
    expect(campaignLabel('/?tour=revision')).toBe('tour=revision')
    expect(campaignLabel(null)).toBe('(none)')
    expect(campaignLabel('https://ifcvieweronline.eu/')).toBe('(none)')
  })
  it('groups refs by prefix', () => {
    expect(refGroup('rr-123')).toBe('rr')
    expect(refGroup('edu-x')).toBe('edu')
    expect(refGroup('noam')).toBe('noam')
  })
  it('aggregates sessions per label', () => {
    const out = aggregateSessionsByRef([
      { entry_url: '/?ref=a', sessions: 2 },
      { entry_url: '/x?ref=a&y=1', sessions: 3 },
      { entry_url: '/', sessions: 1 },
    ])
    expect(out).toEqual([{ label: 'ref=a', sessions: 5 }, { label: '(none)', sessions: 1 }])
  })
})

describe('PQL scoring', () => {
  it('caps paid intent at 30 and applies threshold 60', () => {
    expect(scorePql({ paidIntent: 5 }).score).toBe(30)
    const r = scorePql({ corporate: 1, dfy: 1, paidIntent: 1, sessions14d: 3 })
    expect(r.score).toBe(65)
    expect(r.pql).toBe(true)
    expect(scorePql({ corporate: 1, dfy: 1, sessions14d: 2 }).pql).toBe(false)
  })
  it('scores every signal', () => {
    const all = { corporate: 1, dfy: 1, paidIntent: 2, delivered: 1, sharedOpen: 1, compared: 1, limitHit: 1, federation3: 1, sessions14d: 4, waitlist: 1, bigFile: 1, proAuthoring: 1, eduRef: 1 }
    const r = scorePql(all)
    expect(r.score).toBe(20 + 20 + 30 + 15 + 15 + 15 + 10 + 10 + 10 + 10 + 5 + 5)
    expect(r.edu).toBe(true)
  })
  it('renders markdown from API rows', () => {
    const accounts = rowsToObjects({ columns: ['person_id', 'email', 'dfy'], results: [['p1', 'a@b.com', 1]] })
    const md = renderMarkdown({ days: 30, sessions: [{ label: 'ref=a', sessions: 2 }], accounts })
    expect(md).toContain('| ref=a | 2 |')
    expect(md).toContain('| a@b.com | 20 |')
  })
})
