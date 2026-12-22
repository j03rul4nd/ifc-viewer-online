// ─── Reality-capture articles: the clip shot list ────────────────────────────
// Every video block in the three reality-capture posts (blog-reality-capture-en.ts
// and its nine translations) reads its file from here, by shot id. Until a clip
// is recorded its `src` is empty and the post shows the pending poster, never a
// broken player.
//
// Material rules: only publishable footage. The Pexels drone orbits (Pexels
// License) and open LiDAR with its attribution are fine; the South Building
// COLMAP sample is not (licence unclear), so it never appears here.
//
// To publish a shot: export MP4 (≤ 20 MB), put it under public/blog/videos/reality/,
// set `src` and a real `poster` frame below. The posts and every translation
// pick it up; nothing else changes.

export const REALITY_PENDING_POSTER = 'blog/images/ski-video-pending.svg'

export type RealityShot = {
  /** TODO-CAPTURE id: what the capture checklist and the editor call the shot. */
  id: string
  /** English slug of the post it belongs to. */
  post: string
  /** What the shot must show, for whoever records it. */
  brief: string
  /** Public path of the MP4, relative to public/. Empty until recorded. */
  src: string
  /** Poster frame, relative to public/. The pending poster until recorded. */
  poster: string
  /** Carries an ambient music bed (original, CC0): the player shows a sound button. */
  music?: boolean
}

/** Credit for the clips' music bed (language-neutral). */
export const REALITY_MUSIC_CREDIT = '♪ Original ambient score, CC0'

export const REALITY_SLUGS = {
  drone: 'drone-video-to-3d-next-to-ifc',
  formats: 'gaussian-splat-formats-open-in-browser',
  lidar: 'open-national-lidar-around-your-building',
} as const

const shot = (id: string, post: string, brief: string, src = '', poster = REALITY_PENDING_POSTER, music = false): RealityShot => ({ id, post, brief, src, poster, ...(music ? { music } : {}) })
const rec = (name: string): [string, string] => [`blog/videos/reality/${name}.mp4`, `blog/images/reality/${name}-poster.jpg`]

export const REALITY_SHOTS = {
  'reality-video:colmap-drop': shot('reality-video:colmap-drop', REALITY_SLUGS.drone, 'Pexels village church orbit (COLMAP sparse + thumbs), droneReveal 10 s 16:9: photo frustums appear one by one along the path, sparse points rise and densify; no splat, no IFC. Ambient music bed.', ...rec('colmap-drop'), true),
  'reality-video:drone-reveal': shot('reality-video:drone-reveal', REALITY_SLUGS.drone, 'Pexels ruins orbit (COLMAP sparse + thumbs + Brush splat), droneReveal 16 s 16:9: one photo frustum, ring of photo frustums, sparse → dense → splat; no sample IFC. Ambient music bed.', ...rec('drone-reveal'), true),
  'reality-video:splat-next-to-ifc': shot('reality-video:splat-next-to-ifc', REALITY_SLUGS.formats, 'Pexels hospital splat (.sog) beside the FZK-Haus sample IFC, bimOverlay 10 s 16:9: splat orbit, IFC lands in clay, push-in; side by side, not aligned.', ...rec('splat-next-to-ifc')),
  'reality-video:icgc-laz-around-ifc': shot('reality-video:icgc-laz-around-ifc', REALITY_SLUGS.lidar, 'IGN LiDAR HD around the Pont du Gard (no IFC), bimOverlay 10 s 16:9: orbit + push-in, presentation points; credit IGN – LiDAR HD, BD ORTHO (Etalab 2.0) under the clip. Ambient music bed.', ...rec('ign-lidar-pont-du-gard'), true),
} as const satisfies Record<string, RealityShot>

export type RealityShotId = keyof typeof REALITY_SHOTS
