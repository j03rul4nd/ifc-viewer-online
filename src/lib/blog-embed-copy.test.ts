import { describe, expect, it } from 'vitest'
import { SUPPORTED_LOCALES } from '../i18n/registry'
import { embedCopy } from './blog-embed-copy'

describe('embedded viewer copy', () => {
  it.each(SUPPORTED_LOCALES.filter((l) => l !== 'en'))('%s has its own text for every string', (lang) => {
    const en = embedCopy('en'), own = embedCopy(lang)
    expect(own).not.toBe(en)
    expect(Object.keys(own)).toEqual(Object.keys(en))
    expect(own.show).toContain('{name}')
    expect(own.hide).toContain('{name}')
    // "Excellent", "Minimal" or "Layout" are the same word in some languages; sentences are not.
    for (const [k, v] of Object.entries(own)) if (v.split(' ').length > 3) expect(v, k).not.toBe(en[k as keyof typeof en])
  })
})
