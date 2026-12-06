// Colours of the isometric explainers, derived only from the landing tokens
// (--lc-*, scripts/seo/landing-chrome.ts), so the drawings follow the page's
// light/dark switch and the landings keep "colours live only in the token blocks".
//
// One theme-dependent value, --x-n (the light neutral a material starts from),
// then every material is a color-mix of tokens; the two side tones mix toward
// --lc-shadow. Three tones per material: top, lit side, shaded side.

import { THEMES } from '../seo/landing-chrome'

const mix = (a: string, pct: number, b: string) => `color-mix(in srgb,${a} ${pct}%,${b})`
const T = (t: string) => `var(--lc-${t})`
const N = 'var(--x-n)'

/** Top-face colour of each material code. */
export const MATERIALS: Record<string, { top: string; label: string }> = {
  c: { top: mix(N, 42, T('canvas')), label: 'context' },
  w: { top: N, label: 'wall' },
  s: { top: mix(N, 76, T('canvas')), label: 'slab' },
  b: { top: mix(N, 74, T('warn')), label: 'structure' },
  d: { top: mix(T('accent-text'), 78, N), label: 'duct' },
  p: { top: mix(T('accent-text'), 40, N), label: 'pipe' },
  g: { top: mix(N, 72, T('accent-text')), label: 'glass' },
  o: { top: mix(N, 58, T('warn')), label: 'door' },
  f: { top: mix(N, 78, T('text-3')), label: 'fixture' },
  P: { top: mix(T('ok'), 82, N), label: 'pass' },
  F: { top: mix(T('danger'), 84, N), label: 'fail' },
  U: { top: mix(N, 62, T('text-3')), label: 'untested' },
  M: { top: mix(T('warn'), 80, N), label: 'partial' },
  T: { top: mix(T('danger'), 45, N), label: 'tolerance' },
}

export function tones(top: string): [string, string, string] {
  return [top, mix(top, 80, T('shadow')), mix(top, 62, T('shadow'))]
}

export const NEUTRAL = {
  dark: `--x-n:${mix(T('text'), 86, T('canvas'))}`,
  light: `--x-n:${mix(T('panel'), 92, T('line'))}`,
}

/** CSS of a drawing: materials, cut poché and the mark roles, all from tokens. */
export function drawingCss(): string {
  const r: string[] = []
  for (const [k, m] of Object.entries(MATERIALS)) {
    const t = tones(m.top)
    r.push(`.isx .${k}0{fill:${t[0]}}.isx .${k}1{fill:${t[1]}}.isx .${k}2{fill:${t[2]}}`)
  }
  r.push(`.isx .k{fill:${mix(T('text-2'), 62, T('canvas'))}}.isx .fc path{stroke:${T('shadow')}}`)
  r.push(`.isx{${NEUTRAL.dark};--x-ok:${T('ok')};--x-danger:${T('danger')};--x-warn:${T('warn')};--x-accent:${T('accent-text')};--x-text:${T('text')};--x-text2:${T('text-2')};--x-line:${T('line')};--x-panel:${T('panel')};--x-canvas:${T('canvas')};--x-shadow:${T('shadow')};--x-white:${T('on-accent')}}`)
  r.push(`@media (prefers-color-scheme: light){:root:not([data-theme="dark"]) .isx{${NEUTRAL.light}}}:root[data-theme="light"] .isx{${NEUTRAL.light}}`)
  return r.join('')
}

/** Token block for a standalone .svg file (a landing already has its own). */
export function standaloneTokens(): string {
  const block = (t: Record<string, string>) => Object.entries(t).map(([k, x]) => `--lc-${k}:${x}`).join(';')
  return `:root{${block(THEMES.dark)}}@media (prefers-color-scheme: light){:root{${block(THEMES.light)}}}`
}
