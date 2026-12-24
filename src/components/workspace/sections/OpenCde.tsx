// ─── OpenCDE connection (Foundation 1.1, BCF 3.0, Documents 1.0) ─────────────
// Runs in this browser against the server the user names: no proxy, nothing
// of ours in between. The HTTP lives in lib/opencde; this file is the screen.
// What has only been tested against the spec says so (lib/opencde/status.ts).

import { useEffect, useMemo, useState } from 'react'
import { useBcfStore } from '../../../stores/bcfStore'
import { downloadBcfBlob } from '../../../lib/bcf'
import { createOpenCdeClient, normaliseServer, OpenCdeError, type Endpoints } from '../../../lib/opencde/client'
import { authorizeUrl, chooseGrant, exchangeCode, parseCallback, pkceChallenge, randomString, type CallbackResult } from '../../../lib/opencde/oauth'
import { downloadDocuments, pullBcf, pushBcf, uploadFile } from '../../../lib/opencde/sync'
import { buildDocumentsManifest, folderFiles } from '../../../lib/opencde/manifest'
import { CALLBACK_PATH, isCallbackPath, CONNECTION_KEY, LAST_SYNC_KEY, TOKEN_KEY, VERIFIED } from '../../../lib/opencde/status'
import type { AuthGet, BcfProjectGet, DocumentVersion, UserGet } from '../../../lib/opencde/types'
import { localCdeStore } from '../../../lib/workspace/cde/store'
import { addFile, ensurePath, type CdeFolder, type CdeState } from '../../../lib/workspace/cde/model'
import { Field, Panel, Primary, Quiet, SectionLabel, inputClass } from '../ui'
import { useTx, type Tx } from '../i18n'
import { ME } from './MyChecklist'

interface Saved { server: string; endpoints: Endpoints; auth: AuthGet; clientId?: string; project?: string; user?: UserGet | null }

const read = <T,>(s: Storage | undefined, k: string): T | null => { try { const r = s?.getItem(k); return r ? (JSON.parse(r) as T) : null } catch { return null } }
const write = (s: Storage | undefined, k: string, v: unknown) => { try { if (v === null) s?.removeItem(k); else s?.setItem(k, JSON.stringify(v)) } catch { /* private mode */ } }
const ls = typeof localStorage === 'undefined' ? undefined : localStorage
const ss = typeof sessionStorage === 'undefined' ? undefined : sessionStorage
const markSync = (what: 'bcf' | 'documents') => write(ls, LAST_SYNC_KEY, { ...read<Record<string, string>>(ls, LAST_SYNC_KEY), [what]: new Date().toISOString() })
const callbackUrl = () => `${location.origin}${CALLBACK_PATH}`

/** Opens the popup at once (inside the click, so it is not blocked) and resolves with the callback address. */
function popup(): { go(url: string): void; wait(): Promise<CallbackResult>; close(): void } {
  const w = window.open('about:blank', 'opencde', 'width=560,height=720')
  return {
    go(url) { if (w) w.location.href = url },
    close() { w?.close() },
    wait: () => new Promise((resolve, reject) => {
      if (!w) { reject(new Error('popup')); return }
      const t = setInterval(() => {
        if (w.closed) { clearInterval(t); reject(new Error('closed')); return }
        try {
          // Cross-origin while the user is on the server: reading throws until it comes back to us.
          if (w.location.origin === location.origin && isCallbackPath(w.location.pathname)) {
            const href = w.location.href
            clearInterval(t); w.close(); resolve(parseCallback(href))
          }
        } catch { /* still on the server */ }
      }, 400)
    }),
  }
}

function explain(e: unknown, tx: Tx): string {
  if (e instanceof OpenCdeError) {
    switch (e.kind) {
      case 'cors': return tx('The server answers, but it does not allow requests from this website (CORS). Ask its administrator to allow this address, or use the files below.')
      case 'unreachable': return tx('The server could not be reached. Check the address and your connection.')
      case 'auth': return tx('The server refused the request. Sign in again.')
      case 'conflict': return tx('It is already on the server.')
      case 'format': return tx('The server answered with something that is not OpenCDE.')
      default: return tx('The server answered with an error ({{status}}).', { status: e.status ?? '?' })
    }
  }
  if (e instanceof Error && e.message === 'popup') return tx('The browser blocked the sign-in window. Allow pop-ups for this site.')
  if (e instanceof Error && e.message === 'blob') return tx('This file has no stored contents in this browser.')
  if (e instanceof Error && e.message === 'closed') return tx('The window was closed before it finished.')
  return tx('Something went wrong.')
}

export default function OpenCde() {
  const tx = useTx()
  const topics = useBcfStore((s) => s.topics)
  const setTopics = useBcfStore((s) => s.setTopics)
  const [saved, setSaved] = useState<Saved | null>(() => read<Saved>(ls, CONNECTION_KEY))
  const [token, setToken] = useState<string | null>(() => read<string>(ss, TOKEN_KEY))
  const [serverInput, setServerInput] = useState(saved?.server ?? '')
  const [clientId, setClientId] = useState(saved?.clientId ?? '')
  const [clientSecret, setClientSecret] = useState('')
  const [pasted, setPasted] = useState('')
  const [projects, setProjects] = useState<BcfProjectGet[]>([])
  const [picked, setPicked] = useState<DocumentVersion[]>([])
  const [cde, setCde] = useState<CdeState | null>(null)
  const [uploadId, setUploadId] = useState('')
  const [manifestFolder, setManifestFolder] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ tone: 'ok' | 'danger'; text: string } | null>(null)

  const client = useMemo(() => createOpenCdeClient({ fetch: (u, i) => fetch(u, i), token }), [token])
  useEffect(() => { void localCdeStore.load().then((s) => setCde(s)) }, [])
  const files = useMemo(() => (cde ? folderFiles(cde, null) : []), [cde])
  const folders = useMemo(() => (cde ? Object.values(cde.nodes).filter((n): n is CdeFolder => n.kind === 'folder').sort((a, b) => a.name.localeCompare(b.name)) : []), [cde])

  function save(next: Saved | null) { setSaved(next); write(ls, CONNECTION_KEY, next) }
  function keepToken(t: string | null) { setToken(t); write(ss, TOKEN_KEY, t) }

  async function run(job: () => Promise<string | void>) {
    setBusy(true); setMsg(null)
    try { const ok = await job(); if (ok) setMsg({ tone: 'ok', text: ok }) } catch (e) { setMsg({ tone: 'danger', text: explain(e, tx) }) } finally { setBusy(false) }
  }

  const connect = () => run(async () => {
    const server = normaliseServer(serverInput)
    if (!server) return
    const endpoints = await client.discover(server)
    const auth = await client.auth(endpoints.foundation).catch(() => ({} as AuthGet))
    save({ server, endpoints, auth, clientId })
    setServerInput(server)
    return tx('Found the server’s OpenCDE APIs.')
  })

  const signIn = () => {
    if (!saved) return
    const grant = chooseGrant(saved.auth)
    if (!grant || !clientId.trim()) return
    const win = popup()
    void run(async () => {
      const state = randomString(16), verifier = randomString(48)
      win.go(authorizeUrl(saved.auth, { grant, clientId: clientId.trim(), redirectUri: callbackUrl(), state, challenge: grant === 'code' ? await pkceChallenge(verifier) : undefined }))
      const r = await win.wait()
      if (r.kind === 'error') throw new Error(r.error)
      if ((r.kind === 'code' || r.kind === 'token') && r.state !== state) throw new OpenCdeError('auth', 'state')
      let t: string
      if (r.kind === 'code') t = (await exchangeCode((u, i) => fetch(u, i), saved.auth, { code: r.code, clientId: clientId.trim(), clientSecret: clientSecret || undefined, redirectUri: callbackUrl(), verifier })).access_token
      else if (r.kind === 'token') t = r.token
      else throw new OpenCdeError('auth', 'no token')
      await finishSignIn(t)
      return tx('Signed in.')
    })
  }

  async function finishSignIn(t: string) {
    if (!saved) return
    client.setToken(t)
    const user = await client.currentUser(saved.endpoints.foundation).catch(() => null)
    keepToken(t)
    const ps = saved.endpoints.bcf ? await client.projects(saved.endpoints.bcf).catch(() => []) : []
    setProjects(ps)
    save({ ...saved, clientId: clientId.trim() || saved.clientId, user, project: saved.project ?? ps[0]?.project_id })
  }

  useEffect(() => {
    if (token && saved?.endpoints.bcf && projects.length === 0) void client.projects(saved.endpoints.bcf).then(setProjects, () => undefined)
  }, [token, saved?.endpoints.bcf]) // eslint-disable-line react-hooks/exhaustive-deps

  const bcf = saved?.endpoints.bcf, project = saved?.project
  const pull = () => run(async () => {
    if (!bcf || !project) return
    const r = await pullBcf(client, bcf, project, useBcfStore.getState().topics)
    setTopics(r.topics); markSync('bcf')
    return tx('{{added}} new and {{updated}} updated issues from the server.', { added: r.added, updated: r.updated })
  })
  const push = () => run(async () => {
    if (!bcf || !project) return
    const r = await pushBcf(client, bcf, project, useBcfStore.getState().topics)
    markSync('bcf')
    return tx('Sent {{topics}} issues and {{comments}} comments.', { topics: r.topics, comments: r.comments })
  })

  const pick = () => {
    const docs = saved?.endpoints.documents
    if (!docs) return
    const win = popup()
    void run(async () => {
      try {
        const sel = await client.selectDocuments(docs, { callback: { url: callbackUrl(), expires_in: 3600 } })
        win.go(sel.select_documents_url)
      } catch (e) { win.close(); throw e }
      const r = await win.wait()
      if (r.kind === 'cancelled') return tx('Selection cancelled.')
      if (r.kind !== 'selected') throw new OpenCdeError('format', 'no selection')
      setPicked((await client.selectedDocuments(r.url)).documents)
    })
  }
  const bringIn = () => run(async () => {
    const got = await downloadDocuments(client, picked)
    const was = (await localCdeStore.load()) ?? { nodes: {} }
    let s = was
    const [s1, folder] = ensurePath(s, null, ['OpenCDE', new URL(saved!.server).hostname])
    s = s1
    for (const g of got) {
      const [s2, id] = addFile(s, folder, { name: g.name, size: g.blob.size, by: ME })
      s = s2
      await localCdeStore.putBlob(id, g.blob)
    }
    setCde(await localCdeStore.save(s, was)); setPicked([]); markSync('documents')
    return tx('{{count}} documents added to Files.', { count: got.length })
  })

  const send = () => {
    const docs = saved?.endpoints.documents, f = files.find((x) => x.id === uploadId)
    if (!docs || !f) return
    const win = popup()
    void run(async () => {
      const blob = await localCdeStore.getBlob(f.id)
      if (!blob) { win.close(); throw new Error('blob') }
      const sessionFileId = crypto.randomUUID()
      try {
        const up = await client.uploadDocuments(docs, { callback: { url: callbackUrl(), expires_in: 3600 }, files: [{ file_name: f.name, session_file_id: sessionFileId }] })
        win.go(up.upload_ui_url)
      } catch (e) { win.close(); throw e }
      const r = await win.wait()
      if (r.kind === 'cancelled') return tx('Upload cancelled.')
      if (r.kind !== 'upload') throw new OpenCdeError('format', 'no upload url')
      const v = await uploadFile(client, r.url, sessionFileId, blob)
      return tx('Uploaded as version {{version}}.', { version: v.version_number })
    })
  }

  function downloadManifest() {
    if (!cde) return
    const m = buildDocumentsManifest(cde, manifestFolder || null)
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([JSON.stringify(m, null, 2)], { type: 'application/json' }))
    a.download = 'files-manifest.opencde.json'; a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  const grant = saved ? chooseGrant(saved.auth) : null
  const verifiedLine = Object.values(VERIFIED).every((v) => v === 'spec')
    ? tx('Tested against the buildingSMART specs and their examples only. Not yet tried against a live OpenCDE server, so expect rough edges and tell us what you see.')
    : tx('Parts of this were tried against a live OpenCDE server; the rest only against the specs.')

  return (
    <section aria-labelledby="opencde-h" className="mb-8">
      <SectionLabel id="opencde-h">{tx('OpenCDE (buildingSMART)')}</SectionLabel>
      <p className="text-[12.5px] text-[var(--text-dim)] mb-1 max-w-[72ch]">{tx('Connect another CDE or BIM tool that speaks the OpenCDE APIs: BCF issues both ways and documents in and out of Files. Your browser talks to the server directly; nothing goes through us.')}</p>
      <p className="text-[12px] text-[var(--warn)] mb-3 max-w-[72ch]">{verifiedLine}</p>
      {msg && <p role="status" className="text-[12.5px] mb-3 max-w-[72ch]" style={{ color: msg.tone === 'ok' ? 'var(--ok)' : 'var(--danger)' }}>{msg.text}</p>}

      <div className="grid gap-3 lg:grid-cols-2">
        <Panel className="p-4">
          <p className="text-[13px] font-medium mb-2">{tx('1. Server')}</p>
          <div className="flex gap-2 items-end">
            <Field label={tx('Server address')} className="flex-1">
              <input className={inputClass} value={serverInput} onChange={(e) => setServerInput(e.target.value)} placeholder="https://cde.example.com" inputMode="url" />
            </Field>
            <Primary onClick={() => void connect()} disabled={busy || !serverInput.trim()}>{tx('Find the APIs')}</Primary>
          </div>
          {saved && (
            <>
              <ul className="mt-3 text-[12px] text-[var(--text-dim)] space-y-0.5">
                {saved.endpoints.versions.map((v) => <li key={`${v.api_id}${v.version_id}`}><code>{v.api_id} {v.version_id}</code></li>)}
              </ul>
              {!saved.endpoints.bcf && <p className="text-[12px] text-[var(--text-faint)] mt-1">{tx('This server does not offer BCF API 3.0.')}</p>}
              {!saved.endpoints.documents && <p className="text-[12px] text-[var(--text-faint)] mt-1">{tx('This server does not offer the Documents API 1.0.')}</p>}
              <Quiet className="mt-3" onClick={() => { save(null); keepToken(null); setProjects([]) }}>{tx('Forget this server')}</Quiet>
            </>
          )}
        </Panel>

        <Panel className="p-4">
          <p className="text-[13px] font-medium mb-2">{tx('2. Sign in')}</p>
          {!saved ? <p className="text-[12.5px] text-[var(--text-faint)]">{tx('Find the server first.')}</p> : token ? (
            <>
              <p className="text-[12.5px]">{tx('Signed in as {{name}}.', { name: saved.user?.name || saved.user?.id || tx('an unknown user') })}</p>
              <p className="text-[12px] text-[var(--text-faint)] mt-1">{tx('The key is kept in this tab only and is gone when you close it.')}</p>
              <Quiet className="mt-3" onClick={() => keepToken(null)}>{tx('Sign out')}</Quiet>
            </>
          ) : (
            <>
              {grant ? (
                <div className="grid gap-2">
                  <Field label={tx('Client ID')} hint={tx('Register this website as an app on the server; use {{url}} as the redirect address.', { url: callbackUrl() })}>
                    <input className={inputClass} value={clientId} onChange={(e) => setClientId(e.target.value)} autoComplete="off" />
                  </Field>
                  <Field label={tx('Client secret (only if the server asks for one)')} hint={tx('A secret in a browser is not secret. Prefer a public client.')}>
                    <input className={inputClass} type="password" value={clientSecret} onChange={(e) => setClientSecret(e.target.value)} autoComplete="off" />
                  </Field>
                  <Primary onClick={signIn} disabled={busy || !clientId.trim()}>{tx('Sign in on the server')}</Primary>
                </div>
              ) : <p className="text-[12.5px] text-[var(--text-dim)]">{tx('The server lists no sign-in this website can use. Paste an access key it gave you.')}</p>}
              <div className="flex gap-2 items-end mt-3">
                <Field label={tx('Or paste an access key')} className="flex-1">
                  <input className={inputClass} type="password" value={pasted} onChange={(e) => setPasted(e.target.value)} autoComplete="off" />
                </Field>
                <Quiet onClick={() => void run(async () => { await finishSignIn(pasted.trim()); setPasted(''); return tx('Signed in.') })} disabled={busy || !pasted.trim()}>{tx('Use key')}</Quiet>
              </div>
            </>
          )}
        </Panel>

        <Panel className="p-4">
          <p className="text-[13px] font-medium mb-2">{tx('3. BCF issues')}</p>
          {!token || !bcf ? <p className="text-[12.5px] text-[var(--text-faint)]">{tx('Sign in to a server with BCF API 3.0.')}</p> : (
            <>
              <Field label={tx('Project')}>
                <select className={inputClass} value={project ?? ''} onChange={(e) => save({ ...saved!, project: e.target.value })}>
                  {projects.map((p) => <option key={p.project_id} value={p.project_id}>{p.name}</option>)}
                </select>
              </Field>
              <div className="flex flex-wrap gap-2 mt-3">
                <Primary onClick={() => void pull()} disabled={busy || !project}>{tx('Pull issues')}</Primary>
                <Quiet onClick={() => void push()} disabled={busy || !project || topics.length === 0}>{tx('Push {{count}} issues', { count: topics.length })}</Quiet>
              </div>
              <p className="text-[12px] text-[var(--text-faint)] mt-2">{tx('Matched by GUID. New topics and comments are sent; topics already on the server are not changed. Cameras travel in the BCF 3.0 file.')}</p>
            </>
          )}
        </Panel>

        <Panel className="p-4">
          <p className="text-[13px] font-medium mb-2">{tx('4. Documents')}</p>
          {!token || !saved?.endpoints.documents ? <p className="text-[12.5px] text-[var(--text-faint)]">{tx('Sign in to a server with the Documents API 1.0.')}</p> : (
            <>
              <Primary onClick={pick} disabled={busy}>{tx('Pick documents on the server')}</Primary>
              {picked.length > 0 && (
                <div className="mt-3">
                  <ul className="text-[12px] text-[var(--text-dim)] space-y-0.5">
                    {picked.map((d) => <li key={d.document_id + d.version_number}>{d.title} · {d.file_description.name} · {d.version_number}</li>)}
                  </ul>
                  <Primary className="mt-2" onClick={() => void bringIn()} disabled={busy}>{tx('Bring {{count}} into Files', { count: picked.length })}</Primary>
                </div>
              )}
              <div className="flex gap-2 items-end mt-4">
                <Field label={tx('Send a file from Files')} className="flex-1 min-w-0">
                  <select className={inputClass} value={uploadId} onChange={(e) => setUploadId(e.target.value)}>
                    <option value="">{tx('Choose a model or report')}</option>
                    {files.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </select>
                </Field>
                <Quiet onClick={send} disabled={busy || !uploadId}>{tx('Upload')}</Quiet>
              </div>
            </>
          )}
        </Panel>
      </div>

      <Panel className="p-4 mt-3">
        <p className="text-[13px] font-medium">{tx('Without a server')}</p>
        <p className="text-[12.5px] text-[var(--text-dim)] mt-1 max-w-[72ch]">{tx('When the server blocks this website, or there is none, exchange files instead: BCF 3.0 for issues with their cameras, and a manifest shaped like the Documents API for a Files folder.')}</p>
        <div className="flex flex-wrap gap-2 items-end mt-3">
          <Quiet onClick={() => downloadBcfBlob(topics, 'issues-bcf30.bcfzip', '3.0')} disabled={topics.length === 0}>{tx('Download BCF 3.0 ({{count}} issues)', { count: topics.length })}</Quiet>
          <Field label={tx('Folder')} className="w-56">
            <select className={inputClass} value={manifestFolder} onChange={(e) => setManifestFolder(e.target.value)}>
              <option value="">{tx('All of Files')}</option>
              {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
            </select>
          </Field>
          <Quiet onClick={downloadManifest} disabled={!cde || files.length === 0}>{tx('Download manifest')}</Quiet>
        </div>
      </Panel>
    </section>
  )
}
