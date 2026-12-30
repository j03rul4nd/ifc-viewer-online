// The buying screen for Project: one price per company, and nothing that asks
// for or multiplies by a number of projects.
import { describe, expect, it, vi } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import i18next from 'i18next'
import { I18nextProvider, initReactI18next } from 'react-i18next'
import es from '../../locales/es/billing.json'
import { parseBuyParams, orderPrice } from '../../lib/billing/buy'
import { formatEur } from '../../lib/pricing/plans'
import BillingBuyPage from './BillingBuyPage'

const noop = () => {}

async function render(search: string): Promise<string> {
  const i18n = i18next.createInstance()
  await i18n.use(initReactI18next).init({ lng: 'es', resources: { es: { billing: es } }, interpolation: { escapeValue: false } })
  vi.stubGlobal('window', { location: { search } })
  try {
    return renderToStaticMarkup(
      <I18nextProvider i18n={i18n}><BillingBuyPage onNavigateHome={noop} onOpenViewer={noop} onNavigate={noop} /></I18nextProvider>,
    )
  } finally { vi.unstubAllGlobals() }
}

describe('buying Project', () => {
  for (const search of ['?plan=project&interval=month', '?plan=project&interval=month&projects=6', '?plan=project&interval=year']) {
    it(`shows one price and no number of projects (${search})`, async () => {
      const html = await render(search)
      expect(html).toContain(formatEur(orderPrice(parseBuyParams(search)).amountEur, 'es'))
      expect(html).toContain('5 usuarios y todos tus proyectos incluidos')
      expect(html).not.toContain('type="number"')
      expect(html).not.toContain('buy.')
      expect(html).not.toContain('NaN')
    })
  }
})
