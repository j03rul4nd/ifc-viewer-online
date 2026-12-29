import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it } from 'vitest'
import { Linked, piecesOf } from './Linked'

it('an address in a message can be pressed, and the words around it stay as they were', async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const text = `Mira esto (https://example.com/a?b=1), y ${location.origin}/workspace/work.`, box = document.createElement('div'), root = createRoot(box)
  await act(async () => { root.render(<Linked text={text} />) })
  const [out, here] = [...box.querySelectorAll('a')]
  expect(box.textContent).toBe(text)
  expect([out.getAttribute('href'), out.target, out.rel]).toEqual(['https://example.com/a?b=1', '_blank', 'noopener noreferrer nofollow'])
  expect([here.getAttribute('href'), here.target]).toEqual([`${location.origin}/workspace/work`, ''])
  await act(async () => { root.unmount() })
})
it('what is not an address is left as text', () => {
  for (const x of ['', 'javascript:alert(1)', 'http://', 'file.ifc', 'a <b>c</b>']) expect(piecesOf(x).some((p) => p.to)).toBe(false)
  expect(piecesOf('https://es.wikipedia.org/wiki/Muro_(obra) y ya')[0].to).toBe('https://es.wikipedia.org/wiki/Muro_(obra)')
})
