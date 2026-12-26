// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let language = 'es'
vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k, i18n: { language } }) }))
const { ErrorBoundary, NOT_ARRIVED, didNotArrive } = await import('./ErrorBoundary')

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let box: HTMLElement, root: ReturnType<typeof createRoot>
const Broken = ({ say }: { say: string }): JSX.Element => { throw new Error(say) }
const show = async (say: string): Promise<void> => { await act(async () => { root.render(<ErrorBoundary><Broken say={say} /></ErrorBoundary>) }) }
beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => undefined); box = document.createElement('div'); document.body.append(box); root = createRoot(box) })
afterEach(async () => { await act(async () => root.unmount()); box.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

describe('a part of the app that did not arrive', () => {
  it('is told in the language of the person, and loads the page again when the network is back', async () => {
    const reload = vi.fn(); vi.stubGlobal('location', { reload })
    language = 'es-ES'
    await show('Failed to fetch dynamically imported module: https://x/assets/a.js')
    expect(box.textContent).toContain('La aplicación no ha terminado de cargar')
    expect(box.textContent).not.toContain('assets/a.js')
    box.querySelector('button')!.click(); expect(reload).toHaveBeenCalledTimes(1)
    dispatchEvent(new Event('online')); expect(reload).toHaveBeenCalledTimes(2)
  })
  it('has the words of the four browsers, and three texts in ten languages', () => {
    for (const s of ['error loading dynamically imported module', 'Importing a module script failed.', 'Unable to preload CSS for /a.css']) expect(didNotArrive(new Error(s))).toBe(true)
    expect(didNotArrive(new Error('x is not a function'))).toBe(false)
    expect(Object.keys(NOT_ARRIVED)).toHaveLength(10)
    expect(Object.values(NOT_ARRIVED).every((l) => l.length === 3 && l.every((x) => x.trim()))).toBe(true)
  })
  it('any other fault is shown as before', async () => {
    await show('x is not a function')
    expect(box.textContent).toContain('boundary.title'); expect(box.textContent).toContain('x is not a function')
  })
})
