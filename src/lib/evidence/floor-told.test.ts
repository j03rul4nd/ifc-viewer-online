import { describe, expect, it } from 'vitest'
import { floorTold, storeyOf } from './facts'

describe('a photo that is put on the only floor there is', () => {
  const one = { key: 'v', name: 'Vestíbulo', z: 0 }, photo = (said: unknown[]) => ({ said }) as unknown as Parameters<typeof storeyOf>[0]
  it('says which one it is, and keeps it the day a model brings more', () => {
    const p = photo([]); expect(storeyOf(p, [one])?.how).toBe('only-storey'); expect(floorTold(p, 'v')).toEqual([{ what: 'storey', value: 'v', how: 'by-hand' }])
    const put = photo(floorTold(p, 'v')); expect(storeyOf(put, [one, { key: 'n', name: 'N0', z: 3 }])?.value.key).toBe('v'); expect(floorTold(put, 'v')).toEqual([]); expect(floorTold(put, 'n')).toHaveLength(1)
  })
})
