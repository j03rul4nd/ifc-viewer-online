// ─── moat-level ───────────────────────────────────────────────────────────────
// How deep the water of a moat lies between its banks.
//
// A moat is dug: its water stands under the two streets along it, between walls. The
// elevation has it as a dent of a few decimetres at most (15 m of water in a raster of 10 to
// 30 m), and the water came out level with the asphalt. So it lies a step under its own bank,
// one level for the whole basin; the shoreline closes the step with its wall. The step is
// the usual one, an ESTIMATE, except where the relief already shows a deeper one.
//
// PURE: metres of elevation.

/** Bank to water of a town moat kept full, metres. */
export const MOAT_STEP_M = 1.3
/** A raster this much lower at the bank than on the street behind it has the ditch in it. */
const DEEP_M = 7

export const isMoat = (t: Record<string, string> | undefined): boolean => t?.['water'] === 'moat' || t?.['historic'] === 'moat'

interface P { x: number; y: number }

/**
 * The level of one basin. `ring` in metres, `groundM` the elevation as measured. The street is
 * read a few metres behind the outline, where the raster no longer has the water in it.
 */
export function moatLevelM(ring: ReadonlyArray<P>, groundM: (x: number, y: number) => number): number | null {
  const n = ring.length
  if (n < 3) return null
  let area = 0
  for (let i = 0, j = n - 1; i < n; j = i++) area += ring[j].x * ring[i].y - ring[i].x * ring[j].y
  const side = area > 0 ? 1 : -1, bank: number[] = [], edge: number[] = []
  for (let i = 0; i < n; i++) {
    const a = ring[i], b = ring[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l < 0.5) continue
    const nx = ((b.y - a.y) / l) * side, ny = (-(b.x - a.x) / l) * side
    for (let s = Math.min(6, l / 2); s < l; s += 12) {
      const x = a.x + ((b.x - a.x) * s) / l, y = a.y + ((b.y - a.y) * s) / l, h = groundM(x + nx * 5, y + ny * 5), e = groundM(x, y)
      if (Number.isFinite(h)) bank.push(h)
      if (Number.isFinite(e)) edge.push(e)
    }
  }
  if (!bank.length || !edge.length) return null
  bank.sort((a, b) => a - b); edge.sort((a, b) => a - b)
  // Under the lowest stretch of bank that is no bad pixel, and never a pit where a raster has a cliff.
  const street = bank[Math.floor(bank.length * 0.15)], low = edge[Math.floor(edge.length * 0.05)]
  return Math.max(street - DEEP_M, Math.min(street - MOAT_STEP_M, low))
}
