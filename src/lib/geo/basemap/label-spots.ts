// ─── label-spots ──────────────────────────────────────────────────────────────
// Can the viewer see the spot a name belongs to?
//
// A shop's name should not float over the building or the trees that hide the
// shop. Depth-testing the name itself answers that per PIXEL: the ground in
// front of an upright name is nearer than the name, so it cut the lower half off
// every one of them. This asks once per NAME: a dot is drawn at the spot, with
// no colour, inside a GPU occlusion query, and the whole name shows or stays
// away on the answer.
//
// The answer comes a frame or two later and nothing waits for it. Without
// WebGL2 queries, or when one never answers, the spot counts as in view: a name
// too many is a smaller fault than a missing one.

import * as THREE from 'three'

/** Dots drawn per frame, at most. */
export const PROBES_PER_FRAME = 64
const RENDER_ORDER = 999
/** A question older than this is answered "in view". */
const GIVE_UP_MS = 1000

interface Probe {
  points: THREE.Points
  query: WebGLQuery | null
  key: string
  askedAt: number
  state: 'free' | 'asked' | 'open' | 'drawn'
}

export interface SpotProbes {
  /** Add to the scene root. */
  readonly group: THREE.Group
  /** Questions still without an answer. */
  readonly pending: number
  /** How many more spots this frame can ask about. */
  readonly room: number
  /** Ask about a spot. False when this frame has no room left. */
  ask(key: string, spot: THREE.Vector3, camera: THREE.Camera): boolean
  /** Hand over the answers that have arrived. */
  collect(answer: (key: string, inView: boolean) => void): void
  /** Forget every open question: the camera moved on. */
  clear(): void
  dispose(): void
}

export function createSpotProbes(): SpotProbes {
  const group = new THREE.Group()
  group.name = 'label-spots'
  // After everything that writes depth, before the names. Groups are ordered first.
  group.renderOrder = RENDER_ORDER
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3))
  const material = new THREE.PointsMaterial({
    size: 3, sizeAttenuation: false, transparent: true, depthTest: true, depthWrite: false, colorWrite: false, fog: false,
  })
  const probes: Probe[] = []
  let gl: WebGL2RenderingContext | null = null
  let eye: THREE.Camera | null = null
  let pending = 0

  function release(p: Probe): void {
    p.state = 'free'
    p.points.visible = false
    pending--
  }

  function make(): Probe {
    const points = new THREE.Points(geometry, material)
    points.visible = false
    points.frustumCulled = false
    points.raycast = () => {}
    points.renderOrder = RENDER_ORDER
    const p: Probe = { points, query: null, key: '', askedAt: 0, state: 'free' }
    points.onBeforeRender = (renderer, _scene, camera) => {
      if (p.state !== 'asked' || camera !== eye) return
      const ctx = renderer.getContext() as WebGL2RenderingContext
      if (typeof ctx.beginQuery !== 'function' || ctx.isContextLost()) return
      gl = ctx
      p.query ??= ctx.createQuery()
      if (!p.query) return
      ctx.beginQuery(ctx.ANY_SAMPLES_PASSED, p.query)
      p.state = 'open'
    }
    points.onAfterRender = () => {
      if (p.state !== 'open') return
      gl!.endQuery(gl!.ANY_SAMPLES_PASSED)
      p.state = 'drawn'
      points.visible = false
    }
    group.add(points)
    probes.push(p)
    return p
  }

  return {
    group,
    get pending() { return pending },
    get room() { return PROBES_PER_FRAME - pending },

    ask(key, spot, camera) {
      let p = probes.find((q) => q.state === 'free')
      if (!p) {
        if (probes.length >= PROBES_PER_FRAME) return false
        p = make()
      }
      eye = camera
      p.key = key
      p.askedAt = performance.now()
      p.state = 'asked'
      p.points.position.copy(spot)
      p.points.visible = true
      pending++
      return true
    },

    collect(answer) {
      if (!pending) return
      if (gl?.isContextLost()) for (const p of probes) p.query = null
      const now = performance.now()
      for (const p of probes) {
        if (p.state === 'free') continue
        if (p.state === 'drawn' && p.query && gl!.getQueryParameter(p.query, gl!.QUERY_RESULT_AVAILABLE)) {
          const inView = !!gl!.getQueryParameter(p.query, gl!.QUERY_RESULT)
          release(p)
          answer(p.key, inView)
        } else if (now - p.askedAt > GIVE_UP_MS) {
          release(p)
          answer(p.key, true)
        }
      }
    },

    clear() { for (const p of probes) if (p.state !== 'free') release(p) },

    dispose() {
      group.removeFromParent()
      for (const p of probes) if (p.query && gl && !gl.isContextLost()) gl.deleteQuery(p.query)
      probes.length = 0
      pending = 0
      group.clear()
      geometry.dispose()
      material.dispose()
    },
  }
}
