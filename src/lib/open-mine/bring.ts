// ─── The file of a version, from the nearest place ────────────────────────────
// In this browser, or else in the shared project (with its percentage, checked
// by its hash and kept), or else it is said. Never another file that looks like it.

import type { ApiPart, PaidErrorCode } from '../cloud/paid-client'
import type { Delivery, Project } from '../workspace/projects/model'

export type Where = 'here' | 'shared' | 'none'
export type Why = 'none' | 'no-net' | 'failed' | 'signed-out' | 'other-file' | 'stopped'
export type Got = { ok: true; file: File; from: Where } | { ok: false; why: Why }

/** Always the same date for the same version: with it the viewer recognises the copy it already has ready. */
export const asFile = (b: Blob, d: Pick<Delivery, 'fileName' | 'at'>): File => new File([b], d.fileName, { lastModified: Date.parse(d.at) || 0 })
const hex = async (b: Blob): Promise<string> => [...new Uint8Array(await crypto.subtle.digest('SHA-256', await b.arrayBuffer()))].map((x) => x.toString(16).padStart(2, '0')).join('')

async function here(d: Delivery): Promise<Blob | null> {
  if (!d.fileId) return null
  const { localCdeStore } = await import('../workspace/cde/store')
  return localCdeStore.getBlob(d.fileId)
}
export const isHere = async (d: Delivery): Promise<boolean> => { const { keptFile } = await import('../workspace/projects/store'); return !!(await keptFile(d.fileId)) }

const why = (c: PaidErrorCode): Why => (c === 'network' ? 'no-net' : c === 'unauthorized' ? 'signed-out' : c === 'not_found' || c === 'forbidden' ? 'none' : 'failed')
/** Its part in the shared project. Null: it is not there. */
async function partOf(p: Pick<Project, 'id'>, d: Delivery): Promise<{ part: ApiPart; url: string } | Why | null> {
  if (!d.fileId || !d.sha256) return null
  const { sharedOf } = await import('../workspace/share/state')
  if (!(await sharedOf(p.id))) return null
  const { paidApi } = await import('../cloud/paid-client'), now = await paidApi.sharedNow(p.id, 0)
  if (!now.ok) return why(now.error.code)
  const part = now.value.same ? undefined : now.value.parts.find((x) => x.n.startsWith(`files/${d.fileId}/`) && x.h === d.sha256)
  if (!part) return null
  const at = await paidApi.readParts(p.id, [part.h])
  if (!at.ok) return why(at.error.code)
  const url = at.value.parts.find((x) => x.h === part.h)?.url
  return url ? { part, url } : null
}
/** Without bringing it. */
export async function whereIs(p: Project, d: Delivery): Promise<Where> {
  if (await isHere(d)) return 'here'
  const part = await partOf(p, d).catch(() => null)
  return part && typeof part === 'object' ? 'shared' : 'none'
}

/** Kept in the place that the project says, so the next time it is here. False: there was no room, and it is only for now. */
async function keep(p: Project, d: Delivery, file: File): Promise<boolean> {
  try {
    const [{ localCdeStore }, { addFile, emptyState, ensurePath }, { changeProjects, keepFile, keptFile }] = await Promise.all([import('../workspace/cde/store'), import('../workspace/cde/model'), import('../workspace/projects/store')])
    if (await keptFile(d.fileId)) return true
    if (!d.fileId) {
      const id = await keepFile(p, file, '')
      return !!id && changeProjects((l) => l.map((x) => (x.id === p.id ? { ...x, deliveries: x.deliveries.map((y) => (y.id === d.id && !y.fileId ? { ...y, fileId: id } : y)) } : x)))
    }
    await localCdeStore.putBlob(d.fileId, file)
    if (!(await localCdeStore.getBlob(d.fileId))) return false
    const state = (await localCdeStore.load()) ?? emptyState()
    if (!state.nodes[d.fileId]) { const [dir, at] = ensurePath(state, null, [p.name.replace(/[\\/]/g, '-')]); await localCdeStore.save(addFile(dir, at, { name: d.fileName, size: file.size, by: '', id: d.fileId })[0], state) }
    return true
  } catch { return false }
}

export async function fileOf(p: Project, d: Delivery, told: (pct: number) => void = () => undefined, signal?: AbortSignal): Promise<Got> {
  const had = await here(d)
  if (had) return { ok: true, file: asFile(had, d), from: 'here' }
  const part = await partOf(p, d).catch((): Why => 'failed')
  if (!part) return { ok: false, why: 'none' }
  if (typeof part === 'string') return { ok: false, why: part }
  told(0)
  try {
    const res = await fetch(part.url, { signal })
    if (!res.ok || !res.body) return { ok: false, why: 'failed' }
    const pieces: Uint8Array[] = [], r = res.body.getReader(); let n = 0
    for (;;) { const x = await r.read(); if (x.done) break; pieces.push(x.value); n += x.value.byteLength; told(Math.min(99, Math.floor((n / Math.max(1, part.part.s)) * 100))) }
    const b = new Blob(pieces)
    // What came down is what was sent, or it is not opened.
    if (b.size !== part.part.s || (await hex(b)) !== part.part.h) return { ok: false, why: 'failed' }
    const file = asFile(b, d)
    await keep(p, d, file)
    return { ok: true, file, from: 'shared' }
  } catch { return { ok: false, why: signal?.aborted ? 'stopped' : 'no-net' } }
}

/** The file of a version that is nowhere, given by hand. Another one is not taken for it. */
export async function given(p: Project, d: Delivery, f: File): Promise<Got> {
  if (d.sha256 && (await hex(f)) !== d.sha256) return { ok: false, why: 'other-file' }
  const file = asFile(f, d)
  await keep(p, d, file)
  return { ok: true, file, from: 'here' }
}
