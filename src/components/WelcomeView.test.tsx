import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import fs from 'node:fs'
import path from 'node:path'

const track = vi.fn()
vi.mock('../lib/analytics', () => ({ trackWelcomeIntent: (p: unknown) => track(p) }))
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ i18n: { resolvedLanguage: 'en', language: 'en' }, t: (k: string) => k }),
}))

import WelcomeView, { WELCOME_INTENTS } from './WelcomeView'
import { ThemeProvider } from '../theme/ThemeProvider'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const render = (el: import('react').ReactElement) => {
  document.body.innerHTML = ''
  const host = document.createElement('div')
  document.body.appendChild(host)
  act(() => { createRoot(host).render(<ThemeProvider>{el}</ThemeProvider>) })
}
const fireEvent = { click: (el: Element) => act(() => { (el as HTMLElement).click() }) }
const screen = { getByText: (t: string) => Array.from(document.querySelectorAll<HTMLElement>('a')).find((a) => a.textContent === t)! }

const LANGS = ['en', 'es', 'ca', 'de', 'fr', 'it', 'pt', 'ja', 'th', 'zh']
const keysOf = (o: Record<string, unknown>, p = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keysOf(v as Record<string, unknown>, `${p}${k}.`) : [`${p}${k}`]))

describe('WelcomeView (T-440)', () => {
  beforeEach(() => track.mockClear())

  it('renders three intent buttons with real captures that exist on disk', () => {
    render(<WelcomeView onIntent={() => {}} />)
    const buttons = document.querySelectorAll('button[data-intent]')
    expect(buttons).toHaveLength(3)
    for (const { img } of WELCOME_INTENTS) {
      expect(fs.existsSync(path.join(process.cwd(), 'public', img))).toBe(true)
    }
  })

  it('tracks welcome_intent_selected with the intent and calls onIntent', () => {
    const onIntent = vi.fn()
    render(<WelcomeView onIntent={onIntent} />)
    for (const id of ['validate', 'compare', 'send'] as const) {
      fireEvent.click(document.querySelector(`button[data-intent="${id}"]`)!)
      expect(track).toHaveBeenLastCalledWith({ intent: id, signed_in: false })
      expect(onIntent).toHaveBeenLastCalledWith(id)
    }
  })

  it('has no aurora backdrop or mascot and links to pricing', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'src/components/WelcomeView.tsx'), 'utf8')
    expect(src).not.toMatch(/Aurora|BimoMascot|gradient/)
    render(<WelcomeView onIntent={() => {}} />)
    expect(screen.getByText('welcomePage.founderLink').getAttribute('href')).toBe('/pricing/')
  })

  it('welcomePage keys are identical in all 10 locales', () => {
    const read = (l: string) => JSON.parse(fs.readFileSync(path.join(process.cwd(), `src/locales/${l}/pro.json`), 'utf8')).welcomePage
    const en = keysOf(read('en')).sort()
    expect(en).toContain('intent.send.cta')
    for (const l of LANGS) {
      const w = read(l)
      expect(keysOf(w).sort(), l).toEqual(en)
      expect(w.founder, `${l}: the offer comes from founder-terms.ts`).toBeUndefined()
    }
  })
})
