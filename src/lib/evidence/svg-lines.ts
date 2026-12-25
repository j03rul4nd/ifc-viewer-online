// ─── The lines of an SVG ─────────────────────────────────────────────────────
// A plan that arrives as SVG is drawn as a picture, and with only a picture
// nobody can say whether it lies on the right columns. Here its lines are read
// as text: nothing of it is put in the page, so nothing of it runs. A curve goes
// as the straight line between its ends, which is enough to compare corners.

type M = readonly [number, number, number, number, number, number]
const ONE: M = [1, 0, 0, 1, 0, 0]
const by = (m: M, n: M): M => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]]
const numbers = (s: string | null): number[] => (s?.match(/[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) ?? []).map(Number)

/** What `transform` says, one after another. */
export function matrixOf(s: string | null): M {
  let m: M = ONE
  for (const [, how, inside] of (s ?? '').matchAll(/(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g)) {
    const n = numbers(inside), a = ((n[0] ?? 0) * Math.PI) / 180, c = Math.cos(a), z = Math.sin(a)
    m = by(m, how === 'matrix' ? (n.length === 6 ? (n as unknown as M) : ONE) : how === 'translate' ? [1, 0, 0, 1, n[0] ?? 0, n[1] ?? 0] : how === 'scale' ? [n[0] ?? 1, 0, 0, n[1] ?? n[0] ?? 1, 0, 0]
      : how === 'skewX' ? [1, 0, Math.tan(a), 1, 0, 0] : how === 'skewY' ? [1, Math.tan(a), 0, 1, 0, 0] : by(by([1, 0, 0, 1, n[1] ?? 0, n[2] ?? 0], [c, z, -z, c, 0, 0]), [1, 0, 0, 1, -(n[1] ?? 0), -(n[2] ?? 0)]))
  }
  return m
}

const TAKES: Record<string, number> = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 }
/** The two flags of an arc may be written stuck to what follows: "0 0128". */
const arcs = (s: string): number[] => [...s.matchAll(/([-+]?[\d.]+(?:e[-+]?\d+)?)[\s,]*([-+]?[\d.]+(?:e[-+]?\d+)?)[\s,]*([-+]?[\d.]+(?:e[-+]?\d+)?)[\s,]*([01])[\s,]*([01])[\s,]*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)[\s,]*([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/gi)].flatMap((m) => m.slice(1, 8).map(Number))

/** Four numbers for each line of a path. */
export function pathLines(d: string): number[] {
  const out: number[] = []; let x = 0, y = 0, x0 = 0, y0 = 0
  const to = (nx: number, ny: number): void => { if (nx !== x || ny !== y) out.push(x, y, nx, ny); x = nx; y = ny }
  for (const [, c, rest] of d.matchAll(/([mlhvcsqtaz])([^mlhvcsqtaz]*)/gi)) {
    const k = c.toLowerCase(), rel = k === c, n = k === 'a' ? arcs(rest) : numbers(rest), step = TAKES[k]
    if (k === 'z') { to(x0, y0); continue }
    for (let i = 0; i + step <= n.length; i += step) {
      const e = n.slice(i, i + step), bx = rel ? x : 0, by0 = rel ? y : 0
      if (k === 'm' && i === 0) { x = x0 = bx + e[0]; y = y0 = by0 + e[1] } else if (k === 'h') to(bx + e[0], y); else if (k === 'v') to(x, by0 + e[0]); else to(bx + e[step - 2], by0 + e[step - 1])
    }
  }
  return out
}

/** What is there to be used elsewhere, and is not drawn where it is written. */
const NOT_SEEN = new Set(['defs', 'symbol', 'clipPath', 'mask', 'pattern', 'marker', 'text', 'style', 'metadata', 'title', 'desc'])
const hidden = (e: Element): boolean => e.getAttribute('display') === 'none' || /display\s*:\s*none/.test(e.getAttribute('style') ?? '')

function own(e: Element): number[] {
  const v = (n: string): number => numbers(e.getAttribute(n))[0] ?? 0, name = e.localName
  if (name === 'line') return [v('x1'), v('y1'), v('x2'), v('y2')]
  if (name === 'path') return pathLines(e.getAttribute('d') ?? '')
  if (name === 'rect') { const x = v('x'), y = v('y'), w = v('width'), h = v('height'); return w > 0 && h > 0 ? [x, y, x + w, y, x + w, y, x + w, y + h, x + w, y + h, x, y + h, x, y + h, x, y] : [] }
  if (name !== 'polyline' && name !== 'polygon') return []
  const p = numbers(e.getAttribute('points')), out: number[] = []
  for (let i = 0; i + 3 < p.length; i += 2) out.push(p[i], p[i + 1], p[i + 2], p[i + 3])
  if (name === 'polygon' && p.length > 5) out.push(p[p.length - 2], p[p.length - 1], p[0], p[1])
  return out
}

/**
 * The lines of a drawing that is seen `w` by `h`, in widths of the sheet and
 * with the height upwards, as the ones of a PDF. Empty when there are more than `most`.
 */
export function svgLines(svg: Element, w: number, h: number, most: number): Float32Array {
  const box = numbers(svg.getAttribute('viewBox')), out: number[] = []; let start: M = ONE
  if (box.length === 4 && box[2] > 0 && box[3] > 0) {
    // As the browser fits it: whole and centred, unless it is told to stretch it.
    const sx = w / box[2], sy = h / box[3], none = /none/.test(svg.getAttribute('preserveAspectRatio') ?? ''), k = Math.min(sx, sy)
    start = none ? [sx, 0, 0, sy, -box[0] * sx, -box[1] * sy] : [k, 0, 0, k, (w - box[2] * k) / 2 - box[0] * k, (h - box[3] * k) / 2 - box[1] * k]
  }
  // Without going into itself: a drawing may have thousands of groups, one inside another.
  const left: Array<{ e: Element; m: M }> = [...svg.children].map((e) => ({ e, m: start }))
  while (left.length) {
    const { e, m } = left.pop()!
    if (NOT_SEEN.has(e.localName) || hidden(e)) continue
    const at = by(m, matrixOf(e.getAttribute('transform'))), l = own(e)
    // A white page under everything is not a line of the plan.
    if (!(e.localName === 'rect' && e.parentElement === svg && l.length && Math.abs(l[2] - l[0]) * at[0] >= w * 0.999)) for (let i = 0; i < l.length; i += 2) out.push((at[0] * l[i] + at[2] * l[i + 1] + at[4]) / w, -(at[1] * l[i] + at[3] * l[i + 1] + at[5]) / w)
    if (out.length > most * 4) return new Float32Array(0)
    // An SVG inside another has its own box: what it has is not measured.
    if (e.localName !== 'svg') for (const c of e.children) left.push({ e: c, m: at })
  }
  return Float32Array.from(out.every(Number.isFinite) ? out : [])
}
