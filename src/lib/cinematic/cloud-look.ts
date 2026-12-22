// ─── LiDAR point clouds in a clip ─────────────────────────────────────────────
// The viewer's default display is tuned for a laptop screen; in a 1080p clip
// those 1.5–2 px points read as faint grey dust. The clip draws them bigger,
// round, in true colour, at full density, with the eye-dome depth cue so façades read.

import type { PointCloudDisplay } from '../pointcloud/pc-types'

/** Smallest constant-pixel point size in a clip. */
export const CLIP_MIN_POINT_PX = 3

export function clipCloudDisplay(d: PointCloudDisplay): PointCloudDisplay {
  return {
    ...d,
    pointSize: d.attenuate ? d.pointSize * 1.5 : Math.max(CLIP_MIN_POINT_PX, d.pointSize * 1.6),
    // True colour (orthophoto RGB) reads as a place; pc-style falls back when a file has none.
    colorMode: 'rgb',
    round: true,
    edl: true,
    density: 1,
  }
}
