// A drawing that does not say where it goes: the same points are pressed on it
// and on the map. From the second one it is seen laid; from the third it is said
// how far off each one is. Nothing is kept until somebody says so.

import { useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { layPairs, paperScale, type Pair } from '../../../../lib/evidence/place'
import { lookAt, lookOf, type Look } from '../../../../lib/evidence/own/drawing'
import type { Pin } from '../../../../lib/evidence/own/said'
import type { Frame } from '../../../../lib/evidence/frame'
import type { Plan } from '../../../../lib/evidence/plan'
import type { PlanPoint } from '../../../../lib/evidence/types'
import { Fold, inputClass, Primary, Quiet } from '../../ui'
import PlanView, { type OverMap, type Sheet } from '../site/PlanView'
import type { LandOn } from '../site/Lands'
import { useO } from './strings'

const NOBODY: ReadonlySet<string> = new Set(), nothing = (): void => undefined, WIDE = 100
/** Nobody presses a point of a map better than this, in metres: more than it is another corner. */
const WRONG_M = 2
export interface Putting { name: string; file: File | null; proof: string; page: number; look: Look; lost: boolean; pins: Pin[] }

export default function Put({ of, frame, plan, base, own, lands, maps, sheets, onBase, onKeep, onLeave }: {
  of: Putting; frame: Frame; plan: Plan; lands: readonly LandOn[]; maps: readonly OverMap[]; /** The other drawings. */ sheets: readonly Sheet[]
  onKeep: (pins: Pin[], page: number) => Promise<boolean>; onLeave: () => void
} & Required<Pick<Parameters<typeof PlanView>[0], 'base' | 'own' | 'onBase'>>) {
  const { t, many, lang } = useO(), [page, setPage] = useState(of.page), [look, setLook] = useState<Look | null>(of.look), [pins, setPins] = useState<Pin[]>(of.pins), [half, setHalf] = useState<PlanPoint | null>(null), [busy, setBusy] = useState(false)
  useEffect(() => { if (page === of.page) { setLook(of.look); return } let on = true; setLook(null); void (of.file ? lookAt(of.file, page) : lookOf(of.proof, of.name, page)).then((l) => { if (on && typeof l === 'object') setLook(l) }); return () => { on = false } }, [page, of])
  const sheetPlan = useMemo((): Plan | null => { if (!look) return null; const w = WIDE, h = -WIDE * look.tall, lines = new Float32Array(look.lines.length + 16); lines.set([0, 0, w, 0, w, 0, w, h, w, h, 0, h, 0, h, 0, 0]); for (let i = 0; i < look.lines.length; i++) lines[16 + i] = look.lines[i] * WIDE; return { v: 1, storey: { key: '', name: '', z: 0 }, cut: null, origin: [0, 0], lines, of: new Uint16Array(lines.length / 4), elements: [{ g: '', n: '', c: '' }] } }, [look])
  const itself = useMemo((): Sheet[] => (look ? [{ id: 'itself', url: look.url, ink: look.ink, tall: look.tall, lines: look.lines, placement: { scale: WIDE, rotation: 0, x: 0, y: 0 }, opacity: 1 }] : []), [look])
  const pairs = useMemo(() => pins.flatMap((p): Pair[] => { const to = frame.toPlan(p.to.lat, p.to.lon); return to ? [{ from: p.from, to }] : [] }), [pins, frame]), laid = useMemo(() => layPairs(pairs), [pairs])
  const onIt = useMemo((): Sheet[] => [...sheets, ...(look && laid ? [{ id: 'laid', url: look.url, ink: look.ink, tall: look.tall, lines: look.lines, placement: laid.placement, opacity: 0.7 }] : [])], [sheets, look, laid])
  const m = (n: number): string => `${n.toLocaleString(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} m`, worst = laid?.off ? Math.max(...laid.off) : 0, begun = !!half || pins !== of.pins, next = pins.length + 1
  useEffect(() => { const on = (e: KeyboardEvent): void => { if (e.key === 'Escape' && half) setHalf(null) }; addEventListener('keydown', on); return () => removeEventListener('keydown', on) }, [half])
  useEffect(() => { if (!begun) return; const on = (e: BeforeUnloadEvent): void => e.preventDefault(); addEventListener('beforeunload', on); return () => removeEventListener('beforeunload', on) }, [begun])
  // On a phone what was pressed to come here may be far down.
  const top = useRef<HTMLElement>(null); useEffect(() => { top.current?.scrollIntoView?.({ block: 'start' }) }, [])
  const tall = 'h-[36dvh] lg:h-[calc(100dvh-330px)] lg:min-h-[340px]'
  return (
    <section ref={top} data-testid="own-put" aria-label={t('Put it in its place')} className="scroll-mt-[64px]">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 mb-2">
        <div className="min-w-0 max-w-[68ch]"><h2 className="text-[15px] font-semibold [overflow-wrap:anywhere]">{of.name}</h2></div>
        <div className="flex flex-wrap items-center gap-2">
          {look && look.pages > 1 && <label className="text-[13px] inline-flex items-center gap-2">{t('Page')}<select value={page} onChange={(e) => { setPage(Number(e.target.value)); setPins([]); setHalf(null) }} className={`${inputClass} !w-auto`}>{Array.from({ length: look.pages }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select></label>}
          <Quiet onClick={onLeave}>{t('Leave it')}</Quiet><Primary disabled={!laid} busy={busy && t('Saving…')} onClick={() => { setBusy(true); void onKeep(pins, page).then((ok) => { if (!ok) setBusy(false) }) }}>{t('Keep it')}</Primary>
        </div>
      </div>
      {/* As tall with each text: what is pressed next must not move. */}
      <p role="status" className="max-lg:sticky max-lg:top-[48px] max-lg:z-[3] max-lg:bg-[var(--bg)] max-lg:py-1 mb-2 max-w-[68ch] text-[15px] min-h-[4lh] sm:min-h-[2lh]">{half ? t('Now the same point on the map.') : next === 1 ? (of.lost ? t('With the numbers of its file it falls far from the project. Press on it a point that you also know on the map: a corner of the plot.') : t('This drawing does not say where it goes. Press on it a point that you also know on the map: a corner of the plot.')) : next === 2 ? t('Now another one, as far from the first as you can.') : t('One more point, or keep it like this.')}</p>
      <div className="grid gap-3 lg:grid-cols-2">
        {sheetPlan ? <PlanView key={page} bare plan={sheetPlan} sheets={itself} marks={[]} chosen={null} wall={null} lit={NOBODY} onPhoto={nothing} onSpot={nothing} onWall={nothing} placing={false} onPlace={nothing}
          pick={{ points: [...pins.map((p) => p.from), ...(half ? [half] : [])].map((p) => ({ x: p.x * WIDE, y: p.y * WIDE })), onPick: (p) => setHalf({ x: p.x / WIDE, y: p.y / WIDE }), label: t('The drawing. The arrows move the point, with Shift little by little, and Enter leaves it.') }} /* theme-allow-color: a drawing is ink on white paper, in both themes */ className={`!bg-white ${tall} ${half ? '' : '!border-[var(--accent)]'}`} /> : <div className={tall} aria-busy="true" />}
        <PlanView plan={plan} frame={frame} base={base} onBase={onBase} own={own} lands={lands} maps={maps} roam={3000} sheets={onIt} marks={[]} chosen={null} wall={null} lit={NOBODY} onPhoto={nothing} onSpot={nothing} onWall={nothing} placing={false} onPlace={nothing}
          pick={{ points: pairs.map((p) => p.to), onPick: (p) => { const to = frame.toWorld(p); if (half && to) { setPins([...pins, { from: half, to }]); setHalf(null) } }, label: t('The map. The arrows move the point, with Shift little by little, and Enter leaves it.') }} className={`${tall} ${half ? '!border-[var(--accent)]' : ''}`} />
      </div>
      {(pins.length > 0 || look?.less) && <div data-testid="own-put-check" className="mt-3 max-w-[72ch] grid gap-1.5 text-[13px] leading-snug">
        {pins.length > 1 && !laid && <p role="alert">{t('These points are too close together to know how it is turned. Press others farther apart.')}</p>}
        {laid && !laid.off && <p>{t('With two points it always fits, so nobody knows yet how far off it is. A third one says it.')}</p>}
        {laid?.off && <p data-testid="own-off" className={worst > WRONG_M ? 'text-[var(--danger)]' : ''}>{worst > WRONG_M ? t('Its points do not agree: the worst one is {{m}} from where the others say. Take it away and press it again.', { m: m(worst) }) : many('The worst of its {{n}} point is {{m}} from where the others say./The worst of its {{n}} points is {{m}} from where the others say.', pins.length, { m: m(worst) })}</p>}
        {laid && look?.mm && <p className="text-[var(--text-dim)]">{t('It comes out at a scale of 1:{{n}}.', { n: paperScale(laid.placement, look.mm).toLocaleString(lang, { maximumSignificantDigits: 3 }) })}</p>}
        {look?.less && <p className="text-[var(--text-dim)]">{t('It has parts from outside, or that are not a drawing. They are left out.')}</p>}
        {pins.length > 0 && <Fold label={t('Its points')} open><ul className="flex flex-wrap gap-2">{pins.map((_, i) => <li key={i}><Quiet onClick={() => { setHalf(null); setPins(pins.filter((__, k) => k !== i)) }} aria-label={t('Take point {{n}} away', { n: i + 1 })}>{i + 1}{laid?.off && <span className="tabular-nums">{m(laid.off[i])}</span>}<X aria-hidden size={13} /></Quiet></li>)}</ul></Fold>}
      </div>}
    </section>
  )
}
