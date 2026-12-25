// The home founder block: an email while billing is off, a button to pay yearly once it is on.
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FounderListSection } from './HomeStory'
import { FOUNDER_LANGS } from '../../lib/founder/founder-list'

// The founder offer is on these pages until its closing day: a fixed day before it.
vi.setSystemTime(new Date('2026-12-25T12:00:00Z'))

afterEach(() => vi.unstubAllEnvs())

describe('home founder block', () => {
  it.each(FOUNDER_LANGS)('%s', (l) => {
    const off = renderToStaticMarkup(<FounderListSection lang={l} />)
    expect(off).toContain('type="email"')
    expect(off).not.toContain('/billing/buy')
    vi.stubEnv('VITE_BILLING_ENABLED', 'true')
    const on = renderToStaticMarkup(<FounderListSection lang={l} />)
    expect(on).toContain(`href="/billing/buy?plan=pro&amp;interval=year&amp;go=1&amp;lang=${l}"`)
    expect(on).not.toContain('type="email"')
    expect(on).not.toMatch(/\{\w{1,2}\}/)
  })
})
