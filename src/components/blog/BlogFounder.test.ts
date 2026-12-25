import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { blogFounderSource } from './BlogFounder'

const LANGS = ['en', 'es', 'ca', 'de', 'fr', 'it', 'pt', 'ja', 'zh', 'th']
const KEYS = ['title', 'offer', 'price', 'placeholder', 'emailLabel', 'submit', 'thanks', 'already', 'error', 'disabled', 'consent', 'aria']
const blog = (lang: string) => JSON.parse(readFileSync(join(__dirname, '../../locales', lang, 'blog.json'), 'utf8'))

describe('blog founder block', () => {
  it('tags the subscribe source with the post slug, within the Worker limits', () => {
    expect(blogFounderSource('reduce-ifc-file-size')).toBe('blog_founder:reduce-ifc-file-size')
    expect(blogFounderSource('a b/ç')).toBe('blog_founder:ab')
    expect(blogFounderSource('x'.repeat(200))).toHaveLength(80)
  })

  it.each(LANGS)('%s: has every founder string, the January 2027 offer and the price as a placeholder', (lang) => {
    const f = blog(lang).cta.founder
    for (const k of KEYS) expect(typeof f[k] === 'string' && f[k].length > 0, `${lang}.${k}`).toBe(true)
    expect(f.offer).toMatch(/2027/)
    expect(f.offer).toContain('{{pct}} %')
    expect(f.price).toContain('{{price}}')
    expect(f.price).not.toMatch(/\d/)
  })
})
