// Each document keeps what was done in it: opening another does not take it away.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { strToU8, zipSync } from 'fflate'

vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
vi.stubGlobal('IDBKeyRange', { bound: (a: string, b: string) => [a, b] })
const db = vi.hoisted(() => new Map<string, { id: string }>())
vi.mock('../round/doing', async (o) => ({
  ...(await o<object>()),
  doing: async (_: string, run: (os: unknown) => { result: unknown }) => run({ getAll: ([a, b]: [string, string]) => ({ result: [...db.values()].filter((x) => x.id >= a && x.id <= b) }) }).result,
  changeRow: async (id: string, f: (x: unknown) => { id: string } | null) => { const v = f(db.get(id)); if (v) db.set(id, structuredClone(v)); else db.delete(id) },
}))
vi.mock('../../../covers/WhatItDoes', () => ({ FunctionPicture: () => null }))

const word = (name: string, ...lines: string[]): File => new File([new Uint8Array(zipSync({ 'word/document.xml': strToU8(`<w:document>${lines.map((l) => `<w:p><w:r><w:t>${l}</w:t></w:r></w:p>`).join('')}</w:document>`) }))], name)
const A = (): File => word('A.docx', 'Cada elemento del modelo deberá llevar su código de clasificación Uniclass.', 'Cada elemento deberá indicar en una propiedad su resistencia al fuego.'), B = (): File => word('B.docx', 'Todos los elementos del modelo deberán llevar el código de clasificación OmniClass.')
let box: HTMLElement, root: Root
const wait = (ms = 40): Promise<void> => act(async () => { await new Promise((f) => setTimeout(f, ms)) })
const start = async (): Promise<void> => {
  const { default: AskTab } = await import('./AskTab')
  box = document.body.appendChild(document.createElement('div')); root = createRoot(box)
  await act(async () => { root.render(<AskTab model={null} bar={null} onModelFile={() => undefined} addSet={() => true} author={() => 'x'} onLibrary={() => undefined} library={[]} describe={() => ''} onSet={() => undefined} />) })
  await wait()
}
const drop = async (f: File): Promise<void> => {
  const i = box.querySelector<HTMLInputElement>('input[type="file"]')!
  Object.defineProperty(i, 'files', { value: [f], configurable: true })
  act(() => { i.dispatchEvent(new Event('change', { bubbles: true })) })
  await vi.waitFor(async () => { await wait(20); if (box.querySelector('h2')?.textContent !== f.name) throw new Error('not yet') }, { timeout: 20_000 })
}
const ticks = (): boolean[] => [...box.querySelectorAll<HTMLInputElement>('li input[type="checkbox"]')].map((x) => x.checked)
const press = async (t: string): Promise<void> => { const b = [...box.querySelectorAll('button')].find((x) => (x.getAttribute('aria-label') ?? x.textContent)?.startsWith(t)); if (!b) throw new Error(`no ${t}: ${box.textContent}`); act(() => b.click()); await wait() }
const close = (): void => { act(() => root.unmount()); box.remove() }
beforeEach(() => { db.clear(); history.replaceState(null, '', '/workspace/rules/ask') })
afterEach(close)

it('a second document goes next to the first, that comes back as it was left', async () => {
  await start(); await drop(A()); expect(ticks()).toEqual([true, true])
  act(() => box.querySelector<HTMLInputElement>('li input')!.click()); expect(ticks()).toEqual([false, true])
  await drop(B()); expect(ticks()).toEqual([true])
  expect(box.querySelector('[data-testid="shelf"]')?.textContent).toContain('Go on with A.docx · 1 ticked')
  await press('Go on with A.docx'); expect(ticks()).toEqual([false, true]); expect(box.querySelector('[data-testid="shelf"]')?.textContent).toContain('B.docx')
  // The same file chosen again is not a new one.
  await press('Go on with B.docx'); await drop(A()); expect(ticks()).toEqual([false, true]); expect(box.textContent).toContain('it is as you left it')
})
it('with another file of the same name and other words, nothing is mixed', async () => {
  await start(); await drop(A()); act(() => box.querySelector<HTMLInputElement>('li input')!.click())
  await drop(B()); await drop(word('A.docx', 'Todos los elementos del modelo deberán llevar el código de clasificación GuBIMClass.'))
  expect(ticks().every(Boolean)).toBe(true); expect(box.querySelectorAll('[data-testid="shelf"] > span')).toHaveLength(2)
})
it('all of them are there after closing, and one taken out can be put back', async () => {
  await start(); await drop(A()); act(() => box.querySelector<HTMLInputElement>('li input')!.click()); await drop(B()); await wait(350); close()
  await start(); expect(box.querySelector('h2')?.textContent).toBe('B.docx')
  await press('Take out A.docx'); expect(box.textContent).not.toContain('Go on with'); expect(document.activeElement?.textContent).toBe('Undo'); expect(db.size).toBe(1)
  await press('Undo'); await press('Go on with A.docx'); expect(ticks()).toEqual([false, true])
})
it('the one kept by the version of before still opens', async () => {
  await start(); await drop(A()); await wait(350); close()
  const [row] = [...db.values()] as Array<{ id: string; reading: { id?: string } }>; db.clear(); delete row.reading.id; db.set('#reading', { ...row, id: '#reading' })
  await start(); expect(box.querySelector('h2')?.textContent).toBe('A.docx')
  await drop(B()); await wait(350); expect([...db.keys()].filter((k) => k === '#reading')).toHaveLength(1); expect(db.size).toBe(2)
})
