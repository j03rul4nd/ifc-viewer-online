// Every place in the app that names the founder offer, one second before and after it closes.
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeAll, expect, it, vi } from 'vitest'
import i18n from 'i18next'
import '../i18n'
import { founderOfferEnd } from '../lib/pricing/founder-offer'
import { ThemeProvider } from '../theme/ThemeProvider'
import BlogCta from './blog/BlogCta'
import { ProjectOffer } from './delivery/DeliveryControlView'
import { FounderListSection } from './landing/HomeStory'
import PlansSite from './plans/PlansSite'
import WelcomeView from './WelcomeView'

const END = founderOfferEnd()
const OFFER = /founder|founding|30\s?%/i
const text = (html: string) => new DOMParser().parseFromString(html, 'text/html').body.textContent!

beforeAll(async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  await i18n.loadNamespaces(['blog', 'delivery', 'pro'])
})
afterEach(() => { vi.useRealTimers() })

it.each([
  ['home', <FounderListSection lang="en" />, ''],
  ['blog', <BlogCta position="end" interest="validation" slug="x" category="ids" lang="en" />, 'viewer'],
  ['welcome', <ThemeProvider><WelcomeView onIntent={() => {}} /></ThemeProvider>, 'See plans and prices'],
  ['delivery', <ProjectOffer lang="en" />, '€149'],
  ['plans', <PlansSite onNavigateHome={() => {}} />, 'Building on top of us?'],
] as const)('%s', (_, el, stays) => {
  vi.setSystemTime(END - 1000)
  expect(text(renderToStaticMarkup(el))).toMatch(OFFER)
  vi.setSystemTime(END + 1000)
  const after = text(renderToStaticMarkup(el))
  expect(after).not.toMatch(OFFER)
  expect(after).toContain(stays)
})
