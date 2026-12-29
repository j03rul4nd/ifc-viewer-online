// The photos that a scan has inside: how many of them are of this floor, and a
// button that brings them, each one to where its camera was.

import { useEffect, useMemo, useRef, useState } from 'react'
import { photosInside, type Inside, type InsidePhoto } from '../../../../lib/evidence/e57-photos'
import { whereOf } from '../../../../lib/evidence/facts'
import { mayPlace, nameOf, pageOf, seatOf, type Seat } from '../../../../lib/evidence/inside-scan'
import { paperOf } from '../../../../lib/evidence/paper'
import type { ScanFacts } from '../../../../lib/evidence/scan-cut'
import { fileOf } from '../../../../lib/evidence/store'
import type { Over, Proof } from '../../../../lib/evidence/types'
import { Quiet } from '../../ui'
import { useS } from './strings'

export interface Brought { photo: InsidePhoto; name: string; seat: Seat | null }
export const hasInside = (o: Pick<Over, 'name'>): boolean => /\.e57$/i.test(o.name)

export default function InsideScan({ o, proofs, busy, onBring, onMove }: { o: Over; proofs: readonly Proof[]; busy: boolean; onBring: (l: readonly Brought[]) => Promise<void>; /** They are here, and the scan was laid again. */ onMove: (l: ReadonlyMap<string, Seat>) => Promise<void> }) {
  const { t, many } = useS(), [got, setGot] = useState<{ of: string; inside: Inside; facts: ScanFacts } | null>(null), [going, setGoing] = useState(false), key = `${o.proof}|${o.page}`, alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useEffect(() => {
    let live = true
    void (async () => { const f = await fileOf(o.proof, 'original'), inside = f && await photosInside(f); if (!live || !inside?.n) return; const p = await paperOf(o.proof, o.name, o.page); if (live && typeof p === 'object' && p.scan) setGot({ of: key, inside, facts: p.scan }) })().catch(() => undefined)
    return () => { live = false }
  }, [key, o.proof, o.name, o.page])
  const its = useMemo(() => {
    if (got?.of !== key) return null
    // One that does not say its height goes with the first floor: it has to be somewhere.
    const all = got.inside.list.map((photo, i) => ({ photo, page: pageOf(photo, got.facts.floors) ?? 1, name: nameOf(o.name, photo, i), seat: seatOf(photo, got.facts, o) })), byName = new Map(proofs.map((p) => [p.name, p]))
    const mine = all.filter((x) => x.page === o.page), here = mine.flatMap((x) => { const p = byName.get(x.name); return p ? [{ ...x, p }] : [] })
    const moved = new Map(here.flatMap((x) => { const w = whereOf(x.p, null); return x.seat && mayPlace(x.p) && (!w || Math.hypot(w.value.x - x.seat.at.x, w.value.y - x.seat.at.y) > 0.01) ? [[x.p.id, x.seat] as const] : [] }))
    return { mine, left: mine.filter((x) => !byName.has(x.name)), moved, other: all.length - mine.length, bad: got.inside.n - got.inside.list.length }
  }, [got, key, o, proofs])
  if (!its || (!its.mine.length && !its.bad)) return null
  const run = (f: () => Promise<void>) => (): void => { if (going || busy) return; setGoing(true); void f().finally(() => { if (alive.current) setGoing(false) }) }
  const button = '!h-auto min-h-[44px] sm:!h-[34px] sm:min-h-0 mt-2', loose = its.left.filter((x) => !x.seat).length
  return (
    <div data-testid="site-inside" className="mt-5 text-[13.5px]">
      {its.mine.length > 0 && <p className="[overflow-wrap:anywhere]">{many('{{name}} has {{n}} photo of this floor inside/{{name}} has {{n}} photos of this floor inside', its.mine.length, { name: o.name })}{its.other > 0 && ` ${many('and {{n}} of another floor/and {{n}} of other floors', its.other)}`}</p>}
      {its.bad > 0 && <p className="text-[var(--text-dim)]">{many('{{n}} photo inside cannot be read/{{n}} photos inside cannot be read', its.bad)}</p>}
      {loose > 0 && <p className="text-[var(--text-dim)]">{many('{{n}} does not say where it was taken/{{n}} do not say where they were taken', loose)}</p>}
      {its.left.length > 0 ? <Quiet disabled={going || busy} className={button} onClick={run(() => onBring(its.left))}>{going ? t('Bringing them…') : t('Bring them, each one to its place')}</Quiet>
        : its.moved.size > 0 && <Quiet disabled={going || busy} className={button} onClick={run(() => onMove(its.moved))}>{t('Put them where the scan is now')}</Quiet>}
    </div>
  )
}
