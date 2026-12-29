// @vitest-environment node
// The blog must not start the application: what reader-main.tsx reaches without an
// import() is what every reader of an article downloads.
import { describe, expect, it, beforeAll } from 'vitest'
import { build, type Metafile } from 'esbuild'
import { readdirSync } from 'node:fs'
import path from 'node:path'
import { READER_VENDOR, iconFile, workspaceIcons } from './seo/reader-vendor'
import { assetTags, withAssets } from './seo/reader-assets'
import { needsApp } from '../src/lib/reader-handoff'
import { blogUrlBase, isBlogPath, routeOfBlogPath } from '../src/lib/blog-route'

const ENTRY = 'src/reader-main.tsx'

describe('the blog bundle', () => {
  const from: Record<string, string | null> = { [ENTRY]: null }
  const why = (file: string): string => { const s: string[] = []; for (let f: string | null = file; f; f = from[f] ?? null) s.push(f); return s.reverse().join(' → ') }

  beforeAll(async () => {
    const r = await build({
      entryPoints: [ENTRY], bundle: true, splitting: true, format: 'esm', outdir: 'x', write: false, metafile: true, jsx: 'automatic', logLevel: 'error',
      define: { 'import.meta.env': '{}' }, loader: { '.wasm': 'empty', '.png': 'empty', '.svg': 'empty' }, external: ['/fonts/*'],
      plugins: [{ name: 'vite-queries', setup(b) { b.onResolve({ filter: /\?/ }, (a) => ({ path: a.path, external: true })) } }],
    })
    const inputs: Metafile['inputs'] = r.metafile.inputs
    const queue = [ENTRY]
    while (queue.length) {
      const f = queue.shift()!
      for (const i of inputs[f]?.imports ?? []) if (!i.external && i.kind !== 'dynamic-import' && !(i.path in from)) { from[i.path] = f; queue.push(i.path) }
    }
  }, 60_000)

  it('was read', () => { expect(Object.keys(from).length).toBeGreaterThan(100); expect(from).toHaveProperty(['src/components/Blog.tsx']) })

  it('does not reach the app or the 3D engine', () => {
    const bad = Object.keys(from).filter((f) => /^src\/(App|main)\.tsx$|^src\/lib\/(viewer|embed-engine|embed-loader|loader|validator)\.ts$|^src\/i18n\/config\.ts$|node_modules\/(three|web-ifc|@thatopen)\//.test(f))
    expect(bad.map(why)).toEqual([])
  })

  it('does not bring the text of the articles', () => {
    const bad = Object.keys(from).filter((f) => /^src\/lib\/(blog-(posts|scenes|[\w-]+-en|[\w-]+-es)\.ts|blog-i18n\/)/.test(f))
    expect(bad.map(why)).toEqual([])
  })

  it('only brings the packages kept in vendor-core', () => {
    const extra = Object.keys(from).filter((f) => { const p = /.*node_modules\/((?:@[^/]+\/)?[^/]+)\//.exec(f)?.[1]; return p && !READER_VENDOR.includes(p) })
    expect(extra.map(why)).toEqual([])
  })
})

describe('the icons', () => {
  it('the ones that only the workspace draws are told by their file, and one that somebody else uses is not among them', () => {
    expect(['CalendarDays', 'Clock3', 'X', 'FileUp', 'Table2'].map(iconFile)).toEqual(['calendar-days', 'clock-3', 'x', 'file-up', 'table-2'])
    const l = workspaceIcons(path.resolve(__dirname, '../src')), files = new Set(readdirSync(path.resolve(__dirname, '../node_modules/lucide-react/dist/esm/icons')))
    expect(l.size).toBeGreaterThan(20); expect(l.has('x')).toBe(false)
    expect([...l].filter((x) => files.has(`${x}.js`)).length).toBeGreaterThan(l.size * 0.9)
  })
})

describe('the shell', () => {
  it('swaps the app\'s files for the blog\'s and leaves the rest', () => {
    const app = '<head>\n  <link rel="stylesheet" href="/fonts.css" />\n  <script type="module" crossorigin src="/assets/main-A.js"></script>\n  <link rel="modulepreload" crossorigin href="/assets/vendor-three-B.js">\n  <link rel="stylesheet" crossorigin href="/assets/main-C.css">\n</head>'
    const tags = assetTags('<head><script type="module" crossorigin src="/assets/reader-Z.js"></script></head>')
    const out = withAssets(app, tags)
    expect(out).toContain('/assets/reader-Z.js')
    expect(out).toContain('/fonts.css')
    expect(out).not.toMatch(/main-|vendor-three/)
  })
})

describe('addresses', () => {
  it('reads the language and the article', () => {
    expect(routeOfBlogPath('/blog/')).toEqual({ lang: 'en', slug: null })
    expect(routeOfBlogPath('/blog/a-post/')).toEqual({ lang: 'en', slug: 'a-post' })
    expect(routeOfBlogPath('/es/blog/a-post')).toEqual({ lang: 'es', slug: 'a-post' })
    expect(routeOfBlogPath('/ja/blog/topic/bim/')).toEqual({ lang: 'ja', slug: null })
    expect([isBlogPath('/th/blog/x/'), isBlogPath('/es/'), isBlogPath('/')]).toEqual([true, false, false])
    expect([blogUrlBase('en'), blogUrlBase('de')]).toEqual(['/blog/', '/de/blog/'])
  })
  it('hands an address that asks for the viewer to the app', () => {
    const none = { modelUrls: [], embed: false }
    expect(needsApp(none, { search: '?utm_source=x', hash: '#a-heading' })).toBe(false)
    expect(needsApp({ modelUrls: ['/a.ifc'], embed: false }, { search: '?model=/a.ifc', hash: '' })).toBe(true)
    for (const at of [{ search: '?scene=x', hash: '' }, { search: '', hash: '#report=abc' }, { search: '', hash: '#scene=abc' }]) expect(needsApp(none, at)).toBe(true)
  })
})
