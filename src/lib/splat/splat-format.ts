// ─── Splat file sniffing and memory budget (pure, import-free) ─────────────────
// Kept free of Spark and three so the drop handler can ask "is this .ply a
// splat?" without pulling the splat runtime into the entry chunk.

/** Extensions that are always Gaussian splats (a `.ply` needs its header read). */
export const SPLAT_EXTENSIONS = ['.spz', '.splat', '.ksplat', '.sog'] as const

/** Above this many splats a low-memory phone/tablet refuses the file (iOS kills the tab silently). */
export const MAX_SPLATS_LOW_MEMORY = 1_000_000

/** Bytes of a PLY header we read to decide; real headers are well under 4 KB. */
export const PLY_SNIFF_BYTES = 8192

export function splatExtensionOf(name: string): string {
  const n = name.trim().toLowerCase()
  const dot = n.lastIndexOf('.')
  return dot <= 0 ? '' : n.slice(dot)
}

export function isSplatExtension(name: string): boolean {
  return (SPLAT_EXTENSIONS as readonly string[]).includes(splatExtensionOf(name))
}

export interface PlyHeaderInfo {
  vertexCount: number
  properties: string[]
  /** 3DGS layout: per-vertex SH DC colour, scales, rotation and opacity. */
  isSplat: boolean
}

/** Parse the ASCII header at the start of a PLY. Null when it is not a PLY or the header is cut off. */
export function parsePlyHeader(head: Uint8Array): PlyHeaderInfo | null {
  const text = new TextDecoder('latin1').decode(head)
  if (!text.startsWith('ply')) return null
  const end = text.indexOf('end_header')
  if (end < 0) return null
  let vertexCount = -1
  let inVertex = false
  let hasChunks = false
  const properties: string[] = []
  for (const raw of text.slice(0, end).split(/\r?\n/)) {
    const t = raw.trim().split(/\s+/)
    if (t[0] === 'element') {
      inVertex = t[1] === 'vertex'
      if (t[1] === 'chunk') hasChunks = true
      if (inVertex) vertexCount = Number(t[2])
    } else if (t[0] === 'property' && inVertex) {
      properties.push(t[t.length - 1])
    }
  }
  if (!Number.isFinite(vertexCount) || vertexCount < 0) return null
  const has = (p: string) => properties.includes(p)
  // Compressed PLY (SuperSplat/PlayCanvas): a `chunk` element plus packed vertex fields.
  const isCompressed = hasChunks && has('packed_position') && has('packed_rotation')
  const isSplat = (has('f_dc_0') && has('scale_0') && has('rot_0') && has('opacity')) || isCompressed
  return { vertexCount, properties, isSplat }
}

/**
 * Splat count from the first bytes of an SPZ, whose header is
 * `magic "NGSP" · version u32 · numPoints u32` (little-endian). SPZ is usually
 * gzip-wrapped: pass the DECOMPRESSED head. Null when the magic is absent.
 */
export function spzSplatCount(head: Uint8Array): number | null {
  if (head.length < 12) return null
  if (head[0] !== 0x4e || head[1] !== 0x47 || head[2] !== 0x53 || head[3] !== 0x50) return null
  return new DataView(head.buffer, head.byteOffset, 12).getUint32(8, true)
}

export function isGzip(head: Uint8Array): boolean {
  return head.length >= 2 && head[0] === 0x1f && head[1] === 0x8b
}

export type SplatBudget = { ok: true } | { ok: false; reason: 'tooManySplats'; count: number; max: number }

/** Refuse (rather than crash the tab) when a low-memory device would load more than the cap. */
export function checkSplatBudget(count: number | null, lowMemory: boolean): SplatBudget {
  if (!lowMemory || count === null || count <= MAX_SPLATS_LOW_MEMORY) return { ok: true }
  return { ok: false, reason: 'tooManySplats', count, max: MAX_SPLATS_LOW_MEMORY }
}

/**
 * Up to this many times the cap, a low-memory device decodes the splat and
 * keeps an even subset of `max` splats instead of refusing it (a 1.07 M capture
 * on a 1 M phone loses 7 %, not the whole file). Past it, decoding alone is too
 * much for the device and the file is refused.
 */
export const SPLAT_DECIMATE_FACTOR = 4

export type SplatBudgetPlan =
  | { mode: 'full' }
  | { mode: 'decimate'; count: number; max: number }
  | { mode: 'refuse'; count: number; max: number }

/** What a device does with a splat of `count` splats (null = unknown yet). */
export function splatBudgetPlan(count: number | null, lowMemory: boolean): SplatBudgetPlan {
  const b = checkSplatBudget(count, lowMemory)
  if (b.ok) return { mode: 'full' }
  return b.count <= b.max * SPLAT_DECIMATE_FACTOR
    ? { mode: 'decimate', count: b.count, max: b.max }
    : { mode: 'refuse', count: b.count, max: b.max }
}

/**
 * Keep `keep` of `count` splats evenly spread over the file order (records of
 * `wordsPerSplat` uint32 each, Spark's packed layout is 4). Splat files are
 * written in spatial or importance order, so an even stride thins the whole
 * scene instead of cutting a region off.
 */
export function decimatePacked(packed: Uint32Array, count: number, keep: number, wordsPerSplat = 4): Uint32Array {
  const n = Math.max(0, Math.min(count, keep))
  const out = new Uint32Array(n * wordsPerSplat)
  if (n === 0) return out
  const step = count / n
  for (let j = 0; j < n; j++) {
    const i = Math.min(count - 1, Math.floor(j * step))
    out.set(packed.subarray(i * wordsPerSplat, (i + 1) * wordsPerSplat), j * wordsPerSplat)
  }
  return out
}

/** Clamp to 0..1; NaN → 1 so a bad call never hides a layer for good. */
export function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1
}
