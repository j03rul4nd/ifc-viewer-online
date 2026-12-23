// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EVERY_BLOG_POST } from './blog-i18n'
import { markdownPath, postMarkdown, postSummary } from './blog-markdown'
import { cite } from './blog-cite'
import { articleToolsCopy } from './article-tools-copy'
import { readingPlace, STATIC_ID, takeOverStaticArticle } from './static-article'

const LANGS = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']
const of = (lang: string) => EVERY_BLOG_POST.find((p) => (p.lang ?? 'en') === lang)!

describe('an article as Markdown', () => {
  it('serialises every article, with its own address in its own language', () => {
    for (const post of EVERY_BLOG_POST) {
      const md = postMarkdown(post), lang = post.lang ?? 'en'
      expect(md).toContain(`canonical: https://www.ifcvieweronline.eu${lang === 'en' ? '' : `/${lang}`}/blog/${post.slug}/\n`)
      expect(md.includes('[object Object]'), post.slug).toBe(false)
      // Some articles show JavaScript that says `undefined`.
      if (!JSON.stringify(post).includes('undefined')) expect(md.includes('undefined'), post.slug).toBe(false)
      for (const b of post.content) if (b.type === 'h2') expect(md).toContain(`\n## ${b.text}\n`)
      for (const f of post.faqs ?? []) expect(md).toContain(f.a)
    }
  })
  it('writes the .md next to the article', () => {
    expect(markdownPath('a', 'es')).toBe('/es/blog/a.md')
    expect(markdownPath('a')).toBe('/blog/a.md')
  })
  it('summarises for a chat with the address on its own line', () => {
    expect(postSummary(of('es'))).toMatch(/\n\nhttps:\/\/www\.ifcvieweronline\.eu\/es\/blog\/[^\s]+\/$/)
  })
})

describe('references', () => {
  const post = { ...of('es'), title: 'Qué es IFC', slug: 'x-y', date: '2026-01-02', dateModified: '2026-03-04' }
  it('ISO 690, with the date of consultation', () => {
    expect(cite(post, 'iso', '2026-12-22')).toBe('IFC VIEWER ONLINE. Qué es IFC [en línea]. 2 de enero de 2026, actualizado 4 de marzo de 2026 [consulta: 22 de diciembre de 2026]. Disponible en: https://www.ifcvieweronline.eu/es/blog/x-y/')
  })
  it('APA 7 and BibTeX', () => {
    expect(cite({ ...post, lang: 'en' }, 'apa', '2026-12-22')).toBe('IFC Viewer Online. (2026, March 4). Qué es IFC. https://www.ifcvieweronline.eu/blog/x-y/')
    expect(cite(post, 'bibtex', '2026-12-22')).toContain('@online{ifcvieweronline_x_y,')
    expect(cite({ ...post, title: 'A & B' }, 'bibtex', '2026-12-22')).toContain('{{A \\& B}}')
  })
  it('has its own words in each language', () => {
    for (const l of LANGS.slice(1)) expect(articleToolsCopy(l).cite, l).not.toBe(articleToolsCopy('en').cite)
  })
})

describe('the static article gives way to the app', () => {
  afterEach(() => { vi.useRealTimers(); document.body.innerHTML = '' })
  it('finds the heading being read', () => {
    expect(readingPlace([{ id: 'a', top: -300 }, { id: 'b', top: 20 }, { id: 'c', top: 500 }])).toEqual({ id: 'b', past: 70 })
    expect(readingPlace([{ id: 'a', top: 300 }])).toBeNull()
  })
  it('frees its ids at once and leaves after the app has faded in', () => {
    vi.useFakeTimers()
    document.body.innerHTML = `<div id="${STATIC_ID}"><h2 id="s">S</h2></div><div data-route-scroller><h2 id="s">S</h2></div>`
    takeOverStaticArticle()
    expect(document.querySelectorAll('#s')).toHaveLength(1)
    expect(document.getElementById(STATIC_ID), 'its styles hang from the id').not.toBeNull()
    expect(document.body.children).toHaveLength(2)
    vi.advanceTimersByTime(400)
    expect(document.body.children).toHaveLength(1)
  })
  it('does nothing on a page without one', () => expect(takeOverStaticArticle()).toBeUndefined())
})
