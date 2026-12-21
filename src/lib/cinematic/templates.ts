// ─── Templates matching the reference reels ───────────────────────────────────
// Each template is a function of the total duration and the roles that exist,
// so it works today with an IFC alone and gets richer as point clouds, splats
// and capture frustums register (see tracks.ts › registerCinematicLayer).

import type { CameraPose, Pose, Shot } from './path'
import { defaultFlyPoses } from './path'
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
}

const k = (t: number, v: number): ScalarKey => ({ t, v })
const track = (role: LayerRole, channel: LayerTrack['channel'], keys: ScalarKey[]): LayerTrack => ({ role, channel, keys })

export function buildTemplate(id: TemplateId, input: TemplateInput): Sequence {
  const D = Math.max(2, input.duration)
  const title = input.title?.trim() ?? ''
  const reality = input.roles.has('points') || input.roles.has('splat')
  switch (id) {
    case 'droneReveal': {
      const shots: Shot[] = [
        { type: 'orbit', duration: 0.15 * D, easing: 'easeInCubic', params: { headingDeg: 20, sweepDeg: 15, fromScale: 1.8, toScale: 1.6, elevationDeg: 30 } },
        { type: 'orbit', duration: 0.35 * D, easing: 'linear', params: { headingDeg: 35, sweepDeg: 100, fromScale: 1.6, toScale: 1.1, elevationDeg: 30 } },
        { type: 'pushIn', duration: 0.25 * D, easing: 'linear', params: { headingDeg: 135, sweepDeg: 15, fromScale: 1.1, toScale: 0.8, elevationDeg: 30 } },
        { type: 'pullBack', duration: 0.25 * D, easing: 'easeOutCubic', params: { headingDeg: 150, sweepDeg: 25, fromScale: 0.8, toScale: 2.2, elevationDeg: 30 } },
      ]
      const tracks: LayerTrack[] = [
        track('frustums', 'opacity', [k(0, 0), k(0.05 * D, 1), k(0.45 * D, 1), k(0.55 * D, 0)]),
        track('frustums', 'reveal', [k(0, 0), k(0.4 * D, 1)]),
        track('points', 'opacity', [k(0.08 * D, 0), k(0.2 * D, 1), k(0.5 * D, 1), k(0.6 * D, input.roles.has('splat') ? 0 : 1)]),
        track('points', 'reveal', [k(0.1 * D, 0), k(0.45 * D, 1)]),
        track('splat', 'opacity', [k(0.45 * D, 0), k(0.6 * D, 1)]),
        // With reality layers the BIM lands last, on top; alone it "densifies" in.
        track('ifc', 'opacity', reality
          ? [k(0.62 * D, 0), k(0.78 * D, 1)]
          : [k(0.05 * D, 0), k(0.4 * D, 1)]),
      ]
      return {
        shots, transitions: [], tracks,
        vignette: [k(0, 0.28), k(0.15 * D, 0.45), k(0.45 * D, 1.5), k(0.75 * D, 1.5), k(D, 0.5)],
        // Under the island, not over it.
        title: title ? { text: title, from: 0.82 * D, to: D, fade: 0.5, y: 0.8 } : undefined,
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
      return {
        shots: [
          { type: 'orbit', duration: 0.55 * D, easing: 'easeInCubic', params: { headingDeg: 25, sweepDeg: 70, fromScale: 1.3, toScale: 1.1 } },
          { type: 'pushIn', duration: 0.45 * D, easing: 'easeOutCubic', params: { headingDeg: 95, sweepDeg: 20, fromScale: 1.1, toScale: 0.8 } },
        ],
        transitions: [{ kind: 'crossfade', duration: Math.min(1, 0.08 * D) }],
        tracks: [
          track('splat', 'opacity', [k(0, 1)]),
          track('points', 'opacity', [k(0, 1)]),
          track('ifc', 'opacity', reality ? [k(0.35 * D, 0), k(0.6 * D, 0.85)] : [k(0.2 * D, 0.15), k(0.6 * D, 1)]),
        ],
        vignette: [k(0, 1.1), k(0.85 * D, 1.1), k(D, 0.7)],
        title: title ? { text: title, from: 0.82 * D, to: D, fade: 0.5 } : undefined,
      }
    }
  }
}

/** Which roles play "before" and "after": explicit epochs, else reality vs BIM. */
export function epochRoles(roles: ReadonlySet<LayerRole>): [LayerRole | null, LayerRole | null] {
  if (roles.has('epochA') && roles.has('epochB')) return ['epochA', 'epochB']
  const before: LayerRole | null = roles.has('splat') ? 'splat' : roles.has('points') ? 'points' : null
  if (before && roles.has('ifc')) return [before, 'ifc']
  return [null, null]
}
