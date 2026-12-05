// ─── Ski-resort twin articles: the video shot list ───────────────────────────
// Every video block in the six Grandvalira posts (blog-ski-twin-en.ts and its
// nine translations) reads its file from here, by shot id. The videos are
// recorded after the capture trip (design: docs-planning/40-ski-twin-grandvalira.md §5),
// so until then every `src` is empty: the post shows the pending poster, never
// a broken player.
//
// To publish a shot: export MP4 (≤ 20 MB, credits frame at the end), put it
// under public/blog/videos/ski/, set `src` (and a real `poster` frame) below.
// Nothing else changes — the posts and all their translations pick it up.
// When every shot of a post is filled and Joel has approved it, drop
// `unlisted` from that post in blog-ski-twin-en.ts.

export const SKI_PENDING_POSTER = 'blog/images/ski-video-pending.svg'

export type SkiShot = {
  /** TODO id — what the capture checklist and the editor call the shot. */
  id: string
  /** Which post it belongs to (English slug). */
  post: string
  /** What the shot must show, for whoever records it. */
  brief: string
  /** Public path of the MP4, relative to public/. Empty until recorded. */
  src: string
  /** Poster frame, relative to public/. The pending poster until recorded. */
  poster: string
}

const shot = (id: string, post: string, brief: string): SkiShot => ({ id, post, brief, src: '', poster: SKI_PENDING_POSTER })

const A1 = 'ski-day-to-3d-twin-360-camera'
const A2 = 'identify-mountain-peaks-from-photo'
const A3 = 'ski-pistes-lifts-3d-open-data'
const A4 = 'ski-resort-operations-snow-wind-sector'
const A5 = 'georeference-360-video-without-survey'
const A6 = 'digital-twins-ski-resorts-lift-engineering'

export const SKI_VIDEO_SHOTS = {
  'ski-video:raw-360-clip': shot('ski-video:raw-360-clip', A1, 'Raw Insta360 X4 equirectangular clip on a Grau Roig run, 8 s.'),
  'ski-video:frames-grid': shot('ski-video:frames-grid', A1, 'Grid of extracted frames: sharp ones kept, blurred ones greyed out.'),
  'ski-video:sfm-sparse-timelapse': shot('ski-video:sfm-sparse-timelapse', A1, 'Timelapse of the sparse point cloud growing as cameras register.'),
  'ski-video:grau-roig-flythrough': shot('ski-video:grau-roig-flythrough', A1, 'Splat placed on the terrain at Grau Roig, flythrough along the run.'),
  'ski-video:real-vs-splat': shot('ski-video:real-vs-splat', A1, 'Side by side: original footage and the same path through the splat.'),
  'ski-video:peak-photo-overlay': shot('ski-video:peak-photo-overlay', A2, 'iPhone photo from Pic Blanc / Coll Blanc; computed horizon line slides into place.'),
  'ski-video:peak-labels': shot('ski-video:peak-labels', A2, 'Peak names and heights appear on the matched photo.'),
  'ski-video:dem-horizon-360': shot('ski-video:dem-horizon-360', A2, 'The 360° DEM horizon around the photo position, unrolled.'),
  'ski-video:domain-orbit': shot('ski-video:domain-orbit', A3, 'Orbit of the whole domain: runs coloured by difficulty, lift lines.'),
  'ski-video:slope-classes': shot('ski-video:slope-classes', A3, 'Slope-angle classes 30/35/40/45° fading in over the terrain.'),
  'ski-video:pylon-line-vs-footage': shot('ski-video:pylon-line-vs-footage', A3, 'Zoom to a chairlift pylon line, cut to real footage of the same line.'),
  'ski-video:sector-weather-cards': shot('ski-video:sector-weather-cards', A4, 'Sector weather cards (snow, wind, freezing level) over the 3D domain.'),
  'ski-video:freezing-level-plane': shot('ski-video:freezing-level-plane', A4, 'Freezing-level plane moving through a recorded day.'),
  'ski-video:lift-status-colours': shot('ski-video:lift-status-colours', A4, 'Lifts coloured open/closed from a recorded demo snapshot, labelled as such.'),
  'ski-video:ndsi-snow-cover': shot('ski-video:ndsi-snow-cover', A4, 'Sentinel-2 snow-cover overlay draped on the terrain, two dates.'),
  'ski-video:gpx-track-map': shot('ski-video:gpx-track-map', A5, 'The GPS track of the day on the map, camera positions as dots.'),
  'ski-video:aligner-before-after': shot('ski-video:aligner-before-after', A5, 'Reconstruction before and after GPS alignment (local frame → map).'),
  'ski-video:icp-vertical-shift': shot('ski-video:icp-vertical-shift', A5, 'Ground points snapping to the DEM; vertical shift shown in metres.'),
  'ski-video:osmo-three-points': shot('ski-video:osmo-three-points', A5, 'Three control points clicked to place an Osmo Pocket 3 clip.'),
  'ski-video:twin-montage': shot('ski-video:twin-montage', A6, 'Montage of the other five posts, 30 s.'),
  'ski-video:lift-asbuilt-closeup': shot('ski-video:lift-asbuilt-closeup', A6, 'Close-up of a lift as captured: pylons and the top station.'),
} as const satisfies Record<string, SkiShot>

export type SkiShotId = keyof typeof SKI_VIDEO_SHOTS
