// Shared by every probe. Kept apart from index.ts so a probe never imports the
// dispatcher (and the dispatcher's web-ifc init) back.

/** Most elements one probe reads on a memory-constrained device (iPhone, lean loop). */
export const PROBE_LEAN_LIMIT = 200

export interface ProbeOptions {
  /** Element ids to read, already capped for the device. Undefined = model-level probe. */
  ids?: number[]
  /** verifyLoopGate said 'lean': keep batches small (PROBE_LEAN_LIMIT). */
  lean: boolean
}
