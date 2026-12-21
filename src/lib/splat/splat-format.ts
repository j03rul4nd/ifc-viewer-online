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

/** Clamp to 0..1; NaN → 1 so a bad call never hides a layer for good. */
export function clamp01(v: number): number {
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1
}
