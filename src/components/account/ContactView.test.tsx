// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import ContactView from './ContactView'

type Contact = Record<string, string>
const all = Object.entries(import.meta.glob('../../locales/*/pro.json', { eager: true, import: 'default' }) as Record<string, { contact: Contact }>).map(([f, d]) => [f.split('/').slice(-2)[0], d.contact] as const)
const now = vi.hoisted(() => ({ copy: {} as Record<string, string> }))
vi.mock('react-i18next', async (orig) => ({ ...(await orig<object>()), useTranslation: () => ({ t: (k: string, o?: { defaultValue?: string }) => now.copy[k.replace('contact.', '')] ?? o?.defaultValue ?? k, i18n: { language: 'en' } }) }))

let host: HTMLDivElement
let root: Root
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); host = document.body.appendChild(document.createElement('div')); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals() })

it('is in ten languages', () => expect(all).toHaveLength(10))

it.each(all)('%s: needs no account, and the mail opens with its four questions', (_, copy) => {
  now.copy = copy
  act(() => root.render(<ContactView onBack={() => {}} />))
  const url = new URL(host.querySelector('[data-testid="contact-mail"]')!.getAttribute('href')!)
  expect([url.pathname, url.searchParams.get('subject')]).toEqual(['hola@ifcvieweronline.eu', copy.subject])
  for (const q of ['q1', 'q2', 'q3', 'q4']) expect(url.searchParams.get('body')).toContain(copy[q])
  expect(host.querySelector('h1')!.textContent).toBe(copy.title)
  expect(host.querySelector('input[type="email"]')).not.toBeNull()
  expect(Object.keys(copy).sort()).toEqual(Object.keys(all[0][1]).sort())
})
