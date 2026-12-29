import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { LINK_KINDS } from '../../../lib/workspace/links/link'
import { PIECES, STATES, THINGS } from './draw'
import Sign from './Sign'
import { isOurs, ofClass, ofLink, SIGNS, type Thing } from './signs'

const html = (s: string): string => s.replace(/(class|data-sign)="[^"]*"/g, '')
describe('one sign for each thing', () => {
  it('no two things, pieces or states have the same drawing', () => {
    const all = [...(Object.keys(SIGNS) as Thing[]).map((k) => renderToStaticMarkup(<Sign of={k} />)), ...Object.keys(PIECES).map((k) => renderToStaticMarkup(<Sign piece={k as keyof typeof PIECES} />)), ...Object.keys(STATES).map((k) => renderToStaticMarkup(<Sign state={k as keyof typeof STATES} />))].map(html)
    expect(new Set(all).size).toBe(all.length)
  })
  it('every kind of link has one', () => { for (const k of LINK_KINDS) expect(SIGNS[ofLink(k)], k).toBeTruthy() })
  it('ours stay inside their square', () => {
    for (const [k, d] of Object.entries({ ...THINGS, ...PIECES, ...STATES })) {
      // The moves that say a place, not the ones that say how far.
      for (const m of (d as readonly string[]).join(' ').matchAll(/M(-?[\d.]+)[ ,](-?[\d.]+)/g)) { expect(Number(m[1]), k).toBeGreaterThanOrEqual(1); expect(Number(m[1]), k).toBeLessThanOrEqual(23); expect(Number(m[2]), k).toBeGreaterThanOrEqual(1); expect(Number(m[2]), k).toBeLessThanOrEqual(23) }
    }
    expect(Object.values(SIGNS).filter(isOurs).length).toBe(Object.keys(THINGS).length)
  })
  it('is not read aloud beside its word, and says its name without one', () => { expect(renderToStaticMarkup(<Sign of="model" />)).toContain('aria-hidden="true"'); expect(renderToStaticMarkup(<Sign of="model" label="Model" />)).toContain('aria-label="Model"') })
  it('a piece by its class, and none for what has none', () => { expect(ofClass('IfcWallStandardCase')).toBe('wall'); expect(ofClass('IfcSlab')).toBe('slab'); expect(ofClass('IfcBearing')).toBeNull(); expect(ofClass('IfcBuildingElementProxy')).toBeNull() })
})
