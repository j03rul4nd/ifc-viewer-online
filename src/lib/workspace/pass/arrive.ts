// ─── What somebody passed to me, here ────────────────────────────────────────
// Its files come down when they are asked for, straight from the storage, and
// what comes is checked to be what was sent.

import { paidApi } from '../../cloud/paid-client'
import type { ApiPassed } from '../../cloud/together-api'
import { mayChange } from '../live/together'
import type { Project } from '../projects/model'
import { chainFor, disciplineOf } from '../round/intake'

export type Trouble = 'gone' | 'no-net' | 'failed'
const hex = (b: ArrayBuffer): string => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('')
const TYPES: Record<string, string> = { pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', txt: 'text/plain', csv: 'text/csv', mp4: 'video/mp4' }
export const typeOf = (name: string): string => TYPES[name.slice(name.lastIndexOf('.') + 1).toLowerCase()] ?? ''
/** What a browser shows by itself. */
export const showable = (name: string): boolean => !!typeOf(name) && typeOf(name) !== 'text/csv'
export const isIfc = (name: string): boolean => /\.ifc$/i.test(name)

export async function filesOf(id: string, told: (pct: number) => void = () => undefined, /** Only one of them. */ only?: string): Promise<{ ok: true; files: File[] } | { ok: false; why: Trouble }> {
  const r = await paidApi.passOpen(id)
  if (!r.ok) return { ok: false, why: r.error.code === 'network' ? 'no-net' : ['gone', 'expired', 'not_found'].includes(r.error.code) ? 'gone' : 'failed' }
  const list = only ? r.value.files.filter((f) => f.h === only) : r.value.files
  const total = list.reduce((n, f) => n + f.s, 0) || 1, files: File[] = []; let done = 0
  for (const f of list) {
    const res = await fetch(f.url).catch(() => null); if (!res) return { ok: false, why: 'no-net' }
    if (!res.ok) return { ok: false, why: res.status === 404 ? 'gone' : 'failed' }
    const parts: BlobPart[] = [], reader = res.body?.getReader()
    if (reader) for (;;) { const x = await reader.read().catch(() => null); if (!x) return { ok: false, why: 'no-net' }; if (x.done) break; parts.push(x.value as BlobPart); done += x.value.length; told(Math.min(99, Math.floor((done / total) * 100))) } else parts.push(await res.blob())
    const file = new File(parts, f.n, { type: typeOf(f.n) })
    if (file.size !== f.s || hex(await crypto.subtle.digest('SHA-256', await file.arrayBuffer())) !== f.h) return { ok: false, why: 'failed' }
    files.push(file)
  }
  return { ok: true, files }
}
export function download(files: readonly File[]): void {
  files.forEach((f, k) => setTimeout(() => { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60_000) }, k * 300))
}

export type Next = { do: 'version'; project: Project; /** The discipline that it follows; null: it opens a new one. */ stream: string | null } | { do: 'keep'; project: Project } | /** Of no project that is here: it asks where. */ { do: 'place' } | { do: 'open' }
/** The one thing that is usually done with it. The project is the one that whoever passed it was in. */
export function nextOf(p: ApiPassed, projects: readonly Project[]): Next {
  if (!p.files.length) return { do: 'open' }
  const id = p.things.find((t) => t.thing.kind === 'project')?.thing.project ?? p.things.find((t) => t.thing.project)?.thing.project, project = projects.find((x) => x.id === id && !x.example && !x.archived), can = !project || mayChange(project.id), names = p.files.map((f) => f.n)
  if (!project) return { do: 'place' }
  // Nothing can be added where they only look: it is seen, or downloaded.
  if (!can) return { do: 'open' }
  if (!names.every(isIfc)) return names.some(isIfc) ? { do: 'place' } : { do: 'keep', project }
  const c = names.length === 1 ? chainFor(project, disciplineOf({ fileName: names[0] }), names[0]) : null
  return { do: 'version', project, stream: c && !c.isNew && project.deliveries.length ? c.stream : null }
}
