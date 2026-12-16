// Water level along a centreline, from the nearest point on it (T-361b).
//
// Every vertex of a river's surface asks for the level at its own position.
// Scanning the whole centreline per vertex is O(vertices × segments): on the
// Garona at Vielha (thousands of each) that was one 10 s main-thread task.
// A uniform grid of the segments answers the same question by looking only at
// the cells around the point, with the SAME answer bit for bit — the same
// distance formula per segment, and on a tie the lowest segment index wins,
// exactly like the linear scan.

export interface LinePoint { nx: number; ny: number }

/** Below this many segments the plain scan is already cheap. */
const INDEX_MIN_SEGMENTS = 32

/** The level at (x, y): linear scan, the reference behaviour. */
export function levelAlongScan(
  line: ReadonlyArray<LinePoint>, levels: ReadonlyArray<number>, x: number, y: number,
): number {
  let best = Infinity
  let lv = levels[0]
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i]
    const dx = b.nx - a.nx, dy = b.ny - a.ny
    const len2 = dx * dx + dy * dy
    const t = len2 > 0 ? Math.max(0, Math.min(1, ((x - a.nx) * dx + (y - a.ny) * dy) / len2)) : 0
    const d = (a.nx + t * dx - x) ** 2 + (a.ny + t * dy - y) ** 2
    if (d < best) { best = d; lv = levels[i - 1] + t * (levels[i] - levels[i - 1]) }
  }
  return lv
}

/**
 * A level function for one centreline, equal to `levelAlongScan` at every
 * point, indexed when the line is long enough for it to matter.
 */
export function levelAlongFn(
  line: ReadonlyArray<LinePoint>, levels: ReadonlyArray<number>,
): (x: number, y: number) => number {
  const segs = line.length - 1
  if (segs < INDEX_MIN_SEGMENTS) return (x, y) => levelAlongScan(line, levels, x, y)
  for (const p of line) if (!Number.isFinite(p.nx) || !Number.isFinite(p.ny)) {
    return (x, y) => levelAlongScan(line, levels, x, y)
  }

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity
  for (const p of line) {
    if (p.nx < minX) minX = p.nx
    if (p.nx > maxX) maxX = p.nx
    if (p.ny < minY) minY = p.ny
    if (p.ny > maxY) maxY = p.ny
  }
  // About one segment per cell along the line, square cells.
  const span = Math.max(maxX - minX, maxY - minY)
  const side = Math.max(1, Math.min(256, Math.ceil(Math.sqrt(segs))))
  const cell = span > 0 ? span / side : 1
  const cols = Math.max(1, Math.ceil((maxX - minX) / cell) + 1)
  const rows = Math.max(1, Math.ceil((maxY - minY) / cell) + 1)
  const cells: number[][] = Array.from({ length: cols * rows }, () => [])
  const colOf = (x: number) => Math.min(cols - 1, Math.max(0, Math.floor((x - minX) / cell)))
  const rowOf = (y: number) => Math.min(rows - 1, Math.max(0, Math.floor((y - minY) / cell)))
  for (let i = 1; i <= segs; i++) {
    const a = line[i - 1], b = line[i]
    const c0 = colOf(Math.min(a.nx, b.nx)), c1 = colOf(Math.max(a.nx, b.nx))
    const r0 = rowOf(Math.min(a.ny, b.ny)), r1 = rowOf(Math.max(a.ny, b.ny))
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) cells[r * cols + c].push(i)
  }
  const stamp = new Uint32Array(segs + 1)
  let query = 0

  return (x, y) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return levelAlongScan(line, levels, x, y)
    query++
    if (query === 0xffffffff) { stamp.fill(0); query = 1 }
    let best = Infinity
    let bestI = Infinity
    let lv = levels[0]
    const visit = (i: number): void => {
      if (stamp[i] === query) return
      stamp[i] = query
      const a = line[i - 1], b = line[i]
      const dx = b.nx - a.nx, dy = b.ny - a.ny
      const len2 = dx * dx + dy * dy
      const t = len2 > 0 ? Math.max(0, Math.min(1, ((x - a.nx) * dx + (y - a.ny) * dy) / len2)) : 0
      const d = (a.nx + t * dx - x) ** 2 + (a.ny + t * dy - y) ** 2
      // The scan keeps the FIRST minimum: the lowest index on a tie.
      if (d < best || (d === best && i < bestI)) {
        best = d; bestI = i; lv = levels[i - 1] + t * (levels[i] - levels[i - 1])
      }
    }
    // The point's cell, unclamped: the rings grow around it even from outside.
    const pc = Math.floor((x - minX) / cell)
    const pr = Math.floor((y - minY) / cell)
    for (let ring = 0; ; ring++) {
      const c0 = pc - ring, c1 = pc + ring, r0 = pr - ring, r1 = pr + ring
      for (let r = Math.max(0, r0); r <= Math.min(rows - 1, r1); r++) {
        const edgeRow = r === r0 || r === r1
        for (let c = Math.max(0, c0); c <= Math.min(cols - 1, c1); c++) {
          if (!edgeRow && c !== c0 && c !== c1) continue
          for (const i of cells[r * cols + c]) visit(i)
        }
      }
      // Done once the square covers the grid, or once nothing outside it can
      // be closer than (or as close as) what was found.
      if (c0 <= 0 && r0 <= 0 && c1 >= cols - 1 && r1 >= rows - 1) break
      // Less a hair: the binning rounds, and a tie must not be cut off.
      const reach = Math.min(
        x - (minX + c0 * cell), minX + (c1 + 1) * cell - x,
        y - (minY + r0 * cell), minY + (r1 + 1) * cell - y,
      ) - cell * 1e-6
      if (reach > 0 && reach * reach > best) break
    }
    return lv
  }
}
