// Where the photos of one day look, seen from above. The top is the top of the
// plan. The way it is turned to is drawn as what is in the picture.

import { useRef } from 'react'
import { useP } from './strings'

export interface Look { id: string; look: number }
const R = 42, on = (deg: number, r: number): [number, number] => { const a = (deg * Math.PI) / 180; return [Math.sin(a) * r, -Math.cos(a) * r] }

export default function Dial({ looks, way, id, field, around, onWay, onSide }: { /** The ones of this day. */ looks: readonly Look[]; way: number | null; id: string | null; /** Degrees across. */ field: number; /** There is one that sees all around. */ around: boolean; onWay: (deg: number) => void; onSide: (side: 1 | -1) => void }) {
  const { t, many } = useP(), box = useRef<SVGSVGElement>(null), held = useRef(false), last = useRef<string | null>(null)
  const go = (e: React.PointerEvent): void => {
    const r = box.current!.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; if (Math.hypot(x, y) < 8) return
    const deg = ((Math.atan2(x, -y) * 180) / Math.PI + 360) % 360, near = [...looks].map((l) => ({ l, by: Math.abs(((((l.look - deg) % 360) + 540) % 360) - 180) })).sort((a, b) => a.by - b.by)[0], to = near && near.by <= 25 ? near.l.look : deg, k = near && near.by <= 25 ? near.l.id : String(Math.round(deg / 25))
    if (k !== last.current) { last.current = k; onWay(to) }
  }
  const [a, b] = way === null ? [[0, 0], [0, 0]] : [on(way - Math.min(170, field) / 2, R), on(way + Math.min(170, field) / 2, R)]
  return (
    <svg ref={box} data-testid="place-dial" viewBox="-56 -56 112 112" role="slider" tabIndex={0} aria-label={t('Where it looks')} aria-valuemin={0} aria-valuemax={359} aria-valuenow={way === null ? 0 : Math.round(way) % 360} aria-valuetext={way === null ? t('It does not say where it looks') : `${Math.round(way) % 360}°. ${many('{{n}} direction this day/{{n}} directions this day', looks.length)}`}
      className="w-[112px] h-[112px] shrink-0 cursor-pointer touch-none rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"
      onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); held.current = true; last.current = null; go(e) }} onPointerMove={(e) => { if (held.current) go(e) }} onPointerUp={() => { held.current = false }} onPointerCancel={() => { held.current = false }}
      onKeyDown={(e) => { const s = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key] as 1 | -1 | undefined; if (!s) return; e.preventDefault(); e.stopPropagation(); onSide(s) }}>
      <circle r={R} fill="none" stroke={around ? 'var(--accent)' : 'var(--border-strong,var(--border))'} strokeWidth={around ? 2 : 1} />
      <path d={`M0 ${-R - 9}l4 6h-8Z`} fill="var(--text-dim)" />
      {way !== null && <path d={`M0 0L${a.join(' ')}A${R} ${R} 0 0 1 ${b.join(' ')}Z`} fill="var(--accent)" fillOpacity={0.22} />}
      {looks.map((l) => { const [x, y] = on(l.look, R), me = l.id === id; return <circle key={l.id} data-look={l.id} cx={x} cy={y} r={me ? 6 : 4} fill={me ? 'var(--accent)' : 'var(--surface)'} stroke="var(--accent)" strokeWidth={2} /> })}
      <circle r={3} fill="var(--text)" />
    </svg>
  )
}
