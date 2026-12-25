// ─── lift-stations ────────────────────────────────────────────────────────────
// The ends of a lift by kind: the hooded terminal where grips let go of the rope, the
// bare wheel of a fixed-grip chair, the hall a cable car docks in, the wheel of a drag
// lift; and what tells a bottom from a top: queue gates, the ramp skiers leave by.
//
// Local frame: origin on the pad under the wheel, +z out along the line, the rope at
// `cableM`. Everything here is an ESTIMATE of shape: the map has a point, no more.

import * as THREE from 'three'
import { cabinSize, type LiftSpec } from './lift-types'
import { LIFT_COLORS as C, bar, box, loft, wheel, type Part } from './lift-parts'

/** Where people get on, where they get off, or a stop between. */
export type StationEnd = 'load' | 'unload' | 'mid'

/** Ground a station covers, metres: ahead of and behind its wheel, and to each side. */
export function stationPlan(spec: LiftSpec): { ahead: number; behind: number; half: number } {
  switch (spec.type) {
    case 'gondola': case 'pulsed': case 'mixed': return { ahead: 19, behind: 6, half: spec.trackM / 2 + 2 }
    case 'chair': return { ahead: 14, behind: 5, half: spec.trackM / 2 + 1.6 }
    case 'chair-fixed': return { ahead: 6, behind: 5, half: spec.trackM / 2 + 1 }
    case 'tricable': case 'tram': return { ahead: 7, behind: 13, half: spec.trackM / 2 + cabinSize(spec).w / 2 + 1.6 }
    case 'goods': return { ahead: 4, behind: 3, half: 2.4 }
    case 'tbar': case 'jbar': case 'platter': return { ahead: 3, behind: 2.5, half: 2 }
    default: return { ahead: 1, behind: 1, half: 1 }
  }
}

/** Sections across the line, joined along it: [z, half width, floor, height]. */
function hood(sections: ReadonlyArray<readonly [number, number, number, number]>): THREE.BufferGeometry {
  const pos: number[] = [], idx: number[] = []
  // Up one side, over and down the other: a wall that leans in and a soft shoulder.
  const shape = (w: number, y: number, h: number): Array<[number, number]> => {
    const side: Array<[number, number]> = [[w * 0.94, y], [w, y + h * 0.13], [w, y + h * 0.6], [w * 0.95, y + h * 0.78], [w * 0.84, y + h * 0.91], [w * 0.64, y + h]]
    return [...side, ...side.map(([a, b]) => [-a, b] as [number, number]).reverse()]
  }
  const rows = sections.map(([z, w, y, h]) => shape(w, y, h).map(([a, b]) => [a, b, z] as const))
  const n = rows[0].length
  rows.forEach((r) => r.forEach((p) => pos.push(...p)))
  for (let i = 1; i < rows.length; i++) for (let j = 0; j < n; j++) {
    const a = (i - 1) * n + j, b = (i - 1) * n + ((j + 1) % n), c = a + n, d = b + n
    idx.push(a, b, c, b, d, c)
  }
  const cap = (row: number, out: number): void => {
    const base = pos.length / 3
    rows[row].forEach((p) => pos.push(...p))
    for (let j = 1; j < n - 1; j++) if (out > 0) idx.push(base, base + j, base + j + 1); else idx.push(base, base + j + 1, base + j)
  }
  cap(rows.length - 1, 1); cap(0, -1)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** A bank of groomed snow with a level top: how a station stands on a slope. */
function bank(w: number, z0: number, z1: number, top: number, color: string = C.snow): Part {
  const d = z1 - z0, zc = (z0 + z1) / 2
  return { g: loft([{ y: top - 9, w: w + 15, d: d + 15, r: 3 }, { y: top - 0.5, w: w + 1.6, d: d + 1.6, r: 1.4 }, { y: top, w, d, r: 1.2 }], 2, 'top').translate(0, 0, zc), color, smooth: true }
}

/** The bull wheel: rim, spokes and hub, lying flat. */
function bullWheel(r: number, y: number): Part[] {
  const parts: Part[] = [
    { g: new THREE.TorusGeometry(r, 0.13, 5, 28).rotateX(Math.PI / 2).translate(0, y, 0), color: C.dark, smooth: true },
    { g: new THREE.CylinderGeometry(0.34, 0.34, 0.5, 10).translate(0, y, 0), color: C.steel },
  ]
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; parts.push({ g: bar(0.07, [0, y, 0], [Math.cos(a) * r, y, Math.sin(a) * r], 4), color: C.yellow }) }
  return parts
}

/** The operator's hut: boards, a window towards the track, a pitched roof. */
function hut(x: number, z: number, face: 1 | -1): Part[] {
  const w = 2.4, d = 3, h = 2.4, roof = new THREE.Shape()
  roof.moveTo(-w / 2 - 0.35, h - 0.12); roof.lineTo(0, h + 0.85); roof.lineTo(w / 2 + 0.35, h - 0.12); roof.lineTo(w / 2 + 0.35, h + 0.06); roof.lineTo(0, h + 1.05); roof.lineTo(-w / 2 - 0.35, h + 0.06)
  const gable = new THREE.Shape()
  gable.moveTo(-w / 2, h - 0.05); gable.lineTo(w / 2, h - 0.05); gable.lineTo(0, h + 0.82)
  return [
    { g: box(w, h, d, x, h / 2, z), color: C.timber },
    { g: new THREE.ExtrudeGeometry(gable, { depth: d - 0.02, bevelEnabled: false }).translate(x, 0, z - d / 2 + 0.01), color: C.timber },
    { g: new THREE.ExtrudeGeometry(roof, { depth: d + 0.7, bevelEnabled: false }).translate(x, 0, z - d / 2 - 0.35), color: C.dark },
    { g: box(0.05, 0.95, d * 0.72, x - face * (w / 2 + 0.01), 1.6, z), color: C.glass },
    { g: box(w * 0.6, 0.95, 0.05, x, 1.6, z + d / 2 + 0.01), color: C.glass },
    { g: box(0.85, 1.95, 0.05, x, 0.98, z - d / 2 - 0.01), color: C.dark },
  ]
}

/** Lanes a queue goes through before it is let onto the load board. */
function gates(lanes: number, z: number): Part[] {
  const parts: Part[] = [], w = Math.min(lanes, 8) * 0.62 + 0.2
  for (let i = 0; i <= Math.min(lanes, 8); i++) {
    const x = (i / Math.min(lanes, 8) - 0.5) * w
    parts.push({ g: box(0.12, 1.05, 0.5, x, 0.62, z), color: C.steel }, { g: bar(0.03, [x, 0.9, z - 0.2], [x, 0.9, z - 4.4], 3), color: C.galva }, { g: bar(0.03, [x, 0.1, z - 4.4], [x, 0.9, z - 4.4], 3), color: C.galva })
  }
  parts.push({ g: box(w + 0.5, 0.35, 0.1, 0, 2.5, z), color: C.dark })
  for (const s of [-1, 1]) parts.push({ g: box(0.1, 2.6, 0.1, s * (w / 2 + 0.2), 1.3, z), color: C.steel })
  return parts
}

/** The way off at the top: groomed snow falling away behind the wheel. */
function ramp(w: number, z: number): Part {
  const pos = [-w / 2, 0.12, z, w / 2, 0.12, z, -w * 0.85, -4.4, z - 19, w * 0.85, -4.4, z - 19, -w * 1.2, -9, z, w * 1.2, -9, z]
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex([0, 1, 2, 2, 1, 3, 0, 2, 4, 1, 5, 3])
  return { g, color: C.snow }
}

function terminal(spec: LiftSpec, end: StationEnd): Part[] {
  const big = spec.type !== 'chair', { ahead, behind, half: W } = stationPlan(spec), y = spec.stationM - 0.3, H = big ? 2.75 : 2.05
  const z0 = -behind + 1, z1 = ahead, glassTo = z1 - (big ? 6 : 4.6)
  const parts: Part[] = [
    { g: hood([[z0, W * 0.8, y, H * 0.62], [z0 + 0.7, W * 0.93, y, H * 0.86], [z0 + 2, W, y, H], [glassTo, W, y, H], [z1 - 2.2, W * 0.985, y + 0.04, H * 0.84], [z1 - 0.7, W * 0.965, y + 0.08, H * 0.62], [z1, W * 0.95, y + 0.1, H * 0.5]]), color: C.shell, smooth: true },
    // Dark under the hood: the tyres that slow the grips, and the wheel.
    { g: box(W * 1.7, 0.06, z1 - z0 - 1.6, 0, y - 0.02, (z0 + z1) / 2 - 0.2), color: C.dark },
  ]
  for (const s of [-1, 1]) {
    parts.push({ g: box(0.05, H * 0.42, glassTo - z0 - 2.4, s * (W + 0.005), y + H * 0.37, (glassTo + z0 + 2) / 2), color: C.glass })
    parts.push({ g: box(0.06, H * 0.13, glassTo - z0 - 2.4, s * (W + 0.008), y + H * 0.52, (glassTo + z0 + 2) / 2), color: C.sky })
    const n = Math.round((glassTo - z0) / 2.3)
    for (let i = 0; i <= n; i++) parts.push({ g: box(0.05, H * 0.44, 0.1, s * (W + 0.02), y + H * 0.37, z0 + 2.2 + (i / n) * (glassTo - z0 - 2.4)), color: C.steel })
    parts.push({ g: box(0.22, 0.2, z1 - z0 - 3, s * spec.trackM / 2, y - 0.1, (z0 + z1) / 2 + 0.4), color: C.steel })
    for (let i = 0; i < (big ? 16 : 12); i++) parts.push({ g: wheel(0.2, 0.14, s * (spec.trackM / 2 - 0.3), y - 0.16, 1.5 + (i / (big ? 16 : 12)) * (z1 - 2.5), 6), color: C.rubber })
    // Hatches and vents on the roof.
    parts.push({ g: box(1.1, 0.16, 1.1, s * W * 0.35, y + H + 0.05, z0 + 4 + (s > 0 ? 3 : 0)), color: C.galva })
  }
  // A foot at the wheel and one under the nose, each with its spread head.
  for (const z of [0.4, glassTo - 0.5]) {
    parts.push({ g: loft([{ y: -0.6, w: 1.5, d: 1.9, r: 0.35 }, { y: y - 1.1, w: 1.1, d: 1.4, r: 0.3 }, { y: y, w: W * 0.95, d: 1.9, r: 0.3 }], 2).translate(0, 0, z), color: C.galva, smooth: true })
  }
  if (end !== 'mid') parts.push(...bullWheel(spec.trackM / 2, y - 0.12))
  if (big) {
    // Cabins are boarded at walking pace from a floor at their own level.
    parts.push(bank(W * 2 + 5.5, -behind - 1, z1 - 3.5, 0, C.snow))
    parts.push({ g: box(W * 2 + 3.6, 0.3, z1 + behind - 6, 0, 0.02, (z1 - behind - 4) / 2), color: C.concrete })
    for (const s of [-1, 1]) {
      parts.push({ g: box(0.14, 0.02, z1 - 4, s * (spec.trackM / 2 + 1.25), 0.18, (z1 - 4) / 2), color: C.yellow })
      parts.push({ g: bar(0.035, [s * (W + 1.5), 1.1, -behind], [s * (W + 1.5), 1.1, z1 - 7], 4), color: C.galva })
      for (let i = 0; i < 6; i++) parts.push({ g: bar(0.03, [s * (W + 1.5), 0.1, -behind + (i / 5) * (z1 + behind - 7)], [s * (W + 1.5), 1.1, -behind + (i / 5) * (z1 + behind - 7)], 3), color: C.galva })
    }
    parts.push(...hut(W + 3.4, 1.5, 1))
  } else {
    parts.push(bank(W * 2 + 7, -behind - 5, z1 - 1, 0.06))
    parts.push(...hut(W + 2.4, 4.5, 1))
  }
  if (end === 'load') parts.push(...gates(big ? 4 : spec.seats, -behind - 1.4))
  if (end === 'unload' && !big) parts.push(ramp(W * 2 + 2, -behind - 5))
  return parts
}

function fixedGrip(spec: LiftSpec, end: StationEnd): Part[] {
  const y = spec.stationM, r = spec.trackM / 2, { ahead, behind, half: W } = stationPlan(spec)
  const parts: Part[] = [
    ...bullWheel(r, y - 0.05),
    { g: loft([{ y: -0.6, w: 1.2, d: 1.5, r: 0.3 }, { y: y - 0.4, w: 0.7, d: 0.9, r: 0.25 }], 2).translate(0, 0, -0.1), color: C.galva, smooth: true },
    // The motor, or the carriage that keeps the rope tight, under a small lid over the wheel.
    { g: loft([{ y: y + 0.35, w: 2, d: 3.6, r: 0.35 }, { y: y + 1.25, w: 1.9, d: 3.4, r: 0.35 }, { y: y + 1.5, w: 1.4, d: 2.8, r: 0.3 }], 2, 'both').translate(0, 0, 0.3), color: C.shell, smooth: true },
    { g: box(2.04, 0.3, 2.4, 0, y + 0.75, 0.3), color: C.glass },
    { g: box(0.3, 0.3, ahead + 1.6, 0, y + 0.3, ahead / 2 - 0.6), color: C.steel },
    { g: box(0.3, y + 0.4, 0.3, 0, (y + 0.4) / 2, ahead - 0.4), color: C.steel },
    bank(W * 2 + 5, -behind - 3.5, ahead + 1, 0.06),
    ...hut(W + 2.2, 2, 1),
  ]
  for (const s of [-1, 1]) parts.push({ g: box(0.1, 0.16, 1.8, s * r, y + 0.1, ahead - 0.4), color: C.steel }, { g: box(r, 0.14, 0.14, s * r / 2, y + 0.3, ahead - 0.4), color: C.steel })
  if (end === 'load') parts.push(...gates(spec.seats, -behind - 0.2), { g: box(r + 1.4, 0.1, 2.2, r * 0.6, 0.1, -2.2), color: C.rubber })
  if (end === 'unload') parts.push(ramp(W * 2, -behind - 3.5))
  return parts
}

/**
 * The hall of a cable car or a big tri-cable gondola: walls round the docks, a mouth as
 * wide as the line, a pier between the docks and a roof that rises towards the rope.
 */
function dock(spec: LiftSpec, end: StationEnd): Part[] {
  const { ahead, behind, half: W } = stationPlan(spec), y = spec.stationM, cab = cabinSize(spec), tram = spec.type === 'tram'
  const top = y + 2.6, back = -behind, L = ahead - back, parts: Part[] = []
  const wall = (g: THREE.BufferGeometry): Part => ({ g, color: C.concrete })
  parts.push(wall(box(0.5, top + 7, L, W + 0.25, (top - 7) / 2, (ahead + back) / 2)), wall(box(0.5, top + 7, L, -W - 0.25, (top - 7) / 2, (ahead + back) / 2)))
  parts.push(wall(box(W * 2 + 1, top + 6.2, 0.5, 0, (top - 0.8 - 7) / 2 + 0.4, back + 0.25)))
  // The floor people stand on, cut back where the cabins hang over the drop.
  parts.push(wall(box(W * 2, 0.5, L * 0.55, 0, 0.02, back + L * 0.275)), wall(box(spec.trackM - cab.w - 1, 0.5, L * 0.93, 0, 0.02, back + L * 0.465)))
  parts.push({ g: box(W * 2, 6.6, 0.3, 0, -3.6, back + L * 0.55), color: C.dark })
  for (const s of [-1, 1]) {
    // Boards over the concrete, and a long window.
    parts.push({ g: box(0.12, top * 0.42, L - 0.6, s * (W + 0.55), top * 0.76, (ahead + back) / 2), color: C.timber })
    parts.push({ g: box(0.14, top * 0.2, L * 0.7, s * (W + 0.56), top * 0.42, back + L * 0.42), color: C.glass })
    for (let i = 0; i < 7; i++) parts.push({ g: box(0.16, top * 0.2, 0.12, s * (W + 0.57), top * 0.42, back + L * (0.07 + (i / 6) * 0.7)), color: C.steel })
    parts.push({ g: box(0.16, 1.1, ahead - back - L * 0.55, s * (spec.trackM / 2 - cab.w / 2 - 0.55), 0.8, back + L * 0.77), color: C.galva })
    parts.push({ g: box(0.9, 0.7, 3, s * spec.trackM / 2, y - 0.5, ahead - 1.2), color: C.steel })
  }
  parts.push({ g: box(W * 2, 0.9, 0.45, 0, top - 0.5, ahead - 0.3), color: C.steel })
  const roof = new THREE.Shape()
  roof.moveTo(back - 0.9, top - 0.9); roof.lineTo(ahead + 2.6, top + 0.9); roof.lineTo(ahead + 2.6, top + 1.35); roof.lineTo(back - 0.9, top - 0.35)
  parts.push({ g: new THREE.ExtrudeGeometry(roof, { depth: W * 2 + 2.6, bevelEnabled: false }).translate(0, 0, -W - 1.3).rotateY(-Math.PI / 2), color: C.shell })
  for (const s of [-1, 1]) {
    const cheek = new THREE.Shape()
    cheek.moveTo(back, top - 0.9); cheek.lineTo(ahead, top - 0.1); cheek.lineTo(ahead, top + 0.75); cheek.lineTo(back, top - 0.8)
    parts.push({ g: new THREE.ExtrudeGeometry(cheek, { depth: 0.4, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(s * (W + 0.25) + 0.2, 0, 0), color: C.timber })
  }
  // The door people come in by, at the back.
  if (end !== 'mid') parts.push({ g: box(4.2, 2.6, 0.16, 0, 1.55, back - 0.06), color: C.glass }, { g: box(5.4, 0.25, 1.8, 0, 3.1, back - 0.8), color: C.steel })
  parts.push(bank(W * 2 + 7, back - 5, back + L * (tram ? 0.5 : 0.55), 0.04))
  return parts
}

function dragEnd(spec: LiftSpec, end: StationEnd): Part[] {
  const y = spec.stationM, r = spec.trackM / 2
  const parts: Part[] = [
    ...bullWheel(r, y),
    { g: bar(0.13, [0, -0.6, 0.1], [0, y + 0.1, 0], 8, 0.11), color: C.galva, smooth: true },
    { g: bar(0.09, [0, -0.6, -2.4], [0, y - 0.1, -0.1], 6), color: C.galva },
    { g: loft([{ y: y + 0.2, w: 0.8, d: 1.3, r: 0.15 }, { y: y + 0.75, w: 0.75, d: 1.2, r: 0.15 }], 1, 'both'), color: C.shell },
    bank(5.5, -4, 4, 0.05),
    ...hut(r + 2.6, -0.6, 1),
  ]
  if (end === 'load') for (const s of [-1, 1]) parts.push({ g: bar(0.04, [s * 0.9, 0, 1.4], [s * 0.9, 1, 1.4], 4), color: C.yellow }, { g: bar(0.03, [s * 0.9, 1, 1.4], [s * 0.9, 1, 4], 3), color: C.galva })
  return parts
}

/** Every solid of one end of a lift, or none for a carpet. */
export function stationParts(spec: LiftSpec, end: StationEnd): Part[] {
  switch (spec.type) {
    case 'gondola': case 'pulsed': case 'mixed': case 'chair': return terminal(spec, end)
    case 'chair-fixed': return fixedGrip(spec, end)
    case 'tricable': case 'tram': return dock(spec, end)
    case 'goods': {
      const { half: W } = stationPlan(spec), y = spec.stationM
      return [
        ...bullWheel(spec.trackM / 2, y), { g: box(W * 2, 0.4, 7, 0, 0, 0.5), color: C.concrete },
        ...[-1, 1].flatMap((s) => [-2.6, 3.6].map((z): Part => ({ g: box(0.22, y + 1.4, 0.22, s * W * 0.9, (y + 1.4) / 2, z), color: C.timber }))),
        { g: box(W * 2 + 0.8, 0.18, 7.6, 0, y + 1.45, 0.5), color: C.dark }, { g: box(1, 0.8, 1.2, 0, y + 0.9, 0), color: C.steel },
      ]
    }
    case 'tbar': case 'jbar': case 'platter': return dragEnd(spec, end)
    case 'rope': return [
      { g: bar(0.06, [0, -0.5, 0], [0, spec.stationM + 0.15, 0], 6), color: C.galva },
      { g: new THREE.CylinderGeometry(spec.trackM / 2, spec.trackM / 2, 0.09, 14).translate(0, spec.stationM, 0), color: C.yellow },
      { g: box(0.7, 0.75, 0.9, 0, 0.35, -0.9), color: C.steel },
    ]
    default: return []
  }
}

/** The opening a line goes through in the wall of a mapped building: +z out of the wall, the rope at 0. */
export function mouthParts(spec: LiftSpec): Part[] {
  const cab = cabinSize(spec), chair = spec.type === 'chair' || spec.type === 'chair-fixed'
  const w = spec.trackM + (chair ? spec.seats * 0.56 : cab.w) + 1.2, down = spec.stationM - 0.1, h = down + 0.9
  const y = 0.9 - h / 2
  const parts: Part[] = [
    { g: box(w, h, 0.12, 0, y, 0.02), color: C.rubber },
    { g: box(w + 0.7, 0.35, 0.5, 0, 0.9 + 0.17, 0.12), color: C.steel },
    { g: box(w + 1.6, 0.16, 2.8, 0, 1.36, 1.3), color: C.dark },
    { g: box(w + 1.2, 0.3, 3.2, 0, -down - 0.08, 1.4), color: C.concrete },
  ]
  for (const s of [-1, 1]) parts.push({ g: box(0.35, h, 0.5, s * (w / 2 + 0.17), y, 0.12), color: C.steel }, { g: box(0.2, 0.2, 2.6, s * spec.trackM / 2, 0.15, 1.2), color: C.steel })
  // The bay behind it, where the wheel turns. A mapped hall is as low or as narrow as its
  // outline and a guessed height make it: without walls of its own the cabins turned in the open.
  const deep = Math.max(spec.trackM + 3, spec.trackM / 2 + 1.4 + cab.d / 2 + 0.8), low = -down - 0.6, tall = 1.16 - low
  parts.push(
    { g: box(w + 0.7, tall, 0.25, 0, low + tall / 2, -deep), color: C.shell },
    { g: box(w + 1.1, 0.28, deep + 0.4, 0, 1.3, -deep / 2 - 0.1), color: C.shell },
  )
  for (const s of [-1, 1]) parts.push(
    { g: box(0.25, tall, deep, s * (w / 2 + 0.2), low + tall / 2, -deep / 2), color: C.shell },
    { g: box(0.06, 1.1, deep - 1.6, s * (w / 2 + 0.34), -0.5, -deep / 2), color: C.glass },
  )
  return parts
}

/** Where the board with the lift's name hangs at the end people get on: it faces who arrives (-z). */
export function signPlace(spec: LiftSpec): { y: number; z: number; h: number } | null {
  const { behind } = stationPlan(spec)
  switch (spec.type) {
    case 'gondola': case 'pulsed': case 'mixed': case 'chair': return { y: 2.98, z: -behind - 1.46, h: 0.62 }
    case 'chair-fixed': return { y: 2.98, z: -behind - 0.26, h: 0.62 }
    case 'tram': case 'tricable': return { y: 3.65, z: -behind - 0.12, h: 0.8 }
    // The hut's wall is off to one side; over the wheel there is always room.
    case 'tbar': case 'jbar': case 'platter': return { y: spec.stationM + 1.05, z: -0.7, h: 0.5 }
    default: return null
  }
}
