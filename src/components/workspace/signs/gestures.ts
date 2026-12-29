// ─── The gestures of the signs (docs/ALIVE.md) ────────────────────────────────
// One for each, that says what the thing does, made of its own lines: once, and
// it begins and ends in the still drawing. What moves is a copy over it, so the
// sign itself is never changed, and stopping one leaves nothing behind. This
// file is read after the page (./alive), never before it.

import type { SVGProps } from 'react'

const OUT = 'cubic-bezier(.22, 1, .36, 1)', IN = 'cubic-bezier(.4, 0, 1, 1)', SPRING = 'cubic-bezier(.34, 1.3, .64, 1)', WHOLE = 'inset(-9% -9% -9% -9%)', NS = 'http://www.w3.org/2000/svg'
/** Which parts (the lines in the order they are drawn; `F` is what is filled), how, in how long and after how long. */
type Move = readonly [parts: readonly number[], frames: Keyframe[], ms?: number, after?: number]
const F = 99

// ── The few ways a line moves ────────────────────────────────────────────────
/** It goes there, quickly, and comes back to its place. */
const go = (there: string, origin?: string): Keyframe[] => { const o = origin ? { transformOrigin: origin } : {}; return [{ transform: 'none', ...o, easing: 'ease-out' }, { transform: there, ...o, offset: 0.32, easing: OUT }, { transform: 'none', ...o }] }
/** It is not there, and comes from there. */
const come = (from: string): Keyframe[] => [{ opacity: 1, transform: 'none', easing: 'linear' }, { opacity: 0, transform: 'none', offset: 0.16, easing: 'step-end' }, { opacity: 0, transform: from, offset: 0.18, easing: OUT }, { opacity: 1, offset: 0.5, easing: OUT }, { opacity: 1, transform: 'none' }]
/** It is drawn again, from its beginning. */
const drawn: Keyframe[] = [{ opacity: 1, strokeDashoffset: 0, easing: 'linear' }, { opacity: 0, strokeDashoffset: 0, offset: 0.18, easing: 'step-end' }, { opacity: 0, strokeDashoffset: 1, offset: 0.2, easing: 'step-end' }, { opacity: 1, strokeDashoffset: 0.96, offset: 0.22, easing: OUT }, { opacity: 1, strokeDashoffset: 0 }]
const blink: Keyframe[] = [{ opacity: 1 }, { opacity: 0, offset: 0.3 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }]
const turn = (deg: number, x: number, y: number): Keyframe[] => go(`rotate(${deg}deg)`, `${x}px ${y}px`)

export const GESTURES: Readonly<Record<string, readonly Move[]>> = {
  // Things of ours
  project: [[[0], go('translateY(2px)'), 300], [[1, 4, 5], go('translateY(2.4px)'), 300, 50], [[2], go('translateY(2px)'), 300, 100]],
  model: [[[3], go('translateY(-4.7px)'), 420]],
  version: [[[1], go('translate(2.4px, 2.4px)'), 380]],
  group: [[[0, 1, 2], go('translate(-1px, .6px)'), 360], [[3, 4, 5], go('translate(1px, -.6px)'), 360]],
  option: [[[0, 1], drawn, 380], [[F], blink, 380]],
  compare: [[[0], [{ transform: 'none', easing: 'ease-in-out' }, { transform: 'translateX(-5.5px)', offset: 0.3, easing: 'ease-in-out' }, { transform: 'translateX(4px)', offset: 0.7, easing: 'ease-out' }, { transform: 'none' }], 420]],
  issue: [[[0, 1, 2], [{ transform: 'none', easing: 'ease-out' }, { transform: 'translateY(-2.3px)', offset: 0.45, easing: IN }, { transform: 'none', offset: 0.75 }, { transform: 'translateY(-.5px)', offset: 0.88 }, { transform: 'none' }], 380]],
  clash: [[[0], go('translate(-1.4px, -1.4px)'), 380], [[1], go('translate(1.4px, 1.4px)'), 380], [[F], blink, 380]],
  stage: [[[1], [{ transform: 'none', transformOrigin: '5.5px 8.5px' }, { transform: 'skewY(-8deg)', transformOrigin: '5.5px 8.5px', offset: 0.3 }, { transform: 'skewY(5deg)', transformOrigin: '5.5px 8.5px', offset: 0.65 }, { transform: 'none', transformOrigin: '5.5px 8.5px' }], 420]],
  find: [[[0, 1], [{ transform: 'none' }, { transform: 'translate(1.6px, -1px)', offset: 0.3 }, { transform: 'translate(-1.2px, .9px)', offset: 0.65 }, { transform: 'none' }], 420]],
  rule: [[[2], drawn, 320]],
  asked: [[[1, 4], blink, 240], [[2, 5], blink, 240, 70], [[3, 6], blink, 240, 140]],
  delivery: [[[3, 4], come('translateY(-6px)'), 380]],
  note: [[[2], drawn, 420]],
  scan: [[[2], come('translateX(3px)'), 340], [[3], come('translateX(-3px)'), 340]],
  place: [[[1], go('translateY(2.4px)'), 320], [[2], go('translateY(4.6px)'), 360]],
  walk: [[[1], drawn, 420], [[2], blink, 420]],
  plan: [[[3], drawn, 340]],
  scene: [[[0], go('translate(1.6px, 1.6px)'), 340], [[1], go('translate(-1.6px, 1.6px)'), 340], [[2], go('translate(-1.6px, -1.6px)'), 340], [[3], go('translate(1.6px, -1.6px)'), 340]],
  days: [[[5], blink, 220], [[4], blink, 220, 65], [[2], blink, 220, 130], [[3], blink, 220, 195]],
  service: [[[0], go('translateY(-1.8px)'), 360]],
  // Of the library: the ones that say a kind of thing, and the ones of the menu
  task: [[[1], drawn, 300]],
  document: [[[2], blink, 240], [[3], blink, 240, 60], [[4], blink, 240, 120]],
  photo: [[[1], go('scale(.6)', '12px 13px'), 260]],
  video: [[[0], go('translateX(1.4px)'), 280]],
  day: [[[0, 1], go('translateY(-1.3px)'), 280]],
  person: [[[0], go('translateY(-1px)'), 280]],
  meeting: [[[2], go('translateY(-1.6px)'), 280]],
  talk: [[[0], turn(-7, 4, 20), 300]],
  weather: [[[5], go('translateX(-1.4px)'), 360]],
  map: [[[1], go('scaleX(.35)', '12px 12px'), 400]],
  help: [[[1], go('scaleX(.88)', '12px 12px'), 320]],
  'layout-grid': [[[0], go('translate(1px, 1px)'), 300], [[1], go('translate(-1px, 1px)'), 300], [[2], go('translate(-1px, -1px)'), 300], [[3], go('translate(1px, -1px)'), 300]],
  'list-checks': [[[1], drawn, 260], [[0], drawn, 260, 90]],
  users: [[[2, 3], go('translateX(-1.6px)'), 300]],
  wrench: [[[0], turn(-14, 7, 17), 320]],
  settings: [[[0], turn(30, 12, 12), 380]],
  'life-buoy': [[[1, 2, 3, 4], turn(24, 12, 12), 360]],
  bell: [[[0, 1], [{ transform: 'none', transformOrigin: '12px 3px', easing: 'ease-out' }, { transform: 'rotate(13deg)', transformOrigin: '12px 3px', offset: 0.22 }, { transform: 'rotate(-9deg)', transformOrigin: '12px 3px', offset: 0.5 }, { transform: 'rotate(4deg)', transformOrigin: '12px 3px', offset: 0.75 }, { transform: 'none', transformOrigin: '12px 3px' }], 420]],
}

// ── Over the still drawing ────────────────────────────────────────────────────
const running = new WeakMap<Element, () => void>()
/** Copies of the lines of a drawing, one for each: ours are written in one go. */
function pieces(svg: Element, ours: boolean): Map<number, SVGElement> {
  const out = new Map<number, SVGElement>(), kids = [...svg.children].filter((c) => !c.hasAttribute('data-moving')) as SVGElement[]
  if (!ours) { kids.forEach((c, i) => out.set(i, c.cloneNode() as SVGElement)); return out }
  const lines = kids[kids.length - 1], filled = kids.length > 1 ? kids[0] : null
  if (filled) out.set(F, filled.cloneNode() as SVGElement)
  ;(lines?.getAttribute('d') ?? '').split(/(?=M)/).forEach((d, i) => { const c = lines.cloneNode() as SVGElement; c.setAttribute('d', d); out.set(i, c) })
  return out
}
/** The still one is not seen while its copy is, and it is by an animation: if it is stopped, or the page draws again, nothing is left. */
function over(svg: Element, ms: number): { g: SVGGElement; own: (a: Animation) => void } {
  running.get(svg)?.()
  const g = document.createElementNS(NS, 'g'), all: Animation[] = [...svg.children].map((c) => c.animate([{ visibility: 'hidden' }, { visibility: 'hidden' }], { duration: ms, fill: 'both' }))
  let done = false
  const stop = (): void => { if (done) return; done = true; if (running.get(svg) === stop) running.delete(svg); g.remove(); for (const a of all) a.cancel() }
  g.setAttribute('data-moving', ''); svg.append(g); running.set(svg, stop)
  all[0]?.finished.then(stop, stop); setTimeout(stop, ms + 600)
  return { g, own: (a) => { all.push(a) } }
}
// What is animated as such is drawn apart by the graphics card, a fraction of a
// pixel away, and a sign of 16 goes soft and then sharp again. By a value of ours
// it is drawn with the rest of the page: the first and the last frame are the
// still sign, dot by dot.
let ours: boolean | null = null
const VALUES = [['--sign-move', '<transform-list>', 'translate(0px)'], ['--sign-ink', '<number>', '1']] as const
const named = (): boolean => (ours ??= VALUES.every(([name, syntax, initialValue]) => { try { CSS.registerProperty({ name, syntax, initialValue, inherits: false }); return true } catch (e) { return (e as Error).name === 'InvalidModificationError' } }))
/** Not moved, said as the move that comes or goes: between two that are not alike the browser works out another thing, a dot away. */
const rest = (frames: Keyframe[]): string => { const m = frames.map((f) => String(f.transform ?? 'none')).find((t) => t !== 'none') ?? 'translate(0px)', kind = m.slice(0, m.indexOf('(')); return kind.startsWith('scale') ? `${kind}(1)` : kind === 'rotate' || kind === 'skewY' ? `${kind}(0deg)` : `${kind}(0px)` }
const move = (c: SVGElement, frames: Keyframe[], o: KeyframeAnimationOptions): Animation => {
  if (frames.some((f) => 'strokeDashoffset' in f)) { c.setAttribute('pathLength', '1'); c.setAttribute('stroke-dasharray', '1.05 1.5') }
  const origin = frames[0].transformOrigin; if (origin) c.style.transformOrigin = String(origin)
  if (!named()) return c.animate(frames, { ...o, fill: 'both' })
  // At its end it is whole, and not a dash as long as itself, or cut where it is not seen: that has another edge.
  const end = frames[frames.length - 1], whole = Number(end.strokeDashoffset) === 0 ? { strokeDasharray: 'none' } : end.clipPath === WHOLE ? { clipPath: 'none' } : null
  const own = (whole ? [...frames.slice(0, -1), { ...end, offset: 0.99 }, { ...end, ...whole }] : frames).map(({ transform, opacity, transformOrigin: _, ...f }) => ({ ...f, ...(transform === undefined ? {} : { '--sign-move': transform === 'none' ? rest(frames) : transform }), ...(opacity === undefined ? {} : { '--sign-ink': opacity }) }))
  if (frames.some((f) => 'transform' in f)) c.style.transform = 'var(--sign-move)'
  if (frames.some((f) => 'opacity' in f)) c.style.opacity = 'var(--sign-ink)'
  return c.animate(own as Keyframe[], { ...o, fill: 'both' })
}

/** The gesture of a sign, once. One that has none stays still. */
export function gesture(svg: Element, name: string, ours: boolean): boolean {
  const moves = GESTURES[name]; if (!moves) return false
  const end = Math.max(...moves.map(([, , ms = 300, after = 0]) => ms + after)), { g, own } = over(svg, end), of = pieces(svg, ours)
  g.append(...of.values())
  for (const [parts, frames, duration = 300, delay = 0] of moves) for (const p of parts) { const c = of.get(p); if (!c) continue; own(move(c, frames, { duration, delay })) }
  return true
}

// ── A state becomes the next one ─────────────────────────────────────────────
const el = (d: string, more: SVGProps<SVGPathElement> | Record<string, string>): SVGElement => { const c = document.createElementNS(NS, 'path'); c.setAttribute('d', d); for (const [k, v] of Object.entries(more)) c.setAttribute(k, String(v)); return c }
type Drawn = readonly [lines: string, filled?: string]
/** The same circle: it fills from below, or it closes and is ticked. Back is the reverse, and faster. */
export function become(svg: Element, from: Drawn, to: Drawn, colour: string, what: 'done' | 'back' | 'on', hinted: Drawn | null): void {
  const ms = what === 'done' ? 400 : what === 'on' ? 240 : 160, { g, own } = over(svg, ms), was = document.createElementNS(NS, 'g')
  const run = (c: SVGElement, frames: Keyframe[], duration = ms, delay = 0, easing = OUT): void => { own(move(c, frames, { duration, delay, easing })) }
  const split = (x: Drawn, more: Record<string, string> = {}): { fill: SVGElement | null; ring: SVGElement; rest: SVGElement[] } => { const [ring, ...rest] = x[0].split(/(?=M)/); return { fill: x[1] ? el(x[1], { fill: 'currentColor', stroke: 'none', ...more }) : null, ring: el(ring, more), rest: rest.map((d) => el(d, more)) } }
  const a = split(from), b = split(to)
  was.setAttribute('color', colour); was.setAttribute('stroke', 'currentColor'); was.style.color = colour
  was.append(...[a.fill, a.ring, ...a.rest].filter((x) => !!x)); g.append(was)
  if (what === 'done') {
    // The hand is on it, and the tick was already hinted.
    if (hinted) was.append(...split(hinted).rest)
    if (a.fill) run(a.fill, [{ opacity: 1 }, { opacity: 0 }], 160)
    // From its end, that is clockwise: as a clock closes.
    g.append(b.ring, ...b.rest)
    run(b.ring, [{ strokeDashoffset: -0.94 }, { strokeDashoffset: 0 }], 280)
    for (const t of b.rest) { run(t, [{ opacity: 0, strokeDashoffset: 1 }, { opacity: 1, strokeDashoffset: 0.9, offset: 0.1 }, { opacity: 1, strokeDashoffset: 0 }], 220, 130); own(move(t, [{ transform: 'scale(.86)', transformOrigin: '12px 12.5px' }, { transform: 'none' }], { duration: 270, delay: 130, easing: SPRING })) }
    run(was, [{ opacity: 1 }, { opacity: 0 }], 120, 200, 'linear')
    return
  }
  const come = [b.ring, ...b.rest]; if (b.fill) g.append(b.fill); g.append(...come)
  for (const c of come) run(c, [{ opacity: 0 }, { opacity: 1 }], what === 'on' ? 160 : ms, 0, 'linear')
  if (b.fill) run(b.fill, what === 'on' ? [{ clipPath: 'inset(100% -9% -9% -9%)' }, { clipPath: WHOLE }] : [{ opacity: 0 }, { opacity: 1 }])
  for (const t of a.rest) run(t, [{ strokeDashoffset: 0, opacity: 1 }, { strokeDashoffset: 0.9, opacity: 1, offset: 0.9 }, { strokeDashoffset: 1, opacity: 0 }], ms, 0, 'ease-in')
  if (a.fill) run(a.fill, what === 'on' ? [{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }] : [{ clipPath: WHOLE }, { clipPath: 'inset(100% -9% -9% -9%)' }])
  run(a.ring, [{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], ms, 0, 'linear')
}
