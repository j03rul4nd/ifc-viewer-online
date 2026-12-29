// ─── wind-turbine ─────────────────────────────────────────────────────────────
// A wind turbine: a tapered steel tower, the nacelle, and three blades with the plan, the
// thickness and the twist a blade has.
//
// Its place is the map's. Its size comes from its tags, else from its rated power (a rotor
// sweeps about the same area for each megawatt), else it is the usual one of a wind farm.
// Which way it faces is nobody's data: all of a farm look into the prevailing wind of the
// latitude, as they do on most days. Standing still.

import * as THREE from 'three'
import { ShapeBuilder } from './port-shapes'
import { localFrame, type StreetFurnitureOptions } from './street-furniture'
import { copies, metalPaint, smoothRound, type Placed } from './infra-kit'
import { variate } from './feature-variation'
import type { Infra } from './infra-tags'
import type { OsmFeature } from './osm-features'
import type { Steps } from './steps'

type C = readonly [number, number, number]
const WHITE: C = [0.80, 0.81, 0.81], SHADE: C = [0.60, 0.61, 0.62], BASE: C = [0.50, 0.49, 0.46], DARK: C = [0.12, 0.13, 0.14]

export interface TurbineSize { hubM: number; rotorM: number; estimated: boolean }

/** Hub height and rotor, metres. `height` in the map is most often the tip's, sometimes the hub's: told apart by the rotor. */
export function turbineSize(t: Pick<Infra, 'hubM' | 'rotorM' | 'mw' | 'heightM'>): TurbineSize {
  const usual = t.mw ? Math.max(6, Math.min(240, 61 * Math.sqrt(t.mw))) : t.heightM ? t.heightM * 0.68 : t.hubM ? t.hubM * 1.2 : 82
  const rotorM = t.rotorM ?? usual
  const byTip = t.heightM ? (t.heightM > rotorM * 1.02 ? t.heightM - rotorM / 2 : t.heightM) : undefined
  const hubM = t.hubM ?? byTip ?? Math.max(rotorM * 0.56 + 6, rotorM * 0.82)
  return { hubM: Math.max(hubM, rotorM / 2 + 3), rotorM, estimated: !(t.rotorM && (t.hubM || t.heightM)) }
}

/** Compass bearing the prevailing wind comes from, by belt: trades, westerlies, polar easterlies. */
export function prevailingWindDeg(lat: number): number {
  const a = Math.abs(lat)
  return a < 28 ? (lat >= 0 ? 60 : 120) : a < 64 ? (lat >= 0 ? 240 : 290) : 80
}

/** The tower a metre high, one metre in radius at the foot. */
function towerShape(): THREE.BufferGeometry {
  const b = new ShapeBuilder()
  b.round(0, 0, [[1, 0], [0.90, 0.33], [0.78, 0.66], [0.62, 1]], 20, WHITE)
  return smoothRound(b.geometry())
}

/** Foundation, door with its stair, and the transformer kiosk beside. Metres. */
function footShape(): THREE.BufferGeometry {
  const b = new ShapeBuilder()
  b.round(0, 0, [[4.6, -3], [4.6, 0.12], [3.0, 0.3]], 20, BASE)
  b.box(2.0, -0.55, 0.3, 2.32, 0.55, 2.9, DARK)
  for (let i = 0; i < 4; i++) b.box(2.3 + i * 0.3, -0.6, 0.1, 2.6 + i * 0.3, 0.6, 0.95 - i * 0.2, SHADE)
  b.box(6.2, -1.3, -1, 9.2, 1.3, 2.3, [0.36, 0.40, 0.36]); b.box(6.1, -1.4, 2.3, 9.3, 1.4, 2.42, SHADE, true)
  return b.geometry()
}

/** Nacelle and cooler, for a rotor a metre across: the hub is ahead of it on +X. */
function nacelleShape(): THREE.BufferGeometry {
  const b = new ShapeBuilder(), ring = (x: number, w: number, z0: number, z1: number, c: number): C[] => [
    [x, -w, z0 + c], [x, -w + c, z0], [x, w - c, z0], [x, w, z0 + c], [x, w, z1 - c], [x, w - c, z1], [x, -w + c, z1], [x, -w, z1 - c]]
  const at = [ring(0.022, 0.014, -0.012, 0.016, 0.006), ring(0.008, 0.021, -0.02, 0.024, 0.006), ring(-0.07, 0.022, -0.02, 0.026, 0.006), ring(-0.105, 0.018, -0.008, 0.026, 0.006)]
  for (let k = 1; k < at.length; k++) for (let i = 0; i < 8; i++) { const j = (i + 1) % 8; b.quad(at[k - 1][j], at[k - 1][i], at[k][i], at[k][j], i > 4 && i < 6 ? WHITE : WHITE) }
  for (const [r, flip] of [[at[0], false], [at[3], true]] as const) for (let i = 1; i < 7; i++) if (flip) b.tri(r[0], r[i + 1], r[i], SHADE); else b.tri(r[0], r[i], r[i + 1], SHADE)
  b.box(-0.095, -0.016, 0.026, -0.085, 0.016, 0.042, SHADE)
  return b.geometry()
}

/**
 * The rotor a metre in RADIUS, turning round +X, one blade straight up. Sections from the
 * round root through the widest chord at a fifth of the way out to a tip that is a tenth of it.
 */
export function rotorShape(): THREE.BufferGeometry {
  const b = new ShapeBuilder()
  // [radius, chord, thickness, twist in degrees, share of the chord ahead of the axis]
  const S = [[0.025, 0.044, 0.044, 0, 0.5], [0.07, 0.046, 0.040, 12, 0.46], [0.13, 0.066, 0.032, 14, 0.38], [0.2, 0.079, 0.023, 12, 0.33], [0.33, 0.066, 0.0145, 8, 0.32], [0.5, 0.050, 0.0092, 4.5, 0.32], [0.7, 0.036, 0.0058, 2, 0.32], [0.88, 0.024, 0.0035, 0.5, 0.32], [0.97, 0.014, 0.002, 0, 0.36], [1, 0.004, 0.001, 0, 0.5]]
  const profile: ReadonlyArray<readonly [number, number]> = [[0, 0], [0.12, 0.42], [0.36, 0.5], [0.7, 0.24], [1, 0.02], [0.7, -0.16], [0.36, -0.42], [0.12, -0.38]]
  for (let k = 0; k < 3; k++) {
    const a = (k * 2 * Math.PI) / 3, c = Math.cos(a), n = Math.sin(a)
    const rings = S.map(([r, chord, thick, twist, ahead], i): C[] => profile.map(([u, v], j) => {
      const t = (twist * Math.PI) / 180, w = i === 0 ? Math.cos((j / 8) * 2 * Math.PI) * -0.5 * chord : (u - ahead) * chord, h = i === 0 ? Math.sin((j / 8) * 2 * Math.PI) * 0.5 * thick : v * thick
      // A little coned forward, so that it clears the tower.
      const x = h * Math.cos(t) - w * Math.sin(t) + r * r * 0.03, y = w * Math.cos(t) + h * Math.sin(t)
      return [x, y * c - r * n, y * n + r * c]
    }))
    for (let i = 1; i < rings.length; i++) for (let j = 0; j < 8; j++) { const q = (j + 1) % 8; b.quad(rings[i - 1][j], rings[i][j], rings[i][q], rings[i - 1][q], WHITE) }
  }
  // The spinner: a round nose ahead of the nacelle.
  const nose = [[-0.028, 0.030], [0.012, 0.034], [0.034, 0.024], [0.046, 0]], P = (i: number, j: number): C => [nose[i][0], nose[i][1] * Math.cos((j / 14) * 2 * Math.PI), nose[i][1] * Math.sin((j / 14) * 2 * Math.PI)]
  for (let i = 1; i < nose.length; i++) for (let j = 0; j < 14; j++) b.quad(P(i - 1, j), P(i - 1, j + 1), P(i, j + 1), P(i, j), WHITE)
  return smoothRound(b.geometry(), 50)
}

export function* windTurbineSteps(features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions): Steps<THREE.Group | null> {
  const mine = features.filter((f) => f.style.infra?.kind === 'turbine' && f.point)
  if (mine.length === 0) return null
  const L = localFrame(opts), towers: Placed[] = [], feet: Placed[] = [], nacelles: Placed[] = [], sizes: unknown[] = []
  const rotor = new THREE.InstancedMesh(rotorShape(), metalPaint('osm-turbine', 0.45, 0.02), mine.length)
  rotor.name = 'osm-furniture-turbine-rotors'
  const yaw = Math.PI / 2 - (prevailingWindDeg(opts.anchorLat) * Math.PI) / 180
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), spin = new THREE.Quaternion(), tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (-5 * Math.PI) / 180)
  let n = 0
  for (const f of mine) {
    const p = L.toLocal(f.point!)
    if (L.excluded(p)) continue
    const z = L.groundM(p)
    if (!Number.isFinite(z)) continue
    const s = turbineSize(f.style.infra!), foot = Math.max(0.25, 0.014 * s.hubM + 0.011 * s.rotorM), a = yaw + (variate(f.id, 1) - 0.5) * 0.12, D = s.rotorM
    towers.push({ ...p, z, sx: foot, sz: s.hubM - D * 0.018, yaw: a, id: f.id })
    if (D > 30) feet.push({ ...p, z, yaw: a + 1.9, sx: Math.max(0.6, foot / 2.15) })
    nacelles.push({ ...p, z: z + s.hubM, yaw: a, sx: D })
    q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), a).multiply(tilt).multiply(spin.setFromAxisAngle(new THREE.Vector3(1, 0, 0), variate(f.id, 2) * Math.PI * 2))
    const ahead = 0.047 * D
    rotor.setMatrixAt(n++, m.compose(new THREE.Vector3(p.x + Math.cos(a) * ahead, p.y + Math.sin(a) * ahead, z + s.hubM + ahead * 0.09), q, new THREE.Vector3(D / 2, D / 2, D / 2)))
    sizes.push({ id: f.id, hubM: Math.round(s.hubM), rotorM: Math.round(D), estimated: s.estimated })
  }
  if (n === 0) return null
  rotor.count = n
  rotor.computeBoundingSphere()
  yield
  const group = L.group('osm-wind-turbines'), paint = metalPaint('osm-turbine', 0.5, 0.05)
  group.userData.estimated = 'The way they face, and any size without a tag, are the usual ones: not measured.'
  group.userData.turbines = sizes
  for (const o of [copies('turbine-towers', towerShape(), towers, paint), copies('turbine-feet', footShape(), feet, paint), copies('turbine-nacelles', nacelleShape(), nacelles, paint), rotor]) if (o) group.add(o)
  return group
}
