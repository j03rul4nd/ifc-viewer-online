import type { ContentBlock } from '../../lib/blog-posts'

const isHeading = (b: ContentBlock | undefined): boolean => b?.type === 'h2' || b?.type === 'h3'

/**
 * The block the mid-article offer follows: the one nearest the middle that ends
 * a section or is a paragraph. Never a heading, which would be cut off from its
 * own text. -1 when the article is short or has no such place.
 */
export function midOfferIndex(content: readonly ContentBlock[]): number {
  if (content.length < 6) return -1
  const middle = Math.floor(content.length / 2)
  const fits = (i: number): boolean =>
    i > 0 && i < content.length - 1 && !isHeading(content[i]) && (content[i].type === 'p' || isHeading(content[i + 1]))
  for (let d = 0; d < content.length; d++) {
    if (fits(middle - d)) return middle - d
    if (fits(middle + d)) return middle + d
  }
  return -1
}
