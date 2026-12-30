// What the pieces do, and not how they look: the list that opens instead of the
// one of the browser, the day that is written, the button that waits, the table.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, useRef, useState, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import Button from './Button'
import { readDay } from './day'
import { TextField } from './Fields'
import { watchHand } from './hand'
import SelectLists from './SelectList'
import Table from './Table'

let root: Root, box: HTMLDivElement, stop: () => void
const show = (x: ReactElement): void => act(() => root.render(x))
const by = <T extends HTMLElement = HTMLElement>(s: string): T => { const e = document.querySelector<T>(s); if (!e) throw new Error(`no ${s}`); return e }
const key = (el: Element, k: string): void => act(() => { el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })) })
const touch = (el: Element, pointerType: string): boolean => {
  let native = true
  act(() => { const p = new Event('pointerdown', { bubbles: true }); Object.assign(p, { pointerType, clientX: 1, clientY: 1 }); el.dispatchEvent(p); native = el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })) })
  return native
}
const write = (i: HTMLInputElement, v: string): void => act(() => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(i, v); i.dispatchEvent(new Event('input', { bubbles: true })) })
beforeEach(() => { box = document.createElement('div'); document.body.append(box); root = createRoot(box); stop = watchHand(box) })
afterEach(() => { act(() => root.unmount()); stop(); box.remove() })

function Page({ names, heard, off }: { names: string[]; heard: (v: string) => void; off?: number }): JSX.Element {
  const top = useRef<HTMLDivElement>(null), [v, setV] = useState(names[0])
  return <div ref={top}><select aria-label="Which" value={v} onChange={(e) => { setV(e.target.value); heard(e.target.value) }}>{names.map((n, i) => <option key={n} disabled={i === off}>{n}</option>)}</select><SelectLists box={top} /></div>
}
const options = (): string[] => [...document.querySelectorAll('[role=option]')].map((o) => o.textContent ?? '')

describe('the list that opens', () => {
  const few = ['Architecture', 'Structure', 'Piping'], many = Array.from({ length: 12 }, (_, i) => `Room ${i + 1}`).concat('Fontanería')
  it('opens with the mouse in place of the one of the browser, and who uses the select hears the change', () => {
    const heard = vi.fn(); show(<Page names={few} heard={heard} />)
    expect(touch(by('select'), 'mouse')).toBe(false)
    expect(options()).toEqual(few); expect(by('[role=option][aria-selected=true]').textContent).toBe('Architecture')
    act(() => document.querySelectorAll<HTMLElement>('[role=option]')[2].click())
    expect(heard).toHaveBeenCalledExactlyOnceWith('Piping'); expect(by<HTMLSelectElement>('select').value).toBe('Piping'); expect(options()).toEqual([]); expect(document.activeElement).toBe(by('select'))
  })
  it('leaves a finger the wheel of its phone', () => { show(<Page names={few} heard={vi.fn()} />); expect(touch(by('select'), 'touch')).toBe(true); expect(options()).toEqual([]) })
  it('is used with the keys alone, and passes over what cannot be chosen', () => {
    const heard = vi.fn(); show(<Page names={few} heard={heard} off={1} />); touch(box, 'mouse'); by('select').focus()
    key(by('select'), 'ArrowDown'); expect(options()).toHaveLength(3)
    key(document.activeElement!, 'ArrowDown'); key(document.activeElement!, 'Enter'); expect(heard).toHaveBeenCalledExactlyOnceWith('Piping')
  })
  it('Escape closes it, nothing changes, and what is around does not hear it', () => {
    const heard = vi.fn(), around = vi.fn(); addEventListener('keydown', around); show(<Page names={few} heard={heard} />); touch(box, 'mouse'); by('select').focus()
    key(by('select'), ' '); around.mockClear(); key(document.activeElement!, 'ArrowDown'); key(document.activeElement!, 'Escape')
    expect(options()).toEqual([]); expect(heard).not.toHaveBeenCalled(); expect(document.activeElement).toBe(by('select')); expect(around).not.toHaveBeenCalled(); removeEventListener('keydown', around)
  })
  it('a letter goes to the one that begins with it; with many there is a search that forgives the accents', () => {
    const heard = vi.fn(); show(<Page names={few} heard={heard} />); touch(box, 'mouse'); by('select').focus(); key(by('select'), ' '); expect(document.querySelector('[role=combobox]')).toBeNull(); key(document.activeElement!, 'p'); key(document.activeElement!, 'Enter'); expect(heard).toHaveBeenLastCalledWith('Piping')
    act(() => root.unmount()); root = createRoot(box); show(<Page names={many} heard={heard} />); by('select').focus(); key(by('select'), ' '); const s = by<HTMLInputElement>('[role=combobox]')
    write(s, 'fontaneria'); expect(options()).toEqual(['Fontanería']); key(s, 'Enter'); expect(heard).toHaveBeenLastCalledWith('Fontanería')
  })
})

describe('a day as it is said', () => {
  const at = '2026-12-27' // a Sunday
  it.each([['es', 'mañana', '2026-12-28'], ['es', 'vie', '2027-01-01'], ['es', '12/1', '2027-01-12'], ['en-GB', '12/1', '2027-01-12'], ['en-US', '1/12', '2027-01-12'], ['de', '12.1.', '2027-01-12'], ['de', 'Freitag', '2027-01-01'], ['ja', '明日', '2026-12-28'], ['fr', 'tomorrow', '2026-12-28'], ['es', '2027-02-03', '2027-02-03']])('%s: %s', (l, s, d) => expect(readDay(s, l, at)).toBe(d))
  it.each(['31/2', 'casa', 'mañana casa', '2027-02-41', ''])('“%s” is not a day', (s) => expect(readDay(s, 'es', at)).toBeNull())
})

describe('the rest', () => {
  it('a field says what is wrong on leaving, and is quiet while it is written', () => {
    const F = (): JSX.Element => { const [v, setV] = useState(''); return <TextField label="Name" value={v} onChange={setV} check={(s) => (s.length < 3 ? 'Too short' : '')} /> }
    show(<F />); const i = by<HTMLInputElement>('input'); write(i, 'a'); expect(document.querySelector('[role=alert]')).toBeNull()
    act(() => { i.focus(); i.blur() }); expect(by('[role=alert]').textContent).toBe('Too short'); expect(i.getAttribute('aria-invalid')).toBe('true')
    write(i, 'ab'); expect(document.querySelector('[role=alert]')).toBeNull()
  })
  it('a button that works says so and is not pressed twice', () => {
    const go = vi.fn(); show(<Button look="main" onClick={go}>Save</Button>); act(() => by('button').click())
    show(<Button look="main" onClick={go} busy="Saving…">Save</Button>); act(() => by('button').click()); expect(go).toHaveBeenCalledTimes(1); expect(by('button').getAttribute('aria-busy')).toBe('true')
  })
  it('a table is ordered by its head: up, down and as it came', () => {
    const rows = [{ n: 'B 10', v: 2 }, { n: 'B 9', v: 30 }, { n: 'A', v: 4 }], seen = (): string[] => [...document.querySelectorAll('tbody tr')].map((r) => r.firstElementChild!.textContent!), press = (i: number): void => act(() => document.querySelectorAll<HTMLElement>('thead button')[i].click())
    show(<Table rows={rows} rowKey={(r) => r.n} primary={(r) => r.n} primaryHeader="Name" primarySort={(r) => r.n} columns={[{ key: 'v', header: 'Size', align: 'right', cell: (r) => r.v, sort: (r) => r.v }]} />)
    press(0); expect(seen()).toEqual(['A', 'B 9', 'B 10']); press(1); expect(seen()).toEqual(['B 10', 'A', 'B 9']); expect(document.querySelectorAll('th')[1].getAttribute('aria-sort')).toBe('ascending')
    press(1); expect(seen()).toEqual(['B 9', 'A', 'B 10']); press(1); expect(seen()).toEqual(['B 10', 'B 9', 'A'])
  })
})
