// The plan on the left, the map on the right, and the same corners pressed on
// both. The building is never stretched, so the distance between two points
// already says if they are the right ones.

import { useEffect, useMemo, useState } from 'react'
import type { Placement } from '../../../../lib/drawing/types'
import type { Plan } from '../../../../lib/evidence/plan'
import type { OwnGround } from '../../../../lib/evidence/own-ground'
import type { PlanPoint, SiteMap } from '../../../../lib/evidence/types'
import { mapFrame, mismatched, readWorld, settle, type World, type WorldPair } from '../../../../lib/evidence/world'
import { wsLocale } from '../../i18n'
import { inputClass, Primary, Quiet } from '../../ui'
import HelpButton from '../../help/HelpButton'
import PlanView, { type Sheet } from './PlanView'
import { allowStreets, streetsAllowed } from './streets-ok'
import { useS } from './strings'

const NOBODY: ReadonlySet<string> = new Set(), NO_SHEETS: readonly Sheet[] = [], nothing = (): void => undefined
/** Metres to each side: a few streets around a known place, or half the world without one. */
const NEAR = 120, FAR = 6e6
/** Where a sheet goes on the map, once it is known where the plan goes: turned and moved with it. `about`: the point of the plan that the plan is moved by. */
export const carried = (s: Placement, by: Placement, about: PlanPoint): Placement => {
  const c = Math.cos(by.rotation) * by.scale, n = Math.sin(by.rotation) * by.scale, x = s.x - about.x, y = s.y - about.y
  return { scale: s.scale * by.scale, rotation: s.rotation + by.rotation, x: by.x + c * x - n * y, y: by.y + n * x + c * y }
}
/** A plan with nothing on it, of the size to be seen. */
const blank = (r: number): Plan => ({ v: 1, storey: { key: '', name: '', z: 0 }, cut: null, origin: [0, 0], lines: Float32Array.from([-r, -r, -r, -r, r, r, r, r]), of: new Uint16Array(2), elements: [{ g: '', n: '', c: '' }] })

export default function PlaceIt({ plan, sheets = NO_SHEETS, had, own, start, byPhotos, onKeep, onOff, onLeave }: {
  plan: Plan; /** The drawings of a level that has nothing else to press on. */ sheets?: readonly Sheet[]; had: readonly WorldPair[]; own: readonly OwnGround[]
  /** Where the map opens. Null: nobody knows, and it opens on the world. */ start: World | null
  /** It is where the photos say. */ byPhotos: boolean
  onKeep: (pairs: WorldPair[]) => Promise<boolean>; onOff?: () => void; onLeave: () => void
}) {
  const { t, many } = useS(), lang = wsLocale(), [centre, setCentre] = useState<World | null>(start), [pairs, setPairs] = useState<WorldPair[]>([...had]), [half, setHalf] = useState<PlanPoint | null>(null), [text, setText] = useState(''), [bad, setBad] = useState(false), [gone, setGone] = useState(false), [saving, setSaving] = useState(false), [streets, setStreets] = useState(streetsAllowed), [base, setBase] = useState<SiteMap['base']>({ id: 'vt-standard', opacity: 1 })
  const c = centre ?? { lat: 40, lon: 5 }, frame = useMemo(() => mapFrame(c.lat, c.lon), [c.lat, c.lon]), land = useMemo(() => blank(centre ? NEAR : FAR), [centre]), laid = useMemo(() => settle(pairs), [pairs])
  const onIt = useMemo((): Sheet[] => {
    const at = laid && frame.toPlan(laid.lat, laid.lon)
    if (!laid || !at) return []
    // Around its own middle: far from the origin of the project a picture has no room for the decimals.
    const lines = new Float32Array(plan.lines.length); for (let i = 0; i < lines.length; i++) lines[i] = plan.lines[i] + plan.origin[i % 2] - (i % 2 ? laid.at.y : laid.at.x)
    const by = { scale: Math.cos((c.lat * Math.PI) / 180) / Math.cos((laid.lat * Math.PI) / 180), rotation: (laid.rotationDeg * Math.PI) / 180, x: at.x, y: at.y }
    return [...sheets.map((s) => ({ ...s, placement: carried(s.placement, by, laid.at) })), { id: 'model', url: null, ink: false, tall: 1, lines, placement: by, opacity: 1 }]
  }, [laid, frame, plan, c.lat, sheets])
  const onMap = useMemo(() => pairs.flatMap((p) => frame.toPlan(p.to.lat, p.to.lon) ?? []), [pairs, frame]), m = (n: number): string => `${n < 0.1 ? '< ' : ''}${Math.max(0.1, n).toLocaleString(lang, { maximumFractionDigits: 1 })} m`
  useEffect(() => { const on = (e: KeyboardEvent): void => { if (e.key === 'Escape') { if (half) setHalf(null); else onLeave() } }; addEventListener('keydown', on); return () => removeEventListener('keydown', on) }, [half, onLeave])
  const look = (): void => { const w = readWorld(text); setBad(!w); if (w) { setCentre(w); setGone(true) } }

  return (
    <section data-testid="site-place" aria-label={t('Put it on the map')}>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 mb-3">
        <div className="min-w-0 max-w-[62ch]">
          <h2 className="text-[20px] font-semibold tracking-[-0.01em]">{t('Put it on the map')}</h2>
          <p role="status" className="mt-1 text-[15px]">{half ? t('Now the same corner on the map.') : !pairs.length ? t('Press a corner of the building on the plan.') : pairs.length === 1 ? t('Now another corner, as far from the first as you can.') : t('One more corner, or keep it like this.')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onOff && <Quiet className="!h-[44px] sm:!h-[34px]" onClick={onOff}>{t('Take it off the map')}</Quiet>}
          <Quiet className="!h-[44px] sm:!h-[34px]" onClick={onLeave}>{t('Leave it')}</Quiet>
          <Primary className="!h-[44px] sm:!h-[34px]" disabled={!laid || saving} onClick={() => { setSaving(true); void onKeep(pairs).then((ok) => { if (!ok) setSaving(false) }) }}>{t('Keep it here')}</Primary>
        </div>
      </div>
      <form className="mb-3 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); look() }}>
        <div data-help-host className="flex flex-wrap items-center gap-2 max-w-full"><input value={text} onChange={(e) => { setText(e.target.value); setBad(false) }} aria-label={t('Coordinates, or the link of a map')} placeholder={t('Coordinates, or the link of a map')} aria-invalid={bad} className={`${inputClass} !w-[340px] max-w-full`} />
        <Quiet type="submit" className="!h-[44px] sm:!h-[34px]" disabled={!text.trim()}>{t('Go there')}</Quiet><HelpButton id="place" name={t('Coordinates, or the link of a map')} /></div>
        <p role="status" className="text-[13.5px] text-[var(--text-dim)]">{bad ? t('There is no place in that. Write it like this: 41.4036, 2.1744') : byPhotos && !gone ? t('The map opens where the photos were taken.') : !centre ? t('Or look for it on the map.') : ''}</p>
      </form>
      <div className="grid gap-3 lg:grid-cols-2">
        <PlanView plan={plan} sheets={sheets} marks={[]} chosen={null} wall={null} lit={NOBODY} onPhoto={nothing} onSpot={nothing} onWall={nothing} placing={false} onPlace={nothing}
          pick={{ points: [...pairs.map((p) => p.from), ...(half ? [half] : [])], onPick: setHalf, label: t('The floor. The arrows move the point, with Shift little by little, and Enter leaves it.') }} className={`h-[36dvh] lg:h-[calc(100dvh-370px)] lg:min-h-[340px] ${half ? '' : '!border-[var(--accent)]'}`} />
        {!streets ? <div data-testid="site-place-ask" role="group" aria-labelledby="site-place-ask" className="h-[36dvh] lg:h-[calc(100dvh-370px)] lg:min-h-[340px] rounded-[10px] border border-dashed border-[var(--border)] grid place-items-center px-6 text-center"><div className="max-w-[40ch]"><h3 id="site-place-ask" className="text-[15px] font-semibold">{t('Draw the streets here?')}</h3><p className="mt-1 text-[13.5px] leading-snug text-[var(--text-dim)]">{t('Whoever gives the map sees which area you look at. Nothing else leaves this browser.')}</p><Primary className="mt-3 !h-[44px] sm:!h-[36px]" onClick={() => { allowStreets(); setStreets(true) }}>{t('Draw them')}</Primary></div></div>
          : <PlanView key={`${c.lat}|${c.lon}`} plan={land} sheets={onIt} frame={frame} base={base} onBase={setBase} own={own} marks={[]} chosen={null} wall={null} lit={NOBODY} onPhoto={nothing} onSpot={nothing} onWall={nothing} placing={false} onPlace={nothing}
          pick={{ points: onMap, onPick: (p) => { const to = frame.toWorld(p); if (half && to) { setPairs([...pairs, { from: half, to }]); setHalf(null) } }, label: t('The map. The arrows move the point, with Shift little by little, and Enter leaves it.') }} className={`h-[36dvh] lg:h-[calc(100dvh-370px)] lg:min-h-[340px] ${half ? '!border-[var(--accent)]' : ''}`} />}
      </div>
      {pairs.length > 0 && <div data-testid="site-place-check" className="mt-4 max-w-[72ch] text-[14.5px] leading-relaxed">
        {pairs.length > 1 && !laid && <p role="alert">{t('These points are too close together to know how it is turned. Press others farther apart.')}</p>}
        {laid && <p>{t('Between the two farthest points there are {{a}} on the plan and {{b}} on the map.', { a: m(laid.far.plan), b: m(laid.far.map) })}</p>}
        {laid && mismatched(laid) && <p role="alert" className="text-[var(--danger)]">{t('They do not match: look at the points again, or at the units of the model.')}</p>}
        {laid && pairs.length > 2 && <p>{many('It is {{m}} off at worst, with {{n}} point/It is {{m}} off at worst, with {{n}} points', pairs.length, { m: m(Math.max(...laid.off)) })}</p>}
        <ul className="mt-2 flex flex-wrap gap-2">{pairs.map((_, i) => <li key={i}><Quiet className="!h-[44px] sm:!h-[32px]" onClick={() => { setHalf(null); setPairs((l) => l.filter((_, k) => k !== i)) }} aria-label={t('Take point {{n}} away', { n: i + 1 })}>{i + 1}{laid && pairs.length > 2 && <span className="tabular-nums">· {m(laid.off[i])}</span>}<span aria-hidden>×</span></Quiet></li>)}</ul>
      </div>}
    </section>
  )
}
