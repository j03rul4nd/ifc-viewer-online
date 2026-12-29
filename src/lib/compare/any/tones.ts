// What a piece is in each version, for the eyes. The bands of the list
// (components/compare/any/many/Band.tsx) and the 3D (./many-stage.ts) say the same.

import { AWAY, DARK, NO_MODEL } from './many'

export type Tone = 'first' | 'new' | 'second' | 'third' | 'fourth' | 'away' | 'left' | 'dark' | 'none'
/** What a piece is in a version, for the eyes: as it began, new, another one, gone. */
export function tonesOf(mark: string): Tone[] {
  const l = [...mark], first = l.findIndex((c) => c !== AWAY && c !== NO_MODEL), here = l.findIndex((c) => c !== NO_MODEL)
  return l.map((c, i): Tone => (c === NO_MODEL ? 'none' : c === DARK ? 'dark' : c === AWAY ? (i > first ? 'left' : 'away') : c === 'A' ? (first > here ? 'new' : 'first') : (['second', 'third', 'fourth'] as const)[Math.min(2, c.charCodeAt(0) - 66)]))
}
