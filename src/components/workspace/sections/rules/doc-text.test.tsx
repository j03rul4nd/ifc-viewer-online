// The page says "in bold" only when there is something in bold.
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import DocText from './DocText'

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
Element.prototype.scrollTo = () => undefined

it('a date and a name of data are in bold in their sentence, and a page without any does not promise it', () => {
  const box = document.body.appendChild(document.createElement('div')), root = createRoot(box)
  const pages = ['Primero va una frase cualquiera, sin nada. El plan se entregará a los 30 días de la firma.\nCódigo\u200301_01_OBRA\u2003Texto', 'Una página de relleno.']
  act(() => root.render(<DocText name="x.pdf" pages={pages} seen={[{ page: 1, hit: '30 días', before: 'entregará a los ', what: 'date' }, { hit: '01_01_OBRA', what: 'data' }]} at={1} onRule={() => undefined} onClose={() => undefined} />))
  expect([...document.querySelectorAll('strong')].map((x) => [x.textContent, x.title])).toEqual([['30 días', 'A date'], ['01_01_OBRA', 'Name of a piece of data']])
  expect(document.body.textContent).toContain('In bold, what we found')
  act(() => document.querySelector<HTMLButtonElement>('button[aria-label="Next page"]')!.click())
  expect(document.querySelectorAll('strong')).toHaveLength(0); expect(document.body.textContent).toContain('Nothing is marked on this page'); expect(document.body.textContent).not.toContain('In bold')
  act(() => root.unmount()); box.remove()
})
