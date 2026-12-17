import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { GAIN_DEFAULTS, estimateGain, planMonthlyEur } from './gain'
import GainPanel from './GainPanel'
import PlanComparison from './PlanComparison'
import TrustStrip from './TrustStrip'
import LockedSection from './LockedSection'
import { SECTIONS } from './registry'
import { TOURS } from '../../lib/workspace-tours/tours'

describe('estimated gain', () => {
  it('costs are our list prices from D-370', () => {
    expect(planMonthlyEur('pro')).toBe(24)
    expect(planMonthlyEur('team')).toBe(119) // Project, one active project, billed yearly
  })

  it('defaults: 12 models × 2.5 h → 17.7 h and €797 a month', () => {
    const g = estimateGain(GAIN_DEFAULTS, 'pro')
    expect(g.hours).toBe(17.7)
    expect(g.savedEur).toBe(797)
    expect(g.netEur).toBe(797 - 24)
    expect(g.paybackDays).toBe(1)
  })

  it('no work in, nothing claimed and no payback', () => {
    const g = estimateGain({ deliveriesPerMonth: 0, reviewHours: 3, hourlyEur: 45 }, 'team')
    expect(g.savedEur).toBe(0)
    expect(g.paybackDays).toBeNull()
  })

  it('ignores nonsense input instead of producing NaN', () => {
    const g = estimateGain({ deliveriesPerMonth: Number.NaN, reviewHours: -4, hourlyEur: 1e9 }, 'pro')
    expect(Number.isFinite(g.savedEur)).toBe(true)
  })
})

describe('front page of the paid workspace', () => {
  it('leads with the gain, marked as an estimate, and never asks for a price', () => {
    const html = renderToStaticMarkup(createElement(GainPanel, { plan: 'pro' }))
    expect(html).toContain('Estimate')
    expect(html).toContain('How this is worked out')
    expect(html).not.toMatch(/would you pay|what you pay|your budget/i)
  })

  it('plans: four columns, D-370 prices, free stays free', () => {
    const html = renderToStaticMarkup(createElement(PlanComparison, { current: 'pro' }))
    for (const n of ['Free', 'Pro', 'Project', 'Enterprise']) expect(html).toContain(n)
    expect(html).toContain('stays free')
    expect(html).toMatch(/24/)
    expect(html).toMatch(/119/)
    expect(html).toMatch(/12[.,\s ]?000/)
    expect(html).not.toMatch(/per editor|\/ editor/)
  })

  it('trust: EU data, verifiable certificates, open-source engine', () => {
    const html = renderToStaticMarkup(createElement(TrustStrip))
    expect(html).toContain('EU')
    expect(html).toContain('check')
    expect(html).toContain('Open-source')
  })

  it('a locked section shows the real screen behind the offer', () => {
    const s = SECTIONS.find((x) => x.id === 'team')!
    const html = renderToStaticMarkup(createElement(LockedSection, { section: s, current: 'pro', period: 'yearly', onUpgrade: () => {}, preview: createElement('p', null, 'REAL SCREEN') }))
    expect(html).toContain('REAL SCREEN')
    expect(html).toContain('data-locked-preview')
    expect(html).toContain('Upgrade to Project')
  })

  it('the overview tour is short and points at what the page shows', () => {
    expect(TOURS.find((t) => t.id === 'overview')!.steps.map((x) => x.target)).toEqual(['next-steps', 'projects', 'page-action'])
  })
})
