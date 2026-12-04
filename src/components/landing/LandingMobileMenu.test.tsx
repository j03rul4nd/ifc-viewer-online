import { describe, it, expect, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { LandingMobileMenu } from './LandingMobileMenu'

vi.mock('../../i18n/hooks/useLocale', () => ({ useLocale: () => ({ locale: 'en', setLocale: vi.fn() }) }))

const links = [{ href: '#a', label: 'Alpha' }, { href: '#b', label: 'Beta' }]
;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const mount = () => {
  document.body.innerHTML = ''
  const host = document.createElement('div')
  document.body.appendChild(host)
  act(() => { createRoot(host).render(<LandingMobileMenu links={links} theme="dark" onToggleTheme={() => {}} />) })
}
const screen = {
  getByRole: (_r: string, o: { name: string }) => document.querySelector<HTMLElement>(`button[aria-label="${o.name}"]`)!,
  getByText: (t: string) => Array.from(document.querySelectorAll<HTMLElement>('a')).find((a) => a.textContent === t)!,
  getByTestId: (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!,
  queryByTestId: (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`),
}
const fireEvent = {
  click: (el: HTMLElement) => act(() => { el.click() }),
  keyDown: (el: Document, init: KeyboardEventInit) => act(() => { el.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, ...init })) }),
}

describe('LandingMobileMenu', () => {
  it('toggles aria-expanded and focuses the first link', () => {
    mount()
    const btn = screen.getByRole('button', { name: 'Menu' })
    expect(btn.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(btn)
    expect(btn.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement?.textContent).toBe('Alpha')
  })
  it('closes on Escape and returns focus', () => {
    mount()
    const btn = screen.getByRole('button', { name: 'Menu' })
    fireEvent.click(btn)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByTestId('landing-mobile-menu')).toBeNull()
    expect(document.activeElement).toBe(btn)
  })
  it('closes on navigation', () => {
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
    fireEvent.click(screen.getByText('Beta'))
    expect(screen.queryByTestId('landing-mobile-menu')).toBeNull()
  })
  it('traps Tab inside the panel', () => {
    mount()
    fireEvent.click(screen.getByRole('button', { name: 'Menu' }))
    const items = screen.getByTestId('landing-mobile-menu').querySelectorAll<HTMLElement>('a[href],button')
    items[items.length - 1].focus()
    fireEvent.keyDown(document, { key: 'Tab' })
    expect(document.activeElement).toBe(items[0])
  })
})
