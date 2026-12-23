// ─── reader-assets.ts ─────────────────────────────────────────────────────────
// The blog has its own bundle (src/reader-main.tsx). Vite builds it from reader.html;
// this reads which files that page needs, so the blog pages can load them instead of
// the application's, and checks that the 3D engine has not crept back in.

import { existsSync, readFileSync, statSync } from 'fs'
import path from 'path'

const TAG = /[ \t]*<(?:script\b[^>]*\btype="module"[^>]*\bsrc="[^"]*\/assets\/[^"]*"[^>]*><\/script>|link\b[^>]*\brel="(?:modulepreload|stylesheet)"[^>]*\bhref="[^"]*\/assets\/[^"]*"[^>]*>)\n?/g

/** Opens the script of vite.config.ts that fetches the 3D engine; an article has no use for it. */
export const VIEWER_ENGINE_TAG = '<script id="viewer-engine">'

/** Never part of an article: fetched only by a 3D figure near the screen, or by the app. */
const FORBIDDEN = /^(?:main|viewer|vendor-(?:three|ifc|ui|spark))-/
/** Uncompressed JavaScript an article may load before it is readable by the app. */
export const READER_MAX_BYTES = 3_300_000

/** The asset tags Vite wrote in a page. */
export function assetTags(html: string): string[] {
  return (html.match(TAG) ?? []).map((t) => t.trim())
}

/** `html` with its own bundle replaced by `tags`. */
export function withAssets(html: string, tags: string[]): string {
  return html.replace(/[ \t]*<script id="viewer-engine">[\s\S]*?<\/script>\n?/, '').replace(TAG, '').replace('</head>', () => `    ${tags.join('\n    ')}\n  </head>`)
}

/** Every script the page loads before running, following static imports. */
export function staticScripts(distDir: string, tags: string[]): string[] {
  const seen = new Set<string>()
  const queue = tags.flatMap((t) => /\/assets\/([^"/]+\.js)"/.exec(t)?.[1] ?? [])
  while (queue.length) {
    const name = queue.pop()!
    if (seen.has(name)) continue
    seen.add(name)
    const file = path.join(distDir, 'assets', name)
    if (!existsSync(file)) continue
    const js = readFileSync(file, 'utf-8')
    // Rollup writes static imports at the top: import{a}from"./x.js" or import"./x.js".
    for (const m of js.matchAll(/(?:^|[;\n])import(?:[\w$*{}, \n]*?from)?"\.\/([^"]+\.js)"/g)) queue.push(m[1])
  }
  return [...seen]
}

/** The blog's asset tags, or null without a reader build. Throws if the bundle is wrong. */
export function readerAssets(distDir: string): string[] | null {
  const page = path.join(distDir, 'reader.html')
  if (!existsSync(page)) return null
  const tags = assetTags(readFileSync(page, 'utf-8'))
  if (!tags.some((t) => t.startsWith('<script'))) throw new Error('[blog-pages] reader.html has no script')
  const scripts = staticScripts(distDir, tags)
  const bad = scripts.filter((s) => FORBIDDEN.test(s))
  if (bad.length) throw new Error(`[blog-pages] the blog would load the application again: ${bad.join(', ')}. Something src/reader-main.tsx imports reaches it; import it with import() instead.`)
  const bytes = scripts.reduce((n, s) => n + statSync(path.join(distDir, 'assets', s)).size, 0)
  if (bytes > READER_MAX_BYTES) throw new Error(`[blog-pages] the blog's scripts weigh ${bytes} bytes (limit ${READER_MAX_BYTES})`)
  return tags
}
