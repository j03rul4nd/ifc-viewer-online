// The pieces that are seen and not read, in every state, for /workspace/kit.

import { useState, type ReactNode } from 'react'
import type { Spot } from '../../../../lib/covers/spots'
import Changed from './Changed'
import { PinLayer, type Pin } from './ModelMap'
import Num from './Number'
import PlacesList from './Places'
import Load from './Load'
import type { DayLoad } from '../../../../lib/workspace/work/days'
import type { Entry } from '../../../../lib/workspace/work/work-all'
import Trend from './Trend'
import type { Point } from '../../../../lib/workspace/round/points'

const step = (fixed: number, same: number, fresh: number, gone = 0, unknown = 0, before: number | null = fixed + same + gone) => ({ fixed, same, new: fresh, gone, unknown, now: same + fresh + unknown, names: same > 100 ? same + fresh - 1 : 0, before }), none = (): void => undefined
const PINS: Pin[] = [1, 2, 3, 4, 5, 6].map((n) => ({ id: `p${n}`, n, label: `The wall ${n} crosses the duct`, parts: [] }))
const AT = new Map<string, Spot[]>([['p1', [{ x: 0.3, y: 0.5 }]], ['p2', [{ x: 0.32, y: 0.52 }]], ['p3', [{ x: 0.02, y: 0.03 }]], ['p4', [{ x: 0.7, y: 0.4, behind: true }, { x: 0.8, y: 0.7 }, { x: 0.6, y: 0.8 }]], ['p5', [{ x: 0.98, y: 0.95, behind: true }]], ['p6', []]])

const trend = (...l: Array<number | null>): Point[] => l.map((value, i) => ({ key: `d${i}`, label: `v${i + 1}`, at: `2026-0${i + 1}-14`, value, things: Array.from({ length: value ?? 0 }, (_, n) => `${n}`) }))
const load = (...l: number[]): DayLoad[] => l.map((n, i) => ({ day: `2026-06-${String(i < 5 ? i + 1 : i + 3).padStart(2, '0')}`, week: i < 5 ? 0 : 1, list: Array.from({ length: n }, (_, k) => ({ key: `${i}-${k}` }) as Entry) }))
export default function SeenParts({ Part }: { Part: (p: { name: string; children: ReactNode }) => JSX.Element }) {
  const [lit, setLit] = useState<string | null>(null), block = <span className="block w-[74px] h-[56px] rounded-[6px] bg-[var(--surface-2)]" />
  return <>
    <Part name="What a version did">
      <Changed marks={{ added: 2, changed: 1, removed: 1 }} step={step(6, 3, 2, 1)} full onGo={none} />
      <Changed marks={{ added: 201, changed: 681, removed: 41, reshaped: 680 }} step={step(2, 756, 157, 28)} onGo={none} />
      <Changed marks={{ added: 0, changed: 12, removed: 0, reshaped: 12 }} step={step(900, 0, 0)} note="All of it moved 2 m" onGo={none} />
      <Changed marks={{ added: 1, changed: 0, removed: 0 }} step={step(0, 0, 900)} onGo={none} />
      <Changed marks={null} step={step(1, 2, 0, 0, 4, null)} full onGo={none} />
    </Part>
    <Part name="One person, two weeks"><Load name="Ana" days={load(0, 2, 1, 0, 0, 0, 9, 1, 0, 3)} today="2026-06-02" chosen="2026-06-03" onPick={none} /></Part>
    <Part name="How it goes"><div className="flex flex-wrap gap-8"><Trend part="Architecture" points={trend(41, 18, 4)} onOpen={none} /><Trend part="Structure" points={trend(0, 0, 900)} onOpen={none} /><Trend part="Air" points={trend(0, 0, 0)} onOpen={none} /><Trend part="Water, with one version that is not here" points={trend(12, 9, null, 14, 7)} onOpen={none} /></div></Part>
    <Part name="The pins of a picture">
      <div className="relative w-full max-w-[560px] aspect-[8/5] rounded-[8px] bg-[var(--surface-2)]"><PinLayer at={AT} pins={PINS} lit={lit} onLit={setLit} onGo={none} /></div>
      <div className="flex gap-2"><Num n={1} /><Num n={2} on /><Num n={4} how="behind" /><Num n={6} how="none" /><Num n={12} /></div>
    </Part>
    <Part name="Ways in"><PlacesList label="Inside" list={[{ id: 'a', name: 'Photos', says: '128 photos', at: '2', piece: <>{block}{block}{block}</>, onOpen: none }, { id: 'b', name: 'Issues', says: '3 open', at: '3', piece: block, onOpen: none, more: <button type="button" className="text-[var(--danger)]">1 late</button> }, { id: 'c', name: 'Files', onOpen: none }, { id: 'd', name: 'Report for the client', onOpen: none }]} /></Part>
  </>
}
