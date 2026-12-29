// @vitest-environment jsdom
import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { readdirSync, readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DICT } from './strings'

vi.mock('../../../lib/evidence/flag', () => ({ isSiteOn: () => true }))
vi.mock('../sections/round/on', () => ({ useRoundOn: () => true }))
import Tip, { endTip } from './Tip'

const dir = 'src/components/workspace/tips/', source = readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !/strings|\.test\./.test(f)).map((f) => readFileSync(dir + f, 'utf8')).join('\n')
describe('the words of the tips', () => {
  it('are in the ten languages, none missing and none left over, with the same blanks', () => {
    const said = new Set([...source.matchAll(/(?:\bt\(|\/\* t \*\/ )'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]))
    expect([...said].sort()).toEqual(Object.keys(DICT).sort())
    for (const [en, l] of Object.entries(DICT)) { expect(l, en).toHaveLength(9); for (const t of l) { expect(t.trim(), en).toBeTruthy(); expect(t.includes('{{name}}'), t).toBe(en.includes('{{name}}')) } }
  })
  it('in German they are said with respect', () => { for (const l of Object.values(DICT)) expect(l[3]).not.toMatch(/\b(du|dich|dir|dein|deine|deinen)\b/i) })
})

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
let host: HTMLElement, root: Root
const tips = (): HTMLElement[] => [...host.querySelectorAll<HTMLElement>('[data-testid=tip]')], show = (e: ReactElement): void => act(() => root.render(e))
const again = (e: ReactElement): void => { act(() => root.unmount()); root = createRoot(host); show(e) }, press = (text: string): void => act(() => [...host.querySelectorAll('button')].find((b) => b.textContent === text || b.getAttribute('aria-label') === text)!.click())
describe('the line', () => {
  beforeEach(() => { localStorage.clear(); host = document.createElement('div'); document.body.append(host); root = createRoot(host) }); afterEach(() => { act(() => root.unmount()); host.remove() })
  it('comes at its moment and not before; doing it is the end of it', () => {
    const go = vi.fn(); show(<Tip id="two-versions" when={false} onAct={go} />); expect(tips()).toEqual([])
    show(<Tip id="two-versions" when onAct={go} />); press('See what changed'); expect(go).toHaveBeenCalledOnce(); expect(tips()).toEqual([])
    again(<Tip id="two-versions" when onAct={go} />); expect(tips()).toEqual([])
  })
  it('only one of them in a day, and closed it does not come back', () => {
    show(<><Tip id="two-versions" when /><Tip id="drop-it" when /></>); expect(tips()).toHaveLength(1)
    press('Close and do not say it again'); expect(tips()).toEqual([]); again(<Tip id="drop-it" when />); expect(tips()).toEqual([])
  })
  it('what was done by itself is not told', () => { show(<Tip id="drop-it" when />); expect(tips()).toHaveLength(1); act(() => endTip('drop-it')); expect(tips()).toEqual([]) })
})
