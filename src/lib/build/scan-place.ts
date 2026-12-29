// Where a scan goes among the models, when somebody has laid it on a floor. The
// viewer puts it where it thinks best; this says how far from there it has to be.

import { currentSceneDatum } from '../bcf-viewpoint'
import { upright, type ScanFacts } from '../evidence/scan-cut'
import type { AlignmentOffset } from '../pointcloud/pc-types'
import { usePointCloudStore } from '../../stores/pointCloudStore'

/** From the metres of the file, with the height last, to the ones of the project: turned, sized and moved; `z` is only moved. */
export interface ScanLay { turnRad: number; size: number; x: number; y: number; z: number; unit: ScanFacts['unit']; up: ScanFacts['up'] }

/** Null: it is not there. `wrong-up`: the viewer has it lying down, and has to be told first. */
export function scanOffset(cloudId: string, l: ScanLay): AlignmentOffset | 'wrong-up' | null {
  const c = usePointCloudStore.getState().clouds.find((x) => x.id === cloudId), a = c?.alignment; if (!c?.frame || !a) return null
  if (a.upAxis !== l.up) return 'wrong-up'
  const k = l.unit === 'said' ? a.scale : l.unit === 'mm' ? 0.001 : 1, o = c.frame.origin, [u, v, w] = upright(o.x, o.y, o.z, l.up, k), d = currentSceneDatum() ?? { x: 0, y: 0, z: 0 }, cos = Math.cos(l.turnRad) * l.size, sin = Math.sin(l.turnRad) * l.size
  const X = u * cos - v * sin + l.x, Y = u * sin + v * cos + l.y, Z = w + l.z
  return { x: X + d.x - a.origin.x, y: Z + d.y - a.origin.y, z: -Y + d.z - a.origin.z, yawDeg: ((l.turnRad - a.yawRad) * 180) / Math.PI, pitchDeg: 0, rollDeg: 0, scaleMul: (k * l.size) / a.scale }
}
/** Its own coordinates say where it is: nobody had to lay it. */
export const knowsItsPlace = (cloudId: string): boolean => { const a = usePointCloudStore.getState().clouds.find((x) => x.id === cloudId)?.alignment; return !!a && ['map-conversion', 'shared-crs', 'local'].includes(a.rung) }
