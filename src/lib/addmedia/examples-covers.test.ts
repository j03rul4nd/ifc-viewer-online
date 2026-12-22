// Every example in the shipped manifest must carry a cover that exists on disk.
import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fallbackCoverSample } from './cover'

const PUBLIC = join(__dirname, '..', '..', '..', 'public')
const manifest = JSON.parse(readFileSync(join(PUBLIC, 'examples', 'reality', 'manifest.json'), 'utf8')) as {
  examples: Array<{ id: string; cover: string | null; covers?: Record<string, string> }>
}
const onDisk = (url: string) => join(PUBLIC, url.startsWith('/') ? url.slice(1) : join('examples', 'reality', url))

describe('reality examples manifest covers', () => {
  for (const e of manifest.examples) {
    it(`${e.id} has a cover that exists`, () => {
      expect(e.cover, `${e.id}: cover is empty`).toBeTruthy()
      expect(existsSync(onDisk(e.cover!)), `${e.id}: ${e.cover} missing`).toBe(true)
      for (const [k, url] of Object.entries(e.covers ?? {})) expect(existsSync(onDisk(url)), `${e.id} ${k}: ${url} missing`).toBe(true)
    })
  }
})

describe('fallback cover sample', () => {
  it('is deterministic per key and differs between keys', () => {
    const a = fallbackCoverSample('example:a'), b = fallbackCoverSample('example:a'), c = fallbackCoverSample('example:b')
    expect(a.positions).toEqual(b.positions)
    expect(a.positions).not.toEqual(c.positions)
    expect(a.positions.length).toBe(a.colors.length)
    expect([...a.positions].every(Number.isFinite)).toBe(true)
  })
})
