// The picture of a project, with a pin on each thing to decide. The camera that
// made the picture says where each one is (lib/covers/spots); one that has no
// place in it is said on its row, and never guessed. A dot on the very place, and
// its number over it: two in one place share the same label.

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import Cover from '../../../covers/Cover'
import { useMood } from '../../../covers/useCoverOf'
import type { CoverOf } from '../../../../lib/covers/recipes'
import type { Thing } from '../../../../lib/covers/covers'
import type { Spot } from '../../../../lib/covers/spots'
import type { Picture } from '../../../../lib/covers/store'
import { useSeen } from './strings'

export interface Pin extends Thing { n: number; label: string }
/** Undefined: it is being looked for. Null: it could not be. Empty: it is not in the picture. */
export type Places = ReadonlyMap<string, readonly Spot[]> | null | undefined

/** The first of its elements that is seen; if none is, where the first one is behind the rest. */
export const placeOf = (l: readonly Spot[]): Spot | undefined => l.find((s) => !s.behind) ?? l[0]
export interface Group { pins: Pin[]; x: number; y: number; behind: boolean }
/** The ones whose numbers would be one over another share a label. `w`, `h`: pixels of the picture on the screen. */
export function groupsOf(pins: readonly Pin[], at: ReadonlyMap<string, readonly Spot[]>, w: number, h: number, near = 27): Group[] {
  const out: Group[] = []
  for (const p of pins) {
    const s = placeOf(at.get(p.id) ?? []); if (!s) continue
    const g = out.find((o) => Math.abs((o.x - s.x) * w) < near + (o.pins.length - 1) * 10 && Math.abs((o.y - s.y) * h) < near)
    if (g) { g.pins.push(p); g.behind &&= !!s.behind } else out.push({ pins: [p], x: s.x, y: s.y, behind: !!s.behind })
  }
  return out
}

function usePlaces(of: CoverOf, picture: Picture, pins: readonly Pin[], onPlaces: (p: Places) => void): Places {
  const theme = useMood(), [at, set] = useState<Places>(undefined), id = JSON.stringify([picture.key, pins.map((p) => [p.id, p.parts, p.at])])
  useEffect(() => {
    let live = true; set(undefined); onPlaces(undefined)
    const tell = (p: Places): void => { if (live) { set(p); onPlaces(p) } }
    if (!pins.length) tell(new Map()); else void import('../../../../lib/covers/covers').then((m) => m.spotsIn(of, theme, picture, pins)).then((r) => tell(r && new Map(Object.entries(r)))).catch(() => tell(null))
    return () => { live = false }
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps -- the same things in the same picture
  return at
}

function Pins({ of, picture, onPlaces, ...more }: { of: CoverOf; picture: Picture; onPlaces: (p: Places) => void } & Omit<LayerProps, 'at'>) { return <PinLayer at={usePlaces(of, picture, more.pins, onPlaces)} {...more} /> }
interface LayerProps { at: Places; pins: readonly Pin[]; lit: string | null; onLit: (id: string | null) => void; onGo: (id: string) => void }
export function PinLayer({ at, pins, lit, onLit, onGo }: LayerProps) {
  const { t } = useSeen(), [box, setBox] = useState<HTMLSpanElement | null>(null), [size, setSize] = useState({ w: 560, h: 350 })
  useEffect(() => { if (!box || typeof ResizeObserver === 'undefined') return; const o = new ResizeObserver(() => setSize({ w: box.clientWidth, h: box.clientHeight })); o.observe(box); return () => o.disconnect() }, [box])
  const groups = useMemo(() => (at ? groupsOf(pins, at, size.w, size.h) : []), [at, pins, size]), all = lit && at ? at.get(lit) ?? [] : []
  return (
    <span ref={setBox} data-testid="map-pins" data-ready={at !== undefined || undefined} className="absolute inset-0">
      {/* Of several elements the pin is on one: pointed at, the others are seen too. */}
      {all.length > 1 && all.map((s, i) => <span key={i} aria-hidden style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%` }} className="absolute w-[8px] h-[8px] -ml-[4px] -mt-[4px] rounded-full bg-[var(--accent)] border border-[var(--surface)]" />)}
      {groups.map((g) => {
        // The label is over its place; near the top of the picture, under it. Near a side it leans inwards.
        const under = g.y * size.h < 40, on = g.pins.some((p) => p.id === lit), wide = 12 + g.pins.length * 22, left = Math.max(4, Math.min(size.w - wide - 4, g.x * size.w - wide / 2))
        return <span key={g.pins[0].id} data-testid="map-group" className={on ? 'relative z-[2]' : ''}>
          {g.pins.map((p) => { const s = placeOf(at!.get(p.id)!)!; return <span key={p.id} aria-hidden data-pin={p.id} data-x={s.x} data-y={s.y} data-behind={s.behind} style={{ left: `${s.x * 100}%`, top: `${s.y * 100}%` }} className={`absolute w-[7px] h-[7px] -ml-[3.5px] -mt-[3.5px] rounded-full border ${s.behind ? 'bg-[var(--surface)] border-[var(--text)]' : 'bg-[var(--text)] border-[var(--surface)]'}`} /> })}
          <span style={{ left, top: g.y * size.h + (under ? 9 : -33), height: 24 }} className={`absolute inline-flex items-center px-[3px] rounded-[12px] shadow-[var(--float)] ${on ? 'bg-[var(--accent)] text-[var(--accent-contrast)]' : 'bg-[var(--surface)] text-[var(--text)]'}`}>
            {g.pins.map((p) => <button key={p.id} type="button" data-testid="map-pin" data-on={lit === p.id || undefined} aria-label={`${p.n}. ${p.label}${placeOf(at!.get(p.id)!)!.behind ? `. ${t('It is behind something in this picture.')}` : ''}`} title={p.label}
              onPointerEnter={() => onLit(p.id)} onPointerLeave={() => onLit(null)} onFocus={() => onLit(p.id)} onBlur={() => onLit(null)} onClick={(e) => { e.preventDefault(); e.stopPropagation(); onGo(p.id) }}
              className="k-press relative inline-grid place-items-center min-w-[20px] h-[22px] px-1 rounded-full text-[12px] font-semibold tabular-nums before:absolute before:content-[''] before:-inset-y-[11px] before:inset-x-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{p.n}</button>)}
          </span>
        </span>
      })}
    </span>
  )
}

export default function ModelMap({ of, lines, pins, lit, onLit, onGo, onPlaces, children }: { of: CoverOf; lines?: string[]; pins: readonly Pin[]; lit: string | null; onLit: (id: string | null) => void; onGo: (id: string) => void; onPlaces: (p: Places) => void; /** Under it. */ children?: ReactNode }) {
  return <div data-testid="model-map"><Cover of={of} size="lg" turns lines={lines} over={(picture) => <Pins of={of} picture={picture} pins={pins} lit={lit} onLit={onLit} onGo={onGo} onPlaces={onPlaces} />} />{children}</div>
}
