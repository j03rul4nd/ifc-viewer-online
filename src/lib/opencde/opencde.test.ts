import { describe, expect, it } from 'vitest'
import { createOpenCdeClient, normaliseServer, OpenCdeError, partBody, type Fetch } from './client'
import { authorizeUrl, chooseGrant, exchangeCode, parseCallback, pkceChallenge } from './oauth'
import { mergePulled, planPush, topicFromServer, topicToServer } from './bcf-map'
import { pullBcf, pushBcf, uploadFile } from './sync'
import { buildDocumentsManifest } from './manifest'
import { addFile, addFolder, emptyState } from '../workspace/cde/model'
import * as F from './fixtures'
import type { BcfTopic } from '../../types'

type Call = { url: string; method: string; body?: unknown; headers: Headers; mode?: RequestMode }

/** Replays recorded fixtures; no network. */
function fake(routes: Record<string, unknown | ((c: Call) => unknown)>, opts: { failAll?: 'cors' | 'down' } = {}) {
  const calls: Call[] = []
  const f: Fetch = async (url, init = {}) => {
    const call: Call = { url, method: init.method ?? 'GET', body: init.body, headers: new Headers(init.headers), mode: init.mode }
    calls.push(call)
    if (opts.failAll === 'down') throw new TypeError('Failed to fetch')
    if (opts.failAll === 'cors') { if (init.mode === 'no-cors') return new Response(null, { status: 200 }); throw new TypeError('Failed to fetch') }
    const key = `${call.method} ${url}`
    if (!(key in routes)) return new Response('not found', { status: 404 })
    const r = routes[key]
    const v = await (typeof r === "function" ? (r as (c: Call) => unknown)(call) : r)
    if (v instanceof Response) return v
    return new Response(v === undefined ? '' : JSON.stringify(v), { status: call.method === 'POST' ? 201 : 200 })
  }
  return { f, calls }
}

const BCF = 'https://server.base.url/somepath/bcf/3.0'
const P = F.PROJECTS[0].project_id
const T = F.TOPICS[0].guid

describe('foundation', () => {
  it('normalises what a user types', () => {
    expect(normaliseServer('server.base.url/')).toBe('https://server.base.url')
    expect(normaliseServer('https://server.base.url/foundation/versions')).toBe('https://server.base.url')
  })
  it('discovers the newest foundation, BCF 3.x and Documents 1.x', async () => {
    const { f } = fake({ [`GET ${F.SERVER}/foundation/versions`]: F.VERSIONS })
    const e = await createOpenCdeClient({ fetch: f }).discover(F.SERVER)
    expect(e.foundation).toBe('https://server.base.url/foundation/1.1')
    expect(e.bcf).toBe(BCF)
    expect(e.documents).toBe('https://server.base.url/somepath/documents/1.0')
  })
  it('sends the bearer token, not on public calls', async () => {
    const { f, calls } = fake({ 'GET https://server.base.url/foundation/1.1/auth': F.AUTH, 'GET https://server.base.url/foundation/1.1/current-user': F.USER })
    const c = createOpenCdeClient({ fetch: f, token: 'tok' })
    await c.auth('https://server.base.url/foundation/1.1')
    expect((await c.currentUser('https://server.base.url/foundation/1.1')).id).toBe('Architect@example.com')
    expect(calls[0].headers.get('Authorization')).toBeNull()
    expect(calls[1].headers.get('Authorization')).toBe('Bearer tok')
  })
  it('tells CORS apart from an unreachable server', async () => {
    await expect(createOpenCdeClient({ fetch: fake({}, { failAll: 'cors' }).f }).discover(F.SERVER)).rejects.toMatchObject({ kind: 'cors' })
    await expect(createOpenCdeClient({ fetch: fake({}, { failAll: 'down' }).f }).discover(F.SERVER)).rejects.toMatchObject({ kind: 'unreachable' })
  })
  it('maps 401 to auth', async () => {
    const { f } = fake({ [`GET ${BCF}/projects`]: new Response('', { status: 401 }) })
    const e = await createOpenCdeClient({ fetch: f }).projects(BCF).catch((x) => x)
    expect(e).toBeInstanceOf(OpenCdeError)
    expect(e.kind).toBe('auth')
  })
})

describe('oauth', () => {
  it('prefers the code grant with PKCE', async () => {
    expect(chooseGrant(F.AUTH)).toBe('code')
    expect(chooseGrant({ ...F.AUTH, supported_oauth2_flows: ['implicit_grant'] })).toBe('implicit')
    expect(chooseGrant({ supported_oauth2_flows: ['resource_owner_password_credentials_grant'] })).toBeNull()
    const ch = await pkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')
    expect(ch).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM') // RFC 7636 appendix B
    const u = new URL(authorizeUrl(F.AUTH, { grant: 'code', clientId: 'cid', redirectUri: 'https://app/cb', state: 's', challenge: ch }))
    expect(u.searchParams.get('response_type')).toBe('code')
    expect(u.searchParams.get('code_challenge_method')).toBe('S256')
  })
  it('reads callbacks', () => {
    expect(parseCallback('https://app/cb?code=abc&state=s')).toEqual({ kind: 'code', code: 'abc', state: 's' })
    expect(parseCallback('https://app/cb#access_token=t&state=s&expires_in=60')).toMatchObject({ kind: 'token', token: 't' })
    expect(parseCallback(`https://app/cb?selected_documents_url=${encodeURIComponent('https://cde.example.com/download-instructions?session_id=1')}`))
      .toEqual({ kind: 'selected', url: 'https://cde.example.com/download-instructions?session_id=1' })
    expect(parseCallback('https://app/cb?user_cancelled_upload=true').kind).toBe('cancelled')
    expect(parseCallback('https://app/cb?error=access_denied').kind).toBe('error')
  })
  it('exchanges the code, secret as Basic', async () => {
    const { f, calls } = fake({ [`POST ${F.AUTH.oauth2_token_url}`]: { access_token: 'AT', token_type: 'bearer' } })
    const t = await exchangeCode(f, F.AUTH, { code: 'c', clientId: 'id', clientSecret: 'sec', redirectUri: 'https://app/cb', verifier: 'v' })
    expect(t.access_token).toBe('AT')
    expect(calls[0].headers.get('Authorization')).toBe(`Basic ${btoa('id:sec')}`)
    expect(String(calls[0].body)).toContain('grant_type=authorization_code')
  })
})

describe('bcf api 3.0', () => {
  const local: BcfTopic = { guid: 'L1', title: 'Wall clash', status: 'Open', priority: 'Urgent', labels: ['MEP', 'Nope'], viewpoints: [], comments: [{ guid: 'c1', date: '2026-01-01', author: 'me', text: 'Please fix', local: true }], source: 'generated' }

  it('maps a server topic', () => {
    const t = topicFromServer(F.TOPICS[0], F.COMMENTS)
    expect(t).toMatchObject({ guid: T, status: 'Open', topicType: 'Error', creationAuthor: 'Architect@example.com', labels: ['Architecture', 'Structural'] })
    expect(t.comments[0].text).toBe('Clash found')
  })
  it('drops values the extensions do not allow', () => {
    expect(topicToServer(local, F.EXTENSIONS)).toEqual({ guid: 'L1', title: 'Wall clash', topic_status: 'Open', labels: ['MEP'] })
  })
  it('merges a pull and keeps comments not yet pushed', () => {
    const mine = { ...topicFromServer(F.TOPICS[0]), comments: [{ guid: 'x', date: '', author: 'me', text: 'mine', local: true }] }
    const r = mergePulled([mine], [topicFromServer(F.TOPICS[0], F.COMMENTS)])
    expect(r.updated).toBe(1)
    expect(r.topics[0].comments.map((c) => c.guid)).toEqual([F.COMMENTS[0].guid, 'x'])
  })
  it('plans a push without overwriting', () => {
    const p = planPush([local, topicFromServer(F.TOPICS[0], F.COMMENTS)], F.TOPICS, { [T]: F.COMMENTS })
    expect(p.newTopics.map((t) => t.guid)).toEqual(['L1'])
    expect(p.newComments).toHaveLength(1)
  })
  it('pulls and pushes through the client', async () => {
    const posted: unknown[] = []
    const { f } = fake({
      [`GET ${BCF}/projects/${P}/topics`]: F.TOPICS,
      [`GET ${BCF}/projects/${P}/topics/${T}/comments`]: F.COMMENTS,
      [`GET ${BCF}/projects/${P}/extensions`]: F.EXTENSIONS,
      [`POST ${BCF}/projects/${P}/topics`]: (c: Call) => { posted.push(JSON.parse(String(c.body))); return F.TOPICS[0] },
      [`POST ${BCF}/projects/${P}/topics/L1/comments`]: (c: Call) => { posted.push(JSON.parse(String(c.body))); return F.COMMENTS[0] },
    })
    const c = createOpenCdeClient({ fetch: f, token: 't' })
    const pulled = await pullBcf(c, BCF, P, [])
    expect(pulled.added).toBe(1)
    expect(await pushBcf(c, BCF, P, [local])).toEqual({ topics: 1, comments: 1 })
    expect(posted[1]).toEqual({ guid: 'c1', comment: 'Please fix' })
  })
})

describe('documents api 1.0', () => {
  it('selects and downloads', async () => {
    const { f, calls } = fake({
      'POST https://server.base.url/somepath/documents/1.0/select-documents': F.SELECT_RESPONSE,
      'GET https://cde.example.com/download-instructions?session_id=1': F.SELECTED,
      [`GET ${F.DOC_VERSION.links.document_version_download.url}`]: () => new Response('ISO-10303-21;'),
    })
    const c = createOpenCdeClient({ fetch: f, token: 't' })
    const sel = await c.selectDocuments('https://server.base.url/somepath/documents/1.0', { callback: { url: 'https://app/cb', expires_in: 3600 } })
    expect(sel.select_documents_url).toContain('selection_session')
    expect(JSON.parse(String(calls[0].body)).callback.expires_in).toBe(3600)
    const docs = await c.selectedDocuments('https://cde.example.com/download-instructions?session_id=1')
    expect(docs.documents[0].file_description.name).toBe('model.ifc')
    expect(await (await c.download(docs.documents[0])).text()).toBe('ISO-10303-21;')
  })
  it('builds part bodies with prefix and suffix', async () => {
    const part = F.UPLOAD_INSTRUCTIONS.documents_to_upload[0].upload_file_parts[0]
    expect(await partBody(part, new Blob(['0123456789'])).text()).toBe('SERVER_START01234SERVER_END')
  })
  it('uploads parts, then completes; no token to external storage', async () => {
    const bodies: string[] = []
    const d = F.UPLOAD_INSTRUCTIONS.documents_to_upload[0]
    const { f, calls } = fake({
      'POST https://cde.example.com/upload-instructions?upload_session=1': F.UPLOAD_INSTRUCTIONS,
      [`PUT ${d.upload_file_parts[0].url}`]: async (c: Call) => { bodies.push(await (c.body as Blob).text()); return undefined },
      [`PUT ${d.upload_file_parts[1].url}`]: async (c: Call) => { bodies.push(await (c.body as Blob).text()); return undefined },
      [`POST ${d.upload_completion.url}`]: F.DOC_VERSION,
    })
    const v = await uploadFile(createOpenCdeClient({ fetch: f, token: 't' }), 'https://cde.example.com/upload-instructions?upload_session=1', d.session_file_id, new Blob(['0123456789']))
    expect(v.document_id).toBe(F.DOC_VERSION.document_id)
    expect(bodies).toEqual(['SERVER_START01234SERVER_END', '56789'])
    expect(calls.find((c) => c.method === 'PUT')!.headers.get('Authorization')).toBeNull()
    expect(calls.find((c) => c.method === 'PUT')!.headers.get('Content-Length')).toBeNull()
  })
  it('cancels when a part fails', async () => {
    const d = F.UPLOAD_INSTRUCTIONS.documents_to_upload[0]
    const { f, calls } = fake({
      'POST https://cde.example.com/upload-instructions?upload_session=1': F.UPLOAD_INSTRUCTIONS,
      [`PUT ${d.upload_file_parts[0].url}`]: () => new Response('', { status: 500 }),
      [`POST ${d.upload_cancellation.url}`]: undefined,
    })
    await expect(uploadFile(createOpenCdeClient({ fetch: f }), 'https://cde.example.com/upload-instructions?upload_session=1', d.session_file_id, new Blob(['0123456789']))).rejects.toThrow()
    expect(calls.some((c) => c.url === d.upload_cancellation.url)).toBe(true)
  })
})

describe('offline manifest', () => {
  it('lists a folder recursively, shaped like download-instructions', () => {
    let s = emptyState()
    let a: string, b: string
    ;[s, a] = addFolder(s, null, 'Models', { id: 'dA', now: '2026-01-01' })
    ;[s, b] = addFolder(s, a, 'ARC', { id: 'dB', now: '2026-01-01' })
    ;[s] = addFile(s, b, { name: 'arc.ifc', size: 10, by: 'ana', id: 'f1', now: '2026-01-02' })
    ;[s] = addFile(s, null, { name: 'outside.pdf', size: 3, by: 'ana', id: 'f2' })
    const m = buildDocumentsManifest(s, a)
    expect(m.documents).toHaveLength(1)
    expect(m.documents[0]).toMatchObject({ document_id: 'f1', file_description: { name: 'arc.ifc', size_in_bytes: 10 }, creation_date: '2026-01-02' })
    expect(m.documents[0].links.document_version_download.url).toMatch(/^open-cde-documents:\/\//)
    expect(m.documents[0].display_information?.[0]).toEqual({ field_display_name: 'Folder', field_value: 'Models/ARC' })
  })
})

describe('guided workflow signals', () => {
  it('ticks the OpenCDE steps from what the panel keeps', async () => {
    const { readSignals } = await import('../workspace-workflows/signals')
    const m = new Map<string, string>([['ifc-opencde-connection', '{}'], ['ifc-opencde-last-sync', JSON.stringify({ bcf: '2026-12-15' })]])
    const st = { get length() { return m.size }, key: (i: number) => [...m.keys()][i] ?? null, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
    const s = readSignals(st)
    expect(s.has('opencde-connected')).toBe(true)
    expect(s.has('opencde-bcf-synced')).toBe(true)
    expect(s.has('opencde-documents')).toBe(false)
  })
})


describe('callback path', () => {
  it('matches the page with and without .html, since Cloudflare drops the extension', async () => {
    const { isCallbackPath } = await import('./status')
    expect(isCallbackPath('/opencde-callback.html')).toBe(true)
    expect(isCallbackPath('/opencde-callback')).toBe(true)
    expect(isCallbackPath('/opencde')).toBe(false)
  })
})
