// Which blog page an address is, for the app (App.tsx) and the blog's own entry
// (reader-main.tsx). They must read it the same way: both can show an article.

/** All non-English blog language prefixes supported in URLs. */
const BLOG_LANGS = 'es|de|fr|pt|it|ca|zh|ja|th'
const BLOG_LANG_RE = new RegExp(`^\\/(${BLOG_LANGS})\\/blog`)
const BLOG_SLUG_RE = new RegExp(`^(?:\\/(?:${BLOG_LANGS}))?\\/blog\\/([^/]+)\\/?$`)

/** The path below the site's base, always starting with a slash. */
export function relPath(pathname = typeof window === 'undefined' ? '/' : window.location.pathname): string {
  const base = import.meta.env.BASE_URL ?? '/'
  return pathname.replace(base.replace(/\/$/, ''), '') || '/'
}

export function isBlogPath(rel: string): boolean {
  return BLOG_LANG_RE.test(rel) || rel.startsWith('/blog')
}

/** Language and article of a blog path; no slug is the list of articles. */
export function routeOfBlogPath(rel: string): { lang: string; slug: string | null } {
  return { lang: BLOG_LANG_RE.exec(rel)?.[1] ?? 'en', slug: BLOG_SLUG_RE.exec(rel)?.[1] ?? null }
}

export function blogUrlBase(lang: string): string {
  const base = import.meta.env.BASE_URL ?? '/'
  const prefix = lang !== 'en' ? `${lang}/` : ''
  return base.endsWith('/') ? `${base}${prefix}blog/` : `${base}/${prefix}blog/`
}
