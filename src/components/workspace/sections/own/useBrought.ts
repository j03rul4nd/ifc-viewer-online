// What was brought, ready to be drawn on any plan of the project: the drawings
// in their place, and the maps that go over the ground.

import { useEffect, useMemo, useState } from 'react'
import type { Frame } from '../../../../lib/evidence/frame'
import { ownProvider, type OwnGround } from '../../../../lib/evidence/own-ground'
import { lookOf, type Look } from '../../../../lib/evidence/own/drawing'
import { asOf } from '../../../../lib/evidence/own/days'
import { besideOf, drawingsOf, laidOn, type BroughtSaid, type Drawing } from '../../../../lib/evidence/own/said'
import { seatOn } from '../../../../lib/evidence/own/seat'
import type { Row } from '../../../../lib/evidence/rows'
import type { OverMap, Sheet } from '../site/PlanView'

/** A drawing on a plan. Null: from what is known, there is no place for it here. */
export function sheetOf(d: Pick<Drawing, 'id' | 'corners' | 'pins' | 'opacity' | 'cut'>, l: Look, frame: Frame): Sheet | null {
  const like = { id: d.id, url: l.url, ink: l.ink, tall: l.tall, lines: l.lines, opacity: d.opacity, cut: d.cut }
  if (d.corners) { const s = seatOn(d.corners, frame); return s && { ...like, seat: s, placement: { scale: Math.hypot(s.a.x, s.a.y), rotation: Math.atan2(s.a.y, s.a.x), x: s.o.x, y: s.o.y } } }
  const p = laidOn(d.pins, frame)?.placement; return p ? { ...like, placement: p } : null
}
export interface Brought {
  drawings: Drawing[]; sheets: Sheet[]; /** Its file is not in this browser, or cannot be drawn. */ gone: ReadonlySet<string>; /** Still being read. */ coming: ReadonlySet<string>
  /** Maps over the ground, the lowest first. */ maps: OverMap[]
  beside: ReadonlyMap<string, Partial<BroughtSaid>>
}
const NO_ROWS: readonly Row[] = []
export function useBrought(rows: readonly Row[] = NO_ROWS, own: readonly OwnGround[], frame: Frame | null, /** As the ground was that day; '' is all, as they are in the list. */ day = ''): Brought {
  const [looks, set] = useState<ReadonlyMap<string, Look | null>>(new Map()), drawings = useMemo(() => drawingsOf(rows), [rows]), beside = useMemo(() => besideOf(rows), [rows]), on = useMemo(() => { const l = drawings.filter((d) => d.on); return day ? asOf(l, day) : l }, [drawings, day]), key = on.map((d) => `${d.proof}|${d.page}`).join()
  useEffect(() => { let live = true; for (const d of on) void lookOf(d.proof, d.name, d.page).then((l) => { if (live) set((m) => new Map(m).set(`${d.proof}|${d.page}`, typeof l === 'string' ? null : l)) }); return () => { live = false } }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => ({
    drawings, beside, sheets: frame ? on.flatMap((d) => { const l = looks.get(`${d.proof}|${d.page}`); return (l && sheetOf(d, l, frame)) || [] }) : [], gone: new Set(on.flatMap((d) => (looks.get(`${d.proof}|${d.page}`) === null ? [d.id] : []))),
    coming: new Set(on.flatMap((d) => (looks.has(`${d.proof}|${d.page}`) ? [] : [d.id]))),
    maps: own.flatMap((g) => { const b = beside.get(g.id), source = b?.over && b.on !== false ? ownProvider(g) : null; return source ? [{ m: { id: g.id, source, opacity: b!.opacity ?? 1 }, up: b!.up ?? 0 }] : [] }).sort((a, b) => a.up - b.up).map((x) => x.m),
  }), [drawings, on, looks, beside, own, frame])
}
