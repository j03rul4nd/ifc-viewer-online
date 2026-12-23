/**
 * Is this the plain home page, in any language? Anything unknown counts as "no", which
 * only means the engine loads first, as it always did.
 * vite.config.ts also writes this function into index.html: keep it self-contained.
 */
export function opensWithoutViewer(loc: { pathname: string; search: string; hash: string }): boolean {
  return /^\/(?:(?:es|de|fr|pt|it|ca|zh|ja|th)\/?)?$/.test(loc.pathname)
    && /^(?:\?(?:(?:utm_\w+|ref|gclid|fbclid|msclkid)(?:=[^&]*)?(?:&|$))*)?$/.test(loc.search)
    && !/[=]/.test(loc.hash)
}
