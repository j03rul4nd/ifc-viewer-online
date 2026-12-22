// ─── Templates matching the reference reels ───────────────────────────────────
// Each template is a function of the total duration and the roles that exist,
// so it works today with an IFC alone and gets richer as point clouds, splats
// and capture frustums register (see tracks.ts › registerCinematicLayer).

import type { CameraPose, Pose, Shot } from './path'
import { defaultFlyPoses, shotPoseAt } from './path'
import type { Bounds } from './path'
import type { Sequence } from './sequence'
import type { LayerRole, LayerTrack, ScalarKey } from './tracks'

export type TemplateId = 'droneReveal' | 'flyThrough' | 'beforeAfter' | 'bimOverlay' | 'keyframes'

export const TEMPLATE_IDS: readonly TemplateId[] = ['droneReveal', 'flyThrough', 'beforeAfter', 'bimOverlay', 'keyframes']

export interface TemplateInput {
  duration: number
  bounds: Bounds
  roles: ReadonlySet<LayerRole>
  title?: string
  /** Capture poses for flyThrough (COLMAP frustums…); a default pass otherwise. */
  poses?: Pose[]
  /** User-saved views for the 'keyframes' template (2+; fewer falls back to an orbit). */
  keyframes?: CameraPose[]
  /** droneReveal: a close view of the first capture frustum to open on. */
  focus?: CameraPose
  /**
   * droneReveal: false when the loaded splat is of another place (its box
   * does not reach the capture) — it is kept hidden and the clip ends on the
   * densified points instead. Default true.
   */
  splatOverlaps?: boolean
  /** Output width / height (default 9:16). Needed to open on `focus`. */
  aspect?: number
  /**
   * The IFC's framing for the closing "IFC over the scan" beat (see
   * ifcEndBounds). Without it the clip ends on `bounds`.
   */
  endBounds?: Bounds
}

/**
 * Closing framing for an IFC with a scan: both together when the IFC sits
 * beside the scan or the scan is at most `ratio` × the IFC; an IFC inside a
 * big scan gets the IFC with some scan around it (ifcEndBounds).
 */
export function closingBounds(scan: Bounds, ifc: Bounds, ratio = 4): Bounds {
  const diag = (b: Bounds) => Math.hypot(b.size.x, b.size.y, b.size.z)
  const apart = (['x', 'y', 'z'] as const).some((k) => Math.abs(scan.center[k] - ifc.center[k]) > (scan.size[k] + ifc.size[k]) / 2)
  // Inside a big scan: close on the IFC. Beside it (placed next to the capture): both.
  if (!apart && diag(scan) > ratio * diag(ifc)) return ifcEndBounds(ifc)
  const lo = (k: 'x' | 'y' | 'z') => Math.min(scan.center[k] - scan.size[k] / 2, ifc.center[k] - ifc.size[k] / 2)
  const hi = (k: 'x' | 'y' | 'z') => Math.max(scan.center[k] + scan.size[k] / 2, ifc.center[k] + ifc.size[k] / 2)
  const c = (k: 'x' | 'y' | 'z') => (lo(k) + hi(k)) / 2
  return { center: { x: c('x'), y: c('y'), z: c('z') }, size: { x: hi('x') - lo('x'), y: hi('y') - lo('y'), z: hi('z') - lo('z') } }
}

/**
 * Framing for the closing beat: the IFC box grown by `context` × its size on
 * every side, so the scan around it shows but the model stays big — never the
 * whole scan (a 360 m LiDAR tile would shrink a house to a dot).
 */
export function ifcEndBounds(ifc: Bounds, context = 0.45): Bounds {
  const g = 1 + 2 * Math.max(0, context)
  return { center: { ...ifc.center }, size: { x: ifc.size.x * g, y: ifc.size.y * (1 + Math.max(0, context)), z: ifc.size.z * g } }
}

const k = (t: number, v: number, ease?: ScalarKey['ease']): ScalarKey => (ease ? { t, v, ease } : { t, v })
const track = (role: LayerRole, channel: LayerTrack['channel'], keys: ScalarKey[]): LayerTrack => ({ role, channel, keys })

export function buildTemplate(id: TemplateId, input: TemplateInput): Sequence {
  const D = Math.max(2, input.duration)
  const title = input.title?.trim() ?? ''
  const reality = input.roles.has('points') || input.roles.has('splat')
  switch (id) {
    case 'droneReveal': {
      // v1 grammar: one frustum with its photo → pull back while the ring of
      // frustums traces the flight and the points assemble → cross-fade to the
      // splat inside a soft circle → slow orbit → pull back to a small island.
      // Our ending: the IFC fades in on top. Without a splat of the same
      // place the points "densify" (grow) instead of crossing to a splat.
      const splatPresent = input.roles.has('splat')
      const hasSplat = splatPresent && input.splatOverlaps !== false
      const hasCapture = input.roles.has('frustums')
      const ifcEnd = reality && input.roles.has('ifc')
      // A clean model derived from the scan: it builds up on the scan and the
      // clip closes on a slow orbit with both, never on the small island.
      const modelEnd = reality && input.roles.has('model')
      // Tight on the subject: the cloud fills the frame (the reels never show it small).
      const orbit: Shot = { type: 'orbit', duration: 0.4 * D, easing: 'linear', params: { headingDeg: 30, sweepDeg: 85, fromScale: 0.86, toScale: 0.66, elevationDeg: 32 } }
      const end = ifcEnd ? input.endBounds : undefined
      const shots: Shot[] = []
      if (input.focus) {
        const start = shotPoseAt(orbit, input.bounds, input.aspect ?? 9 / 16, 0)
        shots.push({ type: 'keyframes', duration: 0.08 * D, easing: 'linear', params: { keyframes: [input.focus] } })
        shots.push({ type: 'keyframes', duration: 0.14 * D, easing: 'easeInOutCubic', params: { keyframes: [input.focus, start] } })
      } else {
        shots.push({ type: 'orbit', duration: 0.22 * D, easing: 'easeInCubic', params: { headingDeg: 5, sweepDeg: 25, fromScale: 1.9, toScale: 1.35, elevationDeg: 32 } })
      }
      shots.push(
        orbit,
        { type: 'pushIn', duration: 0.2 * D, easing: 'linear', params: { headingDeg: 115, sweepDeg: 20, fromScale: 0.66, toScale: 0.58, elevationDeg: 32 } },
        // Closing beat: onto the IFC landing on the scan, or out to the small island.
        end
          ? { type: 'pushIn', duration: 0.18 * D, easing: 'easeInOutCubic', bounds: end, params: { headingDeg: 135, sweepDeg: 25, fromScale: 1.25, toScale: 0.95, elevationDeg: 34 } }
          : modelEnd
          // Onto the model on its scan (its own framing when given), slow orbit.
          ? { type: 'orbit', duration: 0.18 * D, easing: 'easeOutCubic', ...(input.endBounds ? { bounds: input.endBounds } : {}), params: { headingDeg: 135, sweepDeg: 35, fromScale: input.endBounds ? 0.9 : 0.58, toScale: input.endBounds ? 0.72 : 0.66, elevationDeg: 34 } }
          : { type: 'pullBack', duration: 0.18 * D, easing: 'easeInOutCubic', params: { headingDeg: 135, sweepDeg: 25, fromScale: 0.58, toScale: 1.3, elevationDeg: 38 } },
      )
      const splatIn = 0.5 * D, splatFull = 0.62 * D
      const tracks: LayerTrack[] = [
        track('frustums', 'opacity', [k(0, 1), k(hasSplat ? 0.48 * D : 0.6 * D, 1), k(hasSplat ? 0.6 * D : 0.72 * D, 0)]),
        track('frustums', 'reveal', [k(0.08 * D, 0), k(0.45 * D, 1, 'easeInCubic')]),
        // Points wait for the pull-back: up close their sprites would fill the opening frame.
        // They come in as the camera leaves the first frustum, overlapping it, so the frame never goes dark.
        track('points', 'opacity', [k(hasCapture ? 0.075 * D : 0, hasCapture ? 0 : 1), k(hasCapture ? 0.12 * D : 0.2 * D, 1), k(splatIn, 1), k(splatFull, hasSplat ? 0 : 1)]),
        track('points', 'reveal', [k(0.08 * D, 0), k(0.38 * D, 1)]),
        ...(hasSplat
          ? [
              // sparse → dense → splat: the points swell into a surface, then cross-fade.
              track('points', 'grow', [k(0.36 * D, 0), k(splatIn + 0.04 * D, 1)]),
              track('splat', 'opacity', [k(splatIn, 0), k(splatFull, 1)]),
              track('splat', 'reveal', [k(splatIn - 0.02 * D, 0), k(splatFull + 0.04 * D, 1)]),
            ]
          : [
              ...(splatPresent ? [track('splat', 'opacity', [k(0, 0)])] : []),
              track('points', 'grow', [k(0.48 * D, 0), k(0.72 * D, 1)]),
            ]),
        ...(modelEnd ? modelTracks(0.68 * D, 0.84 * D, D) : []),
        // With reality layers the BIM lands last, on top; alone it "densifies" in.
        track('ifc', 'opacity', ifcEnd
          ? [k(0.78 * D, 0), k(0.86 * D, 1)]
          : reality ? [k(0, 0)] : [k(0.05 * D, 0), k(0.4 * D, 1)]),
      ]
      return {
        shots, transitions: [], tracks,
        // Visible disc from the first frame; wide (corners cropped) mid-clip; island at
        // the end — or kept wide when the clip ends on the IFC over the scan.
        vignette: end || modelEnd
          ? [k(0, 0.5), k(0.2 * D, 0.62), k(0.5 * D, 0.98), k(D, 1.05)]
          : [k(0, 0.5), k(0.2 * D, 0.62), k(0.5 * D, 0.98), k(0.8 * D, 0.98), k(0.94 * D, 0.56), k(D, 0.5)],
        // Under the island, not over it.
        title: title ? { text: title, from: 0.84 * D, to: D, fade: 0.5, y: 0.8 } : undefined,
      }
    }
    case 'keyframes': {
      const keys = input.keyframes ?? []
      const shot: Shot = keys.length >= 2
        ? { type: 'keyframes', duration: D, easing: 'smooth', params: { keyframes: keys } }
        : { type: 'orbit', duration: D, easing: 'smooth', params: { sweepDeg: 120 } }
      return {
        shots: [shot], transitions: [], tracks: [],
        vignette: [k(0, 1.1)],
        title: title ? { text: title, from: 0.82 * D, to: D, fade: 0.5 } : undefined,
      }
    }
    case 'flyThrough': {
      const poses = input.poses?.length ? input.poses : defaultFlyPoses(input.bounds)
      return {
        shots: [{ type: 'flyPath', duration: D, easing: 'smooth', params: { poses, fovDeg: 55 } }],
        transitions: [],
        tracks: [],
        vignette: [k(0, 1.1)],
        title: title ? { text: title, from: 0.3, to: Math.min(D * 0.3, 2.2), fade: 0.5 } : undefined,
      }
    }
    case 'beforeAfter': {
      const [a, b] = epochRoles(input.roles)
      return {
        shots: [
          { type: 'orbit', duration: 0.5 * D, easing: 'easeInCubic', params: { headingDeg: 10, sweepDeg: 50, fromScale: 1.2, toScale: 1.1 } },
          { type: 'orbit', duration: 0.5 * D, easing: 'easeOutCubic', params: { headingDeg: 60, sweepDeg: 50, fromScale: 1.1, toScale: 1.2 } },
        ],
        transitions: [],
        tracks: a && b
          ? [track(a, 'opacity', [k(0.4 * D, 1), k(0.6 * D, 0)]), track(b, 'opacity', [k(0.4 * D, 0), k(0.6 * D, 1)])]
          : [],
        vignette: [k(0, 1.05)],
        title: title ? { text: title, from: 0.3, to: Math.min(D * 0.25, 2), fade: 0.5 } : undefined,
      }
    }
    case 'bimOverlay':
    default: {
      // The scan first, then the IFC lands opaque (clay) and the camera pushes
      // onto it: the model fills the closing frame with the scan around it.
      const end = input.endBounds
      return {
        shots: [
          { type: 'orbit', duration: 0.5 * D, easing: 'smooth', params: { headingDeg: 25, sweepDeg: 60, fromScale: 1.0, toScale: 0.85, elevationDeg: 30 } },
          { type: 'pushIn', duration: 0.5 * D, easing: 'easeInOutCubic', bounds: end, params: { headingDeg: 85, sweepDeg: 30, fromScale: end ? 1.15 : 0.85, toScale: end ? 0.85 : 0.7, elevationDeg: 28 } },
        ],
        transitions: [{ kind: 'crossfade', duration: Math.min(1, 0.08 * D) }],
        tracks: [
          // The finished scan only: the splat when there is one (its sparse
          // points and camera frustums belong to the drone reveal).
          track('splat', 'opacity', [k(0, 1)]),
          track('points', 'opacity', [k(0, input.roles.has('splat') ? 0 : 1)]),
          track('frustums', 'opacity', [k(0, 0)]),
          ...(reality && input.roles.has('model') ? modelTracks(0.4 * D, 0.58 * D, D) : []),
          // A short ramp: a half-transparent IFC shows its insides.
          track('ifc', 'opacity', reality ? [k(0.4 * D, 0), k(0.52 * D, 1)] : [k(0.2 * D, 0.15), k(0.6 * D, 1)]),
        ],
        vignette: [k(0, 1.1), k(0.85 * D, 1.1), k(D, 0.9)],
        title: title ? { text: title, from: 0.82 * D, to: D, fade: 0.5 } : undefined,
      }
    }
  }
}

/**
 * The scan-derived model's ending: it builds up from its base on the scan
 * (reveal) while fading in, holds opaque, then turns see-through over the last
 * beat so the scan under it shows how well it fits.
 */
export const MODEL_SEE_THROUGH = 0.55
export function modelTracks(from: number, full: number, D: number): LayerTrack[] {
  const hold = Math.max(full, D - 0.12 * D)
  return [
    track('model', 'reveal', [k(from, 0), k(full, 1, 'easeInOutCubic')]),
    track('model', 'opacity', [k(from, 0), k(from + 0.4 * (full - from), 1), k(hold, 1), k(D, MODEL_SEE_THROUGH)]),
  ]
}

/** Which roles play "before" and "after": explicit epochs, else reality vs BIM. */
export function epochRoles(roles: ReadonlySet<LayerRole>): [LayerRole | null, LayerRole | null] {
  if (roles.has('epochA') && roles.has('epochB')) return ['epochA', 'epochB']
  const before: LayerRole | null = roles.has('splat') ? 'splat' : roles.has('points') ? 'points' : null
  if (before && roles.has('ifc')) return [before, 'ifc']
  return [null, null]
}
