import { describe, expect, it } from 'vitest'
import { readPaint, rebuildModel, type RebuildableModel } from './model-rebuild'

const RED = { color: { r: 1, g: 0, b: 0, isColor: true }, opacity: 1 }
const GHOST = { color: { r: 0.5, g: 0.5, b: 0.5, isColor: true }, opacity: 0.1, transparent: true }

class FakeModel implements RebuildableModel {
  hidden = new Set<number>()
  paint = new Map<number, unknown>()
  highlights = 0
  constructor(private log: string[], private bytes = 8) {}
  async getItemsByVisibility(visible: boolean) { return visible ? [] : [...this.hidden] }
  async getHighlightItemIds() { return [...this.paint.keys()] }
  async getHighlight(ids: number[] = []) { return ids.map((id) => structuredClone(this.paint.get(id))) }
  async highlight(ids: number[] | undefined, material: never) { this.highlights++; for (const id of ids ?? []) this.paint.set(id, material) }
  async setVisible(ids: number[] | undefined, visible: boolean) { for (const id of ids ?? []) { if (visible) this.hidden.delete(id); else this.hidden.add(id) } }
  async getBuffer() { this.log.push('bytes'); return new ArrayBuffer(this.bytes) }
  async dispose() { this.log.push('dispose') }
}

const painted = (log: string[], bytes?: number) => {
  const m = new FakeModel(log, bytes)
  m.hidden = new Set([4, 9])
  m.paint = new Map<number, unknown>([[1, RED], [2, GHOST], [3, GHOST]])
  return m
}

describe('rebuildModel', () => {
  it('gives the new model what was hidden and coloured', async () => {
    const log: string[] = []
    const old = painted(log)
    const next = await rebuildModel(old, {
      forget: () => log.push('forget'),
      load: async () => { log.push('load'); return new FakeModel(log) },
    })
    expect(log).toEqual(['bytes', 'dispose', 'forget', 'load'])
    expect(await readPaint(next)).toEqual(await readPaint(old))
    expect(next.highlights).toBe(2) // one call per colour, not per element
  })

  it('leaves the old model alone when the engine has no data to give', async () => {
    const log: string[] = []
    const steps = { forget: () => {}, load: async () => new FakeModel(log) }
    await expect(rebuildModel(painted(log, 0), steps)).rejects.toThrow(/no data/)
    expect(log).toEqual(['bytes'])
  })
})
