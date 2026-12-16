// ─── elevation/mosaic ─────────────────────────────────────────────────────────
// Multi-source terrain patch (T-356, FUSION F3). A ranked chain of providers
// (providers.ts mosaicChain) is merged layer by layer into one W×W grid:
// the best source keeps every cell it has, and each lower-ranked source only
// fills the cells still empty, blended on ITS side of the seam. Real samples
// of a higher-ranked source come out bit-exact.
//
// Pure and worker-safe: the I/O that turns a provider into a W×W layer is
// injected (the terrain worker blits tiles or resamples a HeightGrid).
// Memory: one transient layer buffer, reused, plus a Uint8Array source index.

import { NO_SOURCE, cleanFill, layerShares, mergeLayer } from './patch-merge'
import type { ElevationProvider, MosaicShare, Provenance } from './types'

/**
 * ProviderRef id for "automatic": the terrain worker builds the ranked mosaic
 * (mosaicChain) instead of one named source. Offline it keeps the default path.
 */
export const MOSAIC_REF_ID = 'mosaic'

export interface MosaicOptions {
  /** Grid side (the terrain patch is 768). */
  W: number
  /** Seam blend width, cells. */
  band: number
  /** Metres per cell, for the fill clean-up. */
  pxM: number
  /**
   * Writes the provider's heights for the patch into `target` (pre-filled
   * with NaN; leave NaN where it has no data). Returns its provenance, or
   * throws: the layer is then skipped.
   */
  fetchLayer(provider: ElevationProvider, target: Float32Array): Promise<Provenance>
}

export interface MosaicResult {
  /** Provenance of the largest-share source, with `mosaic` set. */
  provenance: Provenance
  /** Every source that contributed cells, in chain order. */
  shares: MosaicShare[]
  /** Surface kind of the whole patch: DTM only if every contributing source is. */
  allBareEarth: boolean
}

/**
 * Fill `out` (W×W) from the chain. Stops fetching as soon as no cell is
 * empty. Throws only if no layer produced any cell.
 */
export async function buildMosaic(out: Float32Array, chain: ElevationProvider[], opts: MosaicOptions): Promise<MosaicResult> {
  const { W, band, pxM } = opts
  out.fill(NaN)
  const index = new Uint8Array(W * W).fill(NO_SOURCE)
  const layer = new Float32Array(W * W)
  const limitations: string[] = []
  const used: Array<{ no: number; provider: ElevationProvider; prov: Provenance; offset: number }> = []
  let empty = W * W
  for (let no = 0; no < chain.length && empty > 0 && no < NO_SOURCE; no++) {
    const provider = chain[no]
    layer.fill(NaN)
    let prov: Provenance
    try {
      prov = await opts.fetchLayer(provider, layer)
    } catch (err) {
      limitations.push(`Mosaic: ${provider.meta.id} skipped (${err instanceof Error ? err.message : String(err)})`)
      continue
    }
    // A surface model's fill gets the mosaic clean-up before it is merged
    // (never a bare-earth survey's samples). Only on a hole-free layer.
    if (provider.meta.surface !== 'DTM' && !hasNaN(layer)) cleanFill(layer, W, pxM)
    const { filled, offset } = mergeLayer(out, index, layer, no, W, band)
    if (filled > 0) {
      used.push({ no, provider, prov, offset })
      empty -= filled
    }
  }
  if (!used.length) throw new Error(`elevation mosaic: no source answered (${limitations.join('; ')})`)
  const shares = layerShares(index, chain.length)
  if (empty > 0) {
    // The global fill itself failed: hold the empty cells at the mean so the
    // resample sees no NaN, and say so.
    let sum = 0, n = 0
    for (let k = 0; k < out.length; k++) if (!Number.isNaN(out[k])) { sum += out[k]; n++ }
    const mean = n ? sum / n : 0
    for (let k = 0; k < out.length; k++) if (Number.isNaN(out[k])) out[k] = mean
    limitations.push(`Mosaic: ${((empty / out.length) * 100).toFixed(1)}% of the patch had no source; held at ${mean.toFixed(1)} m`)
  }
  const list: MosaicShare[] = used.map((u) => ({
    sourceId: u.provider.meta.id,
    label: u.prov.sourceLabel,
    attribution: u.prov.attribution,
    resolutionM: u.prov.resolutionM,
    share: shares[u.no],
  }))
  const top = used.reduce((a, b) => (shares[b.no] > shares[a.no] ? b : a))
  for (const u of used.slice(1)) {
    limitations.push(`Mosaic: ${u.provider.meta.id} fills ${(shares[u.no] * 100).toFixed(1)}% (shifted ${u.offset.toFixed(1)} m to meet the better source)`)
  }
  return {
    provenance: { ...top.prov, limitations: [...top.prov.limitations, ...limitations], mosaic: list },
    shares: list,
    allBareEarth: used.every((u) => u.provider.meta.surface === 'DTM'),
  }
}

function hasNaN(a: Float32Array): boolean {
  for (let k = 0; k < a.length; k++) if (Number.isNaN(a[k])) return true
  return false
}
