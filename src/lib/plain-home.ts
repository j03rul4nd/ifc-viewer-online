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

/**
 * Is this the workspace? Its pages are lists and pictures: it opens without waiting for
 * the 3D engine, that comes when a model is opened (hooks/useViewerRoute.ts). An address
 * that also names a model, a scan, a scene or a shared one starts with the engine, as always.
 * vite.config.ts also writes this function into index.html: keep it self-contained.
 */
export function opensWorkspace(loc: { pathname: string; search: string; hash: string }): boolean {
  return /^\/workspace(?:\/|$)/.test(loc.pathname)
    && !/[?&](?:model|src|url|steel|ui|embed|scan|scene|frag|together)(?:=|&|$)/.test(loc.search)
    && !/[=]/.test(loc.hash)
}
