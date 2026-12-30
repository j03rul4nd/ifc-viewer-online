// @vitest-environment node
import { readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { transform } from 'esbuild'
import { describe, expect, it } from 'vitest'
import { THINGS } from './draw'
import { GESTURES } from './gestures'
import { SIGNS } from './signs'

const still = (f: Keyframe): boolean => (f.transform === undefined || f.transform === 'none') && (f.opacity === undefined || f.opacity === 1) && (f.strokeDashoffset === undefined || f.strokeDashoffset === 0)
describe('the gesture of each sign (docs/ALIVE.md)', () => {
  it('every kind of thing has one', () => { expect(Object.keys(SIGNS).filter((k) => !GESTURES[k])).toEqual([]) })
  it('begins and ends in the still drawing', () => { for (const [k, l] of Object.entries(GESTURES)) for (const [, f] of l) { expect(still(f[0]), k).toBe(true); expect(still(f[f.length - 1]), k).toBe(true) } })
  it('is over in 420 ms, and is never so short that it is a flicker', () => { for (const [k, l] of Object.entries(GESTURES)) { const t = Math.max(...l.map(([, , ms = 300, after = 0]) => ms + after)); expect(t, k).toBeLessThanOrEqual(420); expect(t, k).toBeGreaterThanOrEqual(180) } })
  it('moves lines that are there, and only by what costs nothing', () => {
    for (const [k, l] of Object.entries(GESTURES)) for (const [parts, frames] of l) {
      const d = (THINGS as Record<string, readonly string[]>)[k], n = d?.[0].split(/(?=M)/).length
      if (n) for (const p of parts) expect(p === 99 ? !!d[1] : p < n, `${k} ${p}`).toBe(true)
      for (const f of frames) expect(Object.keys(f).filter((x) => !['transform', 'opacity', 'strokeDashoffset', 'transformOrigin', 'offset', 'easing'].includes(x)), k).toEqual([])
    }
  })
  it('all of them weigh less than 8 KB', async () => { const { code } = await transform(readFileSync(new URL('./gestures.ts', import.meta.url), 'utf8') + readFileSync(new URL('./alive.ts', import.meta.url), 'utf8').replace(/^import .*$/gm, ''), { loader: 'ts', minify: true }).catch(async () => transform(readFileSync(new URL('./gestures.ts', import.meta.url), 'utf8'), { loader: 'ts', minify: true })); const kb = gzipSync(code).length / 1024; console.log('gestures', kb.toFixed(1), 'KB'); expect(kb).toBeLessThan(8) })
})
