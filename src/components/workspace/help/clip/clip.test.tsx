import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { readFileSync } from 'node:fs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import Clip, { type Scene } from './Clip'
import { hoursScene, sendScene, workScene } from './scenes'
import { clipT, DICT } from './strings'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const LANGS = ['en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th'], c = (l: string) => (t: string) => clipT(l, t)
const scenes = (l: string): Scene[] => [workScene(c(l)), hoursScene(c(l), l), sendScene(c(l))]
let root: Root | null = null, box: HTMLDivElement
const calm = (yes: boolean): void => { vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') ? yes : true, addEventListener() {}, removeEventListener() {} })) }
const show = async (s: Scene): Promise<void> => { root = createRoot(box); await act(async () => { root!.render(<div data-cover-card data-plays><Clip scene={s} /></div>) }) }
beforeEach(() => { vi.useFakeTimers(); vi.stubGlobal('IntersectionObserver', undefined); box = document.createElement('div'); document.body.append(box) })
afterEach(async () => { await act(async () => { root?.unmount() }); root = null; box.remove(); vi.useRealTimers(); vi.unstubAllGlobals() })
const moves = (): boolean => !!box.querySelector('[data-moves]'), button = (): HTMLButtonElement => box.querySelector('button')!

describe('the small clips', () => {
  it('are in the ten languages, and with respect in German', () => {
    const code = readFileSync('src/components/workspace/help/clip/scenes.tsx', 'utf8') + readFileSync('src/components/covers/Control.tsx', 'utf8'), said = new Set([...code.matchAll(/\bc\('([^']*)'\)/g)].map((m) => m[1]))
    expect([...said].filter((x) => !DICT[x])).toEqual([]); expect(Object.keys(DICT).filter((x) => !said.has(x))).toEqual([])
    for (const [en, l] of Object.entries(DICT)) { expect(l, en).toHaveLength(9); expect(l.every((t) => t.trim()), en).toBe(true); expect(l[3], en).not.toMatch(/\b(du|dich|dir|dein\w*)\b/i) }
  })
  it('last less than ten seconds, and every moment can be drawn in every language', async () => {
    root = createRoot(box)
    for (const l of LANGS) for (const s of scenes(l)) { expect(s.long).toBeLessThan(10_000); expect(s.best).toBeLessThan(s.long); expect(s.says.length).toBeGreaterThan(20); for (let t = 0; t <= s.long; t += 400) await act(async () => { root!.render(<>{s.draw(t)}</>) }) }
  }, 60_000)
  it('play when they were opened to be seen, and can be stopped', async () => {
    calm(false); await show(workScene(c('en'))); expect(moves()).toBe(true); expect(button().getAttribute('aria-label')).toBe('Pause')
    await act(async () => { button().click() }); expect(moves()).toBe(false); const seen = box.textContent
    await act(async () => { vi.advanceTimersByTime(3000) }); expect(box.textContent).toBe(seen)
    await act(async () => { button().click(); vi.advanceTimersByTime(500) }); expect(moves()).toBe(true)
  })
  it('are still for who asked for less movement, at the moment that says most, until they are pressed', async () => {
    calm(true); await show(workScene(c('en'))); expect(moves()).toBe(false); expect(box.textContent).toContain('Check the slab tomorrow Ana')
    await act(async () => { button().click() }); expect(moves()).toBe(true)
  })
})
