import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it } from 'vitest'
import { AskName } from './shared'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
it('the name is written whole: the box does not go away with its first letter', async () => {
  const box = document.body.appendChild(document.createElement('div')), names: string[] = []
  const Page = (): JSX.Element => { const [me, setMe] = useState(''); return <AskName me={me} setMe={(s) => { names.push(s); setMe(s) }} /> }
  await act(async () => createRoot(box).render(<Page />))
  const i = box.querySelector('input')!; await act(async () => i.focus())
  for (const s of ['C', 'Ca', 'Carmen']) await act(async () => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, s); i.dispatchEvent(new Event('input', { bubbles: true })) })
  expect(names).toEqual(['C', 'Ca', 'Carmen']); expect(box.querySelector('input')).toBe(i)
  await act(async () => i.blur()); expect(box.querySelector('input')).toBeNull()
})
