// @vitest-environment node
// The page of a link is opened on a phone, on site, with a list that must not
// leave the address: neither the app nor anything that reports an address.
import { describe, expect, it } from 'vitest'
import { build } from 'esbuild'

const ENTRY = 'src/round-link-main.ts'

describe('the bundle of /round/', () => {
  it('brings only its own few files', async () => {
    const r = await build({ entryPoints: [ENTRY], bundle: true, format: 'esm', outdir: 'x', write: false, minify: true, metafile: true, logLevel: 'error', define: { 'import.meta.env': '{}' } })
    expect(Object.keys(r.metafile.inputs).filter((f) => !f.startsWith('<') && !/^src\/(round-link-main\.ts|components\/round-link\/|lib\/workspace\/round-send\/)/.test(f))).toEqual([])
    expect(r.outputFiles[0].contents.length).toBeLessThan(45_000)
    // Nothing that sends: the list is only read.
    expect(r.outputFiles[0].text).not.toMatch(/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|new Image|innerHTML/)
  }, 60_000)
})
