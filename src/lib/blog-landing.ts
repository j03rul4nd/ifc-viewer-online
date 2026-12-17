// What the blog index shows first: a clean picture for each card, and the
// three guides that answer each "what do you need to solve?" option.
// See docs/BLOG_LANDING.md.

import { postHero } from './blog-hero'
import { localizedSrc } from './blog-image-lang'
import type { BlogPost } from './blog-posts'
import { filterBlogPosts, type BlogJourney } from './blog-hub'
import { foundationalPosts } from './blog-topics'

export interface CardImage {
  src: string
  /** Set when an 800 px cut exists next to the full file. */
  srcSet?: Array<{ src: string; width: number }>
}

/** Captures of a whole page of small text: at card size they are a dark smudge. */
const UNREADABLE_SMALL = /\/delivery-control-/

const isPhoto = (src: string | undefined): src is string =>
  !!src && src.includes('/') && /\.jpe?g$/i.test(src) && !UNREADABLE_SMALL.test(src)

/**
 * `<name>-1600x900.jpg` is a share image: the article's title is painted on
 * it. Right for a link preview; on a card the title would be there twice.
 * These few are plain captures that happen to use the same size.
 */
const PLAIN_1600 = /\/(?:3d-sketch-|ifc-model-checker|best-ifc-model-checkers|best-free-ifc-viewer|ifc-viewer-online-|ifc-validation-)/
const hasPaintedTitle = (src: string) => /-1600x900\.jpe?g$/i.test(src) && !PLAIN_1600.test(src)

/**
 * A real capture for the card, or null when the post has none (the card then
 * draws its topic tile). Diagrams (PNG/SVG) are skipped: they are pages of
 * small text that nobody can read at card size.
 */
export function cardImage(post: BlogPost): CardImage | null {
  const hero = postHero(post)
  if (isPhoto(hero) && !hasPaintedTitle(hero)) {
    const compact = hero.replace(/-1600x900(\.jpe?g)$/i, '-800x450$1')
    return compact === hero
      ? { src: hero }
      : { src: compact, srcSet: [{ src: compact, width: 800 }, { src: hero, width: 1600 }] }
  }
  for (const block of post.content) {
    if (block.type === 'image' && isPhoto(block.src) && !hasPaintedTitle(block.src)) {
      const own = (src: string) => localizedSrc(src, block.localized, post.lang ?? 'en')
      return { src: own(block.src), srcSet: block.srcSet?.map((s) => ({ ...s, src: own(s.src) })) }
    }
  }
  return null
}

/**
 * Standards, formats and products that name an article at a glance and are
 * written the same in every language. Ordered: the more specific comes first.
 */
const TILE_TERMS: ReadonlyArray<readonly [label: string, pattern: RegExp]> = [
  ['WordPress', /wordpress/i], ['Shopify', /shopify/i], ['BIMobject', /bimobject/i], ['Solibri', /solibri/i],
  ['Archicad', /archicad/i], ['Python', /python/i], ['three.js', /three\.?js/i], ['MCP', /\bmcp\b/i], ['SDK', /\bsdk\b/i],
  ['OpenCDE', /opencde/i], ['COBie', /cobie/i], ['BCF', /\bbcf\b/i], ['IDS', /\bids\b/i], ['GUID', /\bguids?\b/i],
  ['CityGML', /citygml/i], ['LiDAR', /lidar/i], ['LAS', /\blas\/|\blas point|asprs/i], ['GLB', /\bglb\b/i],
  ['RVT', /\brvt\b/i], ['IFC4', /ifc2x3/i], ['IFC 4.3', /ifc ?4\.3/i], ['Uniclass', /uniclass/i],
  ['ISO 19650', /iso ?19650/i], ['BEP', /\bbep\b/i], ['NDA', /\bnda\b/i], ['Revit', /revit/i],
]

/** The word drawn on a card that has no capture, or null to draw the topic icon. */
export function tileTerm(post: BlogPost): string | null {
  const find = (text: string) => TILE_TERMS.find(([, pattern]) => pattern.test(text))?.[0] ?? null
  // The slug carries the English subject into every translation.
  return find(`${post.title} ${sourceSlug(post).replace(/-/g, ' ')}`)
}

/** What a post and its translations have in common: the key, or the shared slug. */
const sourceSlug = (post: BlogPost) => post.translationKey ?? post.slug

/**
 * Hand-picked answers per journey, by translation key (the English
 * slug when a post has none). Word matching alone put a
 * 3D-map article first under "open an IFC"; the first answer a lost reader
 * sees has to be the right one.
 */
export const FINDER_PICKS: Record<string, readonly string[]> = {
  start: ['view-ifc-online-free', 'best-free-ifc-viewer', 'share-ifc-model-with-client'],
  validate: ['how-to-check-ifc-model-before-delivery', 'common-ifc-validation-errors', 'ids-information-delivery-specification-guide'],
  repair: ['revit-ifc-export-breaks', 'ifc-guids-changing-every-export', 'ifc-coordinates-georeferencing'],
  deliver: ['ifc-acceptance-criteria', 'iso19650-ifc-checklist', 'ifc-model-handover-documentation'],
  choose: ['best-ifc-model-checkers-2026', 'ifc-vs-rvt-vs-nwd', 'ifc2x3-vs-ifc4'],
  spatial: ['urban-digital-twin-live-examples', 'ifc-3d-map-georeferenced', 'ifc-point-cloud-scan-to-bim'],
}

/** The topic hub that continues each journey. */
export const FINDER_TOPIC: Record<string, string> = {
  start: 'tools',
  validate: 'validation',
  repair: 'export-fixes',
  deliver: 'delivery',
  choose: 'tools',
  spatial: 'digital-twins',
}

/** The picks that exist in this language, completed with the journey's most-referenced guides. */
export function finderGuides(posts: BlogPost[], journey: BlogJourney, limit = 3): BlogPost[] {
  const bySource = new Map(posts.map((p) => [sourceSlug(p), p]))
  const picks = (FINDER_PICKS[journey.id] ?? []).flatMap((slug) => bySource.get(slug) ?? [])
  if (picks.length >= limit) return picks.slice(0, limit)
  const rest = filterBlogPosts(posts, { journey }).filter((p) => !picks.includes(p))
  return [...picks, ...foundationalPosts(rest, limit - picks.length, posts)]
}
