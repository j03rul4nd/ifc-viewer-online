// @vitest-environment node
// The page of a link is opened on a phone, on site, with a list that must not
// leave the address: neither the app nor anything that reports an address.
import { describe, expect, it } from 'vitest'
import { gzipSync } from 'node:zlib'
import { build } from 'esbuild'

const ENTRY = 'src/round-link-main.ts'
describe('the bundle of /round/', () => {
  it('brings only its own few files, and the long texts come after the list is on the screen', async () => {
    const r = await build({ entryPoints: [ENTRY], bundle: true, splitting: true, format: 'esm', outdir: 'x', write: false, minify: true, metafile: true, logLevel: 'error', charset: 'utf8', define: { 'import.meta.env': '{}' } })
    const [, first] = Object.entries(r.metafile.outputs).find(([, o]) => o.entryPoint === ENTRY)!, at = r.outputFiles.find((f) => f.path.endsWith('/round-link-main.js'))!
    expect(Object.keys(first.inputs).filter((f) => !f.startsWith('<') && !/^src\/(round-link-main\.ts|components\/round-link\/|lib\/workspace\/round-send\/)/.test(f))).toEqual(['src/lib/fix-guide-url.ts'])
    // What a phone downloads to read the list, written as Vite writes it (utf8): the page and its language, the heaviest of
    // them. 14 KB on 24 Dec 2026; it was 25 with the ten languages inside.
    const size = (f: { contents: Uint8Array }): number => gzipSync(f.contents).length, words = Object.entries(r.metafile.outputs).filter(([, o]) => /round-link\/words\/\w\w\.json$/.test(o.entryPoint ?? '')).map(([name]) => size(r.outputFiles.find((f) => f.path.endsWith(name.replace(/^x/, '')))!))
    expect(words).toHaveLength(10)
    expect(size(at) + Math.max(...words)).toBeLessThan(16_000)
    // Nothing that sends, in none of the parts: the list is only read.
    for (const f of r.outputFiles) expect(f.text).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|new Image|innerHTML/)
  }, 60_000)
})
