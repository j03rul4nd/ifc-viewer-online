// ─── ski-pistes ───────────────────────────────────────────────────────────────
// The twin's runs painted on its winter drape, with the same field and the same
// shader as a ski area on the ordinary map, so a run is a groomed surface with its
// colour on the edge and not a coloured ribbon over the snow.
//
// The field is built once: a change of status only changes the colours.

import * as THREE from 'three'
import { runSliced } from '../geo/render-scheduler'
import { typicalPisteWidthM } from '../geo/ski-context'
import type { SkiArea, SkiRun } from './ski-data'
import { isPaintedRun } from './ski-layer'
import { pisteFieldSteps, roundLine, type FieldBox, type FieldPiste, type PisteField } from './piste-field'
import { illustrativeSnowLineM, skiReliefSteps, type SkiRelief } from './ski-relief'
import { lightSkiGround, MAX_SKI_COLORS, placeSkiGround, setSkiColors, showSkiGround } from './ski-ground-shader'

/** Room for one pass of the groomer: what a run beside a mapped area gets. */
const MARGIN_M = 400

export interface PaintHost {
  sceneOfLatLon(lat: number, lon: number): { x: number; z: number } | null
  groundAtWorld(x: number, z: number): number | null
  geoOfScenePoint(p: THREE.Vector3, onTerrain: boolean): { elevationM: number | null } | null
}

export class SkiPistes {
  private runs: SkiRun[] = []
  private cls: number[] = []
  private disposed = false
  ready = false

  constructor(private readonly area: SkiArea, private readonly lowMemory: boolean) {}

  /** Build and show the field. False when there is nothing to paint or the twin went away. */
  async build(geo: PaintHost, color: (run: SkiRun) => string): Promise<boolean> {
    const pts = (l: ReadonlyArray<readonly [number, number]>) => l.map(([lon, lat]) => geo.sceneOfLatLon(lat, lon)).filter((p): p is { x: number; z: number } => p !== null)
    const pistes: FieldPiste[] = []
    this.runs = this.area.runs.filter(isPaintedRun)
    // Runs share a class while they share a colour in every state: their own grade, and their id for the status.
    const colors = this.assign(color)
    this.runs.forEach((r, i) => {
      if (r.area) pistes.push({ pts: pts(r.area), area: true, widthM: 0, cls: this.cls[i] })
      else for (const l of r.lines) pistes.push({ pts: roundLine(pts(l)), area: false, widthM: typicalPisteWidthM({ type: 'downhill', difficulty: r.difficulty }), cls: this.cls[i] })
    })
    const box: FieldBox = { minX: Infinity, minZ: Infinity, maxX: -Infinity, maxZ: -Infinity }
    for (const p of pistes) for (const v of p.pts) {
      box.minX = Math.min(box.minX, v.x); box.maxX = Math.max(box.maxX, v.x); box.minZ = Math.min(box.minZ, v.z); box.maxZ = Math.max(box.maxZ, v.z)
    }
    if (!(box.maxX > box.minX)) return false
    box.minX -= MARGIN_M; box.minZ -= MARGIN_M; box.maxX += MARGIN_M; box.maxZ += MARGIN_M
    const alive = (): boolean => !this.disposed
    const field: PisteField | undefined = await runSliced(pisteFieldSteps(pistes, box, this.lowMemory ? 1536 : 3072), { alive })
    const relief: SkiRelief | undefined = field && await runSliced(skiReliefSteps({ box, cellM: this.lowMemory ? 40 : 20, groundAt: (x, z) => geo.groundAtWorld(x, z) }), { alive })
    if (!field || !relief || this.disposed) return false
    // Scene height to elevation: from two heights of the relief itself.
    const at = new THREE.Vector3((box.minX + box.maxX) / 2, 0, (box.minZ + box.maxZ) / 2)
    const y = geo.groundAtWorld(at.x, at.z) ?? 0
    at.y = y
    const ele = geo.geoOfScenePoint(at, true)?.elevationM ?? y
    const elevation = { scale: 1, offset: ele - y }
    showSkiGround({
      field, relief: relief.data, rw: relief.w, rh: relief.h, reliefBox: box, colors,
      snowLineM: illustrativeSnowLineM([relief.minM + elevation.offset]),
    })
    placeSkiGround(new THREE.Matrix4(), elevation)
    // The drape's baked winter sun: low, from the south-south-east.
    lightSkiGround(new THREE.Vector3(0.31, 0.42, 0.85), '#fffaf2') // theme-allow-color: 3D scene material
    this.ready = true
    return true
  }

  /** One class per status-carrying run while there is room, otherwise one per colour. */
  private assign(color: (run: SkiRun) => string): Array<string | null> {
    const colors: Array<string | null> = [null]
    this.cls = this.runs.map((r) => {
      const c = color(r), i = colors.indexOf(c)
      if (i > 0) return i
      return colors.length < MAX_SKI_COLORS ? colors.push(c) - 1 : 1
    })
    return colors
  }

  /** True when the new colours fit the classes already painted; false when the field must be built again. */
  recolor(color: (run: SkiRun) => string): boolean {
    if (!this.ready) return false
    const next: Array<string | null> = [null]
    for (let i = 0; i < this.runs.length; i++) {
      const c = color(this.runs[i]), k = this.cls[i]
      if (next[k] !== undefined && next[k] !== c) return false
      next[k] = c
    }
    setSkiColors(next)
    return true
  }

  dispose(): void { this.disposed = true; if (this.ready) showSkiGround(null); this.ready = false }
}
