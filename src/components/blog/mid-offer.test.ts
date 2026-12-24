import { beforeAll, describe, expect, it } from 'vitest'
import { midOfferIndex } from './mid-offer'
import { getBlogPostsByLang, LAZY_BLOG_LANGS, loadBlogLanguage, type ContentBlock } from '../../lib/blog-posts'

const make = (types: string): ContentBlock[] =>
  [...types].map((c) => ({ type: c === 'h' ? 'h2' : c === 's' ? 'h3' : c === 'p' ? 'p' : 'ul' }) as unknown as ContentBlock)
const LANGS = ['en', 'es', 'de', 'fr', ...LAZY_BLOG_LANGS].filter((l, i, a) => a.indexOf(l) === i)

describe('mid-article offer', () => {
  beforeAll(async () => { await Promise.all(LAZY_BLOG_LANGS.map((l) => loadBlogLanguage(l))) }, 60_000)

  it('moves off a heading in the middle', () => {
    expect(midOfferIndex(make('pppphpppp'))).toBe(3)
  })
  it('stays put after a paragraph, and closes a section after a list', () => {
    expect(midOfferIndex(make('pppppppp'))).toBe(4)
    expect(midOfferIndex(make('phlllhp'))).toBe(4)
  })
  it('two headings in a row are not split', () => {
    expect(midOfferIndex(make('plllhsllp'))).toBe(3)
  })
  it('short articles have none', () => {
    expect(midOfferIndex(make('ppppp'))).toBe(-1)
  })
  it('no published article, in any language, breaks the rule', () => {
    const bad: string[] = []
    let seen = 0
    for (const lang of LANGS) for (const post of getBlogPostsByLang(lang)) {
      const i = midOfferIndex(post.content)
      if (i < 0) { if (post.content.length >= 6) bad.push(`${lang}/${post.slug}: none`); continue }
      seen++
      const at = post.content[i].type
      const next = post.content[i + 1]?.type
      if (at === 'h2' || at === 'h3' || (at !== 'p' && next !== 'h2' && next !== 'h3')) bad.push(`${lang}/${post.slug}`)
    }
    expect(seen).toBeGreaterThan(50)
    expect(bad).toEqual([])
  })
})
