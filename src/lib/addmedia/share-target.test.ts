// @vitest-environment node
// What is shared into the installed app: the worker keeps it and the page takes
// it once. The worker runs here as it is served.

import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { beforeEach, expect, it, vi } from 'vitest'
import { readSharedFiles, sharedArePhotos } from './share-target'

const kept = new Map<string, Response>(), key = (r: string | { url: string }): string => (typeof r === 'string' ? r : r.url)
const caches = { open: async () => ({ put: async (k: string, r: Response) => { kept.set(k, r) }, keys: async () => [...kept.keys()].map((url) => ({ url })), match: async (r: { url: string }) => kept.get(key(r))?.clone(), delete: async (r: { url: string }) => kept.delete(key(r)) }) }
const at = (href: string): void => { vi.stubGlobal('window', { location: { href }, history: { state: null, replaceState: (_: unknown, __: string, to: string) => { at(to) } } }) }
beforeEach(() => { kept.clear(); vi.stubGlobal('caches', caches); at('https://x.test/?shared=1&lang=es') })

type Ev = { request: unknown; respondWith(r: Promise<Response>): void }
const on: Record<string, (e: Ev) => void> = {}, net = vi.fn(async () => new Response('page'))
const worker = { addEventListener: (n: string, f: (e: Ev) => void) => { on[n] = f }, skipWaiting: () => undefined, clients: {} }
runInNewContext(readFileSync('public/coi-serviceworker.js', 'utf8'), { self: worker, location: { origin: 'https://x.test' }, URL, Headers, Response, File, Date, encodeURIComponent, caches, fetch: net })
const ask = async (request: unknown): Promise<Response> => { let r!: Promise<Response>; on.fetch({ request, respondWith: (x) => { r = x } }); return r }
const share = async (files: File[]): Promise<Response> => { const form = new FormData(); for (const f of files) form.append('files', f); return ask({ method: 'POST', url: 'https://x.test/share-target', formData: async () => form }).catch((e: Error) => { throw e }) }
const f = (name: string, type: string): File => new File([`of ${name}`], name, { type })

it('the worker keeps what is shared, and the rest of the page goes on as always', async () => {
  // A redirect needs a whole address in Node; the browser completes it.
  vi.spyOn(Response, 'redirect').mockImplementation((to) => new Response(null, { status: 303, headers: { location: String(to) } }))
  const r = await share([f('año 1.HEIC', 'image/heic'), f('b.jpg', 'image/jpeg')])
  expect([r.status, r.headers.get('location'), kept.size, net.mock.calls.length]).toEqual([303, '/?shared=1', 2, 0])
  const page = await ask({ method: 'GET', url: 'https://x.test/', mode: 'navigate' }); expect(await page.text()).toBe('page'); expect(page.headers.get('Cross-Origin-Embedder-Policy')).toBe('credentialless')
})
it('photos can be asked about first, and they are taken once', async () => {
  await share([f('año 1.HEIC', 'image/heic'), f('b.jpg', 'image/jpeg')])
  expect(await sharedArePhotos()).toBe(true); expect(kept.size).toBe(2)
  const l = await readSharedFiles(); expect(l.map((x) => [x.name, x.type])).toEqual([['año 1.HEIC', 'image/heic'], ['b.jpg', 'image/jpeg']]); expect(await l[0].text()).toBe('of año 1.HEIC')
  expect([kept.size, window.location.href]).toEqual([0, 'https://x.test/?lang=es']); expect(await readSharedFiles()).toEqual([])
})
it('a model among them, or nothing, goes to the viewer as before', async () => {
  await share([f('a.jpg', 'image/jpeg'), f('house.ifc', '')]); expect(await sharedArePhotos()).toBe(false)
  kept.clear(); expect(await sharedArePhotos()).toBe(false)
  at('https://x.test/'); expect([await sharedArePhotos(), await readSharedFiles()]).toEqual([false, []])
})
