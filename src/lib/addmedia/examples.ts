// ─── Curated reality-capture examples ────────────────────────────────────────
// The gallery reads a manifest (public/examples/reality/manifest.json, or
// VITE_REALITY_EXAMPLES_URL when the large files move to a CDN). Only the
// examples whose file is hosted show a "Load" action; the rest are listed by
// the manifest but filtered out here.
//
// TODO(hosting): Sagrada Família (27.7 MB / 14.5 MB mobile) and the silos splat
// (14.9 MB / 11.8 MB mobile) are kept out of the repo. Publish them (R2 or the
// models Worker) and point VITE_REALITY_EXAMPLES_URL at a manifest with
// absolute `url`s; this module already resolves those.

export type ExampleKind = 'pointcloud' | 'splat' | 'colmap'

export interface ExampleFile { url: string; bytes: number; points?: number }

export interface RealityExample {
  id: string
  kind: ExampleKind
  format: string
  title: Record<string, string>
  description: Record<string, string>
  source: string
  licence: string
  attribution: string
  /** [lon, lat] when the capture is georeferenced. */
  centerLonLat: [number, number] | null
  desktop: ExampleFile | null
  mobile: ExampleFile | null
  /** Pre-made cover image URL; null → rendered on first load and cached. */
  cover: string | null
  /** Companion model fitted on the capture (reality/scan-model): model.glb + model.json. */
  model: { glb: string; json: string } | null
}

export const DEFAULT_MANIFEST_URL = '/examples/reality/manifest.json'

function str(v: unknown): string { return typeof v === 'string' ? v : '' }
function dict(v: unknown): Record<string, string> {
  if (!v || typeof v !== 'object') return {}
  const out: Record<string, string> = {}
  for (const [k, s] of Object.entries(v as Record<string, unknown>)) if (typeof s === 'string') out[k] = s
  return out
}
function file(v: unknown, base: string): ExampleFile | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const raw = str(o.url)
  if (!raw) return null
  const url = /^(https?:)?\/\//.test(raw) || raw.startsWith('/') ? raw : base + raw
  return { url, bytes: typeof o.bytes === 'number' ? o.bytes : 0, points: typeof o.points === 'number' ? o.points : undefined }
}

/** Parse the gallery manifest; drops malformed entries and those with no hosted file. */
export function parseExamplesManifest(json: unknown, manifestUrl = DEFAULT_MANIFEST_URL): RealityExample[] {
  const base = manifestUrl.slice(0, manifestUrl.lastIndexOf('/') + 1)
  const list = (json as { examples?: unknown })?.examples
  if (!Array.isArray(list)) return []
  const out: RealityExample[] = []
  for (const raw of list) {
    if (!raw || typeof raw !== 'object') continue
    const e = raw as Record<string, unknown>
    const kind = str(e.kind)
    if (kind !== 'pointcloud' && kind !== 'splat' && kind !== 'colmap') continue
    const files = (e.files ?? {}) as Record<string, unknown>
    const desktop = file(files.desktop, base)
    const mobile = file(files.mobile, base) ?? desktop
    if (!desktop && !mobile) continue
    const c = e.center_lonlat
    const m = (e.model ?? null) as Record<string, unknown> | null
    const abs = (raw: string): string => (/^(https?:)?\/\//.test(raw) || raw.startsWith('/') ? raw : base + raw)
    const model = m && typeof m === 'object' && str(m.glb) && str(m.json) ? { glb: abs(str(m.glb)), json: abs(str(m.json)) } : null
    out.push({
      id: str(e.id), kind, format: str(e.format),
      title: dict(e.title), description: dict(e.description),
      source: str(e.source), licence: str(e.licence), attribution: str(e.attribution),
      centerLonLat: Array.isArray(c) && c.length === 2 && c.every((n) => typeof n === 'number') ? [c[0], c[1]] : null,
      desktop: desktop ?? mobile, mobile,
      cover: str(e.cover) ? (str(e.cover).startsWith('/') ? str(e.cover) : base + str(e.cover)) : null,
      model,
    })
  }
  return out.filter((x) => x.id)
}

/** The variant to fetch: the lighter one on a low-memory device (phones). */
export function pickVariant(ex: RealityExample, lowMemory: boolean): ExampleFile {
  return ((lowMemory ? ex.mobile : ex.desktop) ?? ex.desktop ?? ex.mobile) as ExampleFile
}

/** Localised text with an English fallback, then any language. */
export function localized(d: Record<string, string>, lang: string): string {
  const short = lang.slice(0, 2)
  return d[short] ?? d.en ?? Object.values(d)[0] ?? ''
}

/** The file name the loaders see (they route by extension). */
export function exampleFileName(ex: RealityExample, f: ExampleFile): string {
  const tail = f.url.split('?')[0].split('/').pop() || `${ex.id}.${ex.format}`
  return `${ex.id}-${tail}`
}
