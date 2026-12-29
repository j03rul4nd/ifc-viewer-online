// ─── Deleted, and back ───────────────────────────────────────────────────────
// The record and its files are held by the page that deleted them, while its
// notice is up, and in the bin (./bin) for thirty days: with one press they are
// as they were. All
// that points at a photo from outside (what is covered in it, its place in a
// walk, the issue made from it) stays when it goes, so nothing else has to come back.

import { deleteDocument } from './attach'
import { eraseGone, keepGone, type GoneFile } from './bin'
import { olderSaid } from './spots'
import { addProofs, changed, dropProofs, evidenceOf, fileOf, keepFile, unsay, type Size } from './store'
import type { Proof } from './types'

/** Up to here a copy is made in memory: a browser may let go of what it lent when its record goes. */
const COPY_BYTES = 64 * 1024 * 1024
const own = async (b: Blob): Promise<Blob> => (b.size > COPY_BYTES ? b : new Blob([await b.arrayBuffer()], { type: b.type }))
const reads = (b: Blob): Promise<boolean> => b.slice(0, 1).arrayBuffer().then((x) => x.byteLength === Math.min(1, b.size), () => false)

type Files = Partial<Record<Size, Blob>>
/** Its record and its files where they were. False: it could not be, and nothing changed. */
export async function putBackFile(projectId: string, p: Proof, files: Files, next: GoneFile['next']): Promise<boolean> {
  for (const b of Object.values(files)) if (b && !(await reads(b))) return false
  // Its record says what it has only once the files are kept, and the page is read again only then.
  if (!(await addProofs([{ ...p, kept: { work: false, original: false } }], true))) return false
  if (!(await keepFile(projectId, p.id, files))) { await dropProofs(projectId, [p.id]); return false }
  for (const x of next.length ? (await evidenceOf(projectId)).papers : []) {
    const was = next.find((q) => q.id === x.id), last = was && x.said.filter((s) => s.what === 'link' && !s.undone && s.value.to === 'proof').pop()
    if (last && !was.said.includes(last.id)) await unsay(projectId, last.id)
  }
  await eraseGone([p.id]); changed(projectId)
  return true
}
/** Null: nothing was deleted. `back` puts it back, and says if it could. `kept`: it is also in the bin, for when this page is not here any more. */
export async function deleteFile(projectId: string, by: string, id: string): Promise<{ back: () => Promise<boolean>; kept: boolean } | null> {
  const e = await evidenceOf(projectId), p: Proof | undefined = [...e.proofs, ...e.papers].find((x) => x.id === id); if (!p) return null
  const files: Files = {}
  for (const z of ['thumb', 'work', 'original'] as const) { const b = await fileOf(id, z); if (b) files[z] = await own(b).catch(() => b) }
  // The versions after it are said to be of the one before it, and that is taken back too.
  const paper = p.kind === 'document' && e.papers.some((x) => x.id === id), next = (paper ? e.papers.filter((x) => olderSaid(x) === id) : []).map((q) => ({ id: q.id, said: q.said.map((s) => s.id) }))
  // First the copy: a page that is closed in the middle leaves the file in one place or in both, never in none.
  const kept = await keepGone({ by, projectId, proof: p, files, next })
  if (!(paper ? await deleteDocument(projectId, by, p) : await dropProofs(projectId, [id]))) { if (kept) await eraseGone([id]); return null }
  return { kept, back: () => putBackFile(projectId, p, files, next) }
}
