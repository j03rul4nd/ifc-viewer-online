// The photos of the ground, on the bar of days: each one on the day it was taken.
// The bar only says that they are there and when; they are seen on their own page,
// with the day already chosen. docs/OWN_RESOURCES.md, "The days on the bar".

import { drawingsOf } from '../../../../../lib/evidence/own/said'
import type { Dated } from '../../../../../lib/evidence/own/then'
import { dayAt } from '../../../../../lib/evidence/own/times'
import type { Row } from '../../../../../lib/evidence/rows'
import { addSource, type Lane } from '../lanes'
import { peopleT, type P } from './strings'

addSource({ kind: 'ground', name: (lang) => peopleT(lang, 'Photos of the ground'), at: 45 })
addSource({ kind: 'maps', name: (lang) => peopleT(lang, 'Maps with days'), at: 46 })

/** One mark a day, with the names of what was taken on it. What nobody has put a day on is not on the bar. */
export function groundLane(p: P, rows: readonly Row[], first: string, last: string, open: (day: string) => void): Lane | null {
  const by = new Map<string, string[]>()
  for (const d of drawingsOf(rows)) if (d.on && d.day >= first && d.day <= last) by.set(d.day, [...(by.get(d.day) ?? []), d.name])
  if (!by.size) return null
  const said = (l: string[]): string => (l.length > 1 ? p.many('{{name}} and {{n}} more/{{name}} and {{n}} more', l.length - 1, { name: l[0] }) : l[0])
  return { id: 'ground', label: p.t('Photos of the ground'), kind: 'ground', marks: [...by].sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, l]) => ({ id: `ground:${day}`, day, tone: 'plain' as const, label: said(l), onPress: () => open(day) })) }
}

/** From which day to which one a map has something: nearly always it is each day, and a mark on each one would say nothing. Pressed, it is seen as it was on the last of them that is on the bar. */
export function mapsLane(p: P, dated: readonly Dated[], first: string, last: string, open: (day: string) => void): Lane | null {
  const bands = dated.flatMap((d) => { const a = dayAt(d.t.first), z = dayAt(d.t.last), from = a > first ? a : first, to = z < last ? z : last; return from <= to ? [{ id: `maps:${d.id}`, label: d.name, from, to, onPress: () => open(to) }] : [] })
  return bands.length ? { id: 'maps', label: p.t('Maps with days'), kind: 'maps', marks: [], bands } : null
}
