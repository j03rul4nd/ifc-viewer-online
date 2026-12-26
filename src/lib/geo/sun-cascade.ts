// ─── sun cascade ──────────────────────────────────────────────────────────────
// The sun's shadows in map mode: two maps instead of one.
//
// One 2048 map over a whole district is about a metre a texel. A tree became
// three texels of nothing, a lamp less than one, and the edge of a building a
// gradient several metres wide: the look of an old console. Here the first map
// covers what the camera is looking at (6 to 50 cm a texel) and the second four
// times that. Each is drawn again only when the ground it covers, the sun or the
// casters change — the single map was drawn on every frame — so the pair costs
// less than what it replaces.
//
// How it reaches the materials without touching any of them: the second map
// belongs to a second DirectionalLight of zero intensity, so three.js binds it
// like any shadow map, and the directional loop of the lighting chunk is taught
// to blend the two. Only the key light then lights anything.
//
// Everything above "The driver" is pure and tested.

import * as THREE from 'three'

type V3 = { x: number; y: number; z: number }

/** Smallest half-width of the near map, scene units: a street and its crossing. */
export const NEAR_MIN_HALF = 64
const NEAR_BASE = 50
const NEAR_PER_HEIGHT = 1.05
/** The far map is this many times wider than the near one. */
export const FAR_RATIO = 4
/** How high above its ground the near map must catch shade: walls, crowns, decks. */
const NEAR_RISE = 45
/** A box moves in steps of this many texels: a whole number, so no edge crawls. */
export const SNAP_TEXELS = 256
/** Longest wait between two drawings of the same map while things change. */
export const REDRAW_GAP_MS = 125
/** How often the casters are looked at for a change nobody announces. */
export const CONTENT_CHECK_MS = 300

export interface CascadeView {
  eye: V3
  /** Unit vector the camera looks along. */
  dir: V3
  /** Ground under the camera. */
  groundY: number
}

/** What casts, as a sphere and a height range. */
export interface CasterBounds { center: V3; radius: number; minY: number; maxY: number }

export interface Basis { x: V3; y: V3; z: V3 }

const dot = (a: V3, b: V3): number => a.x * b.x + a.y * b.y + a.z * b.z

/** The shadow camera's axes for a sun direction, exactly as Matrix4.lookAt builds them. */
export function sunBasis(toSun: V3): Basis {
  const l = Math.hypot(toSun.x, toSun.y, toSun.z) || 1
  const z = { x: toSun.x / l, y: toSun.y / l, z: toSun.z / l }
  // up × z, with up = +Y. Straight overhead has no horizontal axis: take +X.
  let x = { x: z.z, y: 0, z: -z.x }
  const m = Math.hypot(x.x, x.z)
  x = m < 1e-6 ? { x: 1, y: 0, z: 0 } : { x: x.x / m, y: 0, z: x.z / m }
  const y = { x: z.y * x.z - z.z * x.y, y: z.z * x.x - z.x * x.z, z: z.x * x.y - z.y * x.x }
  return { x, y, z }
}

/**
 * Half-width for the near map, in steps of √2 so a slow zoom does not change the
 * size of the texels all the time. `current` is kept while it still fits.
 */
export function nearHalf(heightAboveGround: number, current: number | null, most = Infinity): number {
  const want = Math.max(NEAR_MIN_HALF, NEAR_BASE + NEAR_PER_HEIGHT * Math.max(0, heightAboveGround))
  const cap = Math.max(NEAR_MIN_HALF, most)
  if (current !== null && want <= current && want > current * 0.6 && current <= cap) return current
  const step = Math.ceil(2 * Math.log2(want / NEAR_MIN_HALF) - 1e-6)
  return Math.min(cap, NEAR_MIN_HALF * 2 ** (step / 2))
}

/**
 * The point of the ground a map of this half-width is centred on: where the view
 * meets the ground, never so far that what is at the camera's feet falls outside,
 * and never so near that half of the map is spent behind the camera.
 */
export function focusOf(view: CascadeView, half: number): { x: number; z: number } {
  const flat = Math.hypot(view.dir.x, view.dir.z)
  if (flat < 1e-4) return { x: view.eye.x, z: view.eye.z }
  const height = Math.max(0, view.eye.y - view.groundY)
  const hit = view.dir.y < -1e-3 ? (height * flat) / -view.dir.y : Infinity
  // From straight above the hit is right below; from the ground it is the horizon.
  const ahead = Math.min(hit, Math.max(half * 0.78, height * 1.1))
  return { x: view.eye.x + (view.dir.x / flat) * ahead, z: view.eye.z + (view.dir.z / flat) * ahead }
}

export interface CascadeBox {
  /** Centre in the plane of the shadow camera (from the world origin). */
  cx: number; cy: number
  halfX: number; halfY: number
  /** Depth range along the sun: distances from the world origin towards the sun. */
  top: number; bottom: number
  texel: number
  key: string
}

/**
 * The box of one map. It is not square: a low sun sees the ground foreshortened,
 * and a square box would spend two thirds of its texels on empty air.
 */
export function cascadeBox(
  view: CascadeView, half: number, basis: Basis, bounds: CasterBounds, mapSize: number, wide: boolean,
): CascadeBox {
  const f = focusOf(view, half)
  const lowY = wide ? Math.min(bounds.minY, view.groundY) : view.groundY - NEAR_RISE * 0.35
  const highY = wide ? Math.max(bounds.maxY, view.groundY) : view.groundY + NEAR_RISE
  const c = { x: f.x, y: (lowY + highY) / 2, z: f.z }
  const flatZ = Math.hypot(basis.z.x, basis.z.z)
  const halfX = half
  const halfY = Math.min(half, half * Math.abs(basis.z.y) + ((highY - lowY) / 2) * flatZ)
  const tx = (halfX * 2) / mapSize, ty = (halfY * 2) / mapSize
  const sx = tx * SNAP_TEXELS, sy = ty * SNAP_TEXELS
  const ix = Math.round(dot(c, basis.x) / sx), iy = Math.round(dot(c, basis.y) / sy)
  const along = dot(bounds.center, basis.z)
  // The view may stand outside the district; its own ground still takes shade.
  const here = dot(c, basis.z)
  const top = Math.max(along + bounds.radius, here + half) + 5
  const bottom = Math.min(along - bounds.radius, here - half * 1.5) - 5
  return {
    cx: ix * sx, cy: iy * sy, halfX, halfY, top, bottom, texel: Math.max(tx, ty),
    key: `${half.toFixed(1)}:${halfY.toFixed(1)}:${ix}:${iy}`,
  }
}

/** When one map must be drawn again: something changed, and not too soon after the last. */
export class RedrawClock {
  private drawnKey = ''
  private at = -Infinity
  constructor(private readonly gapMs = REDRAW_GAP_MS) {}
  waiting(key: string): boolean { return key !== this.drawnKey }
  due(now: number, key: string): boolean { return key !== this.drawnKey && now - this.at >= this.gapMs }
  drawn(now: number, key: string): void { this.drawnKey = key; this.at = now }
  forget(): void { this.drawnKey = ''; this.at = -Infinity }
}

const f32 = new Float32Array(1)
const i32 = new Int32Array(f32.buffer)

/**
 * A number that changes when what casts changes: a layer arriving, an element
 * hidden, a model moved, detail streamed in. Cheap enough for a few times a
 * second (an object costs a dozen integer operations).
 */
export function casterSignature(root: THREE.Object3D): number {
  let h = 17
  const add = (n: number): void => { h = (Math.imul(h, 31) + (n | 0)) | 0 }
  const addFloat = (n: number): void => { f32[0] = n; add(i32[0]) }
  root.traverseVisible((o) => {
    const mesh = o as THREE.InstancedMesh
    // Squares of trees and lamps speak through what holds them (city-levels): one that
    // hides under a pixel, or takes a plainer shape, had both maps drawn again mid-move.
    if (o.userData.squares) { add(o.id); add(o.children.length); const e = o.matrixWorld.elements; addFloat(e[0]); addFloat(e[12]); addFloat(e[13]); addFloat(e[14]) }
    if (!mesh.isMesh || !mesh.castShadow || o.userData.citySquare) return
    add(mesh.id)
    const e = mesh.matrixWorld.elements
    addFloat(e[0]); addFloat(e[8]); addFloat(e[12]); addFloat(e[13]); addFloat(e[14])
    const g = mesh.geometry
    add(g.id); add(g.drawRange.start); add(g.drawRange.count === Infinity ? -1 : g.drawRange.count); add(g.groups.length)
    add((g.index as THREE.BufferAttribute | null)?.version ?? 0)
    add((g.attributes.position as THREE.BufferAttribute | undefined)?.version ?? 0)
    if (mesh.isInstancedMesh) { add(mesh.count); add(mesh.instanceMatrix.version) }
  })
  return h
}

// ── The shader ────────────────────────────────────────────────────────────────

/**
 * What the ground reads while there is no shadow map: before the first one is drawn,
 * and all the time where there are no shadows. three.js binds a colour texture for
 * null, and the card then refuses to draw the ground at all.
 */
export const NO_MAP = new THREE.DepthTexture(1, 1)
NO_MAP.compareFunction = THREE.LessEqualCompare
NO_MAP.needsUpdate = true

/**
 * The same two maps for the ground that is not lit by three.js: the map itself, on
 * the relief and beyond it. Without this, a shadow stopped dead where the paving
 * ended. `uSunShade` is what is left of the light in the shade; white = off.
 */
export const SUN_SHADE = {
  uSunShade: { value: new THREE.Color(1, 1, 1) },
  uSunNear: { value: NO_MAP as THREE.Texture },
  uSunFar: { value: NO_MAP as THREE.Texture },
  uSunNearM: { value: new THREE.Matrix4() },
  uSunFarM: { value: new THREE.Matrix4() },
}

/** `shadow.radius` of the second light. No real light has a negative one: it marks the pair. */
export const CASCADE_MARK = -1

const TENT = /* glsl */ `
	// A tent filter in four hardware taps. The stock kernel turns with the pixel,
	// which over a street reads as sand along every edge.
	float sunTent( sampler2DShadow map, vec2 size, vec3 c ) {
		vec2 uv = c.xy * size + 0.5;
		vec2 base = floor( uv );
		vec2 st = uv - base;
		base -= 0.5;
		vec2 w0 = 3.0 - 2.0 * st, w1 = 1.0 + 2.0 * st;
		vec2 u0 = ( 2.0 - st ) / w0 - 1.0, u1 = st / w1 + 1.0;
		return ( w0.x * w0.y * texture( map, vec3( ( base + u0 ) / size, c.z ) )
			+ w1.x * w0.y * texture( map, vec3( ( base + vec2( u1.x, u0.y ) ) / size, c.z ) )
			+ w0.x * w1.y * texture( map, vec3( ( base + vec2( u0.x, u1.y ) ) / size, c.z ) )
			+ w1.x * w1.y * texture( map, vec3( ( base + u1 ) / size, c.z ) ) ) / 16.0;
	}
`

const PARS = /* glsl */ `
#if defined( USE_SHADOWMAP ) && defined( SHADOWMAP_TYPE_PCF ) && NUM_DIR_LIGHT_SHADOWS > 1
${TENT}
	float sunCascade() {
		vec3 a = vDirectionalShadowCoord[ 0 ].xyz;
		vec3 b = vDirectionalShadowCoord[ 1 ].xyz;
		vec2 ea = abs( a.xy * 2.0 - 1.0 ), eb = abs( b.xy * 2.0 - 1.0 );
		// Handed over inside the last tenth of the near map, so no line shows.
		float k = smoothstep( 0.88, 0.985, max( ea.x, ea.y ) );
		float s = 1.0;
		if ( k > 0.0 ) {
			float gone = smoothstep( 0.8, 0.99, max( eb.x, eb.y ) );
			if ( gone < 1.0 ) s = mix( sunTent( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, vec3( b.xy, min( b.z + directionalLightShadows[ 1 ].shadowBias, 1.0 ) ) ), 1.0, gone );
		}
		if ( k < 1.0 ) s = mix( sunTent( directionalShadowMap[ 0 ], directionalLightShadows[ 0 ].shadowMapSize, vec3( a.xy, min( a.z + directionalLightShadows[ 0 ].shadowBias, 1.0 ) ) ), s, k );
		return mix( 1.0, s, directionalLightShadows[ 0 ].shadowIntensity );
	}
#endif
`

/** For a material that knows its world position. Names of its own: a chunk may bring the others. */
export const SUN_SHADE_PARS = /* glsl */ `
uniform vec3 uSunShade;
uniform sampler2DShadow uSunNear;
uniform sampler2DShadow uSunFar;
uniform mat4 uSunNearM;
uniform mat4 uSunFarM;
${TENT.replace(/sunTent/g, 'mapTent')}
vec3 sunShade( vec3 where ) {
	if ( uSunShade.g > 0.995 ) return vec3( 1.0 );
	vec3 a = ( uSunNearM * vec4( where, 1.0 ) ).xyz, b = ( uSunFarM * vec4( where, 1.0 ) ).xyz;
	vec2 ea = abs( a.xy * 2.0 - 1.0 ), eb = abs( b.xy * 2.0 - 1.0 );
	float k = smoothstep( 0.88, 0.985, max( ea.x, ea.y ) );
	float gone = smoothstep( 0.8, 0.99, max( eb.x, eb.y ) );
	float s = 1.0;
	if ( k > 0.0 && gone < 1.0 ) s = mix( mapTent( uSunFar, vec2( textureSize( uSunFar, 0 ) ), vec3( b.xy, min( b.z, 1.0 ) ) ), 1.0, gone );
	if ( k < 1.0 ) s = mix( mapTent( uSunNear, vec2( textureSize( uSunNear, 0 ) ), vec3( a.xy, min( a.z, 1.0 ) ) ), s, k );
	return mix( uSunShade, vec3( 1.0 ), s );
}
`

const STOCK_SHADOW = 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ], directionalLightShadow.shadowMapSize, directionalLightShadow.shadowIntensity, directionalLightShadow.shadowBias, directionalLightShadow.shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;'
const DIR_LOOP = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'
const DIRECT = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );'

/** The lighting chunk with the pair in it, or null when three.js changed under us. */
export function patchLightChunk(chunk: string): string | null {
  const at = chunk.indexOf(DIR_LOOP)
  if (at < 0) return null
  const head = chunk.slice(0, at)
  let tail = chunk.slice(at)
  if (!tail.includes(STOCK_SHADOW) || !tail.includes(DIRECT)) return null
  const pair = 'defined( USE_SHADOWMAP ) && defined( SHADOWMAP_TYPE_PCF ) && NUM_DIR_LIGHT_SHADOWS > 1'
  tail = tail.replace(STOCK_SHADOW, `#if ${pair} && UNROLLED_LOOP_INDEX == 0
			if ( directionalLightShadows[ 1 ].shadowRadius < 0.0 ) directLight.color *= receiveShadow ? sunCascade() : 1.0;
			else
		#endif
		#if ${pair} && UNROLLED_LOOP_INDEX == 1
			if ( directionalLightShadow.shadowRadius >= 0.0 )
		#endif
		${STOCK_SHADOW}`)
  // The second light of the pair lights nothing: not even the arithmetic.
  tail = tail.replace(DIRECT, `#if ${pair} && UNROLLED_LOOP_INDEX == 1
			if ( directionalLightShadows[ 1 ].shadowRadius >= 0.0 )
		#endif
		${DIRECT}`)
  return head + tail
}

const WHITE = new THREE.Color(1, 1, 1)

let installed: boolean | null = null
/** Teach three.js the pair. Materials outside map mode compile to what they were. */
export function installCascadeShader(): boolean {
  if (installed !== null) return installed
  const next = patchLightChunk(THREE.ShaderChunk.lights_fragment_begin)
  if (!next) return (installed = false)
  THREE.ShaderChunk.lights_fragment_begin = next
  THREE.ShaderChunk.shadowmap_pars_fragment += PARS
  return (installed = true)
}

// ── The driver ────────────────────────────────────────────────────────────────

export class SunCascade {
  /** Carries the second map; its intensity is zero for ever. */
  readonly far = new THREE.DirectionalLight(0xffffff, 0)
  private readonly nearClock = new RedrawClock()
  private readonly farClock = new RedrawClock(REDRAW_GAP_MS * 2)
  private half: number | null = null
  private signature = 0
  private checkedAt = -Infinity
  private bounds: CasterBounds | null = null
  private wasYielding = false
  private readonly before: { bias: number; near: number; normalBias: number; radius: number }
  private readonly lost = (): void => { this.forget() }
  /** A map is out of date and waits its turn: the scene must be drawn again. */
  pending = false
  /** Drawings so far, for the measurements. */
  readonly draws = { near: 0, far: 0 }

  constructor(
    private readonly scene: THREE.Scene, private readonly key: THREE.DirectionalLight,
    private readonly canvas: HTMLCanvasElement | null = null,
    /** A phone or a machine short of memory: the far map at half the size, a quarter of the memory. */
    small = false,
  ) {
    this.before = { bias: key.shadow.bias, near: key.shadow.camera.near, normalBias: key.shadow.normalBias, radius: key.shadow.radius }
    this.far.name = 'sun-cascade-far'
    this.far.userData.draws = this.draws
    this.far.castShadow = true
    this.far.shadow.mapSize.copy(key.shadow.mapSize).multiplyScalar(small ? 0.5 : 1)
    this.far.shadow.radius = CASCADE_MARK
    this.far.shadow.autoUpdate = false
    this.far.shadow.needsUpdate = true
    scene.add(this.far)
    // The very matrices three.js writes when it draws each map: always a pair.
    SUN_SHADE.uSunNearM.value = key.shadow.matrix
    SUN_SHADE.uSunFarM.value = this.far.shadow.matrix
    canvas?.addEventListener('webglcontextrestored', this.lost)
  }

  /** What is left of the light on shaded ground (map-look `groundShade`). */
  readonly shade = new THREE.Color(1, 1, 1)

  setBounds(b: CasterBounds): void { this.bounds = b; this.forget() }

  forget(): void { this.nearClock.forget(); this.farClock.forget(); this.checkedAt = -Infinity }

  /** Once a frame. `yieldKey`: Sun Study frames the near map round the model itself. */
  update(now: number, view: CascadeView, yieldKey: boolean): void {
    const { key, far, bounds } = this
    // three.js only makes a map when it draws one, and without both the card
    // refuses everything they fall on: a map that is missing is drawn at once,
    // empty as it may be.
    for (const s of [key.shadow, far.shadow]) if (s.map === null && !s.autoUpdate) s.needsUpdate = true
    if (!bounds) return
    if (yieldKey !== this.wasYielding) { this.wasYielding = yieldKey; this.forget() }
    key.shadow.autoUpdate = yieldKey
    if (now - this.checkedAt >= CONTENT_CHECK_MS) { this.signature = casterSignature(this.scene); this.checkedAt = now }

    const p = key.position, t = key.target.position
    const sun = { x: p.x - t.x, y: p.y - t.y, z: p.z - t.z }
    const basis = sunBasis(sun)
    const mapSize = key.shadow.mapSize.width
    const most = Math.max(NEAR_MIN_HALF, bounds.radius * 1.05)
    this.half = nearHalf(view.eye.y - view.groundY, this.half, most)
    const tail = `|${basis.z.x.toFixed(4)},${basis.z.y.toFixed(4)},${basis.z.z.toFixed(4)}|${this.signature}`

    let drewNear = false
    let waiting = false
    if (!yieldKey) {
      const box = cascadeBox(view, this.half, basis, bounds, mapSize, false)
      const id = box.key + tail
      if (key.shadow.map === null) this.nearClock.forget()
      if (this.nearClock.due(now, id)) {
        this.apply(key, box, basis)
        this.nearClock.drawn(now, id)
        this.draws.near++
        drewNear = true
      } else waiting = this.nearClock.waiting(id)
    }
    const wide = cascadeBox(view, Math.min(this.half * FAR_RATIO, most), basis, bounds, far.shadow.mapSize.width, true)
    const wideId = wide.key + tail
    if (far.shadow.map === null) this.farClock.forget()
    // One map a frame, but the first time both.
    if (this.farClock.due(now, wideId) && (!drewNear || far.shadow.map === null)) {
      far.position.set(basis.z.x * 100, basis.z.y * 100, basis.z.z * 100)
      far.updateMatrixWorld()
      this.apply(far, wide, basis)
      this.farClock.drawn(now, wideId)
      this.draws.far++
    } else waiting ||= this.farClock.waiting(wideId)
    this.feedGround()
    this.pending = waiting || drewNear || far.shadow.needsUpdate
  }

  /** The unlit ground reads the maps three.js drew last; their matrices go with them. */
  private feedGround(): void {
    const near = this.key.shadow, far = this.far.shadow
    const ready = !!near.map?.depthTexture && !!far.map?.depthTexture
    SUN_SHADE.uSunNear.value = near.map?.depthTexture ?? NO_MAP
    SUN_SHADE.uSunFar.value = far.map?.depthTexture ?? NO_MAP
    SUN_SHADE.uSunShade.value.copy(ready ? this.shade : WHITE)
  }

  private apply(light: THREE.DirectionalLight, box: CascadeBox, basis: Basis): void {
    const cam = light.shadow.camera
    const ox = dot(light.position, basis.x), oy = dot(light.position, basis.y), oz = dot(light.position, basis.z)
    cam.left = box.cx - box.halfX - ox
    cam.right = box.cx + box.halfX - ox
    cam.bottom = box.cy - box.halfY - oy
    cam.top = box.cy + box.halfY - oy
    cam.near = oz - box.top
    cam.far = oz - box.bottom
    cam.updateProjectionMatrix()
    // Stated in metres and not in shares of the depth range: at the old −0.0008
    // of two kilometres, every shadow started a metre and a half from its foot.
    light.shadow.bias = (-1.2 * box.texel) / (box.top - box.bottom)
    light.shadow.normalBias = box.texel * 1.1
    light.shadow.needsUpdate = true
  }

  dispose(): void {
    this.canvas?.removeEventListener('webglcontextrestored', this.lost)
    this.scene.remove(this.far)
    SUN_SHADE.uSunShade.value.copy(WHITE)
    SUN_SHADE.uSunNear.value = SUN_SHADE.uSunFar.value = NO_MAP
    this.far.dispose()
    const s = this.key.shadow
    s.autoUpdate = true
    s.bias = this.before.bias
    s.normalBias = this.before.normalBias
    s.radius = this.before.radius
    s.camera.near = this.before.near
    s.camera.updateProjectionMatrix()
  }
}
