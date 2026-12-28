// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { articleData, articleTag, blogCard, cardsPath } from './blog-card'
import { EVERY_BLOG_POST } from './blog-i18n'
import { cardImage } from './blog-landing'
import { filterBlogPosts } from './blog-hub'
import type { BlogPost } from './blog-posts'
import { linkedSlugs, postSections, relatedPosts, slugify } from './blog-related'
import { foundationalPosts, topicsFor } from './blog-topics'

const of = (lang: string): BlogPost[] => EVERY_BLOG_POST.filter((p) => (p.lang ?? 'en') === lang)

describe('cards say the same as the articles', () => {
  for (const lang of ['en', 'es', 'ja']) it(lang, () => {
    const posts = of(lang), cards = posts.map(blogCard)
    posts.forEach((p, i) => {
      expect([...linkedSlugs(cards[i])]).toEqual([...linkedSlugs(p)])
      expect(cardImage(cards[i])).toEqual(cardImage(p))
    })
    const slugs = (list: Array<{ slug: string }>): string[] => list.map((x) => x.slug)
    for (const p of posts.slice(0, 40)) {
      const pick = (list: ReturnType<typeof relatedPosts>): unknown => list.map((r) => [r.post.slug, r.score, r.reason])
      expect(pick(relatedPosts(p, cards, 5))).toEqual(pick(relatedPosts(p, posts, 5)))
    }
    expect(slugs(foundationalPosts(cards, 6))).toEqual(slugs(foundationalPosts(posts, 6)))
    expect(topicsFor(cards, lang).map((t) => [t.slug, slugs(t.posts)])).toEqual(topicsFor(posts, lang).map((t) => [t.slug, slugs(t.posts)]))
    expect(slugs(filterBlogPosts(cards, { query: 'IFC' }))).toEqual(slugs(filterBlogPosts(posts, { query: 'IFC' })))
  })

  it('are light: no text of any article', () => {
    const size = JSON.stringify(of('en').map(blogCard)).length
    expect(size).toBeLessThan(JSON.stringify(of('en')).length / 5)
  })
})

describe('an article inside its page', () => {
  it('comes back whole, whatever its text says', () => {
    const post = { ...of('en')[0], excerpt: "</script><!-- $& $' </body> \u2028 \"" }
    const doc = new DOMParser().parseFromString(`<body>${articleTag(post)}<p id="after">x</p></body>`, 'text/html')
    expect(JSON.parse(doc.getElementById('blog-article')!.textContent!)).toEqual(post)
    expect(doc.getElementById('after')).not.toBeNull()
  })

  it('brings the words of the sections it points to', () => {
    for (const lang of ['en', 'es', 'th']) {
      const posts = of(lang), find = (slug: string) => posts.find((p) => p.slug === slug)
      let seen = 0
      for (const post of posts) for (const b of articleData(post, find).content) {
        if (b.type !== 'related' || !b.section) continue
        const other = find(b.to)
        const there = other && postSections(other, slugify).find((s) => s.title === b.section || s.id === b.section)
        expect(b.target).toEqual(there)
        if (there) seen++
      }
      expect(seen).toBeGreaterThan(10)
    }
  })
})

describe('the library in the browser', () => {
  const post = of('es')[0]
  const page = `<html><body>${articleTag(post)}</body></html>`
  let calls: string[]
  beforeEach(() => {
    vi.resetModules(); vi.stubEnv('DEV', false); calls = []
    vi.stubGlobal('fetch', async (url: string) => {
      calls.push(url)
      if (url.endsWith(cardsPath('es'))) return new Response(JSON.stringify([blogCard(post)]))
      return url.endsWith(`es/blog/${post.slug}/`) ? new Response(page) : new Response('no', { status: 404 })
    })
  })
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs() })

  it('asks once for the cards and once for each article', async () => {
    const lib = await import('./blog-library')
    await Promise.all([lib.loadCards('es'), lib.loadCards('es'), lib.loadArticle(post.slug, 'es'), lib.loadArticle(post.slug, 'es')])
    await lib.loadCards('es'); await lib.loadArticle(post.slug, 'es')
    expect(calls).toHaveLength(2)
    expect(lib.getArticle(post.slug, 'es')).toEqual(post)
    expect(lib.getBlogCard(post.slug, 'es')?.title).toBe(post.title)
  })

  it('reads the article of the page it is in without asking', async () => {
    const lib = await import('./blog-library')
    lib.readArticleOfPage(new DOMParser().parseFromString(page, 'text/html'))
    await lib.loadArticle(post.slug, 'es')
    expect(calls).toEqual([])
  })

  it('fails for an article that is not there, and can ask again', async () => {
    const lib = await import('./blog-library')
    await expect(lib.loadArticle('nope', 'es')).rejects.toThrow('404')
    await expect(lib.loadArticle('nope', 'es')).rejects.toThrow('404')
    expect(calls).toHaveLength(2)
  })
})
