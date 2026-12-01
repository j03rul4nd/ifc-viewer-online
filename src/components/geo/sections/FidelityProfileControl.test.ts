import { describe, expect, it } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { FidelityBudget, catastroNotice } from './FidelityProfileControl'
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

  it('names a planned Catastro that did not arrive, with its reason (T-361)', () => {
    const plan = planFidelity('high', { lowMemory: false, inCatastro: true, inBcn: false, orthoStyle: true })
    const html = renderToStaticMarkup(createElement(FidelityBudget, { plan, catastro: 'timeout' }))
    expect(html).toContain('quick.profile.sourceMissing')
    expect(renderToStaticMarkup(createElement(FidelityBudget, { plan, catastro: 'pending' }))).toContain('quick.profile.sourcePending')
    expect(renderToStaticMarkup(createElement(FidelityBudget, { plan, catastro: 'ok' }))).not.toContain('quick.profile.source')
  })
})

describe('catastroNotice (T-361)', () => {
  it('is silent only when Catastro arrived or was not planned', () => {
    expect(catastroNotice(true, 'ok')).toBeNull()
    expect(catastroNotice(false, 'timeout')).toBeNull()
    expect(catastroNotice(true, undefined)).toBeNull()
    expect(catastroNotice(true, 'timeout')).toEqual({ key: 'sourceMissing', reason: 'timeout' })
    expect(catastroNotice(true, 'error')).toEqual({ key: 'sourceMissing', reason: 'error' })
    expect(catastroNotice(true, 'empty')).toEqual({ key: 'sourceMissing', reason: 'empty' })
    expect(catastroNotice(true, 'no-cache')).toEqual({ key: 'sourceMissing', reason: 'noCacheSource' })
    expect(catastroNotice(true, 'pending')).toEqual({ key: 'sourcePending' })
  })
})
