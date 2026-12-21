// ─── Files → RealityCapture ──────────────────────────────────────────────────
// Recognises a COLMAP sparse model (cameras + images [+ points3D], text or
// binary, e.g. sparse/0/) or a TUM / KITTI pose file inside a drop, and turns it
// into a RealityCapture. Recognition is by file NAME (synchronous, so the drop
// router can split the drop without reading); parsing reads the files.

import {
  parseCamerasBinary, parseCamerasText, parseImagesBinary, parseImagesText,
  parsePointsBinary, parsePointsText,
} from './colmap'
import { colmapToThree } from './convert'
import { parseKitti, parseTum, sniffTrajectory } from './trajectory'
import type { CameraIntrinsics, ColmapModel, RealityCapture, RealitySourceKind } from './types'

export const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.webp'] as const

const COLMAP_NAMES = /^(cameras|images|points3d)\.(txt|bin)$/i
/** Pose files are plain .txt, which the point-cloud reader also claims: only a telling name routes here. */
const POSE_NAME = /(traj|pose|groundtruth|tum|kitti|odom)[^/]*\.txt$/i

export function baseName(path: string): string {
  const i = Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\'))
  return i >= 0 ? path.slice(i + 1) : path
}
function fullPath(f: File): string {
  return (f as File & { webkitRelativePath?: string }).webkitRelativePath || f.name
}
function isImage(name: string): boolean {
  const n = name.toLowerCase()
  return IMAGE_EXTENSIONS.some((e) => n.endsWith(e))
}

export interface RealityDropSplit {
  /** COLMAP model files (cameras/images/points3D), empty when none. */
  colmap: File[]
  /** Photos travelling with a COLMAP model (thumbnails for the frustums). */
  images: File[]
  /** TUM / KITTI pose files. */
  poses: File[]
  /** Everything else, for the regular drop router. */
  rest: File[]
}

export function splitRealityDrop(files: readonly File[]): RealityDropSplit {
  const colmap = files.filter((f) => COLMAP_NAMES.test(baseName(f.name)))
  const hasModel = colmap.some((f) => /^cameras\./i.test(baseName(f.name))) && colmap.some((f) => /^images\./i.test(baseName(f.name)))
  const out: RealityDropSplit = { colmap: [], images: [], poses: [], rest: [] }
  for (const f of files) {
    const b = baseName(f.name)
    if (hasModel && COLMAP_NAMES.test(b)) out.colmap.push(f)
    else if (hasModel && isImage(b)) out.images.push(f)
    // COLMAP ≥ 3.12 writes rigs / frames next to the model; the poses are all
    // in images.*, so they are consumed here, not reported as unsupported.
    else if (hasModel && /^(rigs|frames)\.(bin|txt)$/i.test(b)) continue
    else if (POSE_NAME.test(b)) out.poses.push(f)
    else out.rest.push(f)
  }
  return out
}

export function hasRealityCapture(s: RealityDropSplit): boolean {
  return s.colmap.length > 0 || s.poses.length > 0
}

export function captureFromColmap(model: ColmapModel, kind: RealitySourceKind, name: string): RealityCapture {
  const cameras = new Map<number, CameraIntrinsics>(model.cameras.map((c) => [c.id, c]))
  const poses = model.images
    .map((im) => ({ name: im.name, cameraId: im.cameraId, ...colmapToThree(im.qvec, im.tvec) }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  let points: RealityCapture['points'] = null
  if (model.points.length > 0) {
    const positions = new Float32Array(model.points.length * 3)
    const colors = new Uint8Array(model.points.length * 3)
    model.points.forEach((p, i) => { positions.set(p.xyz, i * 3); colors.set(p.rgb, i * 3) })
    points = { positions, colors }
  }
  return { kind, name, cameras, poses, points }
}

/** Parse the COLMAP part of a drop. Binary wins when both forms are present. */
export async function readColmap(files: readonly File[], name = 'COLMAP'): Promise<RealityCapture> {
  // Several models in one drop (sparse/0, sparse/1, sparse_txt…): keep the
  // three files of a model together by taking them from the cameras' folder.
  const dirOf = (f: File): string => { const p = fullPath(f).replace(/\\/g, '/'); return p.slice(0, p.lastIndexOf('/') + 1) }
  const pick = (stem: string, ext: string, near?: File): File | undefined => {
    const hits = files.filter((f) => baseName(f.name).toLowerCase() === `${stem}.${ext}`)
    return (near && hits.find((f) => dirOf(f) === dirOf(near))) ?? hits[0]
  }
  const camBin = pick('cameras', 'bin'), imBin = pick('images', 'bin', camBin)
  if (camBin && imBin) {
    const ptBin = pick('points3d', 'bin', camBin)
    return captureFromColmap({
      cameras: parseCamerasBinary(await camBin.arrayBuffer()),
      images: parseImagesBinary(await imBin.arrayBuffer()),
      points: ptBin ? parsePointsBinary(await ptBin.arrayBuffer()) : [],
    }, 'colmap-binary', name)
  }
  const camTxt = pick('cameras', 'txt'), imTxt = pick('images', 'txt', camTxt)
  if (!camTxt || !imTxt) throw new Error('A COLMAP model needs cameras and images files')
  const ptTxt = pick('points3d', 'txt', camTxt)
  return captureFromColmap({
    cameras: parseCamerasText(await camTxt.text()),
    images: parseImagesText(await imTxt.text()),
    points: ptTxt ? parsePointsText(await ptTxt.text()) : [],
  }, 'colmap-text', name)
}

export async function readPoseFile(file: File): Promise<RealityCapture> {
  const text = await file.text()
  const fmt = sniffTrajectory(text)
  if (!fmt) throw new Error(`"${file.name}" is not a TUM or KITTI pose file`)
  const poses = fmt === 'tum' ? parseTum(text) : parseKitti(text)
  return { kind: fmt, name: file.name, cameras: new Map(), poses, points: null }
}

/** Pair each pose with its photo by relative path tail, else by base name. */
export function matchImages(poseNames: readonly string[], images: readonly File[]): Map<string, File> {
  const byBase = new Map<string, File>()
  const byPath = new Map<string, File>()
  for (const f of images) {
    byBase.set(baseName(f.name).toLowerCase(), f)
    byPath.set(fullPath(f).replace(/\\/g, '/').toLowerCase(), f)
  }
  const out = new Map<string, File>()
  for (const n of poseNames) {
    const key = n.replace(/\\/g, '/').toLowerCase()
    let hit: File | undefined
    for (const [p, f] of byPath) if (p === key || p.endsWith('/' + key)) { hit = f; break }
    hit ??= byBase.get(baseName(key))
    if (hit) out.set(n, hit)
  }
  return out
}
