import { existsSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { BLOG_POSTS, getBlogPostsByLang, listedPosts, loadBlogLanguage } from './blog-posts'
import { filterBlogPosts, getBlogHubCopy } from './blog-hub'
import { cardImage, FINDER_PICKS, FINDER_TOPIC, finderGuides } from './blog-landing'
import { topicsFor } from './blog-topics'

const LANGS = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']

describe('finder', () => {
  it('picks only published English posts', () => {
    const slugs = new Set(listedPosts(BLOG_POSTS).map((p) => p.translationKey ?? p.slug))
    expect(Object.values(FINDER_PICKS).flat().filter((slug) => !slugs.has(slug))).toEqual([])
  })

  it.each(LANGS)('answers every option with its three picks and a topic page in %s', async (lang) => {
    await loadBlogLanguage(lang)
    const posts = listedPosts(getBlogPostsByLang(lang))
    const topics = new Set(topicsFor(posts, lang).map((t) => t.slug))
    for (const journey of getBlogHubCopy(lang).journeys) {
      const guides = finderGuides(posts, journey)
      expect(guides.map((p) => p.translationKey ?? p.slug), journey.id).toEqual(FINDER_PICKS[journey.id])
      expect(guides.every((p) => (p.lang ?? 'en') === lang)).toBe(true)
      expect(topics.has(FINDER_TOPIC[journey.id]), journey.id).toBe(true)
    }
  }, 60_000) // a whole language pack is loaded: slow on a busy machine
})

describe('card images', () => {
  it('exist, and never repeat the title painted on a share image', () => {
    for (const post of listedPosts(BLOG_POSTS)) {
      const image = cardImage(post)
      if (!image) continue
      for (const src of [image.src, ...(image.srcSet ?? []).map((s) => s.src)]) {
        expect(existsSync(`public/${src}`), `${post.slug}: ${src}`).toBe(true)
      }
      expect(image.src).not.toMatch(new RegExp(`/${post.slug}-(1600x900|800x450)`))
    }
  })
})

describe('search order', () => {
  it('puts articles named after the term before those that mention it', () => {
    const titles = filterBlogPosts(BLOG_POSTS, { query: 'revit' }).map((p) => /revit/i.test(p.title))
    expect(titles[0]).toBe(true)
    expect(titles.lastIndexOf(true)).toBeLessThan(titles.indexOf(false))
  })
})
