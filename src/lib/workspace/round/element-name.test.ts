import { expect, it } from 'vitest'
import { bareName } from './element-name'

it('the type, with its family only when somebody made it', () => {
  expect(bareName('Walls : Basic Wall : FAC_21.20_WA_LIB_EXT-Mono-CB190')).toBe('FAC_21.20_WA_LIB_EXT-Mono-CB190')
  expect(bareName('Specialty Equipment : INT_27.90_SE_WPB_hangerwire : vertical')).toBe('INT_27.90_SE_WPB_hangerwire : vertical')
  expect(bareName('Basic Wall:Interior - Partition:123')).toBe('Basic Wall:Interior - Partition:123')
  expect(bareName('Door : 90')).toBe('Door : 90')
  expect(bareName('')).toBe('')
})
