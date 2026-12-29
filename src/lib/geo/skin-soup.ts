// ─── skin-soup ────────────────────────────────────────────────────────────────
// building-soup whose quads can say what they are clad in: the numbers the
// facades' one material reads (store-skin-shader for shop fronts and signs,
// facade-shader's own window walls). Everything else in it is plain paint.
//
// PURE: numbers.

import { Soup, type P2, type RGB } from './building-soup'
import { SKIN, type SkinKind } from './store-skin-shader'

export interface Skin {
  kind: SkinKind
  tone: RGB
  /** Two sizes of the pattern, metres (duty for slats): see the shader. */
  p?: number; q?: number
  /** Ink, or the light of a band. */
  ink?: RGB
  seed?: number
}

/** A wall of windows as the street's houses have them. */
export interface WindowSkin { kind: 'windows'; tone: RGB; storeyM: number; bayM: number; windowM: number; code: number; ink: RGB }

export class SkinSoup extends Soup {
  /** aFacA, aFacB, aFacC, four numbers a vertex. */
  fa: number[] = []; fb: number[] = []; fc: number[] = []

  /** Fill up for what was drawn plain. */
  pad(): void {
    const n = (this.pos.length / 3) * 4
    while (this.fa.length < n) { this.fa.push(0, 0, 0, 0); this.fb.push(0, 0, 0, 0); this.fc.push(0, 0, 0, 0) }
  }

  /**
   * An upright quad from `a` to `b`, seen from its right hand. `u0` is where `a`
   * is along the whole wall, `length` how long that wall is; `own` measures
   * height from the quad's own foot instead of from the street.
   */
  face(a: P2, b: P2, z0: number, z1: number, s: Skin | WindowSkin, u0 = 0, length?: number): void {
    const l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l < 0.02 || z1 - z0 < 0.02) return
    this.pad()
    this.wall(a, b, z0, z1, s.tone)
    const u1 = u0 + l, L = length ?? u1
    const us = [u0, u1, u1, u0, u1, u0], zs = [z0, z0, z1, z0, z1, z1]
    if (s.kind === 'windows') {
      // The storeys count from the foot of the quad: the shader's ground floor ends there. Its numbers stop at 32.
      let G = z0
      while (G > 28) G -= s.storeyM
      const bay = L / Math.max(1, Math.round(L / s.bayM))
      for (let k = 0; k < 6; k++) { this.fa.push(us[k], zs[k], L, z1 + 1.25); this.fb.push(G, s.storeyM, bay, s.windowM); this.fc.push(s.ink[0], s.ink[1], s.ink[2], s.code) }
      return
    }
    const own = s.kind === 'screen' || s.kind === 'sign' || s.kind === 'display', ink = s.ink ?? s.tone
    for (let k = 0; k < 6; k++) {
      this.fa.push(us[k], own ? zs[k] - z0 : zs[k], L, own ? z1 - z0 : z1)
      this.fb.push(SKIN[s.kind], 0, s.p ?? 1, s.q ?? 1); this.fc.push(ink[0], ink[1], ink[2], ((s.seed ?? 0) % 250) / 8)
    }
  }

  /** A box hung on a wall or standing free: `skin` on its long faces, `body` on the rest. */
  board(c: P2, u: P2, half: number, thick: number, z0: number, z1: number, front: Skin, body: RGB, back: Skin | null = front): void {
    const v = { x: -u.y, y: u.x }, at = (i: number, j: number): P2 => ({ x: c.x + u.x * half * i + v.x * thick * j / 2, y: c.y + u.y * half * i + v.y * thick * j / 2 })
    const r = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)]
    this.face(r[0], r[1], z0, z1, front)
    if (back) this.face(r[2], r[3], z0, z1, back); else this.wall(r[2], r[3], z0, z1, body)
    this.wall(r[1], r[2], z0, z1, body); this.wall(r[3], r[0], z0, z1, body)
    this.quad([r[0].x, r[0].y, z1], [r[1].x, r[1].y, z1], [r[2].x, r[2].y, z1], [r[3].x, r[3].y, z1], body)
    this.quad([r[3].x, r[3].y, z0], [r[2].x, r[2].y, z0], [r[1].x, r[1].y, z0], [r[0].x, r[0].y, z0], body)
  }
}
