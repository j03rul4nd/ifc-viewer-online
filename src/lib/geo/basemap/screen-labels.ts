// ─── screen-labels ────────────────────────────────────────────────────────────
// Place names drawn the way Mapbox draws them: upright, at a constant size on
// screen, collision-resolved across the WHOLE view, fading in and out.
//
// Labels used to be painted into the ground textures. For a city, a
// neighbourhood or a POI that meant text lying flat in perspective, shrinking
// with distance and breathing ×0.7–×1.4 every time a tile swapped for its
// children — and two tiles could each place the same name. For a street it
// meant a name under the 3D roads, trees and buildings that stand on that
// ground: "siol" was all that was left of one in Helsinki. Street
// names are drawn here too, turned along their street.
//
// Why sprites in the 3D scene and not an HTML overlay: an overlay is invisible
// to every capture path (PNG, GIF, captureStream video). Sprites with
// sizeAttenuation:false are rendered by the same renderer, so the names are in
// the screenshot, the clip and the social export.
//
// Data flow: the vector painter hands this layer the label candidates of each
// region it paints (in normalized mercator coords); the layer keeps them
// per region and, each frame, uses only the regions the tile engine is
// currently DISPLAYING — so a name from a cached tile of another zoom never
// shows up.

import * as THREE from 'three'
import { QUIET_REDRAW_MS } from '../../perf/render-governor'
import { LENS_SHIFT } from '../../perf/still-image'
import { createSpotProbes } from './label-spots'
import type { LabelLayer, Props } from './map-styles'

/**
 * Label layers left out of the screen labels (T-364). Captures and the
 * presentation clip keep only place names: shop and POI names read as clutter
 * in a showcase image. Exposed on `globalThis.__screenLabelHide` in dev.
 */
export const SCREEN_LABEL_HIDE = new Set<string>()
if (import.meta.env?.DEV) (globalThis as Record<string, unknown>).__screenLabelHide = SCREEN_LABEL_HIDE

/**
 * Names of one spot (POIs, house numbers, streets) stay away while a building, a tree or
 * a ridge hides that spot, instead of floating over it (T-364). Place names
 * always show: they name an area, not a spot behind a tree.
 *
 * The question is asked once for the whole name (label-spots). No name is ever
 * depth-tested itself: it stands upright on the ground, so the ground in front
 * of it is nearer than the name and cut off its lower half.
 */
const SPOT_LAYERS = new Set(['poi', 'housenumber', 'road-name', 'waterway-name'])
/**
 * The spot is looked for this high above the ground, metres: over a quay, a
 * kerb or a hedge, under a roof or a tree.
 */
const SPOT_HEIGHT_M = 4
/** Where a name is looked for along its line: its middle, and for a street both ends of the text. */
const MIDDLE_SPOT: readonly number[] = [0]
const STREET_SPOTS: readonly number[] = [0, -1, 1]
const NO_COVERS: readonly ScreenBox[] = []
/** A still view is looked over again this often: models and the ground may change. */
const PLACE_AGAIN_MS = 250
/** How long a reading of the ground under a name holds: relief may arrive late. */
const GROUND_MS = 2000
/** An answer is asked for again when the view has changed since, or things may have loaded. */
const ASK_AGAIN_MOVED_MS = 400
const ASK_AGAIN_STILL_MS = 1500

export interface ScreenLabelCandidate {
  /** Stable identity across regions and zooms (same place = same key). */
  key: string
  text: string
  /** Normalized mercator, y north (the tiling's frame). */
  nx: number
  ny: number
  priority: number
  /** Authored CSS px (before any texel scale). */
  cssSize: number
  layer: LabelLayer
  props: Props
  /**
   * Street names: from the anchor to the end of the straight piece of street
   * they were placed on. The name lies along it on screen, and only where the
   * street is long enough to carry it.
   */
  along?: { nx: number; ny: number }
}

export interface ScreenLabelLayer {
  /**
   * Add at the SCENE ROOT, with `spots`, never under the basemap group: the sprite shader
   * multiplies by its parent's scale, and the basemap's is the Earth in metres.
   */
  readonly group: THREE.Group
  /** The dots that ask what is in view (label-spots). */
  readonly spots: THREE.Group
  /** A name was fading in or out in the last update. */
  readonly fading: boolean
  setRegion(regionKey: string, cands: ScreenLabelCandidate[]): void
  removeRegion(regionKey: string): void
  /**
   * Per frame. `visibleRegions` = keys the tile engine is displaying now;
   * `tileFrame` = the tiles' world matrix (normalized −0.5…0.5 → world).
   */
  update(
    camera: THREE.Camera, viewport: { width: number; height: number },
    visibleRegions: ReadonlySet<string>, dpr: number, tileFrame: THREE.Matrix4,
    /** World boxes no name may be drawn over: the models the map is there for. */
    keepOut?: readonly THREE.Box3[],
    /**
     * World Y of the GROUND under the camera when the map stands on relief
     * (WP2). Without it the height is measured from the tile plane's origin,
     * which on a hill left names showing near the ground.
     */
    groundY?: number | null,
    /** The renderer's cutting planes: a name whose spot is cut away goes with it. */
    clip?: readonly THREE.Plane[],
    /** World Y of the ground at a world X, Z; null where the map is flat. */
    groundAt?: ((x: number, z: number) => number | null) | null,
    /** What of the view is under panels and buttons, CSS px (screen-covers). */
    covers?: readonly ScreenBox[],
  ): void
  dispose(): void
  /** Dev diagnosis: what the layer holds right now. */
  debug(visibleRegions?: ReadonlySet<string>): {
    regions: number; candidates: number; entries: number; visibleMatched: number; sampleRegion?: string
    /** Keys placed in the last still frame, and the distance limit then (m). */
    placed: string[]; horizonM: number; beyondHorizon: number
    /** performance.now() of that placement. */
    placedAt: number
    /** Screen hulls of the keep-out boxes and the placed names' boxes, CSS px. */
    blocked: ScreenPoint[][]; placedBoxes: Array<{ key: string; box: ScreenBox; distM: number }>
  }
}

/** Names are drawn after the whole scene. */
const RENDER_ORDER = 1000
/** Most names on screen at once — a map, not a list. */
const MAX_VISIBLE = 90
/**
 * Most names per layer on one screen. The per-tile budgets kept a single tile
 * sparse, but a 3D view shows dozens of tiles at once — measured on Poblenou:
 * 32 names, mostly bus stops. A map names a few places well.
 */
const SCREEN_QUOTA: Readonly<Record<string, number>> = {
  place: 18, poi: 12, 'water-name': 6, housenumber: 24, 'road-name': 10, 'waterway-name': 3,
}
/** Priority added to a POI at the bottom of the screen (nearest the viewer). */
const NEAR_BONUS = 40
/** Fade speed (opacity per second): in gently, out of the way fast. */
const FADE_IN_PER_S = 5
const FADE_OUT_PER_S = 9
/**
 * Clear space around a name, CSS px. It was 4: two names 8 px apart read as
 * one line of text, and in a pitched view the far half of the screen filled
 * edge to edge.
 */
const PAD_PX = 9
/** The same words are not written twice closer than this on screen, CSS px. */
const SAME_TEXT_PX = 260
/**
 * A name further from the eye than this many times the camera–focus distance
 * is not placed. In a low pitched view the far half of the screen is the
 * horizon: "Rubí", "Terrassa", "Sabadell" floated over it, 15–20 km away,
 * pinned to points nobody was looking at. 3 keeps every name up to 2.7 km in
 * the bench's low view (docs/GIS_MAP_MODE.md, "Names, second pass").
 */
export const HORIZON_FACTOR = 3
let horizonFactor = HORIZON_FACTOR
/** Dev: try another factor live (the WP5 check measures several). */
export function setLabelHorizonFactor(n: number): void { horizonFactor = n > 0 ? n : HORIZON_FACTOR }
/**
 * Looking at (or above) the horizon there is no focus on the ground; the
 * focus is taken where a ray this many radians below the horizontal meets it
 * (≈ 19 × the camera's height), so the limit stays finite.
 */
const MIN_FOCUS_PITCH_RAD = (3 * Math.PI) / 180
/**
 * Priority a name that was on screen the frame before keeps over newcomers.
 * Without it every frame was placed from scratch and a name that slid 1 px
 * could lose its spot to a neighbour of about the same rank: blinking at
 * rest. 120 is above the step between two place ranks (town 700 → city 800
 * is 100) so a kept name holds against its peers, not against a whole class
 * above (a kept village, 600, still yields to a new city, 800).
 */
export const KEEP_BONUS = 120
let keepBonus = KEEP_BONUS
/** Dev: 0 turns the hysteresis off (the WP5 check compares both). */
export function setLabelKeepBonus(n: number): void { keepBonus = n >= 0 ? n : KEEP_BONUS }

// -- While the camera moves ---------------------------------------------------
// A name is pinned to a place and drawn at a fixed size, so in a moving view
// every one of them slides across the picture at its own speed, and the
// placement (who wins each collision) changes under them frame by frame:
// names blink in and out along the way. Nobody reads a map while flying over
// it. So while the camera moves the minor names leave, the places stay as a
// faint hint of where things are, nothing is re-placed, and the full set
// returns once the view has been still for a moment.

/** Faster than this the view counts as moving: share of the height above the map per second. */
const MOVE_PAN_PER_S = 0.12
/** Or this many radians per second of turning. A slow presentation orbit stays under both. */
const MOVE_TURN_PER_S = 0.1
/** The speed is an average over this long, ms. */
const SPEED_OVER_MS = 80
/** The view must hold still this long before names are placed again. */
const SETTLE_MS = 220
/**
 * After a stop, tiles that were still loading bring their names in late, and
 * a placement made the moment the view settled is redone a few hundred ms
 * later with new names in it. So the first still placement also waits until
 * no tile has brought names for this long…
 */
const TILES_QUIET_MS = 350
/** …but never longer than this after the view settled. */
const TILES_WAIT_MAX_MS = 1500
/**
 * How far a name keeps from the edge of the view and from what lies over it,
 * CSS px. One that comes closer leaves; the last pixels take it to nothing, so
 * not even a fast drag shows part of one.
 */
const CLEAR_PX = 8
/** A new name needs a little more, or it would arrive only to leave again. */
const CLEAR_NEW_PX = 14
/** What stays of a name while the camera moves, by layer; the rest go. */
const MOVING_OPACITY: Readonly<Record<string, number>> = { place: 0.32, 'water-name': 0.2 }

interface Entry {
  cand: ScreenLabelCandidate
  sprite: THREE.Sprite | null
  /** Its place in the scene. */
  world: THREE.Vector3
  /** When the ground under it was last read. */
  groundAt: number
  /** Label size in CSS px (texture aspect × font). */
  w: number
  h: number
  /** Where along its width the place is, CSS px. */
  anchorX: number
  /** Turn on screen, radians counterclockwise (street names). */
  angle: number
  /** How much of `along` the text covers to each side of the anchor (street names). */
  reach: number
  opacity: number
  target: number
  /** Whether its spot is in view; null until the first answer from this view. */
  inView: boolean | null
  /** Answers in a row against `inView`. */
  against: number
  /** Questions about its spot still open, and whether every answer so far was yes. */
  asking: number
  allSeen: boolean
  /** When it was last asked, and from which view. */
  askedAt: number
  askedView: number
}

/**
 * What to believe after one more answer about a spot. The first one counts at
 * once. After that it takes two in a row to change: seen past the edge of a roof
 * from a camera that turns, the answers alternate, and the name would blink.
 */
export function settleAnswer(inView: boolean | null, against: number, answer: boolean): { inView: boolean; against: number } {
  if (inView === null || inView === answer) return { inView: answer, against: 0 }
  return against >= 1 ? { inView: answer, against: 0 } : { inView, against: against + 1 }
}

/** The sprite material of a name: always whole, whatever stands in front of it. */
/** Size of the picture being drawn, device pixels; set by the label about to be drawn. */
const LABEL_VIEW = { value: new THREE.Vector2(1, 1) }
/** 1 while the view is still: only then do names stand on whole pixels, or they would creep as the camera moves. */
const LABEL_STILL = { value: 0 }
/** A name along its street is turned: its picture is painted this much finer, so that its letters stay firm. */
const TURNED_DETAIL = 2

/**
 * A level name lands on whole device pixels, one texel each: between two pixels every
 * letter was spread over both. The corner of the plate is what is rounded.
 */
const WHOLE_PIXELS = /* glsl */`
	gl_Position = projectionMatrix * mvPosition;
	if ( uLabelStill > 0.5 && abs( rotation ) < 1e-4 ) {
		vec4 corner = modelViewMatrix[ 3 ];
		corner.xy -= center * scale;
		corner = projectionMatrix * corner;
		vec2 at = ( corner.xy / corner.w * 0.5 + 0.5 ) * uLabelView, lens = uLensShift * 0.5 * uLabelView;
		gl_Position.xy += ( floor( at - lens + 0.5 ) - at ) * 2.0 / uLabelView * gl_Position.w;
	}
`

export function labelMaterial(map: THREE.Texture | null): THREE.SpriteMaterial {
  const mat = new THREE.SpriteMaterial({
    map, transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false, opacity: 0,
  })
  // Labels never go through tone mapping or fog: they are UI, and must read
  // the same in a night look as by day.
  mat.toneMapped = false
  mat.fog = false
  // Nor through a section plane, which would slice them pixel by pixel.
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>', '')
    Object.assign(shader.uniforms, { uLabelView: LABEL_VIEW, uLabelStill: LABEL_STILL, uLensShift: LENS_SHIFT })
    shader.vertexShader = shader.vertexShader
      .replace('uniform vec2 center;', 'uniform vec2 center;\nuniform vec2 uLabelView;\nuniform float uLabelStill;\nuniform vec2 uLensShift;')
      .replace('gl_Position = projectionMatrix * mvPosition;', WHOLE_PIXELS)
  }
  mat.customProgramCacheKey = () => 'screen-label'
  return mat
}

/**
 * The room the ink of a line needs around its starting point, CSS px. The
 * advance width and a share of the font size are right for plain Latin capitals;
 * an italic tail, stacked accents or Thai, Arabic and Devanagari marks go past
 * them, and the picture of the name cut them off. The height is kept even around
 * the middle, so the line stays centred.
 */
export function labelInk(
  m: Pick<TextMetrics, 'width'> & Partial<TextMetrics>, size: number,
): { left: number; right: number; height: number } {
  return {
    left: Math.max(0, m.actualBoundingBoxLeft ?? 0),
    right: Math.max(m.width, m.actualBoundingBoxRight ?? 0),
    height: Math.max(size * 1.35, 2 * Math.max(m.actualBoundingBoxAscent ?? 0, m.actualBoundingBoxDescent ?? 0) + 2),
  }
}

const DOT_R = 3.5
const DOT_GAP = 5

const textOf = (c: ScreenLabelCandidate): string => (c.layer.uppercase ? c.text.toLocaleUpperCase() : c.text)

function setFont(g: CanvasRenderingContext2D, c: ScreenLabelCandidate, family: string): void {
  const l = c.layer
  g.font = `${l.italic ? 'italic ' : ''}${l.weight} ${c.cssSize}px ${family}`
  g.textBaseline = 'middle'
  try { (g as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${l.letterSpacing ?? 0}px` } catch { /* older engines */ }
}

interface LabelSize { w: number; h: number; anchorX: number; inkLeft: number }

/** The size of a name on screen, before any picture of it exists. */
function measureLabel(g: CanvasRenderingContext2D, c: ScreenLabelCandidate, family: string): LabelSize {
  setFont(g, c, family)
  const ink = labelInk(g.measureText(textOf(c)), c.cssSize)
  const halo = c.layer.haloWidth
  const dot = !!c.layer.dot?.(c.props)
  const w = Math.ceil(ink.left + ink.right + halo * 2 + (dot ? DOT_R * 2 + DOT_GAP : 0) + 2)
  // A dot marks the place itself; a name without one is centred on it.
  return { w, h: Math.ceil(ink.height + halo * 2), anchorX: dot ? halo + 1 + DOT_R : w / 2, inkLeft: ink.left }
}

function drawLabelTexture(c: ScreenLabelCandidate, dpr: number, family: string): (LabelSize & { tex: THREE.CanvasTexture }) | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  const g = canvas.getContext('2d')
  if (!g) return null
  const l = c.layer, turned = !!c.along
  if (turned) dpr *= TURNED_DETAIL
  const text = textOf(c)
  const size = measureLabel(g, c, family)
  const { w: wCss, h: hCss } = size
  const dot = l.dot ? l.dot(c.props) : null
  const halo = l.haloWidth
  canvas.width = Math.max(1, Math.round(wCss * dpr))
  canvas.height = Math.max(1, Math.round(hCss * dpr))
  g.scale(dpr, dpr)
  setFont(g, c, family) // sizing the canvas forgot it
  g.lineJoin = 'round'
  let x = halo + 1
  if (dot) {
    g.beginPath(); g.arc(x + DOT_R, hCss / 2, DOT_R, 0, Math.PI * 2)
    g.fillStyle = dot; g.fill()
    g.lineWidth = 1; g.strokeStyle = l.halo; g.stroke()
    x += DOT_R * 2 + DOT_GAP
  }
  x += size.inkLeft
  g.textAlign = 'left'
  // An edge that fades out: firm against the letters, faint where it ends. One stroke
  // at full strength drew a sausage round every name.
  g.strokeStyle = l.halo
  g.globalAlpha = 0.42
  g.lineWidth = halo * 2
  g.strokeText(text, x, hCss / 2)
  g.globalAlpha = 1
  g.lineWidth = halo * 1.15
  g.strokeText(text, x, hCss / 2)
  g.fillStyle = typeof l.color === 'string' ? l.color : l.color(c.props)
  g.fillText(text, x, hCss / 2)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.minFilter = turned ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter
  tex.generateMipmaps = turned
  // As wide as its picture is, to the pixel, also at densities such as 1.25.
  return { ...size, w: canvas.width / dpr, h: canvas.height / dpr, tex }
}

export function createScreenLabelLayer(fontFamily = "Geist, 'Inter', system-ui, sans-serif"): ScreenLabelLayer {
  const group = new THREE.Group()
  group.name = 'screen-labels'
  // three.js orders whole groups before the objects in them: with 0 here, every
  // see-through road and deck in a group of order 4 or 5 was painted over names.
  group.renderOrder = RENDER_ORDER
  // A first answer is waited for by a name; asking again is not worth a frame.
  group.userData.redrawEveryMs = () => (fading || firstAsks > 0 ? 0 : QUIET_REDRAW_MS)
  const probes = createSpotProbes()
  probes.group.userData.redrawEveryMs = () => Infinity
  /** Names waiting for their first answer from this view. */
  let firstAsks = 0
  /** Counts the changes of view, however small. */
  let view = 0
  const spot = new THREE.Vector3()
  /** What the last placement was made for; the same again needs no new one. */
  let placedView = -1
  let placedRegionsAt = -Infinity
  let placedFor = { width: 0, height: 0, regions: 0, covers: [] as readonly ScreenBox[], dpr: 0 }
  let answered = false
  /** The tiles' matrix the names were placed with. */
  const frameSeen = new THREE.Matrix4()
  const regions = new Map<string, ScreenLabelCandidate[]>()
  const entries = new Map<string, Entry>()
  let lastT = performance.now()
  let builtDpr = 0
  const v = new THREE.Vector3()
  const eye = new THREE.Vector3()
  const lastEye = new THREE.Vector3()
  const dir = new THREE.Vector3()
  const lastDir = new THREE.Vector3()
  let lastZoom = 1
  /** The view the speed is measured from, and when it was. */
  const speedEye = new THREE.Vector3()
  const speedDir = new THREE.Vector3()
  let speedZoom = 1
  let speedAt = 0
  let seen = false
  let movedAt = -Infinity
  /** Last time a tile brought or took names. */
  let regionsAt = -Infinity
  /** Whether a placement was made since the view last settled. */
  let stillPlaced = true
  /** Keys placed the last time the view was still. */
  let placedKeys: string[] = []
  let lastHorizonM = Infinity
  let placedAt = 0
  let lastBeyond = 0
  let fading = false
  /** The answers of the last still view are dropped once per movement. */
  let spotsForgotten = false
  let lastBlocked: ScreenPoint[][] = []
  let lastPlacedBoxes: Array<{ key: string; box: ScreenBox; distM: number }> = []
  const distOf = new Map<string, number>()
  const corner = new THREE.Vector3()

  function ensureSprite(e: Entry, dpr: number): void {
    if (e.sprite) return
    const drawn = drawLabelTexture(e.cand, dpr, fontFamily)
    if (!drawn) return
    const s = new THREE.Sprite(labelMaterial(drawn.tex))
    s.renderOrder = RENDER_ORDER
    s.raycast = () => {}
    s.frustumCulled = false
    s.onBeforeRender = (r) => { r.getCurrentViewport(viewportNow); LABEL_VIEW.value.set(viewportNow.z, viewportNow.w) }
    e.sprite = s
    e.w = drawn.w
    e.h = drawn.h
    e.anchorX = drawn.anchorX
    s.material.rotation = e.angle
    s.center.set(drawn.anchorX / drawn.w, 0.5)
    group.add(s)
  }

  function dropSprite(e: Entry): void {
    if (!e.sprite) return
    group.remove(e.sprite)
    e.sprite.material.map?.dispose()
    e.sprite.material.dispose()
    e.sprite = null
  }

  const viewportNow = new THREE.Vector4()
  let ruler: CanvasRenderingContext2D | null = null
  /** Its size, measured once; false where there is nothing to measure with. */
  function ensureSize(e: Entry): boolean {
    if (e.w > 0) return true
    if (typeof document === 'undefined') return false
    ruler ??= document.createElement('canvas').getContext('2d')
    if (!ruler) return false
    const m = measureLabel(ruler, e.cand, fontFamily)
    e.w = m.w; e.h = m.h; e.anchorX = m.anchorX
    return true
  }

  /**
   * Turn a street name along its street as the view shows it. False when the
   * street, seen from here, is shorter than its name.
   */
  function layAlong(e: Entry, tileFrame: THREE.Matrix4, camera: THREE.Camera, viewport: { width: number; height: number }): boolean {
    const a = e.cand.along
    if (!a) return true
    const ends = [1, -1].map((side) => {
      corner.set(e.cand.nx - 0.5 + side * a.nx, e.cand.ny - 0.5 + side * a.ny, 0).applyMatrix4(tileFrame)
      corner.y = e.world.y
      corner.project(camera)
      return { x: (corner.x * viewport.width) / 2, y: (corner.y * viewport.height) / 2, ok: corner.z > -1 && corner.z < 1 }
    })
    if (!ends[0].ok || !ends[1].ok) return false
    const dx = ends[0].x - ends[1].x, dy = ends[0].y - ends[1].y
    const length = Math.hypot(dx, dy)
    if (length < e.w) return false
    e.reach = e.w / length
    e.angle = readableAngle(Math.atan2(dy, dx), e.angle)
    if (e.sprite) e.sprite.material.rotation = e.angle
    return true
  }

  function onAnswer(key: string, inView: boolean): void {
    const e = entries.get(key)
    if (!e || e.asking === 0) return
    e.allSeen &&= inView
    e.asking--
    if (e.asking > 0) return
    answered = true
    const next = settleAnswer(e.inView, e.against, e.allSeen)
    e.inView = next.inView
    e.against = next.against
  }

  /** Ask about the spots on screen that need it, the most important first. */
  function askSpots(
    items: readonly ScreenItem[], camera: THREE.Camera, now: number, tileFrame: THREE.Matrix4,
    groundAt: ((x: number, z: number) => number | null) | null | undefined,
  ): void {
    const due: Array<{ e: Entry; rank: number }> = []
    for (const it of items) {
      const e = entries.get(it.key)!
      if (!SPOT_LAYERS.has(e.cand.layer.id) || e.asking) continue
      const age = now - e.askedAt
      const wait = e.askedView !== view || e.against > 0 ? ASK_AGAIN_MOVED_MS : ASK_AGAIN_STILL_MS
      if (e.inView === null) due.push({ e, rank: it.priority + 1e4 })
      else if (age > wait) due.push({ e, rank: it.priority })
    }
    due.sort((a, b) => b.rank - a.rank)
    for (const { e } of due) {
      // A street name is as long as the piece of street it covers: with only its
      // middle in view it was written across the roofs on both sides.
      const { along } = e.cand
      const sides = along ? STREET_SPOTS : MIDDLE_SPOT
      if (probes.room < sides.length) break
      for (const side of sides) {
        spot.copy(e.world)
        if (along && side) {
          spot.set(e.cand.nx - 0.5 + side * e.reach * along.nx, e.cand.ny - 0.5 + side * e.reach * along.ny, 0).applyMatrix4(tileFrame)
          const y = groundAt?.(spot.x, spot.z)
          spot.y = y != null && Number.isFinite(y) ? y : e.world.y
        }
        spot.y += SPOT_HEIGHT_M
        probes.ask(e.cand.key, spot, camera)
      }
      e.asking = sides.length
      e.allSeen = true
      e.askedAt = now
      e.askedView = view
    }
  }

  return {
    group,
    spots: probes.group,
    get fading() { return fading },

    setRegion(key, cands) { regions.set(key, cands); if (cands.length) regionsAt = performance.now() },
    removeRegion(key) { if (regions.delete(key)) regionsAt = performance.now() },

    update(camera, viewport, visibleRegions, dpr, tileFrame, keepOut, groundY, clip, groundAt, covers = NO_COVERS) {
      const now = performance.now()
      const dt = Math.min(0.1, (now - lastT) / 1000)
      lastT = now

      // Is the camera moving? Speeds, not per-frame steps, so the answer does
      // not depend on the frame rate.
      camera.getWorldPosition(eye)
      camera.getWorldDirection(dir)
      const zoom = (camera as THREE.OrthographicCamera).zoom || 1
      v.set(0, 0, 0).applyMatrix4(tileFrame)
      const heightM = eye.y - (groundY != null && Number.isFinite(groundY) ? groundY : v.y)
      // Measured over SPEED_OVER_MS, not from frame to frame: frames come
      // unevenly, and one short frame after a long one read as a jump, which
      // took every name away for a moment in a slow, steady turn.
      const span = (now - speedAt) / 1000
      if (!seen) {
        speedEye.copy(eye); speedDir.copy(dir); speedZoom = zoom; speedAt = now
      } else if (span * 1000 >= SPEED_OVER_MS) {
        const pan = eye.distanceTo(speedEye) / Math.max(10, Math.abs(heightM)) / span
        const turn = dir.angleTo(speedDir) / span
        const zoomed = Math.abs(Math.log(zoom / speedZoom)) / span
        if (pan > MOVE_PAN_PER_S || turn > MOVE_TURN_PER_S || zoomed > MOVE_PAN_PER_S) movedAt = now
        speedEye.copy(eye); speedDir.copy(dir); speedZoom = zoom; speedAt = now
      }
      if (!eye.equals(lastEye) || !dir.equals(lastDir) || zoom !== lastZoom) view++
      seen = true
      lastEye.copy(eye); lastDir.copy(dir); lastZoom = zoom
      const viewMoving = now - movedAt < SETTLE_MS
      if (viewMoving) stillPlaced = false
      probes.collect(onAnswer)
      if (viewMoving && !spotsForgotten) {
        // What was in view from there says nothing about the view from here.
        probes.clear()
        for (const e of entries.values()) { e.inView = null; e.against = 0; e.asking = 0 }
        spotsForgotten = true
      }
      // Just stopped and tiles are still arriving: hold as if moving, once.
      const moving = viewMoving || (!stillPlaced
        && now - regionsAt < TILES_QUIET_MS && now - movedAt < SETTLE_MS + TILES_WAIT_MAX_MS)
      if (!moving) stillPlaced = true
      if (dpr !== builtDpr) {
        // Re-rasterise at the new DPR (a window moved to another monitor).
        for (const e of entries.values()) dropSprite(e)
        builtDpr = dpr
      }

      // Nothing to decide again: the same view of the same names, a moment ago.
      // Only the fades go on.
      const settled = !moving && placedView === view && placedRegionsAt === regionsAt && !answered && firstAsks === 0
        && now - placedAt < PLACE_AGAIN_MS && placedFor.width === viewport.width && placedFor.height === viewport.height
        && placedFor.regions === visibleRegions.size && placedFor.covers === covers && placedFor.dpr === dpr
      answered = false

      // 1. The candidates of what is on screen, deduplicated by place.
      const live = new Map<string, ScreenLabelCandidate>()
      LABEL_STILL.value = viewMoving ? 0 : 1
      if (!settled) for (const key of visibleRegions) {
        const list = regions.get(key)
        if (!list) continue
        for (const c of list) {
          const prev = live.get(c.key)
          if (!prev || c.priority > prev.priority) live.set(c.key, c)
        }
      }
      for (const [k, c] of live) {
        if (!entries.has(k)) entries.set(k, {
          cand: c, sprite: null, world: new THREE.Vector3(), groundAt: -Infinity, w: 0, h: 0, anchorX: 0, angle: 0, reach: 0, opacity: 0, target: 0,
          inView: null, against: 0, asking: 0, allSeen: true, askedAt: -Infinity, askedView: -1,
        })
      }

      // 2. Project, then greedy placement by priority over the whole screen.
      const cam = camera as THREE.PerspectiveCamera & THREE.OrthographicCamera
      // sizeAttenuation:false → perspective: scale in "view height" units,
      // px / viewport × 2·tan(fov/2). Orthographic: world units, px / viewport
      // × the visible height. Either gives exactly e.h CSS px on screen.
      const perPx = cam.isPerspectiveCamera
        ? (2 * Math.tan((cam.fov * Math.PI) / 360)) / viewport.height
        : ((cam.top - cam.bottom) / (cam.zoom || 1)) / viewport.height
      const onScreen: ScreenItem[] = []
      // At eye level the names stand in the street (see labelsWanted).
      const wanted = (e: Entry): boolean => labelsWanted(heightM, e.cand.layer.id, dir.y)
      // Names beyond the horizon limit are not candidates (labelHorizonM).
      const horizonM = labelHorizonM(heightM, dir.y, horizonFactor)
      let beyond = 0
      if (moving) {
        firstAsks = 0
        // Nothing is placed or rasterised: what was there dims or leaves.
        const kept = new Set(placedKeys)
        for (const e of entries.values()) {
          e.target = wanted(e) && kept.has(e.cand.key) && live.has(e.cand.key)
            ? MOVING_OPACITY[e.cand.layer.id] ?? 0 : 0
        }
      }
      const sameFrame = frameSeen.equals(tileFrame)
      for (const e of moving || settled ? [] : entries.values()) {
        e.target = 0
        if (!wanted(e) || !live.has(e.cand.key)) continue
        if (now - e.groundAt > GROUND_MS || !sameFrame) {
          e.groundAt = now
          // Normalized planar (centred) → world, through the tiles' own matrix.
          e.world.set(e.cand.nx - 0.5, e.cand.ny - 0.5, 0).applyMatrix4(tileFrame)
          // The tiles' plane is level with the site; the hill or the river bank
          // the name belongs to is not.
          const y = groundAt?.(e.world.x, e.world.z)
          if (y != null && Number.isFinite(y)) e.world.y = y
        }
        v.copy(e.world)
        const distM = v.distanceTo(eye)
        if (distM > horizonM) { beyond++; continue }
        distOf.set(e.cand.key, distM)
        if (clip?.some((p) => p.distanceToPoint(v) < 0)) continue
        v.project(camera)
        if (v.z > 1 || v.z < -1 || Math.abs(v.x) > 1.05 || Math.abs(v.y) > 1.05) continue
        if (SCREEN_LABEL_HIDE.has(e.cand.layer.id)) { if (e.sprite) e.sprite.visible = false; continue }
        // Only now, for a name that is actually on screen, measure it - unless its
        // spot is hidden or still to be asked about. How much of its street a name
        // covers is part of that question.
        if (!SPOT_LAYERS.has(e.cand.layer.id) || e.inView || e.cand.along) {
          if (!ensureSize(e)) continue
        }
        if (e.w > 0 && !layAlong(e, tileFrame, camera, viewport)) continue
        const sy = ((1 - v.y) / 2) * viewport.height
        // In a pitched view the bottom of the screen is near the viewer: among
        // POIs and house numbers, nearer wins (places keep their pure rank —
        // a city name matters at any distance).
        const near = e.cand.layer.id === 'poi' || e.cand.layer.id === 'housenumber'
          ? NEAR_BONUS * (sy / Math.max(1, viewport.height)) : 0
        onScreen.push({
          key: e.cand.key, layerId: e.cand.layer.id, text: e.cand.text, priority: e.cand.priority + near,
          ...boxAt(e, ((v.x + 1) / 2) * viewport.width, sy),
        })
      }
      const wasPlaced = new Set(placedKeys)
      const clear = (it: ScreenItem): boolean =>
        clearance(boxOf(it), viewport, covers) >= (wasPlaced.has(it.key) ? CLEAR_PX : CLEAR_NEW_PX)
      if (!moving && !settled) {
        placedView = view
        placedRegionsAt = regionsAt
        placedFor = { width: viewport.width, height: viewport.height, regions: visibleRegions.size, covers, dpr }
        frameSeen.copy(tileFrame)
        // The models are what the map is there for: no name over them.
        // Their outline, not their rectangle: a box seen at 45° is a
        // hexagon, and its rectangle blanked two big triangles of free map.
        const blocked: ScreenPoint[][] = []
        for (const box of keepOut ?? []) {
          const r = screenHullOf(box, camera, viewport, corner)
          if (r) blocked.push(r)
        }
        // Names already on screen keep their spot (KEEP_BONUS).
        spotsForgotten = false
        askSpots(onScreen, camera, now, tileFrame, groundAt)
        firstAsks = 0
        const inView = onScreen.filter((it) => {
          const e = entries.get(it.key)!
          if (SPOT_LAYERS.has(e.cand.layer.id)) {
            if (e.inView === null) firstAsks++
            if (!e.inView) return false
          }
          return clear(it)
        })
        placedKeys = placeScreenLabels(inView, MAX_VISIBLE, SCREEN_QUOTA, blocked, wasPlaced, keepBonus)
        placedAt = now
        lastHorizonM = horizonM
        lastBeyond = beyond
        lastBlocked = blocked
        const byKey = new Map(onScreen.map((it) => [it.key, it]))
        lastPlacedBoxes = placedKeys.map((key) => {
          const it = byKey.get(key)!
          return { key, box: boxOf(it), distM: distOf.get(key) ?? 0 }
        })
        distOf.clear()
        for (const key of placedKeys) {
          const e = entries.get(key)!
          // The picture of a name is drawn once it has a place.
          ensureSprite(e, dpr)
          if (!e.sprite) continue
          e.sprite.position.copy(e.world)
          e.target = 1
        }
      }

      // 3. Fade, and free what is fully gone and no longer a candidate.
      fading = false
      for (const [k, e] of entries) {
        if (e.sprite && e.opacity !== e.target) fading = true
        e.opacity = e.target > e.opacity
          ? Math.min(e.target, e.opacity + FADE_IN_PER_S * dt)
          : Math.max(e.target, e.opacity - FADE_OUT_PER_S * dt)
        if (e.sprite) {
          let opacity = e.opacity
          if (opacity > 0) {
            // The view moves under names nothing re-places: keep their size and
            // take them out before the edge or a panel cuts them.
            e.sprite.scale.set(e.w * perPx, e.h * perPx, 1)
            v.copy(e.sprite.position).project(camera)
            opacity *= Math.min(1, Math.max(0, clearance(
              boxOf(boxAt(e, ((v.x + 1) / 2) * viewport.width, ((1 - v.y) / 2) * viewport.height)), viewport, covers,
            ) / CLEAR_PX))
          }
          e.sprite.material.opacity = opacity
          e.sprite.visible = opacity > 0.01
        }
        if (!settled && e.opacity <= 0 && !live.has(k)) { dropSprite(e); entries.delete(k) }
      }
    },

    debug(visibleRegions) {
      let candidates = 0
      for (const l of regions.values()) candidates += l.length
      let visibleMatched = 0
      if (visibleRegions) for (const k of visibleRegions) if (regions.has(k)) visibleMatched++
      return {
        regions: regions.size, candidates, entries: entries.size, visibleMatched, sampleRegion: regions.keys().next().value,
        placed: [...placedKeys], placedAt, horizonM: lastHorizonM, beyondHorizon: lastBeyond,
        blocked: lastBlocked, placedBoxes: lastPlacedBoxes,
      }
    },

    dispose() {
      for (const e of entries.values()) dropSprite(e)
      probes.dispose()
      entries.clear()
      regions.clear()
    },
  }
}

/**
 * Below this height above the map plane, metres, no place names are shown.
 *
 * A name is a sprite at its place on the ground, drawn at a constant size on
 * screen. From above that is a map; at a walker's eye it is a sign floating in
 * the street — "Barcelona" and the corner shop hanging across the view of the
 * Sagrada Família, in every screenshot taken there.
 */
export const STREET_LEVEL_M = 40

/**
 * A street name lies along its street, so it stays while the view looks down on
 * it: from above a person's height, and at least this steeply (sine of 20°).
 */
const STREET_NAME_MIN_M = 6
const STREET_NAME_DOWN = Math.sin((20 * Math.PI) / 180)
const ALONG_LAYERS = new Set(['road-name', 'waterway-name'])

/**
 * Whether the names of a layer belong on screen with the camera this high,
 * metres. `dirY` is the view direction's vertical component (−1 straight down).
 */
export function labelsWanted(heightM: number, layerId = 'place', dirY = 0): boolean {
  if (!(heightM < STREET_LEVEL_M)) return true
  return ALONG_LAYERS.has(layerId) && heightM >= STREET_NAME_MIN_M && -dirY >= STREET_NAME_DOWN
}

/**
 * How far from the eye a name may be, metres: HORIZON_FACTOR × the distance
 * from the eye to where the middle of the view meets the map. `dirY` is the
 * view direction's vertical component (−1 straight down).
 */
export function labelHorizonM(heightM: number, dirY: number, factor = HORIZON_FACTOR): number {
  const h = Math.max(1, Math.abs(heightM))
  const down = Math.max(Math.sin(MIN_FOCUS_PITCH_RAD), -dirY)
  return factor * (h / down)
}

/** A rectangle on screen, CSS px: [left, top, right, bottom]. */
export type ScreenBox = [number, number, number, number]
/** A point on screen, CSS px. */
export type ScreenPoint = [number, number]

/**
 * The angle a line of text is written at so that it is never upside down. Near
 * the vertical it keeps the way it already reads (`was`) for a few degrees more,
 * or a name along a street seen end on would turn over and back.
 */
export function readableAngle(angle: number, was: number): number {
  const turn = (a: number) => a - Math.PI * Math.round(a / Math.PI) // to (-90, 90]
  const a = turn(angle)
  const other = a > 0 ? a - Math.PI : a + Math.PI
  return Math.abs(other) < Math.PI / 2 + 0.15 && Math.abs(other - was) < 0.3 ? other : a
}

/** The upright rectangle a name fills on screen with its place at (px, py). */
function boxAt(e: { w: number; h: number; anchorX: number; angle: number }, px: number, py: number): { sx: number; sy: number; w: number; h: number } {
  const cos = Math.abs(Math.cos(e.angle)), sin = Math.abs(Math.sin(e.angle))
  return { sx: px + e.w / 2 - e.anchorX, sy: py, w: e.w * cos + e.h * sin, h: e.w * sin + e.h * cos }
}

/** The rectangle of a name centred at (sx, sy). */
export function boxOf(it: { sx: number; sy: number; w: number; h: number }): ScreenBox {
  return [it.sx - it.w / 2, it.sy - it.h / 2, it.sx + it.w / 2, it.sy + it.h / 2]
}

/**
 * Free space around a rectangle, CSS px: to the nearest edge of the view or of
 * anything over it. Negative when part of it is outside or covered.
 */
export function clearance(
  box: ScreenBox, viewport: { width: number; height: number }, covers: readonly ScreenBox[] = [],
): number {
  let free = Math.min(box[0], box[1], viewport.width - box[2], viewport.height - box[3])
  for (const c of covers) {
    free = Math.min(free, Math.max(c[0] - box[2], box[0] - c[2], c[1] - box[3], box[1] - c[3]))
  }
  return free
}

/** Convex hull of screen points (monotone chain). */
export function convexHull(points: readonly ScreenPoint[]): ScreenPoint[] {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  if (p.length < 3) return p
  const cross = (o: ScreenPoint, a: ScreenPoint, b: ScreenPoint) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const lower: ScreenPoint[] = []
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop()
    lower.push(q)
  }
  const upper: ScreenPoint[] = []
  for (let i = p.length - 1; i >= 0; i--) {
    const q = p[i]
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop()
    upper.push(q)
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1))
}

/**
 * Whether a rectangle overlaps a convex polygon (separating axes: the two of
 * the rectangle and one normal per polygon edge). Touching is not overlap.
 */
export function boxHitsHull(box: ScreenBox, hull: readonly ScreenPoint[]): boolean {
  if (hull.length === 0) return false
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const [x, y] of hull) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
  if (!(box[0] < x1 && box[2] > x0 && box[1] < y1 && box[3] > y0)) return false
  if (hull.length < 3) return true
  const corners: ScreenPoint[] = [[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]]
  for (let i = 0; i < hull.length; i++) {
    const a = hull[i], b = hull[(i + 1) % hull.length]
    const nx = b[1] - a[1], ny = a[0] - b[0]
    let hMin = Infinity, hMax = -Infinity, rMin = Infinity, rMax = -Infinity
    for (const [x, y] of hull) { const d = x * nx + y * ny; if (d < hMin) hMin = d; if (d > hMax) hMax = d }
    for (const [x, y] of corners) { const d = x * nx + y * ny; if (d < rMin) rMin = d; if (d > rMax) rMax = d }
    if (rMax <= hMin || rMin >= hMax) return false
  }
  return true
}

/**
 * The outline a world box covers on screen (convex hull of its 8 corners),
 * or null under the same conditions as screenBoxOf.
 */
export function screenHullOf(
  box: THREE.Box3, camera: THREE.Camera, viewport: { width: number; height: number },
  scratch = new THREE.Vector3(),
): ScreenPoint[] | null {
  if (box.isEmpty()) return null
  const pts: ScreenPoint[] = []
  for (let i = 0; i < 8; i++) {
    scratch.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z)
    scratch.project(camera)
    if (!(scratch.z > -1 && scratch.z < 1)) return null
    pts.push([((scratch.x + 1) / 2) * viewport.width, ((1 - scratch.y) / 2) * viewport.height])
  }
  const hull = convexHull(pts)
  if (hull.every(([x]) => x < 0) || hull.every(([x]) => x > viewport.width)
    || hull.every(([, y]) => y < 0) || hull.every(([, y]) => y > viewport.height)) return null
  return hull
}

/**
 * The rectangle a world box covers on screen, or null when it is off screen or
 * the camera is inside or beside it (a corner behind the eye has no place on
 * screen, and a view from within a model has no map names to keep off it).
 */
export function screenBoxOf(
  box: THREE.Box3, camera: THREE.Camera, viewport: { width: number; height: number },
  scratch = new THREE.Vector3(),
): ScreenBox | null {
  if (box.isEmpty()) return null
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (let i = 0; i < 8; i++) {
    scratch.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z)
    scratch.project(camera)
    if (!(scratch.z > -1 && scratch.z < 1)) return null
    const sx = ((scratch.x + 1) / 2) * viewport.width
    const sy = ((1 - scratch.y) / 2) * viewport.height
    if (sx < x0) x0 = sx
    if (sx > x1) x1 = sx
    if (sy < y0) y0 = sy
    if (sy > y1) y1 = sy
  }
  if (x1 < 0 || y1 < 0 || x0 > viewport.width || y0 > viewport.height) return null
  return [x0, y0, x1, y1]
}

export interface ScreenItem {
  key: string
  /** The words, when known: the same words are not placed twice close by. */
  text?: string
  /** Style layer — quotas are per layer (POIs must not crowd out places). */
  layerId?: string
  priority: number
  /** Screen centre and size, CSS px. */
  sx: number; sy: number; w: number; h: number
}

/**
 * Greedy placement over the WHOLE screen: highest priority first, a label is
 * kept when its padded box hits no kept box; at most `max` are kept. Names in
 * `previous` (placed the frame before) rank KEEP_BONUS higher, so a still view
 * does not reshuffle. Pure, so the rule is tested without a renderer.
 */
export function placeScreenLabels(
  items: readonly ScreenItem[], max: number, quota: Readonly<Record<string, number>> = {},
  blocked: ReadonlyArray<ScreenBox | readonly ScreenPoint[]> = [],
  previous?: ReadonlySet<string>, bonus = KEEP_BONUS,
): string[] {
  const rank = (it: ScreenItem) => it.priority + (previous?.has(it.key) ? bonus : 0)
  const ordered = [...items].sort((a, b) => rank(b) - rank(a))
  // Blocked shapes count as already placed: nothing may touch them.
  const hulls: Array<readonly ScreenPoint[]> = []
  const placed: ScreenBox[] = []
  for (const b of blocked) {
    if (typeof b[0] === 'number') placed.push(b as ScreenBox)
    else hulls.push(b as readonly ScreenPoint[])
  }
  const texts: Array<{ text: string; sx: number; sy: number }> = []
  const keys: string[] = []
  const used = new Map<string, number>()
  for (const it of ordered) {
    if (keys.length >= max) break
    const q = it.layerId ? quota[it.layerId] : undefined
    const n = it.layerId ? used.get(it.layerId) ?? 0 : 0
    if (q !== undefined && n >= q) continue
    const box: [number, number, number, number] = [
      it.sx - it.w / 2 - PAD_PX, it.sy - it.h / 2 - PAD_PX, it.sx + it.w / 2 + PAD_PX, it.sy + it.h / 2 + PAD_PX,
    ]
    if (placed.some((p) => box[0] < p[2] && box[2] > p[0] && box[1] < p[3] && box[3] > p[1])) continue
    if (hulls.some((h) => boxHitsHull(box, h))) continue
    const text = it.text
    if (text && texts.some((t) => t.text === text && Math.hypot(t.sx - it.sx, t.sy - it.sy) < SAME_TEXT_PX)) continue
    if (text) texts.push({ text, sx: it.sx, sy: it.sy })
    placed.push(box)
    keys.push(it.key)
    if (it.layerId) used.set(it.layerId, n + 1)
  }
  return keys
}

/** Identity of a place across tiles: same name, class, rounded position. */
export function labelKey(layerId: string, text: string, nx: number, ny: number): string {
  // ~1 km grid at the equator: the same town reported by two zoom levels'
  // tiles lands in the same cell; two different towns of one name do not.
  return `${layerId}|${text}|${Math.round(nx * 40000)}|${Math.round(ny * 40000)}`
}
