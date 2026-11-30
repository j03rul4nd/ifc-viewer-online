import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { FidelityBudget } from './FidelityProfileControl'
import { planFidelity } from '../../../lib/geo/scene-presets'

describe('FidelityBudget (T-359a)', () => {
  it('shows the estimated budget and every omitted layer with its reason', () => {
    const plan = planFidelity('fast', { lowMemory: false, inCatastro: true, inBcn: true, orthoStyle: true })
    const html = renderToStaticMarkup(createElement(FidelityBudget, { plan }))
    expect(html).toContain('fidelity-budget')
    expect(html).toContain('quick.profile.budget')
    // catastro, provenance and BCN are left out by the Fast profile
    expect(html.match(/quick\.profile\.skipped/g)).toHaveLength(3)
  })

  it('lists nothing as omitted when the profile admits every layer', () => {
    const plan = planFidelity('high', { lowMemory: false, inCatastro: true, inBcn: true, orthoStyle: true })
    const html = renderToStaticMarkup(createElement(FidelityBudget, { plan }))
    expect(html).not.toContain('quick.profile.skipped')
  })
})
