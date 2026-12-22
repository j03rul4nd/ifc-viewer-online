/**
 * The point count to announce once a scan has landed. A streamed COPC/LAZ job
 * can settle before its chunks have bumped `pointCount` (still 0, or partial);
 * the header's declared count is the final figure then. A truncated scan (over
 * the budget) reports what was actually kept. 0 means "nothing to announce".
 */
export function scanLoadedCount(
  entry: { pointCount: number; declaredCount: number | null; truncated?: boolean } | undefined,
): number {
  if (!entry) return 0
  const declared = entry.declaredCount != null && entry.declaredCount > 0 ? entry.declaredCount : 0
  if (entry.truncated) return entry.pointCount > 0 ? entry.pointCount : 0
  return Math.max(entry.pointCount, declared)
}
