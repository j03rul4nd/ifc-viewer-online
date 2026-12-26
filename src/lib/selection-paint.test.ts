// @vitest-environment node
import { readFileSync } from 'node:fs'
import { SingleThreadedFragmentsModel } from '@thatopen/fragments'
import * as THREE from 'three'
import { beforeEach, describe, expect, it } from 'vitest'
import { createSelectionPaint, flat, type HighlightModel, type PaintDef } from './selection-paint'

// The engine itself, not a fake: its merging and its list of materials are what
// this module exists for.
const FILE = readFileSync('public/models-frag/d77eb68e54acedb9.frag')
interface Engine {
  getHighlight(ids: number[]): (PaintDef | undefined)[]
  highlight(ids: number[] | undefined, m: PaintDef): void
  resetHighlight(ids?: number[]): void
  setColor(ids: number[] | undefined, c: THREE.Color): void
  setOpacity(ids: number[] | undefined, o: number): void
  materials: { _list: unknown[] }
}
let engine: Engine, ids: number[], calls: string[]

const SELECT: PaintDef = { color: new THREE.Color('#14a39f'), opacity: 0.88, transparent: true, renderedFaces: 1, preserveOriginalMaterial: true, _explicitProps: ['color', 'opacity', 'transparent'] }
const HOVER: PaintDef = { ...SELECT, color: new THREE.Color('#3cc4bf'), opacity: 0.45 }
const hex = (id: number): string | null => {
  const c = engine.getHighlight([id])[0]?.color
  return c ? `#${new THREE.Color(c.r, c.g, c.b).getHexString()}` : null
}
const look = (id: number) => { const d = engine.getHighlight([id])[0]; return d && { hex: hex(id), opacity: d.opacity, faces: d.renderedFaces } }
const SEL = '#14a39f', HOV = '#3cc4bf'

function paint(batch?: number) {
  const model: HighlightModel = {
    highlight: async (i, m) => { calls.push(`highlight ${i.length}`); engine.highlight(i, m) },
    resetHighlight: async (i) => { calls.push(`reset ${i.length}`); engine.resetHighlight(i) },
    getHighlight: async (i) => engine.getHighlight(i),
    getHighlightItemIds: async () => (engine as unknown as { getHighlightItemIds(): number[] }).getHighlightItemIds(),
  }
  const open = new Map([['A', model]])
  const p = createSelectionPaint({
    model: (id) => open.get(id), expand: async (_, i) => [...i], material: (k) => (k === 'select' ? SELECT : HOVER), batch,
  })
  return { p, open }
}
const set = (...i: number[]) => new Map([['A', i]])

beforeEach(() => {
  const m = new SingleThreadedFragmentsModel('A', new Uint8Array(FILE)) as unknown as { _virtualModel: Engine & { properties: { getLocalIdsFromItemIds(i: number[]): number[]; getItemIdsFromLocalIds(i?: number[]): number[] } } }
  engine = m._virtualModel
  const v = m._virtualModel.properties
  ids = [...new Set(v.getLocalIdsFromItemIds(v.getItemIdsFromLocalIds(undefined)))]
  calls = []
})

describe('selection paint', () => {
  it('lights every selected element and gives each back the colour it had', async () => {
    const [a, b, c, d] = ids
    engine.setColor([a], new THREE.Color('#ff0000'))
    engine.highlight([b], { color: new THREE.Color('#00ff00'), opacity: 0.5, transparent: true, renderedFaces: 1, preserveOriginalMaterial: false })
    const before = [a, b, c].map(look)
    const { p } = paint()
    p.select(set(a, b, c)); await p.idle()
    expect([a, b, c, d].map(hex)).toEqual([SEL, SEL, SEL, null])
    expect(look(a)!.opacity).toBe(0.88)
    p.select(set(b)); await p.idle()
    expect([a, b, c].map(hex)).toEqual(['#ff0000', SEL, null])
    p.select(null); await p.idle()
    expect([a, b, c].map(look)).toEqual(before)
  })

  it('leaves a selected element lit when the pointer passes over it, and restores the others', async () => {
    const [a, b] = ids
    engine.setColor([b], new THREE.Color('#ff0000'))
    const { p } = paint()
    p.select(set(a)); await p.idle()
    p.hover({ modelId: 'A', id: a }); await p.idle()
    expect(hex(a)).toBe(SEL)
    p.hover({ modelId: 'A', id: b }); await p.idle()
    expect([hex(a), hex(b)]).toEqual([SEL, HOV])
    // Clicked while hovered, then dropped: its own colour, not the hover's.
    p.select(set(b)); await p.idle()
    expect([hex(a), hex(b)]).toEqual([null, SEL])
    p.hover(null); p.select(null); await p.idle()
    expect(hex(b)).toBe('#ff0000')
  })

  it('keeps what others painted meanwhile', async () => {
    const [a, b, c] = ids
    engine.setColor([a, b, c], new THREE.Color('#ff0000'))
    const { p } = paint()
    p.select(set(a, b, c)); await p.idle()
    engine.setColor([a], new THREE.Color('#0000ff'))          // colour by …
    p.select(set(b, c)); await p.idle()
    expect(look(a)).toEqual({ hex: '#0000ff', opacity: undefined, faces: undefined })
    engine.resetHighlight()                                   // a new look over everything
    engine.setColor([b, c], new THREE.Color('#ffff00'))
    p.reassert(); await p.idle()
    expect([hex(b), hex(c)]).toEqual([SEL, SEL])
    p.select(null); await p.idle()
    expect([hex(b), hex(c)]).toEqual(['#ffff00', '#ffff00'])
  })

  it('a model made see-through while selected stays see-through', async () => {
    const [a] = ids
    engine.setColor([a], new THREE.Color('#ff0000'))
    const { p } = paint()
    p.select(set(a)); await p.idle()
    engine.setOpacity(undefined, 0.3)
    p.select(null); await p.idle()
    expect(look(a)).toEqual({ hex: '#ff0000', opacity: 0.3, faces: undefined })
  })

  it('selecting everything again and again does not fill the material list', async () => {
    engine.setColor(ids.slice(0, 50), new THREE.Color('#ff0000'))
    const size = engine.materials._list.length
    const { p } = paint()
    for (let i = 0; i < 6; i++) {
      p.select(set(...ids)); await p.idle()
      p.select(null); await p.idle()
    }
    expect(engine.materials._list.length).toBeLessThanOrEqual(size + 2)
    expect(hex(ids[0])).toBe('#ff0000')
  })

  it('paints only what changed, in batches, and a newer selection takes over', async () => {
    const { p } = paint(100)
    p.select(set(...ids.slice(0, 250))); await p.idle()
    expect(calls).toEqual(['highlight 100', 'highlight 100', 'highlight 50'])
    calls = []
    p.select(set(...ids.slice(0, 251))); await p.idle()
    expect(calls).toEqual(['highlight 1'])
    calls = []
    p.select(set(...ids))
    while (calls.length < 2) await Promise.resolve()
    p.select(set(ids[0])); await p.idle()
    expect(calls.length).toBeLessThan(15)
    expect(ids.filter((id) => hex(id) === SEL)).toEqual([ids[0]])
  })

  it('forgets a model that closes, and answers what is selected', async () => {
    const { p, open } = paint()
    p.select(set(ids[0], ids[1])); await p.idle()
    expect([p.has('A', ids[1]), p.has('A', ids[2]), p.has('B', ids[1])]).toEqual([true, false, false])
    expect(p.touches('A', new Set([ids[1]]))).toBe(true)
    open.delete('A'); p.forget('A'); p.select(null); await p.idle()
    expect(p.has('A', ids[1])).toBe(false)
  })

  it('a flat copy only carries what the original really changed', () => {
    expect(flat({ color: { r: 1, g: 0, b: 0 }, opacity: 0.8, preserveOriginalMaterial: true })).toBeNull()
    expect(flat({ color: { r: 1, g: 0, b: 0 }, opacity: 0.8, preserveOriginalMaterial: true, _explicitProps: ['color'] }))
      .toEqual({ color: { r: 1, g: 0, b: 0 }, preserveOriginalMaterial: false, _explicitProps: ['color'] })
  })
})
