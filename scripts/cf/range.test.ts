import { describe, expect, it } from 'vitest'
// @ts-expect-error plain JavaScript shared with the Pages function
import { parseRange, ranged } from '../../cf-pages/lib/range.js'

const data = Uint8Array.from({ length: 1000 }, (_, i) => i % 251)
const asset = (): Response => new Response(new ReadableStream<Uint8Array>({
  start(c) { for (let i = 0; i < 1000; i += 64) c.enqueue(data.slice(i, i + 64)); c.close() },
}), { headers: { 'content-length': '1000', 'content-type': 'video/mp4', etag: '"a"', 'x-frame': 'kept' } })
const ask = (headers: Record<string, string>): Response => ranged(new Request('https://x/media/a.mp4', { headers }), asset())
const bytes = async (r: Response): Promise<number[]> => [...new Uint8Array(await r.arrayBuffer())]

describe('byte ranges for the films', () => {
  it('reads the header', () => {
    expect(parseRange('bytes=0-1', 1000)).toEqual({ start: 0, end: 1 })
    expect(parseRange('bytes=900-', 1000)).toEqual({ start: 900, end: 999 })
    expect(parseRange('bytes=-10', 1000)).toEqual({ start: 990, end: 999 })
    expect(parseRange('bytes=10-5000', 1000)).toEqual({ start: 10, end: 999 })
    expect(parseRange('bytes=1000-', 1000)).toBe(false)
    for (const h of [null, '', 'bytes=-', 'bytes=5-2', 'bytes=0-1,5-6', 'items=0-1']) expect(parseRange(h, 1000)).toBeNull()
  })
  it('sends exactly the stretch asked, across chunks', async () => {
    for (const [a, b] of [[0, 1], [0, 999], [63, 64], [100, 700], [64, 127], [999, 999]]) {
      const r = ask({ range: `bytes=${a}-${b}` })
      expect(r.status).toBe(206)
      expect(r.headers.get('content-range')).toBe(`bytes ${a}-${b}/1000`)
      expect(r.headers.get('content-length')).toBe(String(b - a + 1))
      expect(r.headers.get('x-frame')).toBe('kept')
      expect(await bytes(r)).toEqual([...data.slice(a, b + 1)])
    }
  })
  it('sends the whole file when nothing, or an older copy, is asked', async () => {
    for (const h of [{}, { range: 'bytes=0-1', 'if-range': '"old"' }]) {
      const r = ask(h as Record<string, string>)
      expect(r.status).toBe(200); expect(r.headers.get('accept-ranges')).toBe('bytes'); expect((await bytes(r)).length).toBe(1000)
    }
    expect(ask({ range: 'bytes=0-1', 'if-range': '"a"' }).status).toBe(206)
  })
  it('refuses what lies outside the file', () => {
    const r = ask({ range: 'bytes=2000-' })
    expect(r.status).toBe(416); expect(r.headers.get('content-range')).toBe('bytes */1000')
  })
})
