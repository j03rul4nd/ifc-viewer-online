// IfcCloud against a pretend service: what a developer's page goes through.
// The real server is tested in ifc-cloud-api (test/connect.test.ts).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { IfcCloud, IfcCloudError, IfcViewer } from './ifc-viewer-sdk'

const ID = `ifca_${'a'.repeat(24)}`, API = 'https://api.test'
type Hit = { url: string; method: string; body: string; auth: string | null }
let hits: Hit[], answers: Record<string, () => [number, unknown]>, open: boolean
const at = (path: string) => hits.filter((h) => h.url.startsWith(API + path))
const pair = (n: number, expires = 3600) => ({ access_token: `ifct_${n}`, refresh_token: `ifcr_${n}`, token_type: 'Bearer', expires_in: expires, scope: 'models:read' })
const row = (over = {}) => ({ id: 'id-1', name: 'House', version: 2, file_name: 'House.ifc', file_hash: '', size_bytes: 3, state: 'wip', score: null, created_at: '2026-12-23T10:00:00Z', ...over })
const session = (expires = Date.now() + 3_600_000) => sessionStorage.setItem(`ifc-connect:${ID}`, JSON.stringify({ access: 'ifct_0', refresh: 'ifcr_0', expires }))
const make = (o = {}) => new IfcCloud({ clientId: ID, baseUrl: 'https://viewer.test', ...o })

beforeEach(() => {
  hits = []; open = true; sessionStorage.clear(); history.replaceState(null, '', '/tool')
  answers = { '/v1/me': () => [200, { plan: 'pro', role: 'owner', scopes: ['models:read'], workspace: { id: 'w', name: 'Mine', type: 'personal' }, storage: { used_bytes: 1, limit_bytes: 2 }, max_file_bytes: 3 }], '/oauth/token': () => [200, pair(1)], '/oauth/revoke': () => [200, {}] }
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    hits.push({ url, method: init.method ?? 'GET', body: String(init.body ?? ''), auth: new Headers(init.headers).get('Authorization') })
    if (url === 'https://viewer.test/.well-known/ifc-connect.json') return Response.json({ open, api: API, authorize: 'https://viewer.test/connect' })
    const key = Object.keys(answers).sort((a, b) => b.length - a.length).find((k) => url.startsWith(API + k))
    if (!key) throw new TypeError('no route')
    const [status, body] = answers[key]()
    return ArrayBuffer.isView(body) ? new Response(body as BodyInit, { status }) : Response.json(body, { status })
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('signing in', () => {
  it('refuses a client id that is not one', () => expect(() => new IfcCloud({ clientId: 'my-app' })).toThrow(/ifca_/))
  it('opens the window inside the click, asks with PKCE, and exchanges the answer', async () => {
    const popup = { closed: false, close: vi.fn(), location: { href: '' } }
    const opened = vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window)
    const cloud = make({ scopes: ['models:write'] }), seen: boolean[] = []; cloud.onChange((s) => seen.push(s))
    const done = cloud.signIn()
    expect(opened, 'before anything asynchronous').toHaveBeenCalledOnce()
    await vi.waitFor(() => expect(popup.location.href).toContain('/connect?'))
    const q = new URL(popup.location.href).searchParams
    expect(Object.fromEntries(q)).toMatchObject({ client_id: ID, scope: 'models:write', code_challenge_method: 'S256', response_type: 'code', redirect_uri: `${location.origin}/tool` })
    expect(q.get('code_challenge')).toMatch(/^[\w-]{43}$/)
    const other = new BroadcastChannel(`ifc-connect:${ID}`)
    other.postMessage({ state: 'p.not-mine', code: 'evil' }); other.postMessage({ state: q.get('state'), code: 'ifcc_ok' }); other.close()
    await done
    const sent = new URLSearchParams(at('/oauth/token')[0].body)
    expect(at('/oauth/token')).toHaveLength(1); expect(sent.get('code')).toBe('ifcc_ok'); expect(sent.get('client_id')).toBe(ID)
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sent.get('code_verifier')!)))
    expect(btoa(String.fromCharCode(...digest)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')).toBe(q.get('code_challenge'))
    expect(cloud.isSignedIn).toBe(true); expect(seen).toEqual([true]); expect(localStorage.length).toBe(0)
  })
  it('says why when it cannot: blocked, refused, not open', async () => {
    const popup = { closed: false, close: vi.fn(), location: { href: '' } }, w = vi.spyOn(window, 'open').mockReturnValue(null)
    await expect(make().signIn()).rejects.toMatchObject({ code: 'popup_blocked' })
    w.mockReturnValue(popup as unknown as Window); open = false
    await expect(make().signIn()).rejects.toMatchObject({ code: 'service_disabled' }); expect(popup.close).toHaveBeenCalled()
    open = true; const no = make().signIn(); no.catch(() => {})
    await vi.waitFor(() => expect(popup.location.href).toContain('state=')); const c = new BroadcastChannel(`ifc-connect:${ID}`)
    c.postMessage({ state: new URL(popup.location.href).searchParams.get('state'), error: 'access_denied' }); c.close()
    await expect(no).rejects.toMatchObject({ code: 'access_denied' })
  })
  it('reports a closed window, and still takes an answer that comes late', async () => {
    const popup = { closed: true, close: vi.fn(), location: { href: '' } }; vi.spyOn(window, 'open').mockReturnValue(popup as unknown as Window)
    const focus = vi.spyOn(document, 'hasFocus').mockReturnValue(false)
    const cloud = make(), seen: boolean[] = []; cloud.onChange((s) => seen.push(s)); let failed: unknown; const p = cloud.signIn().catch((e) => { failed = e })
    await new Promise((r) => setTimeout(r, 2600)); expect(failed, 'our site makes it look closed').toBeUndefined()
    focus.mockReturnValue(true); await p; expect(failed).toMatchObject({ code: 'cancelled' }); expect(cloud.isSignedIn).toBe(false)
    const c = new BroadcastChannel(`ifc-connect:${ID}`); c.postMessage({ state: new URL(popup.location.href).searchParams.get('state'), code: 'ifcc_late' }); c.close()
    await vi.waitFor(() => expect(seen).toEqual([true]))
  }, 9000)
  it('finishes a sign-in that came back to the page, and cleans the address', async () => {
    const state = `r.${'s'.repeat(32)}`
    sessionStorage.setItem(`ifc-connect:${ID}:pending`, JSON.stringify({ state, verifier: 'v', redirectUri: 'https://a.test/tool' }))
    history.replaceState(null, '', `/tool?keep=1&code=ifcc_x&state=${state}`)
    const cloud = make(); await cloud.ready
    expect(cloud.isSignedIn).toBe(true); expect(location.search).toBe('?keep=1'); expect(sessionStorage.getItem(`ifc-connect:${ID}:pending`)).toBeNull()
  })
  it('leaves alone a code that is not its own', async () => {
    for (const s of ['?code=x&state=another-login', `?code=x&state=r.${'z'.repeat(32)}`]) { history.replaceState(null, '', `/tool${s}`); const c = make(); await c.ready; expect(c.isSignedIn).toBe(false); expect(location.search).toBe(s) }
    expect(at('/oauth')).toHaveLength(0)
  })
})

describe('a session', () => {
  it('survives a reload, or not, as asked', () => { session(); expect(make().isSignedIn).toBe(true); expect(make({ storage: 'memory' }).isSignedIn).toBe(false) })
  it('renews once for calls made together', async () => {
    session(Date.now() + 1000); const cloud = make()
    await Promise.all([cloud.getAccount(), cloud.getAccount(), cloud.getAccount()])
    expect(at('/oauth/token')).toHaveLength(1); expect(at('/v1/me').every((h) => h.auth === 'Bearer ifct_1')).toBe(true)
  })
  it('renews after a 401 and tries again, and ends when renewing is refused', async () => {
    session(); let n = 0; const ok = answers['/v1/me']; answers['/v1/me'] = () => (n++ ? ok() : [401, { error: { code: 'unauthorized' } }])
    const cloud = make(); expect((await cloud.getAccount()).storage).toEqual({ usedBytes: 1, limitBytes: 2 })
    answers['/v1/me'] = () => [401, { error: { code: 'unauthorized' } }]; answers['/oauth/token'] = () => [400, { error: { code: 'invalid_grant' } }]
    const seen: boolean[] = []; cloud.onChange((s) => seen.push(s))
    await expect(cloud.getAccount()).rejects.toMatchObject({ code: 'signed_out' }); expect(cloud.isSignedIn).toBe(false); expect(seen).toEqual([false])
  })
  it('keeps the session when the network fails', async () => {
    session(Date.now() + 1000); answers['/oauth/token'] = () => { throw new TypeError('offline') }
    const cloud = make(); await expect(cloud.getAccount()).rejects.toMatchObject({ code: 'network' }); expect(cloud.isSignedIn).toBe(true)
  })
  it('signs out here even if the server does not answer', async () => {
    session(); answers['/oauth/revoke'] = () => { throw new TypeError('offline') }
    const cloud = make(); await cloud.signOut(); expect(cloud.isSignedIn).toBe(false); expect(sessionStorage.length).toBe(0)
    await expect(cloud.listModels()).rejects.toBeInstanceOf(IfcCloudError)
  })
})

describe('models', () => {
  const bytes = new TextEncoder().encode('IFC'), sha = async () => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((b) => b.toString(16).padStart(2, '0')).join('')
  it('lists, with the names a developer expects', async () => {
    session(); answers['/v1/models'] = () => [200, { models: [row()], next: 'House' }]
    const r = await make().listModels({ search: 'ho us', limit: 5, after: 'A' })
    expect(at('/v1/models')[0].url).toBe(`${API}/v1/models?q=ho+us&limit=5&after=A`)
    expect(r).toMatchObject({ next: 'House', models: [{ id: 'id-1', name: 'House', version: 2, fileName: 'House.ifc', sizeBytes: 3, createdAt: new Date('2026-12-23T10:00:00Z') }] })
  })
  it('opens one in the viewer, and never one that arrived damaged', async () => {
    session(); let hash = await sha(); answers['/v1/models/id-1/file'] = () => [200, { url: `${API}/files/x`, file_name: 'House.ifc', size_bytes: 3, file_hash: hash }]; answers['/files/x'] = () => [200, bytes]
    const add = vi.fn(async (name: string, b: ArrayBuffer) => `${name}:${b.byteLength}`), seen: number[] = []
    expect(await make().open({ add }, 'id-1', { onProgress: (p) => seen.push(p.percent) })).toBe('House.ifc:3'); expect(seen[seen.length - 1]).toBe(100)
    expect(at('/files/x')[0].auth, 'the token never goes to storage').toBeNull()
    hash = '0'.repeat(64); await expect(make().open({ add }, 'id-1')).rejects.toMatchObject({ code: 'corrupt_download' }); expect(add).toHaveBeenCalledOnce()
  })
  it('does not send again a file that is already there', async () => {
    session(); answers['/v1/models'] = () => [200, { model: row(), upload: null, replayed: true }]
    expect((await make().upload({ name: 'House.ifc', bytes })).id).toBe('id-1')
    expect(JSON.parse(at('/v1/models')[0].body)).toEqual({ file_name: 'House.ifc', file_hash: await sha(), size_bytes: 3 }); expect(at('/v1/models')).toHaveLength(1)
  })
  it('passes on what the server says', async () => {
    session(); answers['/v1/models'] = () => [409, { error: { code: 'storage_full', message: 'no room' } }]
    await expect(make().upload({ name: 'a.ifc', bytes })).rejects.toMatchObject({ code: 'storage_full', message: 'no room', status: 409, name: 'IfcCloudError' })
  })
})

describe('addFiles', () => {
  it('sends each kind to its place, and one failure does not stop the rest', async () => {
    document.body.innerHTML = '<div id="m"></div>'
    const v = new IfcViewer('#m', { baseUrl: 'https://viewer.test/' })
    const add = vi.spyOn(v, 'add').mockResolvedValue({ fileName: 'a.ifc' } as never), cloud = vi.spyOn(v, 'addPointCloud').mockRejectedValue(new Error('LAZ damaged'))
    const mesh = vi.spyOn(v, 'addMesh').mockResolvedValue('m1'), layer = vi.spyOn(v, 'addLayer').mockResolvedValue({ id: 'l' } as never), ids = vi.spyOn(v, 'checkIds').mockResolvedValue({} as never)
    const f = (n: string) => new File(['x'], n)
    const r = await v.addFiles([f('scan.LAZ'), f('a.ifc'), f('t.gltf'), f('t.bin'), f('wood.png'), f('trees.geojson'), f('eir.ids'), f('notes.docx')])
    expect(r.map((x) => (x.ok ? x.kind : `error: ${x.error.message}`))).toEqual(['error: LAZ damaged', 'model', 'mesh', 'part', 'part', 'layer', 'ids', 'error: notes.docx: this kind of file cannot be loaded'])
    expect(add).toHaveBeenCalledOnce(); expect(cloud).toHaveBeenCalledOnce(); expect(ids).toHaveBeenCalledWith('x'); expect(layer).toHaveBeenCalledWith({ geojson: 'x', name: 'trees' })
    expect(mesh.mock.calls[0][0].map((p) => p.name)).toEqual(['t.gltf', 't.bin', 'wood.png'])
    expect((await v.addFiles([f('alone.png')]))[0].ok).toBe(false)
    v.dispose()
  })
})
