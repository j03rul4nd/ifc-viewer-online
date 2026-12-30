// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

vi.mock('./LargeFileDoor', () => ({
  default: ({ sizeMb, file, onClose }: { sizeMb: number; file: File | null; onClose: () => void }) =>
    <button data-door onClick={onClose}>{`${file?.name ?? 'email'} ${sizeMb}`}</button>,
}))
import { useLargeFileDoors, type LargeFileFailure } from './useLargeFileDoors'

let host: HTMLElement, root: Root, offer: (f: LargeFileFailure) => void
function Probe() { const d = useLargeFileDoors(); offer = d.offer; return <>{d.door}</> }
beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  host = document.body.appendChild(document.createElement('div')); root = createRoot(host)
  act(() => root.render(<Probe />))
})
afterEach(() => { act(() => root.unmount()); host.remove(); vi.unstubAllGlobals() })
const doors = () => [...host.querySelectorAll<HTMLButtonElement>('[data-door]')].map((b) => b.textContent)
const close = () => act(() => host.querySelector<HTMLButtonElement>('[data-door]')!.click())
const file = (n: string) => new File(['x'], n)

it('a second file that fails gets its answer too, also after the first was closed', () => {
  act(() => offer({ sizeMb: 300, file: file('a.ifc') }))
  expect(doors()).toEqual(['a.ifc 300'])
  close()
  expect(doors()).toEqual([])
  act(() => offer({ sizeMb: 300, file: file('b.ifc') }))
  expect(doors()).toEqual(['b.ifc 300'])
  close()
  act(() => offer({ sizeMb: 250, file: null }))
  act(() => offer({ sizeMb: 250, file: null }))
  close()
  expect(doors()).toEqual(['email 250'])
})

it('one at a time: the open one stays, the next waits, and a retry of the same file is not repeated', () => {
  const a = file('a.ifc')
  act(() => { offer({ sizeMb: 300, file: a }); offer({ sizeMb: 200, file: file('b.ifc') }); offer({ sizeMb: 300, file: a }) })
  expect(doors()).toEqual(['a.ifc 300'])
  close()
  expect(doors()).toEqual(['b.ifc 200'])
  close()
  expect(doors()).toEqual([])
})

it('the app offers it on every failure: no once-a-session switch', () => {
  const app = readFileSync(resolve(__dirname, '../../App.tsx'), 'utf8')
  const condition = app.split('\n').find((l) => l.includes('LARGE_FILE_FAKE_DOOR_MB) &&'))!
  expect(condition).toContain('largeFileDoorOkRef.current')
  expect(condition).not.toMatch(/shown/i)
})
