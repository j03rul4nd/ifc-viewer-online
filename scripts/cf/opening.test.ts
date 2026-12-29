// The day billing opens: each sale address gives today's page before the moment and the one for sale after it.
import { describe, expect, it, vi } from 'vitest'
// @ts-expect-error plain JavaScript shared with the Pages functions
import { hidden, openingFunctions, salePage } from '../../cf-pages/lib/opening.js'
import { SALE_PAGES } from '../seo/sale-pages'

const AT = '2026-12-31T23:00:00.000Z', T = Date.parse(AT)
const opening = { at: AT, pages: SALE_PAGES }
const run = (path: string, now: number, o: { method?: string; asset?: () => Response; opening?: object } = {}) => {
  const fetch = vi.fn(async (r: Request | URL) => (o.asset ?? (() => new Response(`sale ${new URL(r instanceof Request ? r.url : r).pathname}`)))())
  const ctx = { request: new Request(`https://x${path}`, { method: o.method ?? 'GET' }), env: { ASSETS: { fetch } }, next: async () => new Response('today') }
  return (salePage(ctx, o.opening ?? opening, now) as Promise<Response>).then((r) => r.text())
}

describe('the sale pages on opening day', () => {
  it('change at the moment, not before', async () => {
    expect(await run('/es/precios/', T - 1)).toBe('today')
    expect(await run('/es/precios/?a=1', T)).toBe('sale /_open/es/precios/')
    for (const p of SALE_PAGES) expect(await run(p, T)).toBe(`sale /_open${p}`)
  })
  it('anything else, or any trouble, leaves the page of today', async () => {
    for (const p of ['/pricing', '/pricing/old/', '/pricing/index.html']) expect(await run(p, T), p).toBe('today')
    expect(await run('/pricing/', T, { method: 'POST' })).toBe('today')
    expect(await run('/pricing/', T, { asset: () => new Response('', { status: 404 }) })).toBe('today')
    expect(await run('/pricing/', T, { asset: () => { throw new Error('down') } })).toBe('today')
    for (const at of [null, '', 'soon']) expect(await run('/pricing/', T, { opening: { at, pages: SALE_PAGES } })).toBe('today')
  })
  it('one function for each price page with those below it, one for each founder page, one that hides the folder', () => {
    const made = openingFunctions(opening) as [string, string][]
    expect(made).toHaveLength(21)
    expect(made.map(([d]) => d)).toEqual(expect.arrayContaining(['pricing', 'es/precios', 'founder', 'ja/founder', '_open']))
    expect(made.find(([d]) => d === 'es/precios')![1]).toContain("from '../../../lib/opening.js'")
    expect(openingFunctions({ at: null, pages: [] })).toEqual([])
  })
  it('the folder is not an address', async () => {
    const r: Response = await hidden({ request: new Request('https://x/_open/pricing/'), env: { ASSETS: { fetch: async () => new Response('lost') } } })
    expect([r.status, await r.text(), r.headers.get('x-robots-tag')]).toEqual([404, 'lost', 'noindex'])
  })
})
