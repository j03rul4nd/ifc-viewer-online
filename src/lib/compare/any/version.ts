// ─── One IFC to compare, wherever it comes from ──────────────────────────────
// A model of the viewer, a dropped file or a version of a project: the rest of
// the comparison does not know which. Its bytes are only asked for when they are
// needed, and nothing of where it comes from is written.

import { modelRegistry } from '../../model-registry'
import { cacheRepo } from '../../cache-repository'
import type { UndrawnElements } from '../../../types'
import type { ModelSnapshot } from '../types'
import type { CdeFile } from '../../workspace/cde/model'
import type { Delivery, Project } from '../../workspace/projects/model'

export interface Version {
  /** The same file is the same key, in the caches and in the list. */
  key: string
  /** What the person calls it. */
  name: string
  fileName: string
  size: number
  /** ISO; what the file, or the project, says of when it is from. */
  at?: string
  project?: string
  discipline?: string
  /** Of the version of a project. */
  of?: { projectId: string; deliveryId: string; stream: string; /** Its place among the versions of the project: the later ones have a higher one. */ n?: number }
  /** Of a model that is on screen. */
  modelId?: string
  /** A picture that somebody already made of it. */
  cover?(): Promise<Blob | null>
  /** Null: the file is not in this browser. */
  bytes(): Promise<Uint8Array | null>
  /** What the viewer already has made of it. */
  fragments?(): Promise<Uint8Array | null>
  /** Where that is kept, when it had to be made here. */
  keep?(x: { fragments: ArrayBuffer; undrawn?: UndrawnElements }): Promise<void>
  /** What a round already read of it. */
  snapshot?(signal?: AbortSignal, onPct?: (n: number) => void): Promise<ModelSnapshot | null>
}

/** The day a copy was downloaded says nothing of the model: a loose file has the one that is written inside, when it is read. */
export const ofFile = (f: File): Version => ({
  key: `file:${f.name}:${f.size}:${f.lastModified}`, name: f.name.replace(/\.ifc$/i, ''), fileName: f.name, size: f.size,
  bytes: async () => new Uint8Array(await f.arrayBuffer()),
})

/** Null: that model has no IFC behind (a project that came without its originals). */
export function ofScene(modelId: string): Version | null {
  const e = modelRegistry.get(modelId)
  if (!e) return null
  return {
    key: `scene:${modelId}`, name: e.fileName.replace(/\.ifc$/i, ''), fileName: e.fileName, size: e.ifcBuffer.byteLength, modelId,
    bytes: async () => { const b = modelRegistry.getBuffer(modelId); return b?.byteLength ? new Uint8Array(b) : null },
    fragments: async () => { const r = await cacheRepo.findEntry(e.opfsCacheKey); const hit = r.ok ? r.value : null; return hit ? new Uint8Array(hit.fragments) : null },
  }
}

/** Of Files, with or without a project. HaveDoor.tsx knows which version it is, if it is one. */
export const ofKept = (f: Pick<CdeFile, 'id' | 'name' | 'size'>): Version => ({
  key: `kept:${f.id}`, name: f.name.replace(/\.ifc$/i, ''), fileName: f.name, size: f.size,
  bytes: async () => { const b = await (await import('../../workspace/cde/store')).localCdeStore.getBlob(f.id); return b ? new Uint8Array(await b.arrayBuffer()) : null },
  cover: () => coverOf(f.id),
})
const coverOf = async (id: string | null | undefined): Promise<Blob | null> => {
  const c = id ? await (await import('../../workspace/cde/store')).localCdeStore.getCover(id).catch(() => null) : null
  return c?.cover.kind === 'render' ? c.cover.image : null
}

/** The code of the workspace is only loaded for who has projects. */
export const ofDelivery = (p: Project, d: Delivery, discipline?: string): Version => ({
  key: `sha:${d.sha256}`, name: d.label, fileName: d.fileName, size: d.size, at: d.at, project: p.name, ...(discipline ? { discipline } : {}),
  of: { projectId: p.id, deliveryId: d.id, stream: d.stream ?? '', n: p.deliveries.findIndex((x) => x.id === d.id) },
  bytes: async () => {
    const [{ keptFile }, { localCdeStore }] = await Promise.all([import('../../workspace/projects/store'), import('../../workspace/cde/store')])
    const b = (await keptFile(d.fileId)) ? await localCdeStore.getBlob(d.fileId!) : null
    return b ? new Uint8Array(await b.arrayBuffer()) : null
  },
  cover: () => coverOf(d.fileId),
  fragments: async () => (await import('../../workspace/ready/ready')).readyOf(d),
  keep: async (x) => (await import('../../workspace/ready/ready')).keepMade(d, x),
  snapshot: async (signal, onPct) => (await (await import('../../workspace/round/prepare')).modelOf(d, signal, onPct)).snapshot,
})
