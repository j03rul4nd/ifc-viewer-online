// ─── Deleted, and back ───────────────────────────────────────────────────────
// The record and its files are held by the page that deleted them, while its
// notice is up: with one press they are as they were. Closed, they are gone. All
// that points at a photo from outside (what is covered in it, its place in a
// walk, the issue made from it) stays when it goes, so nothing else has to come back.

import { deleteDocument } from './attach'
import { olderSaid } from './spots'
import { addProofs, changed, dropProofs, evidenceOf, fileOf, keepFile, unsay, type Size } from './store'
import type { Proof } from './types'

/** Up to here a copy is made in memory: a browser may let go of what it lent when its record goes. */
const COPY_BYTES = 64 * 1024 * 1024
const own = async (b: Blob): Promise<Blob> => (b.size > COPY_BYTES ? b : new Blob([await b.arrayBuffer()], { type: b.type }))
const reads = (b: Blob): Promise<boolean> => b.slice(0, 1).arrayBuffer().then((x) => x.byteLength === Math.min(1, b.size), () => false)

/** Null: nothing was deleted. What it gives puts it back, and says if it could. */
export async function deleteFile(projectId: string, by: string, id: string): Promise<(() => Promise<boolean>) | null> {
  const e = await evidenceOf(projectId), p: Proof | undefined = [...e.proofs, ...e.papers].find((x) => x.id === id); if (!p) return null
  const files: Partial<Record<Size, Blob>> = {}
  for (const z of ['thumb', 'work', 'original'] as const) { const b = await fileOf(id, z); if (b) files[z] = await own(b).catch(() => b) }
  // The versions after it are said to be of the one before it, and that is taken back too.
  const paper = p.kind === 'document' && e.papers.some((x) => x.id === id), next = paper ? e.papers.filter((x) => olderSaid(x) === id) : []
  if (!(paper ? await deleteDocument(projectId, by, p) : await dropProofs(projectId, [id]))) return null
  return async () => {
    for (const b of Object.values(files)) if (b && !(await reads(b))) return false
    // Its record says what it has only once the files are kept, and the page is read again only then.
    if (!(await addProofs([{ ...p, kept: { work: false, original: false } }], true))) return false
    if (!(await keepFile(projectId, id, files))) { await dropProofs(projectId, [id]); return false }
    for (const x of next.length ? (await evidenceOf(projectId)).papers : []) {
      const was = next.find((q) => q.id === x.id), last = was && x.said.filter((s) => s.what === 'link' && !s.undone && s.value.to === 'proof').pop()
      if (last && !was.said.some((s) => s.id === last.id)) await unsay(projectId, last.id)
    }
    changed(projectId)
    return true
  }
}
