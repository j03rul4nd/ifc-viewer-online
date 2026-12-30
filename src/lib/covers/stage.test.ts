import { describe, expect, it } from 'vitest'
import type { V3 } from './camera'
import { apart, judge, NOTE, uncovered } from './measure'
import { SPACE, type Model } from './read'
import { drawnFor, whyNot } from './stage'

const model = (o: Partial<Model>): Model => ({ guids: 'a\nb\nc\nd', classes: '', storeys: [{ name: 'P1', z: 0, guid: 'S1' }], storey: Int16Array.from([0, 0, -1, 0]), flags: Uint16Array.from([0, 0, 0, SPACE]), wholes: '', bare: '', light: '', ...o }) as unknown as Model

describe('who is who in a file', () => {
  it('an element is itself, an assembly its parts, and a floor what is on it, without its air', () => {
    const m = model({ wholes: 'ROOF\nROOF>HOUSE\n\n' })
    expect(drawnFor(m, 'b')).toEqual([1]); expect(drawnFor(m, 'ROOF')).toEqual([0, 1]); expect(drawnFor(m, 'HOUSE')).toEqual([1]); expect(drawnFor(m, 'S1')).toEqual([0, 1]); expect(drawnFor(m, 'x')).toEqual([]); expect(drawnFor(m, '')).toEqual([])
  })
  it('says why there is nothing: without a shape, left out for its size, or not in the file', () => {
    const m = model({ bare: 'n1', light: 'h1' })
    expect(whyNot([m], ['n1'])).toBe('no-shape'); expect(whyNot([m], ['h1'])).toBe('heavy'); expect(whyNot([m], ['z'])).toBe('gone')
  })
})

describe('the mark of a finished picture', () => {
  const { w, h } = NOTE, red: V3 = [0.86, 0.27, 0.18], grey: V3 = [0.85, 0.85, 0.85]
  /** A square of a colour on another, with its side as a share of the height. */
  const mark = (side: number, ink: V3, wall: V3, o: { hidden?: boolean; at?: number } = {}): number => {
    const rgba = new Uint8Array(w * h * 4), ids = new Uint32Array(w * h), alone = new Uint32Array(w * h), s = Math.round(side * h), x0 = o.at ?? Math.round((w - s) / 2), y0 = Math.round((h - s) / 2)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, on = x >= x0 && x < x0 + s && y >= y0 && y < y0 + s, c = on && !o.hidden ? ink : wall; ids[i] = on && !o.hidden ? 1 : 2; if (on) alone[i] = 1; rgba.set([...c.map((v) => Math.round(v * 255)), 255], i * 4) }
    return judge({ w, h, rgba, ids, alone, group: (i) => (i === 0 ? 0 : -1), place: 1 }).mark
  }
  it('is high when it is big, seen and of another colour, and low if any of them fails', () => {
    const good = mark(0.4, red, grey); expect(good).toBeGreaterThan(8)
    for (const bad of [mark(0.02, red, grey), mark(0.4, red, [0.84, 0.28, 0.2]), mark(0.4, red, grey, { hidden: true })]) expect(bad).toBeLessThan(good / 2)
  })
  it('knows that red and green are the same for some', () => { expect(apart([0.6, 0.45, 0.2], [0.42, 0.52, 0.2], 'protan')).toBeLessThan(apart([0.6, 0.45, 0.2], [0.42, 0.52, 0.2])) })
  it('says what covers it', () => { const u = uncovered(Uint32Array.from([1, 1, 1, 1]), Uint32Array.from([1, 3, 3, 1]), (i) => i === 0); expect(u.share).toBe(0.5); expect([...u.by][0]).toEqual([2, 2]) })
})
