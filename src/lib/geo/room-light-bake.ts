// ─── room-light-bake ──────────────────────────────────────────────────────────
// Light of a place under the ground, worked out once from its own lamps.
//
// The room is a grid of cells. A cell a wall, slab or column passes through is
// solid, and holds for each way a face can look only what comes from that side:
// that is what keeps light from leaking through a slab. Every open cell keeps what a surface
// looking each of six ways receives: straight from the lamps it can see, and
// from the walls the light has already met. Shadows, pools under the lamps and
// darker corners come out of that; nothing is painted in.
//
// PURE: no three.js. Runs in a worker (room-light.worker).

import { markIndoors } from './room-indoors'

export interface RoomLightInput {
  /** A house over the ground: its windows and doors. Then the third byte of `b` says how far indoors a cell lies (room-indoors). */
  shell?: Float32Array
  /** Triangles of what blocks light, nine numbers each, metres in the grid's own axes. */
  solids: Float32Array
  /** Lamps as points: x, y, z, share of one lamp's light. Below 0 the point only glows: a long lamp seen in a floor is a line. */
  lamps: Float32Array
  /** Low corner of the grid, metres, and its cells (y up). */
  min: [number, number, number]
  cells: [number, number, number]
  cellM: number
}

export interface RoomLight {
  /** Cells x · y · z, four bytes each: light on a face looking +x −x +y −y, square roots over `scale`. */
  a: Uint8Array
  /** +z −z, the lamp in the cell, and 255 where the cell is open. */
  b: Uint8Array
  scale: number
  ms: number
}

/** A lamp lights this far, metres: beyond it the walls' light is all there is. */
const REACH_M = 11
/** Share of the light a wall gives back. */
const BOUNCE = 0.62
const BOUNCES = 36
/** A lamp in a ceiling throws little light up. */
const UPWARD = 0.05
const DIRS: ReadonlyArray<readonly [number, number, number]> = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]

/** Marks the cells a triangle passes through, by sampling it finer than a cell. */
export function markSolids(tri: Float32Array, min: ReadonlyArray<number>, cells: ReadonlyArray<number>, cellM: number, out: Uint8Array): void {
  const [nx, ny, nz] = cells, step = cellM * 0.45
  for (let t = 0; t < tri.length; t += 9) {
    const ax = tri[t], ay = tri[t + 1], az = tri[t + 2]
    const ux = tri[t + 3] - ax, uy = tri[t + 4] - ay, uz = tri[t + 5] - az, vx = tri[t + 6] - ax, vy = tri[t + 7] - ay, vz = tri[t + 8] - az
    const nu = Math.max(1, Math.ceil(Math.hypot(ux, uy, uz) / step)), nv = Math.max(1, Math.ceil(Math.hypot(vx, vy, vz) / step))
    for (let i = 0; i <= nu; i++) {
      const p = i / nu, last = Math.ceil(nv * (1 - p))
      for (let j = 0; j <= last; j++) {
        const q = Math.min(j / nv, 1 - p)
        const x = Math.floor((ax + ux * p + vx * q - min[0]) / cellM), y = Math.floor((ay + uy * p + vy * q - min[1]) / cellM), z = Math.floor((az + uz * p + vz * q - min[2]) / cellM)
        if (x >= 0 && y >= 0 && z >= 0 && x < nx && y < ny && z < nz) out[x + nx * (y + ny * z)] = 1
      }
    }
  }
}

/** Is the straight way from one cell to another open? Neither end is asked. */
function clear(solid: Uint8Array, nx: number, nxy: number, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) * 1.25)
  for (let i = 1; i < n; i++) {
    const k = i / n, x = Math.round(x0 + dx * k), y = Math.round(y0 + dy * k), z = Math.round(z0 + dz * k)
    if ((x !== x0 || y !== y0 || z !== z0) && (x !== x1 || y !== y1 || z !== z1) && solid[x + nx * y + nxy * z]) return false
  }
  return true
}

export function bakeRoomLight(input: RoomLightInput): RoomLight {
  const t0 = performance.now(), { cells, cellM, min } = input, [nx, ny, nz] = cells, nxy = nx * ny, n = nxy * nz
  const solid = new Uint8Array(n)
  markSolids(input.solids, min, cells, cellM, solid)
  // Lamps, in the nearest open cell below them: a lamp sits in its ceiling.
  const at: Array<[number, number, number, number]> = [], glow = new Float32Array(n)
  for (let i = 0; i < input.lamps.length; i += 4) {
    const x = Math.floor((input.lamps[i] - min[0]) / cellM), z = Math.floor((input.lamps[i + 2] - min[2]) / cellM)
    let y = Math.floor((input.lamps[i + 1] - min[1]) / cellM)
    if (x < 0 || z < 0 || x >= nx || z >= nz || y < 0 || y >= ny) continue
    glow[x + nx * y + nxy * z] = 1
    for (let k = 0; k < 3 && y > 0 && solid[x + nx * y + nxy * z]; k++) y--
    if (solid[x + nx * y + nxy * z]) continue
    glow[x + nx * y + nxy * z] = 1
    if (input.lamps[i + 3] > 0) at.push([x, y, z, input.lamps[i + 3]])
  }
  const face = DIRS.map(() => new Float32Array(n))
  const reach = REACH_M / cellM, r2 = reach * reach, m2 = cellM * cellM
  for (const [lx, ly, lz, w] of at) {
    const R = Math.ceil(reach), x0 = Math.max(0, lx - R), x1 = Math.min(nx - 1, lx + R), y0 = Math.max(0, ly - R), y1 = Math.min(ny - 1, ly + R), z0 = Math.max(0, lz - R), z1 = Math.min(nz - 1, lz + R)
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = x + nx * y + nxy * z
      if (solid[i]) continue
      const dx = lx - x, dy = ly - y, dz = lz - z, d2 = dx * dx + dy * dy + dz * dz
      if (d2 > r2 || !clear(solid, nx, nxy, x, y, z, lx, ly, lz)) continue
      const d = Math.sqrt(d2) || 1, down = dy / d
      const e = (w * Math.max(UPWARD, 0.25 + 0.75 * down) * (1 - d2 / r2)) / Math.max(1.1, d2 * m2)
      if (dx > 0) face[0][i] += (e * dx) / d; else face[1][i] -= (e * dx) / d
      if (dy > 0) face[2][i] += (e * dy) / d; else face[3][i] -= (e * dy) / d
      if (dz > 0) face[4][i] += (e * dz) / d; else face[5][i] -= (e * dz) / d
    }
  }
  // A wall on side q shows its other face, q ^ 1, to the cell.
  // What the walls give back spreads through the open cells, and dies away into tunnels.
  const step = [1, -1, nx, -nx, nxy, -nxy]
  // A curved or a slanted wall is a stair of cells, and a step of it stands in the light of the cell in its
  // corner: that is no shadow. Beside a wall a cell has at least what its lit neighbours have.
  for (let pass = 0; pass < 2; pass++) for (const e of face) {
    const more: number[] = []
    for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
      const i = x + nx * y + nxy * z
      if (solid[i]) continue
      let wall = false, s = 0, w = 0
      for (const d of step) { const j = i + d; if (solid[j]) wall = true; else if (e[j] > 0) { s += e[j]; w++ } }
      if (wall && w > 1 && (s / w) * 0.9 > e[i]) more.push(i, (s / w) * 0.9)
    }
    for (let k = 0; k < more.length; k += 2) e[more[k]] = more[k + 1]
  }
  let air = new Float32Array(n), next = new Float32Array(n)
  const open: number[] = []
  for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) { const i = x + nx * y + nxy * z; if (!solid[i]) open.push(i) }
  const cellsOpen = Int32Array.from(open)
  for (let k = 0; k < BOUNCES; k++) {
    for (let c = 0; c < cellsOpen.length; c++) {
      const i = cellsOpen[c]
      let s = 0
      for (let q = 0; q < 6; q++) { const j = i + step[q]; s += solid[j] ? BOUNCE * (face[q ^ 1][i] + air[i]) : air[j] }
      next[i] = (s / 6) * 0.995
    }
    ;[air, next] = [next, air]
  }
  const sum = DIRS.map((_, q) => {
    const out = new Float32Array(n), e = face[q]
    for (let c = 0; c < cellsOpen.length; c++) {
      const i = cellsOpen[c], j = i + step[q], far = j + step[q]
      const ahead = solid[j] ? air[i] : far >= 0 && far < n && !solid[far] ? (air[j] + air[far]) / 2 : air[j]
      out[i] = e[i] + ahead
    }
    return out
  })
  // A solid cell is mixed in with its open neighbours when the shader reads between
  // cells. For a face looking one way it gets what the cell on that side has, so a
  // floor never borrows from the room below it; what is left, from beside it.
  DIRS.forEach((_, q) => {
    const out = sum[q], side = step.filter((_s, k) => k >> 1 !== q >> 1), has = new Uint8Array(n)
    for (let c = 0; c < cellsOpen.length; c++) has[cellsOpen[c]] = 1
    for (let pass = 0; pass < 4; pass++) {
      const now: number[] = [], v: number[] = []
      for (let z = 1; z < nz - 1; z++) for (let y = 1; y < ny - 1; y++) for (let x = 1; x < nx - 1; x++) {
        const i = x + nx * y + nxy * z
        if (has[i]) continue
        if (pass < 2) { if (has[i + step[q]]) { now.push(i); v.push(out[i + step[q]]) } continue }
        let s = 0, w = 0
        for (const d of side) if (has[i + d]) { s += out[i + d]; w++ }
        if (w > 0) { now.push(i); v.push(s / w) }
      }
      for (let k = 0; k < now.length; k++) { out[now[k]] = v[k]; has[now[k]] = 1 }
    }
  })
  // The brightest hundredth is let go: it lies against the lamps.
  const some: number[] = []
  for (let c = 0; c < cellsOpen.length; c += 7) { const v = Math.max(sum[0][cellsOpen[c]], sum[2][cellsOpen[c]], sum[4][cellsOpen[c]]); if (v > 0) some.push(v) }
  some.sort((p, q) => p - q)
  const top = some[Math.floor(some.length * 0.99)] ?? 1
  const a = new Uint8Array(n * 4), b = new Uint8Array(n * 4), byte = (v: number): number => Math.min(255, Math.round(255 * Math.sqrt(Math.min(1, v / top))))
  for (let i = 0; i < n; i++) {
    b[i * 4 + 2] = Math.min(255, Math.round(255 * Math.min(1, glow[i])))
    for (let q = 0; q < 4; q++) a[i * 4 + q] = byte(sum[q][i])
    b[i * 4] = byte(sum[4][i]); b[i * 4 + 1] = byte(sum[5][i]); b[i * 4 + 3] = solid[i] ? 0 : 255
  }
  if (input.shell) {
    const shell = new Uint8Array(n)
    markSolids(input.shell, min, cells, cellM, shell)
    const inside = markIndoors(solid, shell, cells, cellM)
    for (let i = 0; i < n; i++) b[i * 4 + 2] = inside[i]
  }
  return { a, b, scale: top, ms: performance.now() - t0 }
}

/** What a lit floor of the room gets, well lit but not under a lamp: the shader's measure of "normal". */
export function floorLight(r: RoomLight): number {
  const v: number[] = []
  for (let i = 0; i < r.b.length; i += 4 * 3) if (r.b[i + 3] && r.a[i + 2] > 8) v.push(r.a[i + 2])
  v.sort((p, q) => p - q)
  return ((v[Math.floor(v.length * 0.93)] ?? 128) / 255) ** 2
}
