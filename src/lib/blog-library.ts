// The blog's articles in the browser: the cards of a language, and the text of each
// article opened (see blog-card.ts). The library itself (blog-posts.ts) is for the
// build and the tests: importing it here would put every article in the bundle.

import { ARTICLE_ID, cardsPath, type BlogCard } from './blog-card'
import type { BlogPost } from './blog-posts'

const cards = new Map<string, BlogCard[]>()
const articles = new Map<string, BlogPost>()
const pending = new Map<string, Promise<void>>()
const key = (slug: string, lang: string): string => `${lang}/${slug}`
const base = (): string => import.meta.env?.BASE_URL ?? '/'

/** One request per address at a time; a failed one can be made again. */
function once(name: string, load: () => Promise<void>): Promise<void> {
  let p = pending.get(name)
  if (!p) pending.set(name, (p = load().finally(() => pending.delete(name))))
  return p
}

async function answer(url: string): Promise<Response> {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`${url}: ${r.status}`)
  return r
}

export const areCardsReady = (lang: string): boolean => cards.has(lang)

export function loadCards(lang: string): Promise<void> {
  if (cards.has(lang)) return Promise.resolve()
  return once(cardsPath(lang), async () => { cards.set(lang, await (await answer(base() + cardsPath(lang))).json() as BlogCard[]) })
}

function articleIn(doc: Document): BlogPost | null {
  const text = doc.getElementById(ARTICLE_ID)?.textContent
  if (!text) return null
  try { return JSON.parse(text) as BlogPost } catch { return null }
}

const keep = (post: BlogPost): void => { articles.set(key(post.slug, post.lang ?? 'en'), post) }

/** Reads the article of the page being shown, if it is one. */
export function readArticleOfPage(doc: Document = document): void {
  const post = articleIn(doc)
  if (post) keep(post)
}

export const getArticle = (slug: string, lang = 'en'): BlogPost | undefined => articles.get(key(slug, lang))

/** Brings an article from its page. Rejects when there is none. */
export function loadArticle(slug: string, lang = 'en'): Promise<void> {
  if (articles.has(key(slug, lang))) return Promise.resolve()
  return once(key(slug, lang), async () => {
    const page = `${base()}${lang === 'en' ? '' : `${lang}/`}blog/${slug}/`
    if (import.meta.env?.DEV) { keep(await (await answer(`${page}article.json`)).json() as BlogPost); return }
    const post = articleIn(new DOMParser().parseFromString(await (await answer(page)).text(), 'text/html'))
    if (!post) throw new Error(`${page} has no article`)
    keep(post)
  })
}

export const getBlogCards = (lang: string): BlogCard[] => cards.get(lang) ?? []
/** The cards that appear in lists. */
export const getListedCards = (lang: string): BlogCard[] => getBlogCards(lang).filter((c) => !c.unlisted)
export const getBlogCard = (slug: string, lang = 'en'): BlogCard | undefined => getBlogCards(lang).find((c) => c.slug === slug)

/** For tests: what a load would leave. */
export function putBlogLibrary(lang: string, list: BlogCard[], posts: BlogPost[] = []): void {
  cards.set(lang, list)
  posts.forEach(keep)
}
