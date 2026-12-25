// ─── ski-signs ────────────────────────────────────────────────────────────────
// Boards with a mapped name: the lift's over its gate, the hut's on its front. One sheet of
// text and one draw call for the whole resort. Plain letters on a plain board: no logo.

import * as THREE from 'three'

export interface SignText {
  text: string
  /** Middle of the board; it faces +z. */
  at: THREE.Matrix4
  /** Height of the board, metres; it is as long as its words. */
  h: number
  wood?: boolean
}

export interface BuiltSigns { mesh: THREE.Mesh; triangles: number; dispose(): void }

const SHEET_W = 1024, ROW = 64
/** Rows the sheet may have: past them the rest go without a board. */
const MAX_ROWS = 64

/** Where each board lies on the sheet: rows filled left to right. Pure. */
export function signLayout(widths: readonly number[], sheetW = SHEET_W, maxRows = MAX_ROWS): { cells: Array<{ x: number; row: number } | null>; rows: number } {
  let x = 0, row = 0
  const cells = widths.map((w) => {
    if (x + w > sheetW) { x = 0; row++ }
    if (row >= maxRows || w > sheetW) return null
    const c = { x, row }
    x += w
    return c
  })
  return { cells, rows: Math.min(maxRows, row + 1) }
}

export function buildSkiSigns(signs: readonly SignText[]): BuiltSigns | null {
  if (signs.length === 0 || typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  const g = canvas.getContext('2d')
  if (!g) return null
  const font = '600 36px system-ui, sans-serif'
  g.font = font
  const words = signs.map((s) => (s.text.length > 34 ? `${s.text.slice(0, 33)}…` : s.text))
  const widths = words.map((t) => Math.min(SHEET_W, Math.ceil(g.measureText(t).width) + 44))
  const { cells, rows } = signLayout(widths)
  canvas.width = SHEET_W; canvas.height = THREE.MathUtils.ceilPowerOfTwo(rows * ROW)
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], v = new THREE.Vector3(), n = new THREE.Vector3()
  signs.forEach((s, i) => {
    const c = cells[i]
    if (!c) return
    const w = widths[i], y = c.row * ROW
    g.fillStyle = s.wood ? '#4a3627' : '#1d3348' // theme-allow-color: 3D scene material
    g.fillRect(c.x, y, w, ROW)
    g.strokeStyle = s.wood ? '#c9b18c' : '#e8edf1' // theme-allow-color: 3D scene material
    g.lineWidth = 3
    g.strokeRect(c.x + 5, y + 5, w - 10, ROW - 10)
    g.fillStyle = s.wood ? '#f0e4cc' : '#ffffff' // theme-allow-color: 3D scene material
    g.fillText(words[i], c.x + w / 2, y + ROW / 2 + 2)
    const hw = (s.h * w) / ROW / 2, hh = s.h / 2
    const u0 = (c.x + 1) / SHEET_W, u1 = (c.x + w - 1) / SHEET_W, v0 = 1 - (y + ROW - 1) / canvas.height, v1 = 1 - (y + 1) / canvas.height
    n.set(0, 0, 1).transformDirection(s.at)
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]] as const) {
      v.set(a * hw, b * hh, 0).applyMatrix4(s.at)
      pos.push(v.x, v.y, v.z); nor.push(n.x, n.y, n.z); uv.push(a < 0 ? u0 : u1, b < 0 ? v0 : v1)
    }
  })
  if (pos.length === 0) return null
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4
  // One side: each board hangs on a wall or on the beam over a gate.
  const mat = new THREE.MeshLambertMaterial({ map })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.name = 'ski-signs'
  return { mesh, triangles: pos.length / 9, dispose() { mesh.removeFromParent(); geo.dispose(); mat.dispose(); map.dispose() } }
}
