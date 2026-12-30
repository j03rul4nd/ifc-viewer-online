// Where a view looks from. The schema of 3.0 asks for a camera in every view and
// an issue made from a list has none. In this order: one worked out from the
// boxes of its elements, when they are known here; the one of another view of the
// same issue; and with neither, no view is written, and that is said.

import { strFromU8, strToU8 } from 'fflate'
import { viewpointToBcf } from '../../bcf-viewpoint'
import { cornersOf, diagonal, fit, inflate, isBox, planOf, wayVector, type Box } from '../../covers/camera'
import type { BcfTopic, BcfViewpoint } from '../../../types'
import type { Losses } from './convert'
import { viewsIn, type Kept, type Piece } from './kept'
import { attrOf, Edits, kid, kids, outer, readXml } from './xml'

export type Eye = Pick<BcfViewpoint, 'cameraPosition' | 'cameraDirection' | 'cameraUp' | 'fieldOfView' | 'aspectRatio'>
/** By GlobalIds. Null: nobody knows where they are. */
export type Look = (ids: readonly string[], way?: { azimuth: number; up: number }) => Eye | null
export const eyeOf = (w: BcfViewpoint | undefined): Eye => (w ? { cameraPosition: w.cameraPosition, cameraDirection: w.cameraDirection, cameraUp: w.cameraUp, fieldOfView: w.fieldOfView, aspectRatio: w.aspectRatio } : {})

const FIELD = 50, ASPECT = 4 / 3, UP = 0.45, SIDE = (38 * Math.PI) / 180
/**
 * From outside and above, three quarters off the long side of what the boxes
 * take in plan, as near as all of them fit. Boxes in metres, scene axes (y up),
 * the coordinates of the file. What stands in front is not looked at: a wall may
 * hide them, and the elements go chosen in the view for that. `from`: the side of the picture
 * that goes with it, when that is known.
 */
export function eyeOn(boxes: readonly Box[], from?: { azimuth: number; up: number }): Eye | null {
  const l = boxes.filter(isBox); if (!l.length) return null
  // A screw is not looked at from a hand away: at least two metres around it.
  const pts = cornersOf(l.map((b) => { const d = diagonal(b); return d < 2 ? inflate(b, (2 - d) / 3) : b })), way = from ?? { azimuth: planOf(pts).angle + Math.PI / 2 + SIDE, up: UP }, { eye, target } = fit(pts, way, ASPECT, { fov: FIELD }), d = wayVector(way), at = (v: readonly number[]) => ({ x: v[0], y: v[1], z: v[2] })
  if (![...eye, ...target].every(Number.isFinite)) return null
  const up = Math.sin(way.up), flat = Math.cos(way.up)
  return { cameraPosition: at(eye), cameraDirection: at(d.map((v) => -v)), cameraUp: at([-up * Math.cos(way.azimuth), flat, -up * Math.sin(way.azimuth)]), fieldOfView: FIELD, aspectRatio: ASPECT }
}

/** The views of an issue written here, each one with its camera. In 3.0 one that has none does not choose elements. */
export function seeing(t: BcfTopic, look: Look | undefined, three: boolean, lost: Losses): BcfTopic {
  if (t.viewpoints.every((w) => w.cameraPosition || !w.componentGuids?.length)) return t
  const other = t.viewpoints.find((w) => w.cameraPosition), out = t.viewpoints.flatMap((w): BcfViewpoint[] => {
    if (w.cameraPosition || !w.componentGuids?.length) return [w]
    const eye = look?.(w.componentGuids) ?? (three && other ? eyeOf(other) : null); if (eye) return [{ ...w, ...eye }]
    if (!three) return [w]
    lost.camera = (lost.camera ?? 0) + 1; const { componentGuids: _, ...bare } = w; return w.snapshotBase64 ? [bare] : []
  }), has = new Set(out.map((w) => w.guid))
  return { ...t, viewpoints: out, comments: t.comments.map((c) => (c.viewpointGuid && !has.has(c.viewpointGuid) ? { ...c, viewpointGuid: undefined } : c)) }
}

const CAMERAS = ['PerspectiveCamera', 'OrthogonalCamera'], ORDER = ['Components', ...CAMERAS, 'Lines', 'ClippingPlanes', 'Bitmaps']
const xyz = (v: { x: number; y: number; z: number }): string => `<X>${v.x}</X><Y>${v.y}</Y><Z>${v.z}</Z>`
function cameraText(eye: Eye): string {
  const w = viewpointToBcf({ guid: '', ...eye }); return `<PerspectiveCamera><CameraViewPoint>${xyz(w.cameraPosition!)}</CameraViewPoint><CameraDirection>${xyz(w.cameraDirection!)}</CameraDirection><CameraUpVector>${xyz(w.cameraUp!)}</CameraUpVector><FieldOfView>${eye.fieldOfView ?? 60}</FieldOfView><AspectRatio>${eye.aspectRatio ?? 1}</AspectRatio></PerspectiveCamera>`
}
/** The same for the views that came in a 2.x, where the camera may be missing, when they go out in 3.0. */
export function camera30(k: Kept, look: Look | undefined, lost: Losses): Kept {
  const read = (f: Piece) => { const s = strFromU8(f.b), root = readXml(s); return { s, root, eye: root?.kids.find((n) => CAMERAS.includes(n.tag)) } }, all = k.files.filter((f) => /\.bcfv$/i.test(f.p)).map((f) => ({ f, ...read(f) })), blind = all.filter((x) => x.root && !x.eye); if (!blind.length) return k
  const other = all.find((x) => x.eye), now = new Map<Piece, Piece | null>()
  for (const { f, s, root } of blind) {
    const ids = kids(kid(kid(root, 'Components'), 'Selection'), 'Component').map((n) => attrOf(s, n, 'IfcGuid')).filter(Boolean), eye = ids.length ? look?.(ids) : null, text = eye ? cameraText(eye) : other ? outer(other.s, other.eye!) : ''
    if (!text) { now.set(f, null); lost.camera = (lost.camera ?? 0) + 1; continue }
    const e = new Edits(s); e.add(root!, ORDER, 'PerspectiveCamera', text); now.set(f, { p: f.p, b: strToU8(e.done()) })
  }
  const gone = new Set([...now].flatMap(([f, to]) => (to ? [] : [f.p.toLowerCase()]))), e = new Edits(k.markup); for (const w of viewsIn(k.markup, k.v)) if (gone.has(w.file.toLowerCase())) e.drop(kid(w.node, 'Viewpoint')!)
  return { ...k, markup: e.done(), files: k.files.flatMap((f) => { const x = now.get(f); return x === undefined ? [f] : x ? [x] : [] }) }
}
