// Per-scene animated stories for the explainer figures.
//
// Each scene describes its story as data (Scene.story): when each note /
// callout lights up, when each step of a strip appears, and a few extra beats
// on named roles of the drawing. Roles are plain classes in the SVG markup:
//   r-<role>     on the faces of a prism (Prism.cls) or on a mark
//   r-ghost      a group of marks that only exist while the story plays
//                (opacity 0 at rest, so the still picture is unchanged)
// The motion is CSS only (opacity, translate, scale, stroke-dashoffset and one
// integer counter), behind prefers-reduced-motion: no-preference and `.isx-on`
// (set by player.ts while the figure is on screen). With no motion the figure
// is exactly the still drawing; unrole() strips the roles for the .svg files.

export interface Beat { sel: string; kf: string; t: number; d: number; more: string }

export interface Story {
  /** Start time (s) of each note, by list position. Pin n follows note n. */
  notes?: number[]
  /** Start time (s) of each step of a strip. */
  steps?: number[]
  /** Start time of the legend and card (default: after the last beat). */
  end?: number
  /** Counters in the legend: position (1-based) → final value, ticking over [t, t + d]. */
  counts?: { li: number; to: number; t: number; d: number }[]
  beats?: Beat[]
  /** Extra @keyframes, already scoped by the scene (e.g. isx-vp-snap). */
  kf?: string
  /** Rows of the card that light up in turn (ids-inspector). */
  rows?: number[]
}

export const EASE = 'cubic-bezier(.2,.7,.2,1)'

/** One beat: `sel` (inside the figure) plays keyframes `kf` at `t` for `d` seconds. */
export const beat = (sel: string, kf: string, t: number, d = 0.6, more = ''): Beat => ({ sel, kf, t, d, more })

const r2 = (n: number) => Math.round(n * 100) / 100

export function storyCss(id: string, st: Story | undefined): string {
  if (!st) return ''
  const P = `.isx-on.isx-s-${id} `
  const rule = (sel: string, body: string) => `${sel.split(',').map((s) => P + s.trim()).join(',')}{${body}}`
  const anim = (kf: string, t: number, d: number, ease = EASE) => `animation:${kf} ${r2(d)}s ${ease} ${r2(t)}s both`
  const out: string[] = []
  let last = 0
  const seen = (t: number, d: number) => { last = Math.max(last, t + d) }
  out.push(rule('.fc', anim('isx-in', 0, 0.9)))
  st.notes?.forEach((t, i) => {
    const li = `.isx-notes li:nth-child(${i + 1})`
    out.push(rule(li, anim('isx-note', t, 0.5, 'ease-out')), rule(`${li}::after`, anim('isx-lit', t, 1.8, 'ease-out')))
    out.push(rule(`.pin.n${i + 1}`, anim('isx-pop', t, 0.5)))
    seen(t, 0.5)
  })
  st.steps?.forEach((t, i) => {
    const li = `.isx-flow li:nth-child(${i + 1})`
    out.push(rule(li, anim('isx-rise', t, 0.8)), rule(`${li}::after`, anim('isx-lit', t, 2, 'ease-out')))
    seen(t, 0.8)
  })
  st.rows?.forEach((t, i) => {
    const row = `.isx-card code:nth-of-type(${i + 1})`
    out.push(rule(row, anim('isx-note', t, 0.4, 'ease-out')), rule(`${row}::after`, anim('isx-lit', t, 1.2, 'ease-out')), rule(`${row} .isx-mk`, anim('isx-in', t + 0.45, 0.35)))
    seen(t, 0.8)
  })
  for (const b of st.beats ?? []) { out.push(rule(b.sel, anim(b.kf, b.t, b.d) + b.more)); seen(b.t, b.d) }
  const kf: string[] = []
  for (const c of st.counts ?? []) {
    const name = `isx-c-${id}-${c.li}`
    const b = `.isx-legend li:nth-child(${c.li}) b`
    out.push(rule(b, 'position:relative;color:transparent'), rule(`${b}::after`, `content:counter(isx-c);counter-reset:isx-c var(--isx-n);position:absolute;left:0;color:var(--lc-text);${anim(name, c.t, c.d, 'linear')}`))
    kf.push(`@keyframes ${name}{from{--isx-n:0}to{--isx-n:${c.to}}}`)
  }
  const end = st.end ?? last
  if (!st.rows) out.push(rule('.isx-card', anim('isx-side', end, 0.7)))
  out.push(rule('.isx-legend', anim('isx-note', end, 0.6, 'ease-out')))
  return `@media (prefers-reduced-motion:no-preference){${out.join('')}}${kf.join('')}${st.kf ?? ''}`
}

/**
 * The still drawing without the story's roles: drops `r-*` classes, unwraps
 * groups left without attributes and removes `r-ghost` groups entirely.
 */
export function unrole(svg: string): string {
  const out: string[] = []
  const stack: ('keep' | 'drop' | 'ghost')[] = []
  let ghost = 0
  let i = 0
  const re = /<(\/?)([a-zA-Z]+)([^>]*?)(\/?)>/g
  let m: RegExpExecArray | null
  while ((m = re.exec(svg))) {
    const text = svg.slice(i, m.index)
    if (!ghost) out.push(text)
    i = re.lastIndex
    const [all, close, tag, attrs, self] = m
    if (tag === 'g' && close) {
      const k = stack.pop()
      if (k === 'ghost') { ghost--; continue }
      if (!ghost && k === 'keep') out.push(all)
      continue
    }
    const cls = /\sclass="([^"]*)"/.exec(attrs)
    const isGhost = !!cls && /(^|\s)r-ghost(\s|$)/.test(cls[1])
    if (tag === 'g' && !close && !self) {
      if (ghost || isGhost) { stack.push('ghost'); ghost++; continue }
    }
    if (ghost) continue
    let a = attrs
    if (cls && /(^|\s)r-/.test(cls[1])) {
      const kept = cls[1].replace(/(^|\s)r-[\w-]+/g, '')
      a = kept ? attrs.replace(cls[0], ` class="${kept}"`) : attrs.replace(cls[0], '')
    }
    if (tag === 'g' && !close && !self) {
      if (!a.trim()) { stack.push('drop'); continue }
      stack.push('keep')
    }
    out.push(a === attrs ? all : `<${close}${tag}${a}${self}>`)
  }
  if (!ghost) out.push(svg.slice(i))
  return out.join('')
}
