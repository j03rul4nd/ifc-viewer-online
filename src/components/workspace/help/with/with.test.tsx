// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { readdirSync, readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { WITH } from '../../../../lib/workspace/help/with'
import { doWith } from './run'
import { DICT } from './strings'
import WithMe from './WithMe'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const dir = 'src/components/workspace/help/with/', source = readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !/strings|\.test\./.test(f)).map((f) => readFileSync(dir + f, 'utf8')).join('\n')
describe('its words', () => {
  it('are in the ten languages, none missing and none left over, with the same blanks', () => {
    const said = new Set([...source.matchAll(/\bg\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1])); for (const w of Object.values(WITH)) for (const s of w.steps) said.add(s.say)
    expect([...said].sort()).toEqual(Object.keys(DICT).sort())
    const blanks = (s: string): string => [...s.matchAll(/\{\{\w+\}\}/g)].map((m) => m[0]).sort().join()
    for (const [en, l] of Object.entries(DICT)) { expect(l, en).toHaveLength(9); for (const t of l) { expect(t.trim(), en).toBeTruthy(); expect(blanks(t), t).toBe(blanks(en)) } }
  })
  it('in German they are said with respect', () => { for (const l of Object.values(DICT)) expect(l[3]).not.toMatch(/\b(du|dich|dir|dein|deine|deinen)\b/i) })
})
describe('it waits for the hand of the person', () => {
  let host: HTMLElement, page: HTMLElement, root: Root
  const says = (): string => document.querySelector('[data-testid=with-me]')?.textContent ?? '', frame = (): Promise<void> => act(async () => { await new Promise((r) => setTimeout(r, 40)) })
  beforeEach(() => {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ left: 10, top: 100, right: 110, bottom: 140, width: 100, height: 40, x: 10, y: 100, toJSON: () => ({}) } as DOMRect)
    page = document.createElement('div'); host = document.createElement('div'); document.body.append(page, host); root = createRoot(host); act(() => root.render(<WithMe />))
  })
  afterEach(() => { act(() => { doWith(null); root.unmount() }); host.remove(); page.remove(); vi.restoreAllMocks() })
  it('writing, opening and choosing: each one by itself, and it is said that it is over', async () => {
    page.innerHTML = '<form data-do="line"><input></form><button data-do="row">A</button>'; const form = page.querySelector('form')!; form.addEventListener('submit', (e) => e.preventDefault())
    act(() => doWith('work')); await frame(); expect(says()).toContain('Write what has to be done'); expect(document.querySelector('.with-ring')).toBeTruthy()
    // Nothing written: nothing was done.
    act(() => form.requestSubmit()); await frame(); expect(says()).toContain('Write what')
    page.querySelector('input')!.value = 'Order the steel'; act(() => form.requestSubmit()); await frame(); expect(says()).toContain('Press the line')
    page.insertAdjacentHTML('beforeend', '<div data-do="who">Nobody</div>'); act(() => page.querySelector<HTMLElement>('[data-do=row]')!.click()); await frame(); expect(says()).toContain('choose who')
    act(() => page.querySelector<HTMLElement>('[data-do=who]')!.click()); await frame(); expect(says()).toContain('choose who')
    page.querySelector('[data-do=who]')!.textContent = 'Leila'; await frame(); expect(says()).toContain('Done.')
  })
  it('Escape leaves it, but the window that is on top closes first', async () => {
    page.innerHTML = '<button data-do="bring">x</button>'; act(() => doWith('projects')); await frame(); expect(says()).toContain('Press here')
    const esc = (): void => act(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
    page.insertAdjacentHTML('beforeend', '<div role="dialog" aria-modal="true"></div>'); esc(); expect(says()).not.toBe('')
    page.querySelector('[role=dialog]')!.remove(); esc(); expect(says()).toBe('')
  })
})
