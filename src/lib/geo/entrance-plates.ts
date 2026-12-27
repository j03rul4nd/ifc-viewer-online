// ─── entrance-plates ──────────────────────────────────────────────────────────
// THE WORDS ON A STATION MOUTH: its number and its name, as mapped.
//
// One picture holds every plate of the district, so all of them are one draw
// call. It is as tall as the plates need and no taller, and the mouths nearest
// the project come first: past the cap a mouth shows its train and no words.
//
// The words are the survey's (`ref`, `name`). Nothing here is an operator's
// board: white on our own blue, the number on yellow, no symbol but a train.

import * as THREE from 'three'
import type { SignGlyph } from './entrance-style'
import type { P3 } from './street-solids'

/** Drawn in rows of 64, at three quarters of that in the picture. */
const PX = 1024, SCALE = 0.75, W = PX / SCALE, ROW = 64, STRIP_W = 384, CHIP_W = 128, STRIPS = 3
/** 126 names and 42 numbers in 8 MB, before mipmaps: 128 numbered exits round the largest terminus measured. */
const MAX_ROWS = 42
export const STRIP_ASPECT = STRIP_W / ROW
export const CHIP_ASPECT = CHIP_W / ROW

/** `centred`: a station's name on its platforms and over its doors, with `sub` under it. */
export type PlateWords = { ref?: string; name?: string; glyph?: SignGlyph; sub?: string; centred?: boolean }
interface Cell { x: number; y: number; w: number }

export class Plates {
  private pos: number[] = []; private nor: number[] = []; private uv: number[] = []
  private cells = new Map<string, { cell: Cell; words: PlateWords; chip: boolean }>()
  /** Rows of three strips and a chip. */
  private strips = 0
  private chips = 0

  get empty(): boolean { return this.pos.length === 0 }
  get triangles(): number { return this.pos.length / 9 }

  /** Where these words are in the picture; null when it is full. */
  private cell(words: PlateWords, chip: boolean): Cell | null {
    const id = `${chip}|${words.glyph ?? ''}|${words.ref ?? ''}|${words.name ?? ''}${words.centred ? `|${words.sub ?? ''}` : ''}`
    const had = this.cells.get(id)
    if (had) return had.cell
    const n = chip ? this.chips : this.strips, row = chip ? n : Math.floor(n / STRIPS)
    if (row >= MAX_ROWS) return null
    // The last one is for all that did not fit.
    if (!chip && n === MAX_ROWS * STRIPS - 1 && (words.ref || words.name)) return this.cell({ glyph: words.glyph }, false)
    const cell = chip ? { x: STRIPS * STRIP_W, y: row * ROW, w: CHIP_W } : { x: (n % STRIPS) * STRIP_W, y: row * ROW, w: STRIP_W }
    if (chip) this.chips++; else this.strips++
    this.cells.set(id, { cell, words, chip })
    return cell
  }

  /**
   * A plate between its lower left corner and the vectors along its foot and up
   * its side, read from the side `along × up` points to.
   */
  add(words: PlateWords, chip: boolean, foot: P3, along: P3, up: P3): boolean {
    const c = this.cell(words, chip) ?? (chip ? null : this.cell({ glyph: words.glyph }, false))
    if (!c) return false
    const at = (u: number, v: number): P3 => [foot[0] + along[0] * u + up[0] * v, foot[1] + along[1] * u + up[1] * v, foot[2] + along[2] * u + up[2] * v]
    const n: P3 = [along[1] * up[2] - along[2] * up[1], along[2] * up[0] - along[0] * up[2], along[0] * up[1] - along[1] * up[0]]
    const l = Math.hypot(...n) || 1
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      this.pos.push(...at(u, v)); this.nor.push(n[0] / l, n[1] / l, n[2] / l)
      // In rows for now: the picture's height is known at the end.
      this.uv.push((c.x + u * c.w) / W, c.y + (1 - v) * ROW)
    }
    return true
  }

  /** The mesh, or null where there is nothing to draw on (a worker, a test). */
  mesh(): THREE.Mesh | null {
    if (this.empty) return null
    const height = Math.max(1, Math.ceil(this.strips / STRIPS), this.chips) * ROW
    const map = paint([...this.cells.values()], height)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(this.pos), 3))
    g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(this.nor), 3))
    g.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(this.uv.map((v, i) => (i % 2 ? 1 - v / height : v))), 2))
    g.computeBoundingSphere()
    // A lit box: it reads by night, and by day the lamp in it hardly shows.
    const m = new THREE.MeshStandardMaterial({ map, roughness: 0.5, metalness: 0, ...(map ? { emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.32 } : { color: 0x08205c }) })
    m.name = 'osm-entrance-plates'
    const mesh = new THREE.Mesh(g, m)
    mesh.name = 'osm-street-access-plates'
    mesh.userData.noShadow = true
    return mesh
  }
}

function paint(cells: ReadonlyArray<{ cell: Cell; words: PlateWords; chip: boolean }>, height: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const cv = document.createElement('canvas')
  // Read from the pavement a plate fills the view: twice as fine, unless a whole centre of them makes the sheet too large.
  const fine = height * SCALE * 2 <= PX * 2 ? 2 : 1
  cv.width = PX * fine; cv.height = height * SCALE * fine
  const g = cv.getContext('2d')
  if (!g) return null
  g.scale(SCALE * fine, SCALE * fine)
  g.fillStyle = '#0b2a6b'; g.fillRect(0, 0, W, height)
  g.textBaseline = 'middle'
  const font = (px: number): string => `700 ${px}px system-ui, "Noto Sans CJK JP", "Noto Sans Thai", sans-serif`
  const fit = (s: string, px: number, room: number, least: number): number => {
    for (; px > least; px -= 2) { g.font = font(px); if (g.measureText(s).width <= room) break }
    g.font = font(px)
    return px
  }
  for (const { cell: { x, y, w }, words, chip } of cells) {
    g.save()
    g.beginPath(); g.rect(x, y, w, ROW); g.clip()
    let left = x + 10
    const number = (s: string, room: number): void => {
      fit(s, 44, room - 12, 20)
      const width = Math.max(48, g.measureText(s).width + 16)
      g.fillStyle = '#f5c518'; g.beginPath(); g.roundRect(left, y + 7, width, ROW - 14, 7); g.fill()
      g.fillStyle = '#10131a'; g.textAlign = 'center'; g.fillText(s, left + width / 2, y + ROW / 2 + 2)
      left += width + 10
    }
    if (chip) {
      g.fillStyle = '#f5c518'; g.fillRect(x, y, w, ROW)
      fit(words.ref ?? '', 50, w - 14, 20)
      g.fillStyle = '#10131a'; g.textAlign = 'center'; g.fillText(words.ref ?? '', x + w / 2, y + ROW / 2 + 3)
    } else if (words.centred) {
      g.fillStyle = '#ffffff'; g.textAlign = 'center'
      fit(words.name ?? '', words.sub ? 34 : 42, w - 24, 14)
      g.fillText(words.name ?? '', x + w / 2, y + (words.sub ? 24 : ROW / 2 + 2))
      if (words.sub) { fit(words.sub, 18, w - 24, 10); g.fillText(words.sub, x + w / 2, y + 51) }
    } else {
      if (words.glyph) { glyph(g, words.glyph, left, y + 8, ROW - 16); left += ROW - 16 + 10 }
      if (words.ref) number(words.ref, 110)
      if (words.name) {
        const room = x + w - 10 - left
        fit(words.name, 32, room, 17)
        g.fillStyle = '#ffffff'; g.textAlign = 'left'
        let s = words.name
        while (s.length > 3 && g.measureText(s).width > room) s = `${s.slice(0, -2).trimEnd()}…`
        g.fillText(s, left, y + ROW / 2 + 2)
      }
    }
    g.restore()
  }
  const map = new THREE.CanvasTexture(cv)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  return map
}

/** M, U or the front of a train, white, in a square of side `s`. */
function glyph(g: CanvasRenderingContext2D, kind: SignGlyph, x: number, y: number, s: number): void {
  g.fillStyle = '#ffffff'
  if (kind !== 'train') { g.font = `800 ${s}px system-ui, sans-serif`; g.textAlign = 'center'; g.fillText(kind, x + s / 2, y + s / 2 + 2); return }
  g.beginPath(); g.roundRect(x + s * 0.18, y, s * 0.64, s * 0.8, s * 0.14); g.fill()
  g.fillStyle = '#0b2a6b'; g.beginPath(); g.roundRect(x + s * 0.27, y + s * 0.13, s * 0.46, s * 0.27, s * 0.05); g.fill()
  for (const k of [0.33, 0.67]) { g.beginPath(); g.arc(x + s * k, y + s * 0.6, s * 0.065, 0, 2 * Math.PI); g.fill() }
  g.strokeStyle = '#ffffff'; g.lineWidth = s * 0.08
  for (const k of [-1, 1]) { g.beginPath(); g.moveTo(x + s * (0.5 + k * 0.2), y + s * 0.84); g.lineTo(x + s * (0.5 + k * 0.36), y + s); g.stroke() }
}
