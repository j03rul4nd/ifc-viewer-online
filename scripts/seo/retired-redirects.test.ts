// A retired post stops being published, so its old URL must 301 to the post
// that replaced it in every language, or the impressions it had become a soft
// 404 (the SPA answers 200 with the home page). Until 2026-11-10 the one
// retired without a vercel.json entry did exactly that.

import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { RETIRED_POSTS, BLOG_POSTS } from '../../src/lib/blog-posts'
import { EVERY_BLOG_POST } from '../../src/lib/blog-i18n'
// @ts-expect-error plain JS module
import { buildRedirects } from '../../cf-pages/routes.mjs'
import { landingOfBlogPath, leaveRetiredPost, RETIRED_TO_LANDING } from '../../src/lib/retired-landings'

const root = resolve(__dirname, '../..')
const vercel = JSON.parse(readFileSync(resolve(root, 'vercel.json'), 'utf8')) as {
  redirects: { source: string; destination: string; permanent?: boolean }[]
}
const LANGS = ['es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']

/** Resolves a path through vercel.json's redirects (only `:lang(a|b)` groups). */
function redirectOf(path: string): string | undefined {
  for (const r of vercel.redirects) {
    const names: string[] = []
    const re = new RegExp('^' + r.source.replace(/:(\w+)\(([^)]*)\)/g, (_m, n: string, alts: string) => {
      names.push(n)
      return `(${alts})`
    }) + '$')
    const m = path.match(re)
    if (!m || !r.permanent) continue
    return names.reduce((d, n, i) => d.replace(`:${n}`, m[i + 1]), r.destination)
  }
  return undefined
}

describe('retired blog posts', () => {
  for (const [old, to] of Object.entries(RETIRED_POSTS)) {
    it(`${old} 301s to ${to} in every language`, () => {
      expect(BLOG_POSTS.some((p) => p.slug === to)).toBe(true)
      expect(BLOG_POSTS.some((p) => p.slug === old)).toBe(false)
      for (const slash of ['', '/']) {
        expect(redirectOf(`/blog/${old}${slash}`)).toBe(`/blog/${to}/`)
        for (const l of LANGS) expect(redirectOf(`/${l}/blog/${old}${slash}`)).toBe(`/${l}/blog/${to}/`)
      }
    })
  }
})

describe('blog posts that became a landing', () => {
  const ALL = ['en', ...LANGS]
  const blog = (l: string, slug: string) => `${l === 'en' ? '' : `/${l}`}/blog/${slug}`
  for (const [old, to] of Object.entries(RETIRED_TO_LANDING)) {
    it(`${old} 301s once, to the landing of the same language, with and without the slash`, () => {
      for (const l of ALL) for (const slash of ['', '/']) {
        const from = blog(l, old) + slash, dest = redirectOf(from)
        expect(dest, from).toBe(`/${to(l)}`)
        expect(landingOfBlogPath(from), from).toBe(dest)
        // No chain and no loop: the destination is a page on disk that redirects nowhere.
        expect(redirectOf(dest!), dest).toBeUndefined()
        const html = readFileSync(resolve(root, 'public', to(l), 'index.html'), 'utf8')
        expect(html, dest).toContain(`<html lang="${l}">`)
        expect(html, dest).toContain(`<link rel="canonical" href="https://www.ifcvieweronline.eu${dest}" />`)
      }
    })
    it(`${old} is not published and nothing in the blog points at it, in any language`, () => {
      expect(EVERY_BLOG_POST.filter((p) => p.slug === old || p.translationKey === old)).toEqual([])
      const text = JSON.stringify(EVERY_BLOG_POST)
      expect(text).not.toContain(`"to":"${old}"`)
      expect(text).not.toContain(`/blog/${old}`)
      // The comparison article linked it in every language: now its language's landing.
      for (const l of ALL) {
        const own = JSON.stringify(EVERY_BLOG_POST.filter((p) => (p.lang ?? 'en') === l))
        expect(own, l).toContain(`"href":"https://www.ifcvieweronline.eu/${to(l)}"`)
      }
      for (const f of ['public/sitemap.xml', 'public/llms.txt']) expect(readFileSync(resolve(root, f), 'utf8'), f).not.toContain(`/blog/${old}`)
    })
  }
  it('in the app: replaces the entry, keeps query and hash, and leaves every other address alone', () => {
    const at = (pathname: string, search = '', hash = '') => {
      const went: string[] = []
      return { went, left: leaveRetiredPost({ pathname, search, hash, replace: (u) => { went.push(String(u)) } }) }
    }
    expect(at('/es/blog/solibri-alternative/', '?utm_source=x&ref=a', '#precio')).toEqual({ left: true, went: ['/es/alternativa-a-solibri/?utm_source=x&ref=a#precio'] })
    expect(at('/blog/solibri-alternative')).toEqual({ left: true, went: ['/solibri-alternative/'] })
    for (const p of ['/', '/blog/', '/solibri-alternative/', '/de/solibri-alternative/', '/blog/ifc-model-checker/', '/blog/topic/tools/', '/blog/constructor/']) expect(at(p), p).toEqual({ left: false, went: [] })
  })
})

describe('Cloudflare Pages _redirects order', () => {
  it('writes every static rule before the first dynamic one', () => {
    const models = [{ name: 'a-model', dir: true }, { name: 'one.ifc', dir: false }]
    const lines: string[] = buildRedirects({ vercel, files: new Set(['/index.html']), models })
    const first = lines.findIndex((l) => /[*]|\/:[a-z]/i.test(l.split(' ')[0]))
    const lastRetired = lines.findLastIndex((l) => l.endsWith(' 301'))
    expect(lastRetired).toBeGreaterThan(0)
    expect(first).toBeGreaterThan(lastRetired)
  })
})

describe('sitemap', () => {
  it('lists no retired post (the generator only adds entries)', () => {
    const xml = readFileSync(resolve(root, 'public/sitemap.xml'), 'utf8')
    for (const old of Object.keys(RETIRED_POSTS)) expect(xml, old).not.toContain(`/blog/${old}/`)
  })
})
