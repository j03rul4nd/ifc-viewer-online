import { describe, expect, it } from 'vitest'
import { keyless } from '../scene-doc/scene-show'
import { hasKey, layerKey, withKeys } from './data'

const own = { name: 'Buses', source: { type: 'url', url: 'https://api.example.org/bus?app_id=abc&app_key=SECRET1&line=3' } }
describe('layers and devices without their keys', () => {
  const bare = keyless(own).value
  it('nothing of the key stays, and the rest does', () => { expect(JSON.stringify(bare)).not.toMatch(/SECRET1/); expect(JSON.stringify(bare)).toMatch(/line=3/); expect(hasKey(own)).toBe(true); expect(hasKey(bare)).toBe(false) })
  it('the key of the same address in this browser is used, and of another one is not', () => {
    expect(withKeys(bare, [own])).toEqual({ value: own, found: true })
    const r = withKeys(bare, [{ source: { url: 'https://other.example.org/bus?app_key=SECRET2&line=3' } }]); expect(r.found).toBe(false); expect(r.value).toEqual(bare)
  })
  it('it is the same layer with a key or without it, and not with another address', () => { expect(layerKey(bare)).toBe(layerKey(own)); expect(layerKey({ ...own, source: { type: 'url', url: 'https://api.example.org/tram' } })).not.toBe(layerKey(own)) })
})
