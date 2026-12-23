/**
 * Mouse habits from other programs. People arrive from Revit, SketchUp, Blender
 * or Rhino with the middle or right button in their fingers, and each of those
 * orbits and pans with a different one. A style only says what the MIDDLE and
 * RIGHT buttons do: left-click still selects and left-drag still turns (or holds
 * the map), so no style can leave somebody unable to move.
 */

export const NAV_STYLES = ['default', 'blender', 'sketchup', 'revit', 'rhino'] as const
export type NavStyle = (typeof NAV_STYLES)[number]
export type NavJob = 'orbit' | 'pan' | 'zoom' | 'look'
export type NavButton = 'left' | 'middle' | 'right'
export type NavMod = 'Shift' | 'Ctrl' | 'Alt'

/** Product names are not translated; `default` is (viewer:navStyle.default). */
export const NAV_STYLE_NAMES: Record<Exclude<NavStyle, 'default'>, string> = {
  blender: 'Blender', sketchup: 'SketchUp', revit: 'Revit / Navisworks', rhino: 'Rhino',
}

export interface NavRule { job: NavJob; button: 'middle' | 'right'; mods: readonly NavMod[] }

export const NAV_RULES: Record<NavStyle, readonly NavRule[]> = {
  default: [],
  blender: [
    { job: 'orbit', button: 'middle', mods: [] },
    { job: 'pan', button: 'middle', mods: ['Shift'] },
    { job: 'zoom', button: 'middle', mods: ['Ctrl'] },
  ],
  sketchup: [
    { job: 'orbit', button: 'middle', mods: [] },
    { job: 'pan', button: 'middle', mods: ['Shift'] },
  ],
  revit: [
    { job: 'pan', button: 'middle', mods: [] },
    { job: 'orbit', button: 'middle', mods: ['Shift'] },
  ],
  rhino: [
    { job: 'orbit', button: 'right', mods: [] },
    { job: 'pan', button: 'right', mods: ['Shift'] },
    { job: 'zoom', button: 'right', mods: ['Ctrl'] },
    { job: 'look', button: 'right', mods: ['Ctrl', 'Alt'] },
  ],
}

interface Mods { shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean }

/** What a press does in this style, or null where the viewer's own rules stand. */
export function navJob(style: NavStyle, button: NavButton, e: Mods): NavJob | null {
  const held = (['Shift', 'Ctrl', 'Alt'] as const)
    .filter((m) => (m === 'Shift' ? e.shiftKey : m === 'Alt' ? e.altKey : e.ctrlKey || e.metaKey))
  return NAV_RULES[style].find((r) => r.button === button && r.mods.length === held.length
    && r.mods.every((m) => held.includes(m)))?.job ?? null
}

const KEY = 'ifcv.nav.style'
let current: NavStyle | null = null

export function getNavStyle(): NavStyle {
  if (current) return current
  let saved: string | null = null
  try { saved = localStorage.getItem(KEY) } catch { /* private mode, or no DOM */ }
  current = NAV_STYLES.find((s) => s === saved) ?? 'default'
  return current
}

export function setNavStyle(style: NavStyle): void {
  current = style
  try { localStorage.setItem(KEY, style) } catch { /* kept for this visit */ }
}
