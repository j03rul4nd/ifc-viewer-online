import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const saved = vi.hoisted(() => vi.fn())
vi.mock('../../../../../lib/share-file', async (all) => ({ ...(await all<object>()), downloadFile: saved }))
import PageOut from './PageOut'

// How the page for the client leaves, with a device that can send files and with one that cannot.
let box: HTMLDivElement, root: Root
const paper = { html: '<p>It goes well.</p>', text: 'It goes well.' }
const show = async (making = false): Promise<void> => { await act(async () => root.render(<PageOut name="Café: 1/2" paper={paper} making={making} />)) }
const names = (): string[] => [...document.querySelectorAll('button')].map((b) => b.textContent ?? '')
const press = async (t: string): Promise<void> => { await act(async () => { [...document.querySelectorAll('button')].find((b) => b.textContent === t)!.click() }) }
const device = (share?: (d: { files: File[] }) => Promise<void>): void => { Object.defineProperty(navigator, 'share', { value: share, configurable: true }); Object.defineProperty(navigator, 'canShare', { value: share && (() => true), configurable: true }) }
beforeEach(() => { vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); saved.mockClear(); box = document.body.appendChild(document.createElement('div')); root = createRoot(box) })
afterEach(async () => { await act(async () => root.unmount()); box.remove(); device(); vi.unstubAllGlobals() })

it('a device that cannot send files: printing is first, as before', async () => {
  device(); await show(); expect(names()).toEqual(['Print or save as PDF', 'Save as a file', 'Copy text'])
})
it('a device that can: it is sent from here, with a name that every system takes, and nothing is said to have arrived', async () => {
  const share = vi.fn(async (_: { files: File[] }) => {}); device(share); await show(); expect(names()[0]).toBe('Send to the client')
  await press('Send to the client'); const f = share.mock.calls[0][0].files[0]
  expect(f.type).toBe('text/html'); expect(f.name).toMatch(/^Café 1 2 \d{4}-\d\d-\d\d\.html$/); expect(document.querySelector('[role=status]')!.textContent).toBe(''); expect(saved).not.toHaveBeenCalled()
})
it('closing the sheet is an answer; any other fault keeps the file', async () => {
  device(async () => { throw new DOMException('', 'AbortError') }); await show(); await press('Send to the client'); expect(saved).not.toHaveBeenCalled()
  device(async () => { throw new DOMException('', 'NotAllowedError') }); await press('Send to the client'); expect(saved).toHaveBeenCalledTimes(1); expect(document.body.textContent).toContain('Saved: one file')
})
it('waits for the pictures', async () => { device(async () => {}); await show(true); expect(document.querySelector('button')!.disabled).toBe(true) })
