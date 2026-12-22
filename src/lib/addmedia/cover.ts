// ─── Cover thumbnails for point clouds ───────────────────────────────────────
// A small isometric still of a cloud drawn on a 2D canvas from a point sample
// (PointCloudSystemAPI.samplePoints). No extra WebGL context and no GPU memory:
// that matters on iPhone, where a second context or a large readback can push
// WebKit over its budget. Cached in localStorage by a stable key (example id or
// the scan's file key) so the card shows it instantly next time.

export interface ProjectedPoint { x: number; y: number; depth: number; i: number }

/**
 * Project Y-up positions to an isometric view (azimuth 45°, elevation ~35°),
 * normalised to fit a `px` square with a margin. Sorted back to front.
 */
export function projectIsometric(positions: ArrayLike<number>, px: number, margin = 0.08): ProjectedPoint[] {
  const n = Math.floor(positions.length / 3)
  if (n === 0) return []
  const ca = Math.SQRT1_2, sa = Math.SQRT1_2
  const ce = Math.cos(0.61), se = Math.sin(0.61)
  const raw: ProjectedPoint[] = new Array(n)
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity
  for (let i = 0; i < n; i++) {
    const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2]
    const rx = x * ca - z * sa
    const rz = x * sa + z * ca
    const sy = y * ce - rz * se
    const depth = y * se + rz * ce
    raw[i] = { x: rx, y: -sy, depth, i }
    if (rx < minX) minX = rx; if (rx > maxX) maxX = rx
    if (-sy < minY) minY = -sy; if (-sy > maxY) maxY = -sy
  }
  const span = Math.max(maxX - minX, maxY - minY, 1e-9)
  const scale = (px * (1 - margin * 2)) / span
  const ox = (px - (maxX - minX) * scale) / 2, oy = (px - (maxY - minY) * scale) / 2
  for (const p of raw) { p.x = ox + (p.x - minX) * scale; p.y = oy + (p.y - minY) * scale }
  // Far points first so near ones paint over them.
  raw.sort((a, b) => b.depth - a.depth)
  return raw
}

/** Height ramp for clouds without colour (teal → sand), 0..1. */
export function heightColour(t: number): [number, number, number] {
  const k = Math.min(1, Math.max(0, t))
  return [Math.round(10 + k * 220), Math.round(132 + k * 70), Math.round(129 - k * 40)]
}

/** Draw the cover. Returns a WebP/PNG data URL, or null without a canvas. */
export function renderPointCover(sample: { positions: Float32Array; colors?: Uint8Array }, px = 160): string | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = px; canvas.height = px
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.fillStyle = '#100F0C' // theme-allow-color: drawn into a cover picture
  ctx.fillRect(0, 0, px, px)
  const pts = projectIsometric(sample.positions, px)
  let minY = Infinity, maxY = -Infinity
  for (let i = 1; i < sample.positions.length; i += 3) { const y = sample.positions[i]; if (y < minY) minY = y; if (y > maxY) maxY = y }
  const dot = Math.max(1, px / 160 * 1.2)
  for (const p of pts) {
    let r: number, g: number, b: number
    if (sample.colors) { r = sample.colors[p.i * 3]; g = sample.colors[p.i * 3 + 1]; b = sample.colors[p.i * 3 + 2] }
    else [r, g, b] = heightColour((sample.positions[p.i * 3 + 1] - minY) / Math.max(1e-9, maxY - minY))
    ctx.fillStyle = `rgb(${r},${g},${b})` // theme-allow-color: point colours are data
    ctx.fillRect(p.x, p.y, dot, dot)
  }
  try { return canvas.toDataURL('image/webp', 0.82) } catch { return null }
}

const PREFIX = 'ifcv.cover.'

export function coverKey(raw: string): string { return PREFIX + raw.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) }

export function readCover(key: string, storage: Pick<Storage, 'getItem'> | null = safeStorage()): string | null {
  try { return storage?.getItem(coverKey(key)) ?? null } catch { return null }
}

export function writeCover(key: string, dataUrl: string, storage: Pick<Storage, 'setItem'> | null = safeStorage()): void {
  // A cover is ~4–10 KB; a full quota (Safari private mode) just means no cache.
  try { storage?.setItem(coverKey(key), dataUrl) } catch { /* quota */ }
}

function safeStorage(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage } catch { return null }
}
