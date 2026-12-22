// Runs the crop over one or more official tiles (LAS or LAZ). Used by the crop
// worker in the app and directly by node scripts/tests.

import { LazReader } from '../laz-reader'
import { LasReader } from '../las-reader'
import type { PointReader } from '../pc-reader'
import { CropCollector, median, strideFor, type CropOptions } from './lidar-crop'

export interface CropRequest {
  files: File[]
  centreE: number
  centreN: number
  radiusM: number
  maxPoints: number
  epsg: number
}

export interface CropResult {
  las: ArrayBuffer
  points: number
  /** Median Z of ground-class points within 50 m of the centre (file datum). */
  groundMedianZ: number | null
}

function readerFor(file: File): PointReader {
  return /\.laz$/i.test(file.name) ? new LazReader(file) : new LasReader(file)
}

export async function runLidarCrop(
  req: CropRequest,
  onProgress: (fraction: number) => void = () => {},
  shouldStop: () => boolean = () => false,
): Promise<CropResult> {
  let collector: CropCollector | null = null
  for (let f = 0; f < req.files.length; f++) {
    const reader = readerFor(req.files[f])
    const header = await reader.open()
    const fr = header.frame
    const area = Math.max(1, (fr.max.x - fr.min.x) * (fr.max.y - fr.min.y))
    const total = header.declaredCount ?? 20_000_000
    const opts: CropOptions = {
      centreE: req.centreE, centreN: req.centreN, radiusM: req.radiusM,
      maxPoints: req.maxPoints, epsg: req.epsg,
      keepEvery: strideFor(total * req.files.length, area * req.files.length, req.radiusM, req.maxPoints),
    }
    collector ??= new CropCollector(opts)
    const c = collector
    await reader.read(c, {
      maxPoints: Number.MAX_SAFE_INTEGER,
      onProgress: (p) => onProgress((f + p) / req.files.length),
      shouldStop: () => shouldStop() || c.full,
    })
  }
  const c = collector!
  return { las: c.toLas(), points: c.count, groundMedianZ: median(c.groundZs) }
}
