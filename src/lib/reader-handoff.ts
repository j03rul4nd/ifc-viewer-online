import type { AppUrlParams } from './url-params'

/**
 * An address under /blog/ that asks for the viewer (a model, a scene, a shared
 * report). The app opened those on any path; the blog's own entry sends them to it.
 */
export function needsApp(params: Pick<AppUrlParams, 'modelUrls' | 'embed'>, loc: { search: string; hash: string }): boolean {
  const q = new URLSearchParams(loc.search)
  return params.modelUrls.length > 0 || params.embed || q.has('frag') || q.has('scene')
    || /^#(?:r=|scene=)|[#&](?:report|scene)=/.test(loc.hash)
}
