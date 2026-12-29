// ─── the scale of the workspace ───────────────────────────────────────────────
// docs/CRAFT.md: letters of 12, 13, 15 and 20, radii of 6, 8 and 12, controls of
// 28, 34 and 44. Sixteen sizes came one at a time, each for a good reason. A new
// one is not written, and the old ones can only go down (kit-guard.baseline.json).

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
// @ts-expect-error plain .mjs helper, no types
import { BASE, CSS, classesOf, css, files, height, HEIGHTS, outside, radius, RADII, TEXT, text } from './kit-scale.mjs'

type Out = { text: number; radius: number; height: number }
const list = files() as { name: string; src: string }[], base = JSON.parse(readFileSync(BASE, 'utf8')) as Record<string, number[]>
const WORDS = ['letters', 'radii', 'heights of a control'], RIGHT = [TEXT, RADII, HEIGHTS] as number[][]

describe('the scale of the workspace', () => {
  it('sees what it says it sees', () => {
    expect(outside('text-[12.5px] sm:!text-[14px] text-[13px] rounded-[10px] rounded-t-[16px] rounded-[8px] sm:h-[32px] min-h-[38px] h-[44px] h-[420px] max-w-[62ch] text-[9px]')).toEqual({ text: 2, radius: 2, height: 2 })
    for (let n = 10; n < 60; n += 0.5) expect(TEXT).toContain(text(n))
    for (let n = 4; n < 30; n++) expect(RADII).toContain(radius(n))
    for (let n = 24; n < 60; n++) expect(HEIGHTS).toContain(height(n))
  })
  it('no file has a new size, radius or height out of it', () => {
    const more = list.flatMap(({ name, src }) => { const o = outside(src) as Out, was = base[name] ?? [0, 0, 0]; return [o.text, o.radius, o.height].flatMap((n, i) => (n > was[i] ? [`${name}: ${n} ${WORDS[i]} that are not ${RIGHT[i].join(', ')} (there were ${was[i]})`] : [])) })
    expect(more, 'Use a piece of ./kit or a step of the scale (docs/CRAFT.md).').toEqual([])
  })
  it('a card that the browser skips off screen lets its menu out', () => {
    // content-visibility holds what is fixed inside: the menu of a paper opened 683 px to the right, out of the screen.
    const shut = list.filter(({ src }) => /content-visibility:auto|contentVisibility: 'auto'/.test(src) && /<Pop\b|\bmenu\(/.test(src) && !src.includes('has-[[aria-expanded=true]]:[content-visibility:visible]'))
    expect(shut.map((x) => x.name)).toEqual([])
  })
  it('the pieces themselves have none', () => { for (const { name, src } of list) if (name.startsWith('kit/')) expect(outside(src), name).toEqual({ text: 0, radius: 0, height: 0 }) })
  it('what the old ones are drawn as is up to date', () => {
    // Only what is missing: a class that is not used any more does no harm, and three branches would break each other.
    const now = readFileSync(CSS, 'utf8'), want = (css(list) as string).split('\n').filter((l) => l && !now.includes(l))
    expect(want, 'Run: node scripts/kit-scale.mjs').toEqual([])
    expect(classesOf('sm:!h-[32px]')[0]).toMatchObject({ at: 'sm', strong: true, name: 'h', n: 32 })
  })
})
