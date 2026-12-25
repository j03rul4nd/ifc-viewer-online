// ─── Letting go of a file web-ifc has already opened ─────────────────────────
// web-ifc copies the whole IFC into its own memory, and the copy a worker was
// sent stays alive until the job ends: a second 454 MB through the tree and
// every rule. Only the header is read again after the opening.

/** Every reader of the header stops at 8 KB (readIfcSchema, collectContextSummary). */
export const HEAD_BYTES = 8192

type Transferable0 = ArrayBuffer & { transfer?(length: number): ArrayBuffer }

/** Empties a buffer this worker owns. A browser without `transfer` frees it later, as before. */
export function letGo(buffer: ArrayBuffer): void {
  try { (buffer as Transferable0).transfer?.(0) } catch { /* already gone, or not ours to detach */ }
}

/** The header and the real size of an IFC, and its bytes let go. */
export function keepHead(buffer: ArrayBuffer): { head: ArrayBuffer; fileBytes: number } {
  const kept = { head: buffer.slice(0, HEAD_BYTES), fileBytes: buffer.byteLength }
  letGo(buffer)
  return kept
}
