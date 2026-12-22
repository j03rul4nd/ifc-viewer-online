// ─── LiDAR point clouds in a clip ─────────────────────────────────────────────
// The viewer's default display is tuned for a laptop screen; in a 1080p clip
// those 1.5–2 px points read as faint grey dust. The clip draws them bigger,
// round, in true colour, at full density, with the eye-dome depth cue so façades read.

import type { CloudStyle, PointAttributesPresent, PointCloudDisplay } from '../pointcloud/pc-types'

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

/**
 * A scan's own style in a clip. Every scan carries a resolved per-cloud style
 * (identity colour, topic grey, the scene mode at the time) that wins over the
 * scene display, so the clip must restyle each scan too: a scan with RGB draws
 * in true colour, whatever "colour by" the viewer had (a topic grouping made a
 * clip come out grey).
 */
export function clipCloudStyle(effective: PointCloudDisplay, attributes?: PointAttributesPresent | null): CloudStyle {
  const d = clipCloudDisplay(effective)
  return {
    colorMode: attributes?.color ? 'rgb' : effective.colorMode,
    flatColor: effective.flatColor,
    pointSize: d.pointSize,
    opacity: effective.opacity,
  }
}

/** The style a scan drew with before the clip (from its effective display). */
export function styleOf(effective: PointCloudDisplay): CloudStyle {
  return { colorMode: effective.colorMode, flatColor: effective.flatColor, pointSize: effective.pointSize, opacity: effective.opacity }
}
