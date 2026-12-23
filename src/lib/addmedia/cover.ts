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
  // On the CPU: reading a GPU canvas back waits for every upload queued before it,
  // which right after a big scan froze the page for seconds.
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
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

/** FNV-1a hash of a string → 32-bit seed. */
function seedOf(s: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) }
  return h >>> 0
}

/**
 * A stand-in point sample for a card that has no cover yet (example not
 * loaded, cloud still decoding): a small plot of ground with a few blocks,
 * laid out from `key` so each card differs but never changes. Drawn with
 * renderPointCover, so the gallery never shows an empty slot.
 */
export function fallbackCoverSample(key: string, n = 2400): { positions: Float32Array; colors: Uint8Array } {
  let s = seedOf(key) || 1
  const rnd = () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000 }
  const blocks = Array.from({ length: 3 + Math.floor(rnd() * 3) }, () => ({ x: rnd() * 0.7 - 0.35, z: rnd() * 0.7 - 0.35, w: 0.08 + rnd() * 0.12, d: 0.08 + rnd() * 0.12, h: 0.1 + rnd() * 0.35 }))
  const positions = new Float32Array(n * 3), colors = new Uint8Array(n * 3)
  for (let i = 0; i < n; i++) {
    let x: number, y: number, z: number, r: number, g: number, b: number
    if (i % 3 === 0) {
      const bl = blocks[i % blocks.length]
      const face = Math.floor(rnd() * 3)
      x = bl.x + (rnd() - 0.5) * bl.w; z = bl.z + (rnd() - 0.5) * bl.d; y = face === 0 ? bl.h : rnd() * bl.h
      if (face === 1) x = bl.x + (rnd() < 0.5 ? -0.5 : 0.5) * bl.w
      if (face === 2) z = bl.z + (rnd() < 0.5 ? -0.5 : 0.5) * bl.d
      const k = 150 + Math.round(70 * (y / 0.45)); r = k; g = k - 6; b = k - 14
    } else {
      x = rnd() - 0.5; z = rnd() - 0.5
      y = 0.03 * Math.sin(x * 7 + z * 5)
      const v = rnd(); r = Math.round(70 + 40 * v); g = Math.round(96 + 50 * v); b = Math.round(60 + 25 * v)
    }
    positions.set([x, y, z], i * 3); colors.set([r, g, b], i * 3)
  }
  return { positions, colors }
}

/** Stand-in cover data URL for `key` (null without a canvas). Cached per key in memory. */
const fallbackCache = new Map<string, string | null>()
export function fallbackCover(key: string, px = 128): string | null {
  const k = `${key}@${px}`
  if (!fallbackCache.has(k)) fallbackCache.set(k, renderPointCover(fallbackCoverSample(key), px))
  return fallbackCache.get(k) ?? null
}
