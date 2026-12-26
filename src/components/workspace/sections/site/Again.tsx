// The same place on another day, under the picture of this one, and turning with
// it. What changed between the two may be of the site or of the project: with the
// versions that counted each day, it says which.

import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { isNear, matchOf, type Came, type Floors } from '../../../../lib/evidence/again'
import type { Joined } from '../../../../lib/evidence/connectors'
import { centresOf, goingAt, placeAt, turnWalk, type At, type Route, type Walked } from '../../../../lib/evidence/route'
import { turned, type Gaze } from '../../../../lib/evidence/sphere'
import type { PlanPoint } from '../../../../lib/evidence/types'
import { wsLocale } from '../../i18n'
import { listText } from '../round/clash/strings'
import { Primary, Quiet } from '../../ui'
import Around from './Around'
import type { Known } from './PhotoPage'
import { useS } from './strings'
import { metres, momentText, shortText } from './words'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]', tap = '!h-[44px] sm:!h-[34px]'
const icon = `w-11 h-11 sm:w-8 sm:h-8 shrink-0 grid place-items-center rounded-[8px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-40 ${ring}`
const link = `min-h-[44px] sm:min-h-[28px] mr-3 text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`
/** With a place known worse than this, in metres, how far one is from the other says nothing. */
const POOR_M = 8
/** Over a picture: which day it is of. */
export const DAY_TAG = 'pointer-events-none absolute left-2 top-2 rounded-[7px] px-2 py-0.5 bg-[var(--surface)] text-[13px] font-medium tabular-nums'

export interface Between { /** Null: of one of the two nobody knows which versions counted. */ came: Came[] | null; text: (c: Came) => string }

export default function Again({ me, places, others, with: id, onWith, onOpen, onStep, known, joined, north, rooms, floorName, between, onHere, onTell, look, onLook, guess }: {
  /** Of the picture that is open, nobody has said where the camera looked. */ guess: boolean
  /** Where the picture that is open was. */ me: At | null; /** Of each of its pictures. */ places: ReadonlyArray<At | null>
  /** The other walks, the one that comes first in front. */ others: readonly Walked[]; with: string; onWith: (id: string) => void; onOpen: (id: string, at: string) => void; /** To another picture of the walk that is open. */ onStep: (k: number) => void
  known: ReadonlyMap<string, Known>; joined: readonly Joined[]; north: number | null; rooms: Floors; floorName: (level: string | null) => string;
  between: (other: Walked) => Between; /** Where the picture of the other day was, for the plan. */ onHere: (p: PlanPoint | null) => void; /** What is said of the other walk. */ onTell: (id: string, set: Partial<Route>, text: string) => void; look: Gaze; onLook: (g: Gaze) => void
}) {
  const { t } = useS(), lang = wsLocale(), other = others.find((x) => x.id === id) ?? others[0]
  // While they are put to look at the same thing, each one turns by itself.
  const [own, setOwn] = useState<Gaze | null>(null)
  const his = useMemo(() => { const at = placeAt(other, joined); return other.shots.map((s) => at?.(s.t) ?? null) }, [other, joined])
  const heads = useMemo(() => other.shots.map((s) => known.get(s.proof)?.p.read.pano?.heading ?? null), [other, known])
  const centres = useMemo(() => centresOf(other, heads, his.map((p) => p?.going ?? null), north), [other, heads, his, north])
  const match = useMemo(() => matchOf(me, his, rooms), [me, his, rooms]), near = isNear(match), [step, setStep] = useState(0)
  useEffect(() => setStep(0), [match?.k, other.id, me])
  const k = match ? Math.min(his.length - 1, Math.max(0, match.k + step)) : -1, shot = near ? other.shots[k] : undefined, here = his[k]
  // Two of the same day are told by their hour.
  const dayOf = (x: Walked): string => { const at = known.get(x.shots[0]?.proof ?? '')?.when?.value ?? x.day; return shortText(others.some((y) => y !== x && y.day === x.day) ? at : at.slice(0, 10), lang) }
  useEffect(() => setOwn(null), [shot?.proof])
  const facing = own && k >= 0 ? turned(centres[k].deg + look.deg - own.deg) : 0
  const spot = shot && here?.at && (me?.via || (here.level && me?.level && (rooms.floorOf(here.level) ?? here.level) === (rooms.floorOf(me.level) ?? me.level))) ? here.at : null
  useEffect(() => { onHere(spot); return () => onHere(null) }, [spot, onHere])
  const away = shot && me?.at && here?.at && spot ? Math.hypot(here.at.x - me.at.x, here.at.y - me.at.y) : match?.d ?? 0
  // Where one can go so that there is something to compare.
  const next = useMemo(() => { if (near) return -1; const from = me ? places.indexOf(me) : 0, l = places.flatMap((p, i) => (isNear(matchOf(p, his, rooms)) ? [i] : [])); return l.sort((a, b) => Math.abs(a - from) - Math.abs(b - from))[0] ?? -1 }, [near, me, places, his, rooms])
  const b = useMemo(() => between(other), [between, other])

  return (
    <section aria-label={t('The same place on another day')} data-testid="site-again" data-with={other.id} data-near={near} className="min-w-0 lg:col-start-2 lg:row-start-1">
      {shot ? <div className="relative"><Around id={shot.proof} alt={[dayOf(other), momentText(known.get(shot.proof)?.when?.value ?? '', lang)].filter(Boolean).join(', ')} centre={centres[k].deg} look={own ?? look} onLook={own ? setOwn : onLook} className="h-[30dvh] lg:h-[42dvh] rounded-[10px]" /><span className={DAY_TAG}>{shortText(known.get(shot.proof)?.when?.value ?? other.day, lang)}</span></div>
        : <div data-testid="site-again-none" className="rounded-[10px] bg-[var(--surface-2)] px-5 py-6"><p className="text-[15px]">{match ? t('On {{day}} nobody passed near here: the nearest picture is {{m}} away.', { day: dayOf(other), m: metres(match.d, lang) }) : t('On {{day}} nobody passed by {{place}}.', { day: dayOf(other), place: me?.via ? joined.find((c) => c.id === me.via)?.code ?? '' : floorName(me?.level ?? null) })}</p>{next >= 0 && <div className="mt-3"><Quiet className={tap} onClick={() => onStep(next)}>{t('Go to the nearest place where both passed')}</Quiet></div>}</div>}
      {own && shot && <div data-testid="site-again-turn" className="mt-2.5"><p className="text-[15px]">{t('Turn this one until it looks at the same thing as the other one.')}</p>{guess && <p data-testid="site-again-both" className="mt-1 text-[13.5px] text-[var(--text-dim)]">{t('They will look the same way, but which way that is nobody knows yet: put right the other one first and it is known of both.')}</p>}
        <div className="mt-2 flex flex-wrap gap-2"><Primary className={tap} onClick={() => { setOwn(null); onTell(other.id, turnWalk(other, shot.proof, facing, null, !guess), t('The picture is turned')) }}>{t('Turn only this picture')}</Primary><Quiet className={tap} onClick={() => { setOwn(null); onTell(other.id, turnWalk(other, shot.proof, facing, { head: heads[k], going: goingAt(his, k) }, !guess), t('All the walk is turned')) }}>{t('Turn all of that walk')}</Quiet><Quiet className={tap} onClick={() => setOwn(null)}>{t('Leave it')}</Quiet></div></div>}
      {!own && <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px]">
        {others.length > 1 && <label className="flex items-center gap-2"><span>{t('Compare with')}</span><select value={other.id} onChange={(e) => onWith(e.target.value)} className={`h-11 sm:h-8 rounded-[8px] border border-[var(--border-control)] bg-[var(--surface)] px-2 ${ring}`}>{others.map((x) => <option key={x.id} value={x.id}>{x.name || dayOf(x)}</option>)}</select></label>}
        {shot && <><button type="button" className={icon} disabled={k <= 0} onClick={() => setStep(step - 1)} aria-label={t('The one before, of {{day}}', { day: dayOf(other) })} title={t('The one before, of {{day}}', { day: dayOf(other) })}><ChevronLeft size={17} aria-hidden /></button><button type="button" className={icon} disabled={k >= his.length - 1} onClick={() => setStep(step + 1)} aria-label={t('The next one, of {{day}}', { day: dayOf(other) })} title={t('The next one, of {{day}}', { day: dayOf(other) })}><ChevronRight size={17} aria-hidden /></button>
          <button type="button" onClick={() => setOwn(look)} className={link}>{t('They do not look at the same thing')}</button><button type="button" onClick={() => onOpen(other.id, shot.proof)} className={link}>{t('Open that walk')}</button></>}
      </div>}
      {shot && !own && (guess || (centres[k].by !== 'camera' && centres[k].by !== 'said')) && <p data-testid="site-again-guess" className="mt-1 text-[14px] leading-relaxed">{t('Nobody has said which way the camera looked, so they may not look the same way.')}</p>}
      {shot && me && here && Math.max(me.margin, here.margin) > POOR_M && <p data-testid="site-again-poor" className="mt-1 text-[14px] leading-relaxed">{t('It may not be the same place: that of one of the two may be off by {{m}}. Say where some of its pictures were taken and it gets better.', { m: metres(Math.max(me.margin, here.margin), lang) })}</p>}
      {shot && me && here && Math.max(me.margin, here.margin) <= POOR_M && <p data-testid="site-again-far" className="mt-1 text-[13px] leading-relaxed text-[var(--text-dim)]">{t('{{m}} from this one on the plan. Their places may be off by {{a}} and {{b}}.', { m: metres(away, lang), a: metres(me.margin, lang), b: metres(here.margin, lang) })}{match?.apart && !step ? ` ${t('On the plan they are in two different rooms.')}` : ''}</p>}
      <p data-testid="site-again-project" className={`mt-1.5 leading-relaxed ${b.came ? 'text-[14px]' : 'text-[13px] text-[var(--text-dim)]'}`}>{!b.came ? t('It is not known which models counted on one of the two days, so it cannot be said if the project changed.') : !b.came.length ? t('The project did not change between the two days: what looks different is of the site.') : t('Between the two days the project changed too: {{list}}.', { list: listText(lang, b.came.map(b.text)) })}</p>
    </section>
  )
}
