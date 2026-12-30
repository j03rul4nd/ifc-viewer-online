// @vitest-environment node
// The page of a link is opened on a phone, on site, with a list that must not
// leave the address: neither the app nor anything that reports an address.
import { describe, expect, it } from 'vitest'
import { gzipSync } from 'node:zlib'
import { build } from 'esbuild'

const ENTRY = 'src/round-link-main.ts'
describe('the bundle of /round/', () => {
  it('brings only its own few files, and the long texts come after the list is on the screen', async () => {
    const make = (external: string[]) => build({ entryPoints: [ENTRY], bundle: true, splitting: true, format: 'esm', outdir: 'x', write: false, minify: true, metafile: true, logLevel: 'error', charset: 'utf8', define: { 'import.meta.env': '{}' }, external }), r = await make([])
    const outs = r.metafile.outputs, fileOf = (o: string): { contents: Uint8Array; text: string } => r.outputFiles.find((f) => f.path.replace(/\\/g, '/').endsWith(o.slice(1)))!, named = (re: RegExp): string[] => Object.entries(outs).filter(([, o]) => re.test(o.entryPoint ?? '')).map(([n]) => n)
    /** A part and all it brings before it runs. */
    const with_ = (n: string, all = new Set<string>()): Set<string> => { if (!all.has(n)) { all.add(n); for (const i of outs[n].imports) if (i.kind === 'import-statement' && !i.external) with_(i.path, all) } return all }
    const entry = Object.keys(outs).find((n) => outs[n].entryPoint === ENTRY)!, parts = with_(entry), inputs = (l: Iterable<string>): string[] => [...l].flatMap((n) => Object.keys(outs[n].inputs)), size = (n: string): number => gzipSync(fileOf(n).contents).length, total = (l: Iterable<string>): number => [...l].reduce((n, x) => n + size(x), 0)
    expect(inputs(parts).filter((f) => !f.startsWith('<') && !/^src\/(round-link-main\.ts|components\/round-link\/|lib\/workspace\/round-send\/)/.test(f))).toEqual(['src/lib/fix-guide-url.ts'])
    // What a phone downloads to read the list, written as Vite writes it (utf8): the page and its language, the heaviest of
    // them. 14 KB on 24 Dec 2026; it was 25 with the ten languages inside.
    const words = named(/round-link\/words\/\w\w\.json$/)
    expect(words).toHaveLength(10)
    // In one piece, as Vite leaves it: here what the check shares with the list would be cut apart, and weigh more.
    const whole = gzipSync((await make(['./check'])).outputFiles.find((f) => f.path.replace(/\\/g, '/').endsWith('/round-link-main.js'))!.contents).length
    expect(whole + Math.max(...words.map(size))).toBeLessThan(16_000)
    // The check before sending, until a file is chosen: the same page, its own part (4.8 KB) and its words in place of those of the list.
    const check = named(/round-link\/check\.ts$/), own = named(/round-link\/check-words\/\w\w\.json$/)
    expect([check.length, own.length]).toEqual([1, 10])
    const first = new Set([...parts, ...with_(check[0])])
    expect(total(first) + Math.max(...own.map(size))).toBeLessThan(21_000)
    expect(inputs(first).filter((f) => /web-ifc|zustand|i18next|check-run|projects\/|strings/.test(f))).toEqual([])
    // Nothing that sends, in none of the parts. Only the reader of IFC asks for its own program, once a file is chosen.
    for (const [n, o] of Object.entries(outs)) { const t = fileOf(n).text; if (Object.keys(o.inputs).some((f) => f.includes('node_modules/web-ifc/'))) expect(first.has(n)).toBe(false); else expect(t.match(/.{0,60}(?:fetch\(|XMLHttpRequest|sendBeacon|WebSocket|new Image|innerHTML).{0,40}/g) ?? [], n).toEqual([]) }
    expect(inputs(Object.keys(outs)).filter((f) => /posthog|analytics-client|lib\/analytics|sentry/i.test(f))).toEqual([])
  }, 60_000)
})
