// @vitest-environment node
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { hexToOklch, oklchToHex } from '../client-pages/config'
import { accentOf, GROUNDS, movedOf, nearState, pairsOf, sheetOf, THEMES } from './accent'

const under = (hex: string): string[] => THEMES.flatMap((t) => pairsOf(accentOf(hex, t), t).filter((p) => p.ratio < p.min).map((p) => `${hex} ${t} ${p.what} ${p.a}/${p.b} ${p.ratio.toFixed(2)}`))
describe('the colour of a brand, readable', () => {
  it('measures against what the workspace is really drawn on', () => {
    const css = readFileSync('src/components/workspace/kit/ground.css', 'utf8'), root = readFileSync('src/index.css', 'utf8').toLowerCase()
    for (const t of THEMES) {
      const block = css.slice(css.indexOf(`[data-theme="${t}"] :is([data-kit]`)).split('}')[0], of = (v: string): string => new RegExp(`${v}: (#[0-9a-f]{6})`).exec(block)![1]
      const g = GROUNDS[t]; expect([of('--bg'), of('--surface'), of('--surface-2'), of('--border'), of('--text'), of('--text-dim'), of('--text-faint')]).toEqual([g.bg, g.surface, g.raised, g.border, g.text, g.dim, g.faint])
      for (const c of g.more) expect(root).toContain(c)
    }
  })
  it('no pair is under its limit, whatever the colour: 2,000 of them', () => {
    const bad: string[] = []; let n = 0
    for (let h = 0; h < 360; h += 9) for (const l of [0.05, 0.15, 0.25, 0.35, 0.45, 0.55, 0.62, 0.7, 0.82, 0.97]) for (const c of [0.005, 0.03, 0.09, 0.16, 0.3]) { n++; bad.push(...under(oklchToHex({ l, c, h }))) }
    expect(n).toBe(2000); expect(bad.slice(0, 5)).toEqual([]); expect(bad).toHaveLength(0)
  })
  it('a bright yellow stays yellow on white, with dark letters and a line round it', () => {
    const a = accentOf('#ffd400', 'light')
    expect(a.fill).toBe('#ffd400'); expect(a.on).toBe('#111111'); expect(a.edge).not.toBe(a.fill); expect(Math.abs(hexToOklch(a.text).h - hexToOklch('#ffd400').h)).toBeLessThan(6)
    expect(accentOf('#ffd400', 'dark').fill).toBe('#ffd400')
  })
  it('a navy comes up on black, and it is said', () => {
    expect(accentOf('#12355b', 'light').fill).toBe('#12355b')
    expect(movedOf('#12355b')).toMatchObject([{ theme: 'dark', from: '#12355b', way: 'lighter' }])
    expect(movedOf('#ffd400')).toMatchObject([{ theme: 'light', way: 'darker', only: 'text' }])
  })
  it('a brand without colour is ink on paper', () => { expect(accentOf('#000000', 'light')).toMatchObject({ fill: GROUNDS.light.text, on: '#ffffff' }); expect(accentOf('#ffffff', 'dark')).toMatchObject({ fill: GROUNDS.dark.text, on: '#111111' }); expect(movedOf('#000000')).toEqual([]) })
  it('knows when it is the colour of a state', () => { expect(['#b3261e', '#1e7a46', '#f2af48', '#12355b', '#555555'].map(nearState)).toEqual(['danger', 'ok', 'warn', null, null]) })
  it('the sheet holds colours and nothing else', () => { expect(sheetOf('#12355b')).toMatch(/^(:root\[data-theme="\w+"\],\[data-theme="\w+"\]\{(--[a-z-]+:#[0-9a-f]{6}!important;?)+\})+$/); expect(sheetOf('red}body{display:none')).not.toContain('display') })
})
