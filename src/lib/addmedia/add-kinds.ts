// ─── Add sheet: what the user can add, and what a picked file is ─────────────
// Pure. The mobile "Add" sheet lists one row per kind; each row opens a file
// picker with the accept/capture attributes that make iOS show the right
// source (Photos, camera, Files). A picked file is then classified so the sheet
// can explain a problem (HEIC on a browser that cannot show it, an iPhone HEVC
// .mov on Chrome) instead of failing silently later.

export type AddKind = 'photo' | 'video' | 'drone' | 'pointcloud' | 'splat' | 'colmap' | 'ifc'

export interface AddOption {
  kind: AddKind
  /** `accept` of the picker. Extensions AND mime types: iOS Files greys out by UTI from the mime. */
  accept: string
  multiple: boolean
  /** `capture` offers the camera directly; left off where a library pick is the common case. */
  capture?: 'environment'
  /** Needs an IFC in the scene? None does: every kind opens on an empty scene. */
  needsModel: false
}

export const ADD_KINDS: readonly AddKind[] = ['photo', 'video', 'drone', 'pointcloud', 'splat', 'colmap', 'ifc']

const PHOTO_EXT = ['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif']
const VIDEO_EXT = ['.mp4', '.m4v', '.mov', '.webm']
const SIDECAR_EXT = ['.srt']
const POINTCLOUD_EXT = ['.las', '.laz', '.copc', '.ply', '.pcd', '.xyz', '.pts', '.csv', '.txt', '.e57']
const SPLAT_EXT = ['.spz', '.splat', '.ksplat', '.sog', '.ply']
const COLMAP_EXT = ['.bin', '.txt', '.json', '.jpg', '.jpeg', '.png']

export const ADD_OPTIONS: Record<AddKind, AddOption> = {
  photo: { kind: 'photo', accept: ['image/*', ...PHOTO_EXT].join(','), multiple: true, needsModel: false },
  video: { kind: 'video', accept: ['video/*', ...VIDEO_EXT].join(','), multiple: true, needsModel: false },
  // The SRT sidecar travels with the clip: picking both at once places it.
  drone: { kind: 'drone', accept: ['video/*', ...VIDEO_EXT, ...SIDECAR_EXT].join(','), multiple: true, needsModel: false },
  pointcloud: { kind: 'pointcloud', accept: POINTCLOUD_EXT.join(','), multiple: true, needsModel: false },
  splat: { kind: 'splat', accept: SPLAT_EXT.join(','), multiple: true, needsModel: false },
  colmap: { kind: 'colmap', accept: COLMAP_EXT.join(','), multiple: true, needsModel: false },
  ifc: { kind: 'ifc', accept: '.ifc', multiple: true, needsModel: false },
}

/** Camera variants: a second row action ("Take photo" / "Record video") where it makes sense. */
export const CAMERA_OPTIONS: Partial<Record<AddKind, AddOption>> = {
  photo: { ...ADD_OPTIONS.photo, accept: 'image/*', multiple: false, capture: 'environment' },
  video: { ...ADD_OPTIONS.video, accept: 'video/*', multiple: false, capture: 'environment' },
}

export type FileClass = 'photo' | 'video' | 'srt' | 'pointcloud' | 'splat' | 'ifc' | 'colmap' | 'other'

function ext(name: string): string {
  const dot = name.lastIndexOf('.')
  return dot <= 0 ? '' : name.slice(dot).toLowerCase()
}

/** What a single file is, from its name and mime type (no bytes read). */
export function classifyAddFile(file: { name: string; type?: string }): FileClass {
  const e = ext(file.name)
  const mime = (file.type ?? '').toLowerCase()
  if (e === '.ifc') return 'ifc'
  if (e === '.srt') return 'srt'
  if (/^(cameras|images|points3d)\.(bin|txt)$/i.test(file.name.split(/[\\/]/).pop() ?? '')) return 'colmap'
  if (['.spz', '.splat', '.ksplat', '.sog'].includes(e)) return 'splat'
  if (PHOTO_EXT.includes(e) || mime.startsWith('image/')) return 'photo'
  if (VIDEO_EXT.includes(e) || mime.startsWith('video/')) return 'video'
  if (POINTCLOUD_EXT.includes(e)) return 'pointcloud'
  return 'other'
}

export function isHeicFile(file: { name: string; type?: string }): boolean {
  const e = ext(file.name)
  const mime = (file.type ?? '').toLowerCase()
  return e === '.heic' || e === '.heif' || mime === 'image/heic' || mime === 'image/heif'
}

/** A QuickTime clip (iPhone default). Often HEVC inside, which only Safari decodes. */
export function isQuickTimeFile(file: { name: string; type?: string }): boolean {
  return ext(file.name) === '.mov' || (file.type ?? '').toLowerCase() === 'video/quicktime'
}

export type CompatIssue = 'heic-unsupported' | 'hevc-maybe' | null

/**
 * Can this browser show the file as-is? `canHeic`/`canHevc` come from feature
 * probes (see probeMediaSupport); kept as inputs so the rule is testable.
 */
export function compatIssue(
  file: { name: string; type?: string },
  support: { canHeic: boolean; canHevc: boolean },
): CompatIssue {
  if (isHeicFile(file) && !support.canHeic) return 'heic-unsupported'
  if (isQuickTimeFile(file) && !support.canHevc) return 'hevc-maybe'
  return null
}

/** Browser probes. Safari decodes HEIC images and HEVC video natively; Chrome/Firefox mostly do not. */
export function probeMediaSupport(): { canHeic: boolean; canHevc: boolean } {
  if (typeof document === 'undefined') return { canHeic: false, canHevc: false }
  let canHevc = false
  try {
    const v = document.createElement('video')
    canHevc = v.canPlayType('video/mp4; codecs="hvc1"') !== '' || v.canPlayType('video/quicktime; codecs="hvc1"') !== ''
  } catch { /* no video element */ }
  // WebKit is the engine that shows HEIC; there is no synchronous probe.
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  const webkit = /AppleWebKit/.test(ua) && !/Chrome|Chromium|CriOS|Edg|Firefox|FxiOS/.test(ua)
  const ios = /iPhone|iPad|iPod/.test(ua)
  return { canHeic: webkit || ios, canHevc }
}

export interface AddPlan {
  /** Files the app's normal routing opens (drop routing): IFC, point clouds, splats, COLMAP, photos, videos. */
  route: File[]
  /** Videos that should open as drone footage (placed on the map when a track is found). */
  droneVideos: File[]
  /** DJI SRT sidecars, matched to the drone videos by base name. */
  sidecars: File[]
  issues: { file: string; issue: Exclude<CompatIssue, null> }[]
}

/** Split a pick from one sheet row into what goes where. */
export function planAdd(kind: AddKind, files: readonly File[], support: { canHeic: boolean; canHevc: boolean }): AddPlan {
  const out: AddPlan = { route: [], droneVideos: [], sidecars: [], issues: [] }
  for (const f of files) {
    const c = classifyAddFile(f)
    const issue = compatIssue(f, support)
    if (issue) out.issues.push({ file: f.name, issue })
    if (issue === 'heic-unsupported') continue
    if (c === 'srt') { out.sidecars.push(f); continue }
    if (c === 'video' && (kind === 'drone' || out.sidecars.length > 0 || files.some((g) => classifyAddFile(g) === 'srt'))) {
      out.droneVideos.push(f)
      continue
    }
    out.route.push(f)
  }
  return out
}

/** The sidecar that belongs to a clip: DJI_0001.MP4 ↔ DJI_0001.SRT. */
export function matchSidecar(video: string, sidecars: readonly File[]): File | null {
  const stem = (n: string): string => n.replace(/\.[^.]+$/, '').toLowerCase()
  return sidecars.find((s) => stem(s.name) === stem(video)) ?? (sidecars.length === 1 ? sidecars[0] : null)
}
