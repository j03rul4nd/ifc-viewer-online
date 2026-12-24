// ─── map-with-model-host ──────────────────────────────────────────────────────
// Runs the three agreements between a model and the map while the map is on:
// how much each may hold (map-with-model), who works first (…-pace) and whether
// the city is to be seen at all (…-seen). geo-system owns the scene and gives
// the hooks; this owns when they are used.

import * as THREE from 'three'
import type { DeviceTier } from './scene-budget'
import {
  mapShare, mapShareOff, memoryPressure, readHeap, WHOLE_MAP, type MapShare, type ModelLoad, type ShareLevel,
} from './map-with-model'
import { setPace, TILE_QUIET_MS } from './map-with-model-pace'
import { keepMapGuard } from './map-crash-guard'
import { opaqueTiles, OutsideProbe, type Pose } from './map-with-model-seen'

export interface HostHooks {
  renderer: THREE.WebGLRenderer
  camera(): THREE.Camera
  tier(): DeviceTier
  constrained: boolean
  loads(): ModelLoad[]
  engineBytes(): number
  /** When the engine last sent a tile up (performance.now). */
  lastTileAt(): number
  /** A file is being read or converted. */
  converting(): boolean
  /** The loaded models: roots to look at, and their boxes in the scene. */
  models(): Array<{ object: THREE.Object3D; box: THREE.Box3 }>
  /** Another share: what is cheap to change now, and whether to build again. */
  apply(share: MapShare, rebuild: boolean): void
}

const PLAN_MS = 1_500
/** A richer share must have been right for this long, with the camera still. */
export const RICHER_AFTER_MS = 6_000
const STILL_MS = 400
/** Models worth giving way to while the camera moves. */
const HEAVY_TRIANGLES = 1_500_000
/** Longest a shadow map waits under a moving camera beside a heavy model. */
export const HOLD_SHADOWS_MS = 340
const BOXES_MS = 1_000

/** Do these two draw a different district? */
export function needsBuild(a: MapShare, b: MapShare): boolean {
  return a.halfM !== b.halfM || a.authored !== b.authored || b.triangles < a.triangles * 0.75 || b.triangles > a.triangles * 1.3
}

export class ModelAndMap {
  share: MapShare = WHOLE_MAP
  private readonly probe: OutsideProbe
  private readonly off = mapShareOff('budget')
  private readonly blind = mapShareOff('seen')
  private readonly unpaced = mapShareOff('pace')
  private plannedAt = -Infinity
  private richerSince: number | null = null
  private losses = 0
  private refused = false
  private heavy = false
  private movedAt = -Infinity
  private readonly last = new THREE.Matrix4()
  private shadowsAt = -Infinity
  private boxes: Array<{ object: THREE.Object3D; box: THREE.Box3 }> = []
  private boxesAt = -Infinity
  /** Frames drawn without the city, for the measurements. */
  hidden = 0

  constructor(private readonly h: HostHooks) { this.probe = new OutsideProbe(h.renderer) }

  start(): void {
    setPace(this.unpaced ? null : () => {
      const now = performance.now()
      return { converting: this.h.converting(), tiles: now - this.h.lastTileAt() < TILE_QUIET_MS, moving: this.heavy && this.moving(now) }
    })
    this.plan(performance.now(), true)
  }

  stop(): void {
    setPace(null)
    keepMapGuard(false)
    this.heavy = false
    this.share = WHOLE_MAP
    this.richerSince = null
    this.losses = 0
    this.boxes = []
    this.boxesAt = -Infinity
    this.probe.judge.forget()
  }

  dispose(): void { this.stop(); this.probe.dispose() }

  moving(now: number): boolean { return now - this.movedAt < STILL_MS }

  /** The card went away with both on it: the map comes back a step lighter. */
  lost(): void { this.losses++; this.probe.judge.forget(); this.plan(performance.now(), true, false) }
  /** The card or the heap refused an allocation. */
  outOfMemory(): void { this.refused = true; this.plan(performance.now(), true) }

  /** Decide the share again. `quietly`: the caller builds anyway. */
  plan(now: number, force = false, tell = true): void {
    if (!force && now - this.plannedAt < PLAN_MS) return
    this.plannedAt = now
    const models = this.h.loads()
    const drawn = models.reduce((n, m) => n + m.triangles, 0)
    this.heavy = drawn > HEAVY_TRIANGLES
    keepMapGuard(this.heavy)
    if (this.off) return
    const next = mapShare({
      tier: this.h.tier(), constrained: this.h.constrained, memoryGb: null, models, engineBytes: this.h.engineBytes(),
      losses: this.losses, pressure: memoryPressure({ ...readHeap(), refused: this.refused }),
    }, force ? null : this.share.level as ShareLevel)
    if (next.level === this.share.level) { this.richerSince = null; this.share = next; return }
    if (next.level < this.share.level && !force) {
      this.richerSince ??= now
      if (now - this.richerSince < RICHER_AFTER_MS || this.moving(now)) return
    }
    this.richerSince = null
    const before = this.share
    this.share = next
    this.h.apply(next, tell && needsBuild(before, next))
  }

  /** Once a frame, before anything of the map moves. True: leave the city out of this one. */
  frame(now: number): boolean {
    const cam = this.h.camera()
    if (!this.last.equals(cam.matrixWorld)) { this.last.copy(cam.matrixWorld); this.movedAt = now }
    this.plan(now)
    if (this.blind || !(cam as THREE.PerspectiveCamera).isPerspectiveCamera || this.h.renderer.xr?.isPresenting) return false
    if (now - this.boxesAt > BOXES_MS) { this.boxes = this.h.models(); this.boxesAt = now }
    const e = cam.matrixWorld.elements
    const p: Pose = { x: e[12], y: e[13], z: e[14], dx: -e[8], dy: -e[9], dz: -e[10] }
    const inside = this.boxes.some(({ box }) => p.x > box.min.x - 1 && p.x < box.max.x + 1 && p.y > box.min.y - 1
      && p.y < box.max.y + 1 && p.z > box.min.z - 1 && p.z < box.max.z + 1)
    const moving = this.moving(now)
    if (this.probe.judge.due(now, inside, moving)) {
      const meshes: THREE.Object3D[] = []
      for (const m of this.boxes) opaqueTiles(m.object, meshes)
      this.probe.ask(now, cam as THREE.PerspectiveCamera, meshes, p)
    }
    const hides = this.probe.judge.hides(p, inside, moving)
    if (hides) this.hidden++
    return hides
  }

  /** The shadow maps draw the model again too: with a heavy one they wait their turn while the camera moves. */
  shadowsWait(now: number): boolean {
    if (this.unpaced || !this.heavy || !this.moving(now) || now - this.shadowsAt >= HOLD_SHADOWS_MS) { this.shadowsAt = now; return false }
    return true
  }

  stats(): Record<string, unknown> { return { level: this.share.level, heavy: this.heavy, asks: this.probe.asks, hidden: this.hidden, losses: this.losses, loads: this.h.loads() } }
}
