// ─── Reality capture: shared types ───────────────────────────────────────────
// A reconstructed capture (structure-from-motion model or a pose file) reduced
// to what the viewer draws: camera poses in three.js convention, optional
// intrinsics and an optional sparse coloured point cloud.
//
// three.js convention used throughout: Y up is NOT forced on the world (the
// reconstruction's own frame is kept), but every camera orientation follows the
// three.js camera frame: +X right, +Y up, looking down -Z.

export type Vec3 = [number, number, number]
/** Quaternion in three.js order: x, y, z, w. */
export type Quat = [number, number, number, number]

export interface CameraIntrinsics {
  id: number
  model: string
  width: number
  height: number
  fx: number
  fy: number
  cx: number
  cy: number
  params: number[]
}

export interface CameraPose {
  /** Image name as written by the source (may include sub folders). */
  name: string
  /** Camera centre in world coordinates. */
  position: Vec3
  /** Camera-to-world rotation in three.js camera convention (looks -Z, Y up). */
  quaternion: Quat
  /** Key into `RealityCapture.cameras`, when the source has intrinsics. */
  cameraId?: number
  /** Seconds, for trajectories that carry time. */
  timestamp?: number
}

export interface SparsePointCloud {
  /** xyz triples. */
  positions: Float32Array
  /** rgb triples in 0..255. */
  colors: Uint8Array
}

export type RealitySourceKind = 'colmap-text' | 'colmap-binary' | 'tum' | 'kitti'

export interface RealityCapture {
  kind: RealitySourceKind
  name: string
  cameras: Map<number, CameraIntrinsics>
  /** Sorted in capture order (image name, or file order for trajectories). */
  poses: CameraPose[]
  points: SparsePointCloud | null
}

/** Raw COLMAP image record: world-to-camera rotation (qvec) and translation (tvec). */
export interface ColmapImage {
  id: number
  /** w, x, y, z — COLMAP order. */
  qvec: [number, number, number, number]
  tvec: Vec3
  cameraId: number
  name: string
}

export interface ColmapPoint {
  id: number
  xyz: Vec3
  rgb: [number, number, number]
  error: number
}

export interface ColmapModel {
  cameras: CameraIntrinsics[]
  images: ColmapImage[]
  points: ColmapPoint[]
}
