// ─── Still image ──────────────────────────────────────────────────────────────
// A camera at rest gets a picture no single frame can have: many drawings, each
// moved by a fraction of a pixel, averaged. Railings, lane marks, window grids
// and shadow edges stop being staircases. Nothing is paid while the camera moves
// and the first still frame is the frame that was always drawn.
//
// What is averaged is the finished canvas (tone mapped, with or without
// postproduction), so no colour moves; only edges do. docs/DEVICE_PERFORMANCE.md.
//
// Once the picture is finished it is HELD: later drawings (the map redraws for its
// water, 30 times a second) are taken from the exact place of one reference
// drawing. A pixel equal to the reference shows the average, a pixel that differs
// shows what is new. So still things do not shimmer and water stays water.
//
//   StillSampler   what each drawing is for. Pure.
//   StillImage     the small GPU steps: copy, blend, show.

import * as THREE from 'three'

/** Samples of a finished picture. Past 16 the eye sees no difference. */
export const STILL_SAMPLES = 16
/** What an older picture weighs, in samples, when it is made again after a change. */
const CARRY = 4
/** Above this many canvas pixels the screen is dense enough, and the memory dear. */
export const STILL_MAX_PIXELS = 5.2e6

/** Low-discrepancy points in ±½ pixel; the first is the centre: no jump at the start. */
export function jitterOf(index: number): { x: number; y: number } {
  if (index <= 0) return { x: 0, y: 0 }
  const halton = (i: number, base: number): number => {
    let f = 1, r = 0
    while (i > 0) { f /= base; r += f * (i % base); i = Math.floor(i / base) }
    return r
  }
  const i = ((index - 1) % STILL_SAMPLES) + 1
  return { x: halton(i, 2) - 0.5, y: halton(i, 3) - 0.5 }
}

export interface StillInput {
  /** The camera rests at full resolution and nothing else owns the canvas. */
  still: boolean
  /** Something was announced to have changed: when it ends, the picture is made again. */
  changed: boolean
  /** Something moves by itself (water): samples may differ by more than their offset. */
  lively: boolean
}

export type StillStep =
  /** Into the mean. `clamp`: hold the mean inside what this drawing shows around each pixel. */
  | { kind: 'sample'; weight: number; clamp: boolean; show: boolean }
  /** The drawing later ones are compared with; the finished mean goes on screen. */
  | { kind: 'reference' }
  /** The mean where nothing changed, this drawing where something did. */
  | { kind: 'hold' }

export class StillSampler {
  private taken = 0
  private index = 0
  private clamp = false
  private stale = false
  private held = false
  /** The drawing under way may show what the mean has not. */
  private news = false

  constructor(private readonly samples = STILL_SAMPLES) {}

  /** The next drawing starts a new picture. */
  reset(): void { this.taken = 0; this.index = 0; this.clamp = false; this.stale = false; this.held = false; this.news = false }

  /** Before a drawing: where to move the picture, or null to draw it plainly. */
  begin(input: StillInput): { x: number; y: number } | null {
    if (!input.still || this.samples < 2) { this.reset(); return null }
    this.news = input.changed
    if (input.changed) this.stale = true
    else if (this.stale) {
      this.stale = false
      // From the picture on screen, not from nothing: starting over would blink.
      // With a giant model the whole picture is only CARRY samples: half of it is kept.
      const carry = Math.min(CARRY, this.samples >> 1)
      if (this.taken > carry) { this.taken = carry; this.held = false }
      this.clamp = true
    }
    if (input.changed || input.lively) this.clamp = true
    return jitterOf(this.taken < this.samples ? this.index : 0)
  }

  /** After that drawing: what it was for. */
  end(): StillStep {
    if (this.taken >= this.samples) {
      if (this.held) return { kind: 'hold' }
      // While a scene loads, parts arrive for minutes without a pause. A reference with a part the
      // mean lacks would put the mean, without it, on screen in its shape: into the mean first.
      if (this.news) return { kind: 'sample', weight: 1 / this.samples, clamp: true, show: true }
      this.held = true
      this.clamp = false
      return { kind: 'reference' }
    }
    this.taken++
    this.index++
    return { kind: 'sample', weight: 1 / this.taken, clamp: this.clamp && this.taken > 1, show: this.taken > 1 }
  }

  /** The picture is not finished yet: draw again on the next tick. */
  get wantsMore(): boolean { return this.taken > 0 && !this.held }
}

/** From this size of IFC on, the open models are heavy to draw. */
export const STILL_HEAVY_BYTES = 100e6
const STILL_HEAVY_SAMPLES = 4

/** How many samples this screen gets: fewer on a phone, none where memory is short. */
export function stillSamplesFor(pixels: number, coarsePointer: boolean, afterCrash: boolean, modelBytes = 0): number {
  if (afterCrash || pixels > STILL_MAX_PIXELS) return 0
  // Each sample draws the whole model again: with a giant one, few are enough.
  if (modelBytes >= STILL_HEAVY_BYTES) return STILL_HEAVY_SAMPLES
  return coarsePointer ? 8 : STILL_SAMPLES
}

const VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }'

const BLEND = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tNow;
uniform sampler2D tMean;
uniform float uWeight;
uniform float uClamp;
void main() {
  ivec2 p = ivec2( gl_FragCoord.xy );
  vec4 now = texelFetch( tNow, p, 0 );
  if ( uWeight >= 1.0 ) { gl_FragColor = now; return; }
  vec4 mean = texelFetch( tMean, p, 0 );
  if ( uClamp > 0.5 ) {
    ivec2 last = textureSize( tNow, 0 ) - 1;
    vec4 lo = now, hi = now;
    for ( int y = -1; y <= 1; y ++ ) for ( int x = -1; x <= 1; x ++ ) {
      vec4 c = texelFetch( tNow, clamp( p + ivec2( x, y ), ivec2( 0 ), last ), 0 );
      lo = min( lo, c ); hi = max( hi, c );
    }
    // A little slack: a thin line this sample missed is not a change.
    mean = clamp( mean, lo - 0.03, hi + 0.03 );
  }
  gl_FragColor = mix( mean, now, uWeight );
}`

const SHOW = 'varying vec2 vUv; uniform sampler2D tMean; void main() { gl_FragColor = texelFetch( tMean, ivec2( gl_FragCoord.xy ), 0 ); }'

const HOLD = /* glsl */ `
varying vec2 vUv;
uniform sampler2D tNow;
uniform sampler2D tMean;
uniform sampler2D tRef;
void main() {
  ivec2 p = ivec2( gl_FragCoord.xy );
  vec4 now = texelFetch( tNow, p, 0 );
  vec3 d = abs( now.rgb - texelFetch( tRef, p, 0 ).rgb );
  // The mean keeps a rim of a thing that crossed it (a cabin on its cable), just outside
  // where the reference shows that thing: a change close by counts as one here.
  ivec2 last = textureSize( tNow, 0 ) - 1;
  for ( int i = 0; i < 4; i ++ ) {
    ivec2 q = clamp( p + ivec2( i < 2 ? 3 : -3, ( i & 1 ) == 0 ? 3 : -3 ), ivec2( 0 ), last );
    d = max( d, abs( texelFetch( tNow, q, 0 ).rgb - texelFetch( tRef, q, 0 ).rgb ) );
  }
  float changed = smoothstep( 1.0 / 255.0, 5.0 / 255.0, max( d.r, max( d.g, d.b ) ) );
  gl_FragColor = mix( texelFetch( tMean, p, 0 ), now, changed );
}`

export class StillImage {
  private now: THREE.FramebufferTexture | null = null
  private ref: THREE.FramebufferTexture | null = null
  private mean: [THREE.WebGLRenderTarget, THREE.WebGLRenderTarget] | null = null
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private readonly quad: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private readonly blend = this.material(BLEND, { tNow: { value: null }, tMean: { value: null }, uWeight: { value: 1 }, uClamp: { value: 0 } })
  private readonly show = this.material(SHOW, { tMean: { value: null } })
  private readonly hold = this.material(HOLD, { tNow: { value: null }, tMean: { value: null }, tRef: { value: null } })
  private readonly size = new THREE.Vector2()

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2))
    this.quad = new THREE.Mesh(g, this.blend)
    this.quad.frustumCulled = false
    this.scene.add(this.quad)
  }

  private material(fragmentShader: string, uniforms: Record<string, THREE.IUniform>): THREE.ShaderMaterial {
    // Blending off and no tone mapping: what goes in is already a finished picture.
    return new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, blending: THREE.NoBlending, depthTest: false, depthWrite: false, toneMapped: false })
  }

  /** The canvas holds a new drawing: use it, and put on the canvas what must be seen. */
  add(step: StillStep): void {
    const r = this.renderer
    r.getDrawingBufferSize(this.size)
    const w = Math.floor(this.size.x), h = Math.floor(this.size.y)
    if (w < 2 || h < 2) return
    if (!this.now || !this.ref || !this.mean || this.now.image.width !== w || this.now.image.height !== h) {
      // Nothing to average with yet: only a first sample can start a picture.
      if (step.kind !== 'sample' || step.weight < 1) return
      this.free()
      this.now = new THREE.FramebufferTexture(w, h)
      this.ref = new THREE.FramebufferTexture(w, h)
      const target = (): THREE.WebGLRenderTarget => new THREE.WebGLRenderTarget(w, h, {
        type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false,
      })
      this.mean = [target(), target()]
    }
    const autoClear = r.autoClear
    const [mean, spare] = this.mean
    const pass = (material: THREE.ShaderMaterial, values: Record<string, unknown>, to: THREE.WebGLRenderTarget | null): void => {
      for (const k of Object.keys(values)) material.uniforms[k].value = values[k]
      this.quad.material = material
      r.setRenderTarget(to)
      r.render(this.scene, this.camera)
    }
    try {
      r.autoClear = false
      r.setRenderTarget(null)
      r.copyFramebufferToTexture(step.kind === 'reference' ? this.ref : this.now)
      if (step.kind === 'reference') pass(this.show, { tMean: mean.texture }, null)
      else if (step.kind === 'hold') pass(this.hold, { tNow: this.now, tMean: mean.texture, tRef: this.ref }, null)
      else {
        pass(this.blend, { tNow: this.now, tMean: mean.texture, uWeight: step.weight, uClamp: step.clamp ? 1 : 0 }, spare)
        if (step.show) pass(this.show, { tMean: spare.texture }, null)
        this.mean = [spare, mean]
      }
    } finally {
      r.setRenderTarget(null)
      r.autoClear = autoClear
    }
  }

  /** Give the memory back (a resize, a lost context, the end). */
  free(): void {
    this.now?.dispose()
    this.ref?.dispose()
    this.mean?.forEach((t) => t.dispose())
    this.now = null
    this.ref = null
    this.mean = null
  }

  dispose(): void {
    this.free()
    this.quad.geometry.dispose()
    this.blend.dispose()
    this.show.dispose()
    this.hold.dispose()
  }
}

const clip = new THREE.Matrix4()

/**
 * How far the lens is moved right now, in clip units. Text painted pixel for pixel
 * (the names of the map) takes it back out: averaged over the still picture, the
 * same half pixel that smooths an edge smears a letter.
 */
export const LENS_SHIFT: { value: THREE.Vector2 } = { value: new THREE.Vector2() }

/**
 * Move the picture by a fraction of a pixel, and hand back how to undo it bit for
 * bit: the viewer tells a moving camera by comparing this very matrix. Done on the
 * matrix and not with setViewOffset, which a floating panel already uses and which
 * rewrites the camera's aspect.
 */
export function jitterLens(camera: THREE.Camera, by: { x: number; y: number }, width: number, height: number): () => void {
  if ((by.x === 0 && by.y === 0) || !(width > 0) || !(height > 0)) return () => { /* nothing moved */ }
  const projection = camera.projectionMatrix.clone(), inverse = camera.projectionMatrixInverse.clone()
  clip.makeTranslation((2 * by.x) / width, (2 * by.y) / height, 0)
  camera.projectionMatrix.premultiply(clip)
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
  LENS_SHIFT.value.set((2 * by.x) / width, (2 * by.y) / height)
  return () => {
    LENS_SHIFT.value.set(0, 0)
    camera.projectionMatrix.copy(projection)
    camera.projectionMatrixInverse.copy(inverse)
  }
}
