// The SDK documentation as published: every page in every language, no dead link
// inside it, no text left without its value, and old addresses that still land.
import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(__dirname, '../public/sdk')
const LANGS = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th'], PAGES = ['', 'accounts/', 'guides/', 'reference/', 'versions/']
const file = (path: string) => readFileSync(resolve(root, path.replace(/^\/sdk\//, ''), 'index.html'), 'utf8')
const ids = (html: string) => new Set([...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]))
const cache = new Map<string, Set<string>>()
const idsOf = (path: string) => cache.get(path) ?? cache.set(path, ids(file(path))).get(path)!

describe.each(LANGS)('SDK documentation (%s)', (lang) => {
  const base = lang === 'en' ? '/sdk/' : `/sdk/${lang}/`
  it.each(PAGES)('%s has its links, texts and one heading', (page) => {
    const path = base + page, html = file(path)
    expect(html).toContain(`<html lang="${lang}">`)
    expect(html.match(/<h1/g)).toHaveLength(1)
    expect(html).toContain(`<link rel="canonical" href="https://www.ifcvieweronline.eu${path}" />`)
    const text = html.replace(/<(script|style|pre)[\s\S]*?<\/\1>/g, '')
    expect(text).not.toMatch(/undefined|NaN|\{kb\}|\{v\}|\[object/)
    const all = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])
    expect(all.filter((x, i) => all.indexOf(x) !== i)).toEqual([])
    const dead = [...html.matchAll(/href="(#[^"]+|\/sdk\/[^"]*)"/g)].map((m) => m[1]).filter((href) => {
      const [to, hash] = href.split('#')
      const target = to || path
      if (/\.\w+$/.test(target)) return !existsSync(resolve(root, target.slice(5)))
      return !existsSync(resolve(root, target.slice(5), 'index.html')) || (hash && !idsOf(target).has(hash))
    })
    expect(dead).toEqual([])
  })
  it('search leads to things that exist', () => {
    const index = JSON.parse(readFileSync(resolve(root, `search/${lang}.json`), 'utf8')) as string[][]
    expect(index.length).toBeGreaterThan(180)
    expect(index.filter(([, , to]) => !idsOf(base + to.split('#')[0]).has(to.split('#')[1])).map((x) => x[0])).toEqual([])
  })
})

it('links to the old single page still have where to land', () => {
  const ref = idsOf('/sdk/reference/'), guides = idsOf('/sdk/guides/')
  for (const id of ['m-add', 'm-addfromurl', 'm-frame', 'm-frame-2', 'm-fit', 'grp-loading', 'grp-options', 'grp-events', 'grp-wc']) expect(ref).toContain(id)
  for (const id of ['concepts', 'recipes', 'validation', 'faq']) expect(guides).toContain(id)
  expect(idsOf('/sdk/versions/')).toContain('changelog')
})

it('the viewer isolates a class asked for by its exact IFC name', () => {
  const app = readFileSync(resolve(__dirname, '../src/App.tsx'), 'utf8')
  const handler = app.slice(app.indexOf("case 'ifcviewer:isolate': {")).slice(0, 700)
  expect(handler).toContain('canonicalIfcType(msg.ifcType.toUpperCase())') // IfcWallStandardCase used to empty the scene
})
