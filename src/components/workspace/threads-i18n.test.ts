import { expect, it } from 'vitest'
import { THREAD_WORDS } from './threads-i18n'

it('conversations are whole in every language, with the same blanks', () => {
  for (const [key, all] of Object.entries(THREAD_WORDS)) {
    const l = all.split('|'), blanks = (s: string): string => (s.match(/\{\w+\}/g) ?? []).sort().join()
    expect(l, key).toHaveLength(10)
    for (const s of l) { expect(s.trim(), key).not.toBe(''); expect(blanks(s), key).toBe(blanks(l[0])) }
  }
})
