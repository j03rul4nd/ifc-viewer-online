// What the blog needs to know about an article it is NOT showing: its card. The text
// of each article travels inside its own page (scripts/seo/generate-blog-pages.ts)
// and the cards of a language in one file, so a reader of one article does not
// download all of them. blog-library.ts reads both in the browser.

import { cardImage, type CardImage } from './blog-landing'
import type { BlogPost, ContentBlock } from './blog-posts'
import { linkedSlugs, postSections, slugify } from './blog-related'

type Heavy = 'content' | 'faqs' | 'references' | 'videos' | 'seoTitle' | 'seoDescription' | 'heroImageVariants'

/** What an article and its card have in common: enough to list, search and rank it. */
export type PostSummary = Omit<BlogPost, Heavy>

export interface BlogCard extends PostSummary {
  /** Slugs the article links to: the recommendations rank with them. */
  links: string[]
  picture: CardImage | null
  /** It has something to try in the page. */
  demo: boolean
}

const DEMOS = new Set<ContentBlock['type']>(['spatial-demo', 'tool-demo', 'ifc-demo', 'embed-configurator', 'foldable-check', 'sketch-demo'])

export function blogCard(post: BlogPost): BlogCard {
  const { content, faqs: _faqs, references: _references, videos: _videos, seoTitle: _title, seoDescription: _description, heroImageVariants: _variants, ...summary } = post
  return { ...summary, links: [...linkedSlugs(post)], picture: cardImage(post), demo: content.some((b) => DEMOS.has(b.type)) }
}

/**
 * The article as its page carries it. A pointer to a section of another article
 * brings that section's words: the other article is not there to look them up.
 */
export function articleData(post: BlogPost, find: (slug: string) => BlogPost | undefined): BlogPost {
  return {
    ...post,
    content: post.content.map((b) => {
      if (b.type !== 'related' || !b.section) return b
      const other = find(b.to)
      const target = other && postSections(other, slugify).find((s) => s.title === b.section || s.id === b.section)
      return target ? { ...b, target } : b
    }),
  }
}

export const ARTICLE_ID = 'blog-article'

/** The article inside its page. `<` is escaped so that no text can end the element. */
export const articleTag = (post: BlogPost): string => `<script type="application/json" id="${ARTICLE_ID}">${JSON.stringify(post).replace(/</g, '\\u003c')}</script>`

/** Path of a language's cards, from the site's root. */
export const cardsPath = (lang: string): string => `${lang === 'en' ? '' : `${lang}/`}blog/cards.json`
