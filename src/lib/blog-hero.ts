import { localizedSrc } from './blog-image-lang'
import { LOCALIZED_SHOTS } from './blog-localized-shots'

/**
 * The responsive set a post's hero is drawn from.
 *
 * Captured heroes are published as `<name>-1600x900.<ext>` with an 800 px cut
 * next to them (`<name>-800x450.<ext>`). The SPA's `<img srcset>` and the
 * static page's `<link rel="preload" imagesrcset>` both come from here, so the
 * browser preloads exactly the file it is about to draw — a preload that names
 * a different file downloads the hero twice on a phone.
 */
export function heroSources(heroImage: string): Array<{ src: string; width: number }> {
  // A figure captured per language is published as <name>[-<lang>].webp with an 800 px cut.
  const shot = heroImage.match(/^(blog\/images\/(.+?)(?:-(?:es|fr|de|pt|it|zh|ja|th|ca))?)\.jpg$/)
  if (shot && LOCALIZED_SHOTS.has(shot[2])) return [{ src: `${shot[1]}-800.webp`, width: 800 }, { src: `${shot[1]}.webp`, width: 1600 }]
  const compact = heroImage.replace(/-1600x900(\.[a-z0-9]+)$/i, '-800x450$1')
  return compact === heroImage
    ? [{ src: heroImage, width: 1600 }]
    : [{ src: compact, width: 800 }, { src: heroImage, width: 1600 }]
}

/** A figure in the reader's language, when it was captured once per language. */
export function shotSrc(src: string, lang: string): string {
  const name = src.match(/([^/]+)\.[a-z0-9]+$/i)?.[1]
  return localizedSrc(src, !!name && LOCALIZED_SHOTS.has(name), lang)
}

/** The post's hero in its own language, when that figure was captured once per language. */
export function postHero(post: { heroImage?: string; lang?: string }): string | undefined {
  return post.heroImage && shotSrc(post.heroImage, post.lang ?? 'en')
}

/** A hero that is a picture of the work, not just the name of a cover. */
export function hasHeroPicture(post: { heroImage?: string }): boolean {
  return !!post.heroImage && (post.heroImage.includes('/') || /\.(?:avif|gif|jpe?g|png|svg|webp)$/i.test(post.heroImage))
}

/**
 * The picture that stands for the article in a link preview or a list. The PNG
 * covers carry an English title, so other languages show their own hero or the
 * card made for them (scripts/og/build-blog-cards.mts).
 */
export function postCard(post: { slug: string; heroImage?: string; lang?: string }): string {
  const lang = post.lang ?? 'en'
  if (lang === 'en') return `blog/covers/${post.slug}.png`
  return hasHeroPicture(post) ? postHero(post)! : `blog/covers/${lang}/${post.slug}.jpg`
}

/** The hero sits in the reading column: 660 px, or the phone's width. */
export const HERO_SIZES = '(min-width: 700px) 660px, 100vw'
