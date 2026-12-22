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
}

export const REALITY_SLUGS = {
  drone: 'drone-video-to-3d-next-to-ifc',
  formats: 'gaussian-splat-formats-open-in-browser',
  lidar: 'open-national-lidar-around-your-building',
} as const

const shot = (id: string, post: string, brief: string, src = '', poster = REALITY_PENDING_POSTER): RealityShot => ({ id, post, brief, src, poster })
const rec = (name: string): [string, string] => [`blog/videos/reality/${name}.mp4`, `blog/images/reality/${name}-poster.jpg`]

export const REALITY_SHOTS = {
  'reality-video:colmap-drop': shot('reality-video:colmap-drop', REALITY_SLUGS.drone, 'Pexels silos orbit: drop the sparse/0 folder next to an IFC; camera frustums ring out and the sparse points appear. 10 s, 16:9.', ...rec('colmap-drop')),
  'reality-video:drone-reveal': shot('reality-video:drone-reveal', REALITY_SLUGS.drone, 'Cinematic "drone reveal" on the Pexels silos capture: one frustum, the ring of cameras, points, the IFC landing last. 16:9 cut of T-367 cinematic-droneReveal.', ...rec('drone-reveal')),
  'reality-video:splat-next-to-ifc': shot('reality-video:splat-next-to-ifc', REALITY_SLUGS.formats, 'Hospital splat (Pexels orbit, .sog) with its COLMAP project beside a sample IFC, bimOverlay orbit; composition only, not aligned. 10 s.', ...rec('splat-next-to-ifc')),
  'reality-video:icgc-laz-around-ifc': shot('reality-video:icgc-laz-around-ifc', REALITY_SLUGS.lidar, 'ICGC LiDAR tile (Barcelona, Glòries) dropped next to a georeferenced IFC; attribution "© Institut Cartogràfic i Geològic de Catalunya, CC BY 4.0" visible. 10 s.', ...rec('icgc-laz-around-ifc')),
} as const satisfies Record<string, RealityShot>

export type RealityShotId = keyof typeof REALITY_SHOTS
