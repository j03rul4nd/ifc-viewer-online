import { expect, it } from 'vitest'
import { fill } from './fill'

it('a date that ends in a full stop ends the sentence', () => {
  expect(fill('Bis {{day}}.', { day: '4. Dez.' })).toBe('Bis 4. Dez.'); expect(fill('Until {{day}}.', { day: '4 Dec' })).toBe('Until 4 Dec.'); expect(fill('{{a}}… {{b}}', { a: 'St.', b: 0 })).toBe('St.… 0'); expect(fill('{{a}}...', { a: 'x' })).toBe('x...'); expect(fill('{{a}}', { a: undefined })).toBe(''); expect(fill('{{a}}')).toBe('{{a}}')
})

it('a fraction is written as each language does, and a whole number is left alone', () => {
  expect(fill('{{n}} Stunden', { n: 0.25 }, 'de')).toBe('0,25 Stunden'); expect(fill('{{n}} hours', { n: 1.5 }, 'en')).toBe('1.5 hours')
  expect(fill('Task {{n}}', { n: 1234 }, 'es')).toBe('Task 1234'); expect(fill('{{n}} h', { n: 1.5 })).toBe('1.5 h')
})
