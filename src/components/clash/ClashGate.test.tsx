// The notice never says that Pro is still to open once it can be bought.
import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import ClashGate from './ClashGate'
import { CLASH_TEXTS } from '../../lib/clash/i18n'
import { NOT_YET } from '../../../scripts/seo/not-yet'

const billing = vi.hoisted(() => ({ on: true }))
vi.mock('../../lib/cloud/pro-reserve', async (real) => ({ ...(await real<object>()), isBillingEnabled: () => billing.on }))

const t = (key: string, vars: Record<string, string | number> = {}) => Object.entries(vars).reduce((s, [k, v]) => s.replace(`{{${k}}}`, String(v)), (CLASH_TEXTS.en as Record<string, string>)[key])

const shown = (on: boolean) => { billing.on = on; return renderToStaticMarkup(<ClashGate surface="panel_list" hidden={4} t={t} />) }
describe('what Pro adds to clash detection', () => {
  it('goes to buy Pro, with its price, while payments are open', () => {
    const html = shown(true)
    expect(html).toContain('href="/billing/buy?plan=pro&amp;interval=month&amp;go=1&amp;lang=en&amp;from=clash"')
    expect(html).toContain('29')
    expect(html).not.toMatch(NOT_YET.en)
    expect(html).not.toContain('type="email"')
  })
  it('asks for an email without them', () => {
    expect(shown(false)).toContain('type="email"')
    expect(shown(false)).not.toContain('/billing/buy')
  })
  it('says so in every language', () => {
    for (const [l, d] of Object.entries(CLASH_TEXTS)) for (const k of ['gateBuyTitle', 'gateBuyBody', 'gateBuy'] as const) expect(d[k], l).not.toMatch(NOT_YET[l])
  })
})
