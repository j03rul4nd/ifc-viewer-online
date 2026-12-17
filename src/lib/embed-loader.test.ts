import { describe, expect, it } from 'vitest'
import { drawnCategories } from './embed-loader'

describe('drawnCategories', () => {
  it('keeps what is drawn and drops property values and materials', () => {
    const cat = (id: string, elementIds: number[]) => ({ id, label: id, count: elementIds.length, color: 0, elementIds })
    const out = drawnCategories([cat('IFCPROPERTYSINGLEVALUE', [7, 8, 9]), cat('IFCWALL', [1, 2, 3])], [1, 3])
    expect(out).toEqual([{ ...cat('IFCWALL', [1, 3]) }])
  })
})
