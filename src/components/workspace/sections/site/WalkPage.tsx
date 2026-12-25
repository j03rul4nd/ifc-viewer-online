// A walk of panoramas. It answers one question: what was there, at that point and
// at that hour? On one side one looks around, on the other the plan says from
// where. First the way is drawn; then, one at a time, it asks for what it needs.

import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { page } from '../../page'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cameraOf, EYE_M } from '../../../../lib/evidence/beside'
import type { Floors } from '../../../../lib/evidence/again'
import type { Joined } from '../../../../lib/evidence/connectors'
import type { LevelFloor } from '../../../../lib/evidence/levels'
import type { Placing } from '../../../../lib/evidence/fit'
import { addCorner, agreed, AIM_MAX, aimError, centresOf, doubtful, dropCorner, goingAt, missingFeet, onWay, pinsOn, placeAt, takeJoin, turnWalk, type Leg, type Route, type Walked } from '../../../../lib/evidence/route'
import type { Gaze } from '../../../../lib/evidence/sphere'
import type { Place } from '../../../../lib/evidence/rooms'
import type { PlanPoint } from '../../../../lib/evidence/types'
import type { Delivery } from '../../../../lib/workspace/projects/model'
import { wsLocale } from '../../i18n'
import { Primary, Quiet } from '../../ui'
import Showing, { type Stop } from './Showing'
import { showOf, type Show } from '../../../../lib/evidence/covers'
import Again, { DAY_TAG, type Between } from './Again'
import Around from './Around'
import SiteIssue, { IssuesOf } from './SiteIssue'
import type { Project } from '../../../../lib/workspace/projects/model'
import type { Known } from './PhotoPage'
import type { Track } from './PlanView'
import type { Pick } from './PlanView'
import { hasHour } from '../../../../lib/evidence/facts'
import { footOf } from '../../../../lib/evidence/stops'
import { useS } from './strings'
import Thumb from './Thumb'
import { canvasOf, dayText, visitText, metres, momentText, shortText } from './words'

const Beside = page(() => import('./Beside'), true)
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]', tap = '!h-[44px] sm:!h-[34px]'
const icon = `w-11 h-11 sm:w-9 sm:h-9 shrink-0 grid place-items-center rounded-[8px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-40 ${ring}`
/** Farther than this from the way that was drawn, in metres, it is not a point of it. */
const OFF_WAY = 8, TWICE_MS = 600

/** Metres. With a doubt bigger than this there is nothing near enough to press. */
const PLACE_FIRST = 3
/** Drawn by us: with this accent the browser gives a white bar in the dark. */
const SLIDE = 'appearance-none bg-transparent cursor-pointer rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] [&::-webkit-slider-runnable-track]:h-[5px] [&::-webkit-slider-runnable-track]:rounded-full [&::-webkit-slider-runnable-track]:bg-[var(--border-control)] [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:-mt-[6.5px] [&::-webkit-slider-thumb]:w-[18px] [&::-webkit-slider-thumb]:h-[18px] [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:bg-[var(--accent)] [&::-moz-range-track]:h-[5px] [&::-moz-range-track]:rounded-full [&::-moz-range-track]:bg-[var(--border-control)] [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:w-[18px] [&::-moz-range-thumb]:h-[18px] [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:bg-[var(--accent)]'

export default function WalkPage({ r, like, told, known, home, moved, floors, floor, joined, north, models, onFloor, at, onAt, onTell, onOff, onRemove, plan, again, project, drawn, toward, unentered, onRoom }: {
  /** Its project; and whether the model is not where its file says. */ home: Project; moved: boolean
  r: Walked; /** Another one whose way may have been the same. */ like: Walked | null; /** One that went this same way and has the hours of its stairs. */ told: Walked | null; known: ReadonlyMap<string, Known>; floors: readonly LevelFloor[]; /** The one that is seen. */ floor: LevelFloor | undefined; joined: readonly Joined[]
  /** From the north of the camera to the one of the plan, when the map is known. */ north: number | null
  /** The versions that counted that day; `now`: nobody knows, and they are the ones of today. */ models: { versions: readonly Delivery[]; now: boolean; name: string | null; move: (stream: string) => Placing | null }
  onFloor: (key: string) => void; /** The picture that is open. */ at: string | null; onAt: (id: string) => void
  /** With a text it can be undone from the page. */ onTell: (set: Partial<Route>, text?: string) => Promise<boolean>; onOff: () => void; /** Its pictures came out of a video: they can go with it. */ onRemove?: () => void
  project: string; /** The lines of a level, when its model has them. */ drawn: (level: string) => { name: string; lines: ArrayLike<number>; origin: readonly [number, number] } | null
  /** Degrees of what was pressed to come here. */ toward: string | null; /** Of the level that is seen, the places where the way does not enter; null when it does not go by it. */ unentered: readonly Place[] | null; onRoom: (id: string) => void
  /** The same place on another day. `with`: null when it is not looked at. */ again: { others: readonly Walked[]; with: string | null; onWith: (id: string | null) => void; onOpen: (id: string, at: string) => void; rooms: Floors; between: (other: Walked) => Between; onTell: (id: string, set: Partial<Route>, text: string) => void }
  /** The plan of the level, with the way on it. */ plan: (o: { track: Track; pick: Pick | null; onJoin?: (id: string) => void }) => React.ReactNode
}) {
  const { t, many } = useS(), lang = wsLocale(), [mode, setMode] = useState<'see' | 'way' | 'here' | 'turn' | 'show'>(r.legs.length ? 'see' : 'way'), [own, setOwn] = useState<Leg[] | null>(null), legs = own ?? r.legs, [skipped, setSkipped] = useState<ReadonlySet<string>>(() => new Set(r.left)), [exit, setExit] = useState<string | null>(null), [note, setNote] = useState(''), [beside, setBeside] = useState(false)
  const n = r.shots.length, i = Math.max(0, r.shots.findIndex((s) => s.proof === at)), shot = r.shots[i], when = known.get(shot.proof)?.when?.value ?? ''
  const where = useMemo(() => placeAt({ ...r, legs }, joined), [r, legs, joined]), places = useMemo(() => r.shots.map((s) => where?.(s.t) ?? null), [r.shots, where])
  const heads = useMemo(() => r.shots.map((s) => known.get(s.proof)?.p.read.pano?.heading ?? null), [r.shots, known]), centres = useMemo(() => centresOf(r, heads, places.map((p) => p?.going ?? null), north), [r, heads, places, north])
  const me = places[i], centre = centres[i], floorOf = (level: string | null): LevelFloor | undefined => (level ? floors.find((f) => f.ids.includes(level)) : undefined), via = me?.via ? joined.find((c) => c.id === me.via) : undefined
  const nameOf = (k: number): string => { const p = places[k]; if (!p) return ''; if (p.via) return joined.find((c) => c.id === p.via)?.code ?? ''; const f = floorOf(p.level); return f ? f.name || f.key : '' }
  const [look, setLook] = useState<Gaze>(() => ({ deg: toward && Number.isFinite(+toward) ? +toward : centre.deg, up: 0, field: 75 })), hour = (k: number): string => momentText(known.get(r.shots[k].proof)?.when?.value ?? '', lang)
  // When the walk is turned, one goes on looking at the same thing.
  const was = useRef({ id: shot.proof, deg: centre.deg }); useEffect(() => { const w = was.current; was.current = { id: shot.proof, deg: centre.deg }; if (w.id === shot.proof && w.deg !== centre.deg) setLook((g) => ({ ...g, deg: (g.deg + centre.deg - w.deg + 360) % 360 })) }, [shot.proof, centre.deg])
  /** Where a picture is said to be: the plan goes to its level, so that a press does not say another one. */
  const thenTurn = useRef(false)
  const sayPlace = (k: number): void => { const p = places[k], f = p ? floorOf(p.level) ?? floorOf(r.legs[p.leg + (p.part < 0.5 ? -1 : 1)]?.level ?? null) : undefined; onAt(r.shots[k].proof); if (f && f.key !== floor?.key) onFloor(f.key); setMode('here'); setNote(''); thenTurn.current = false }
  const go = (k: number): void => { setNote(''); if (r.shots[k]) onAt(r.shots[k].proof) }

  // The plan goes along: to the level of the picture, and on a stair to the one that is nearer.
  const level = me ? floorOf(me.level) ?? floorOf(r.legs[me.leg + (me.part < 0.5 ? -1 : 1)]?.level ?? null) : undefined
  useEffect(() => { if ((mode === 'see' || mode === 'show') && level && level.key !== floor?.key) onFloor(level.key) }, [shot.proof, level?.key, mode]) // eslint-disable-line react-hooks/exhaustive-deps

  // One press after another: each one waits for the one before, and none is lost.
  const chain = useRef(Promise.resolve<unknown>(null)), draw = (to: Leg[]): void => { setOwn(to); setNote(''); setSkipped(new Set()); chain.current = chain.current.then(() => onTell({ legs: to, pins: pinsOn(to, r.pins), ...(r.left?.length ? { left: [] } : {}) })) }
  const done = (): void => { void chain.current.then(() => setOwn(null)); setMode('see'); go(0) }
  // On the other level the same stair is about where it was: the second press of a double click would come back.
  const taken = useRef(0)
  const pressJoin = (id: string, to?: string): void => {
    if (!to && Date.now() - taken.current < TWICE_MS) return
    const c = joined.find((x) => x.id === id); if (!c || !floor) return
    const others = c.at.filter((s) => s.floor.key !== floor.key), out = to ?? (others.length === 1 ? others[0].floor.key : null)
    if (!others.length) { setNote(t('{{name}} goes to no other level yet.', { name: c.code })); return }
    if (!out) { setExit(id); return }
    taken.current = Date.now(); setExit(null); draw(takeJoin(legs, c, floor.key, out)); onFloor(out)
  }
  const pinned = r.pins.some((x) => Math.abs(x.t - shot.t) < 0.01)
  /** From a place that is only supposed, the direction comes out wrong without a sign of it. */
  const placeFirst = (k: number): void => { sayPlace(k); thenTurn.current = true; setNote(t('Its place may be off by {{m}}, and where it looks would come out wrong: say first where it was taken. Then what it looks at.', { m: metres(me!.margin, lang) })) }
  const press = (p: PlanPoint): void => {
    if (!floor) return
    if (mode === 'way') { if (Date.now() - taken.current < TWICE_MS) return; draw(addCorner(legs, floor.key, p)); return }
    if (mode === 'here') {
      const l = legs.findIndex((g) => g === legs[me?.leg ?? 0]), on = onWay(legs, floor.ids, p, me && !me.via && me.at ? onWay(legs, floorOf(me.level)?.ids ?? [], me.at, null) ?? { leg: l, s: 0 } : { leg: l, s: 0 })
      if (!on || on.off > OFF_WAY) { setNote(t('The way that was drawn does not go by there. Press nearer to it, or change the way.')); return }
      const { pins, off } = agreed(legs, r.pins, { t: shot.t, leg: on.leg, s: on.s, at: [p.x, p.y], on: legs[on.leg].level! }); const said = r.looks?.[shot.proof] !== undefined && !!me?.at && Math.hypot(p.x - me.at.x, p.y - me.at.y) > 1
      // Where it looks was asked for first, or it was said from the place it had.
      if (thenTurn.current || said) { setMode('turn'); setNote(said ? t('Where it looks was said from the place it had before: say it again.') : '') } else { setMode('see'); setNote('') }
      thenTurn.current = false
      const here = level && level.key !== floor.key ? t('Photo put on {{floor}}', { floor: whereText(floor) }) : t('Put in its place')
      void onTell({ pins }, off ? `${here}. ${many('{{n}} that went against it is not used any more/{{n}} that went against it are not used any more', off)}` : here); return
    }
    if (mode === 'turn' && me?.at) {
      if (!pinned && aimError(me.margin, Math.hypot(p.x - me.at.x, p.y - me.at.y)) > AIM_MAX) { placeFirst(i); return }
      const to = (Math.atan2(p.x - me.at.x, p.y - me.at.y) * 180) / Math.PI; setFacing({ proof: shot.proof, deg: centre.deg + to - look.deg }); setMode('see')
    }
  }

  // What it asks: one thing at a time, and always something that can be skipped.
  const foot = mode === 'see' ? missingFeet(r).find((f) => !skipped.has(`${f.leg}|${f.end}`)) : undefined, least = mode === 'see' && !foot ? doubtful(r, joined) : null, doubt = least && !skipped.has(least.proof) ? least : null
  const footAt = (between: boolean): void => {
    if (!foot) return
    const { pins, off } = agreed(legs, r.pins, { t: between && r.shots[i + 1] ? (shot.t + r.shots[i + 1].t) / 2 : shot.t, leg: foot.leg, s: foot.end })
    void onTell({ pins }, `${t('Said')}${off ? `. ${many('{{n}} that went against it is not used any more/{{n}} that went against it are not used any more', off)}` : ''}`)
  }
  const skip = (...k: string[]): void => { const all = new Set([...skipped, ...k]); setSkipped(all); void onTell({ left: [...all] }) }
  // The stair is where one goes when it begins, and what is left behind when it ends: that is looked at, and not the way of the picture before.
  const footWay = foot ? (places[i]?.going ?? null) === null ? centre.deg : places[i]!.going! + (foot.end ? 180 : 0) : null, footKey = foot ? `${foot.leg}|${foot.end}|${shot.proof}` : ''
  useEffect(() => { if (footWay !== null) setLook((g) => ({ ...g, deg: (footWay + 360) % 360, up: 0 })) }, [footKey]) // eslint-disable-line react-hooks/exhaustive-deps
  // What another night knows takes one to the picture; it is a person who says it.
  const [hint, setHint] = useState<{ key: string; at: number; from: string; between: boolean } | null>(null), footId = foot ? `${foot.leg}|${foot.end}` : '', hinted = hint && hint.key === footId ? hint : null, still = useRef(''); still.current = `${footId}|${shot.proof}`
  useEffect(() => {
    if (!foot || !told) return
    let on = true; const began = still.current
    void footOf(told, r, foot).then((x) => { if (!on || !x) return; setHint({ key: footId, at: x.at, from: told.shots[x.from].proof, between: x.between }); if (still.current === began) onAt(r.shots[x.at].proof) }).catch(() => undefined)
    return () => { on = false }
  }, [footId, told?.id, r.pins.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const footName = foot && joined.find((c) => c.id === r.legs[foot.leg].via)?.code, footLevel = foot && floorOf(r.legs[foot.leg + (foot.end ? 1 : -1)]?.level ?? null), whereText = (f: LevelFloor | undefined): string => (f ? f.name || f.key : '')

  const [removing, setRemoving] = useState(false), [issue, setIssue] = useState(false)
  useEffect(() => setIssue(false), [shot.proof])
  // Pressed what is in the middle of one: of the others nobody knows it, unless the camera was fixed.
  const [facing, setFacing] = useState<{ proof: string; deg: number } | null>(null), faced = facing?.proof === shot.proof ? facing : null
  const turnTo = (all: boolean): void => { if (!faced) return; setFacing(null); void onTell(turnWalk(r, faced.proof, faced.deg, all ? { head: heads[i], going: goingAt(places, i) } : null), all ? t('All the walk is turned') : t('The picture is turned')) }
  const comparing = mode === 'see' && again.with !== null && again.others.length > 0 && !!me, [him, setHim] = useState<PlanPoint | null>(null)
  /** Nobody has said where the camera looked: it goes with where one went, or with another picture. */
  const guess = centre.by !== 'camera' && centre.by !== 'said'
  const track = useMemo((): Track => ({
    other: comparing ? him : null,
    came: mode === 'way' && legs.length > 1 && legs[legs.length - 1].path.length < 2 ? legs[legs.length - 2].via : null,
    outside: !legs.length || !!(legs[0].level && floor?.ids.includes(legs[0].level)),
    ways: legs.filter((g) => g.level && floor?.ids.includes(g.level)).map((g) => g.path),
    dots: mode === 'way' ? [] : r.shots.flatMap((s, k) => { const p = places[k]; return p?.at && p.level && floor?.ids.includes(p.level) ? [{ id: s.proof, at: p.at, label: momentText(known.get(s.proof)?.when?.value ?? '', lang), sure: r.pins.some((x) => Math.abs(x.t - s.t) < 0.01) }] : [] }),
    me: mode !== 'way' && me?.at && level?.key === floor?.key ? { at: me.at, deg: look.deg, field: look.field * 1.3, margin: me.margin, guess } : null, onDot: onAt,
  }), [legs, floor, mode, r.shots, r.pins, places, me, level?.key, look.deg, look.field, known, lang, onAt, comparing, him, guess])
  // To show it to a client: what is covered here, and what each place is called.
  // What was just pressed counts at once: the next press comes before it is kept.
  const [covering, setCovering] = useState(false), [everywhere, setEverywhere] = useState(false), [ownShow, setOwnShow] = useState<Show | null>(null), show = mode === 'show' ? ownShow ?? showOf(r.show) : null, tellShow = (x: Show): void => { setOwnShow(x); chain.current = chain.current.then(() => onTell({ show: x })) }
  const covers = show?.covers.flatMap((c, k) => (c.proof !== null && c.proof !== shot.proof ? [] : [{ id: String(k), deg: c.deg + centre.deg, up: c.up, r: c.r, label: t('Take off what covers it'), run: covering ? () => tellShow({ ...show, covers: show.covers.filter((_, j) => j !== k) }) : undefined }]))
  const press2 = show && covering ? (p: { deg: number; up: number }): void => tellShow({ ...show, covers: [...show.covers, { proof: everywhere ? null : shot.proof, deg: ((p.deg - centre.deg + 540) % 360) - 180, up: p.up, r: look.field * 0.1 }] }) : undefined
  const stopOf = (proof: string): Stop | null => { const k = r.shots.findIndex((s) => s.proof === proof), p = places[k]; return k < 0 ? null : { when: hour(k), place: nameOf(k), centre: centres[k].deg, level: floorOf(p?.level ?? null)?.key ?? null, at: p?.at ?? null } }
  const pick: Pick | null = mode === 'see' || mode === 'show' ? null : { points: [], onPick: press, loose: true, joins: mode === 'way' || undefined, label: mode === 'way' ? t('Plan. Press the corners of the way, and the stairs that were taken') : mode === 'here' ? t('Plan. Press where this picture was taken') : t('Plan. Press what is in the middle of the picture') }

  // The next ones, seen from here: with a place of its own, and far enough to walk to.
  const steps = [i - 1, i + 1].flatMap((k) => { const p = places[k], a = me?.at, b = p?.at; return mode !== 'see' || !p || !a || !b || p.level !== me!.level || Math.hypot(a.x - b.x, a.y - b.y) < 0.8 ? [] : [{ id: r.shots[k].proof, deg: (Math.atan2(b.x - a.x, b.y - a.y) * 180) / Math.PI, label: hour(k), run: () => go(k) }] })
  // The model follows, some times in a second.
  const [slow, setSlow] = useState(look); useEffect(() => { if (!beside) return; const h = setTimeout(() => setSlow(look), 90); return () => clearTimeout(h) }, [look, beside])
  const ends = via && [floorOf(r.legs[me!.leg - 1]?.level ?? null), floorOf(r.legs[me!.leg + 1]?.level ?? null)], z = me?.level ? (level && !level.unknown ? level.z : null) : ends && ends[0] && ends[1] && !ends[0].unknown && !ends[1].unknown ? ends[0].z + (ends[1].z - ends[0].z) * me!.part : null
  const camera = beside && me?.at && z !== null ? cameraOf(me.at, slow.deg, { v: slow.field }, { z }, slow.up, EYE_M) : null

  const first = known.get(r.shots[0].proof)?.when?.value ?? '', last = known.get(r.shots[n - 1].proof)?.when?.value ?? ''
  const named = hasHour(first) && hasHour(last) ? visitText({ day: r.day || first, from: first, to: last }, t, lang) : dayText(r.day || first, lang)
  return (
    <article data-testid="site-walk" data-walk={r.id}>
      <header className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0"><h1 className="text-[24px] sm:text-[28px] leading-tight font-semibold tracking-[-0.015em]">{r.name || t('Walk of {{day}}', { day: named })}</h1><p className="mt-1.5 text-[14px] text-[var(--text-dim)]">{many('{{n}} panorama/{{n}} panoramas', n)} · {momentText(first, lang)} – {momentText(last, lang)}</p></div>
      </header>

      {mode === 'way' ? (
        <div data-testid="site-way-ask" className="mb-4 max-w-[78ch]">
          <p className="text-[16px] font-medium">{legs.length ? t('Go on pressing the corners, to where the walk ends') : t('Where does the walk begin? Choose its level and press the place')}</p>
          <p className="mt-1 text-[14px] leading-relaxed text-[var(--text-dim)]">{joined.length ? t('If a stair, an escalator or a lift was taken, press it: the way goes on where it arrives.') : floors.length > 1 ? t('If it goes to another level, choose it and go on there. With its stair marked it comes out better.') : t('Each picture goes to its place by its hour.')}</p>
          {exit && <div className="mt-3"><p className="text-[14px]">{t('On which level did you leave {{name}}?', { name: joined.find((c) => c.id === exit)?.code })}</p><div className="mt-1.5 flex flex-wrap gap-2">{joined.find((c) => c.id === exit)?.at.filter((s) => s.floor.key !== floor?.key).map((s) => <Quiet key={s.floor.key} className={tap} onClick={() => pressJoin(exit, s.floor.key)}>{whereText(s.floor)}</Quiet>)}</div></div>}
          <div className="mt-3 flex flex-wrap gap-2">{like && !legs.length && <Primary className={tap} onClick={() => { draw(like.legs); done() }}>{t('It went the same way as on {{day}}', { day: shortText((known.get(like.shots[0]?.proof ?? '')?.when?.value ?? like.day).slice(0, 10), lang) })}</Primary>}{(!like || legs.length > 0) && <Primary className={tap} disabled={!where} onClick={done}>{t('That is the way')}</Primary>}{legs.length > 0 && <Quiet className={tap} onClick={() => { const to = dropCorner(legs), l = to[to.length - 1]?.level; draw(to); if (l && !floor?.ids.includes(l)) onFloor(floorOf(l)?.key ?? l) }}>{t('Take the last corner back')}</Quiet>}{!legs.length && <Quiet className={tap} onClick={() => (onRemove ? setRemoving(true) : onOff())}>{t('Undo the walk')}</Quiet>}</div>
        </div>
      ) : faced && mode === 'see' ? (
        <div data-testid="site-turn-ask" className="mb-4 max-w-[78ch]"><p className="text-[16px] font-medium">{t('Is it only this picture that looked wrong, or all the walk?')}</p><p className="mt-1 text-[14px] leading-relaxed text-[var(--text-dim)]">{t('If the camera was turned while walking, turning them all puts right this one and spoils others.')}</p>
          <div className="mt-3 flex flex-wrap gap-2"><Primary className={tap} onClick={() => turnTo(false)}>{t('Turn only this picture')}</Primary><Quiet className={tap} onClick={() => turnTo(true)}>{t('Turn all the walk with it')}</Quiet><Quiet className={tap} onClick={() => setFacing(null)}>{t('Leave it')}</Quiet></div></div>
      ) : foot ? (
        <div data-testid="site-foot-ask" className="mb-4 max-w-[78ch]"><p className="text-[16px] font-medium">{foot.end ? t('At which picture does {{name}} end, in {{level}}?', { name: footName, level: whereText(footLevel) }) : t('At which picture does {{name}} begin, in {{level}}?', { name: footName, level: whereText(footLevel) })}</p>{hinted && told ? <div data-testid="site-foot-like" className="mt-2 flex items-center gap-3"><span className="block w-[88px] h-[50px] shrink-0 rounded-[6px] overflow-hidden"><Thumb id={hinted.from} alt="" turn={1} /></span><p className="text-[14px] text-[var(--text-dim)] max-w-[62ch]">{hinted.between ? t('On {{day}} it was said between this picture and the next. The most alike of this walk is the one of {{hour}}: look at it before saying so.', { day: shortText((known.get(told.shots[0]?.proof ?? '')?.when?.value ?? told.day).slice(0, 10), lang), hour: hour(hinted.at) }) : t('On {{day}} it was said at this picture. The most alike of this walk is the one of {{hour}}: look at it before saying so.', { day: shortText((known.get(told.shots[0]?.proof ?? '')?.when?.value ?? told.day).slice(0, 10), lang), hour: hour(hinted.at) })}{hinted.at !== i && <> <button type="button" onClick={() => onAt(r.shots[hinted.at].proof)} className={`text-[var(--accent-text)] hover:underline min-h-[44px] sm:min-h-[28px] rounded-[5px] ${ring}`}>{t('Go to it')}</button></>}</p></div>
          : <p className="mt-1 text-[14px] text-[var(--text-dim)]">{t('Move along the walk until you see it. With this, the others fall in their place.')}</p>}
          <div className="mt-3 flex flex-wrap gap-2">{(hinted?.between && hinted.at === i ? [true, false] : [false, true]).filter((b) => !b || i < n - 1).map((b, k) => { const B = k ? Quiet : Primary; return <B key={String(b)} className={tap} onClick={() => footAt(b)}>{b ? t('Between this one and the next') : t('At this one')}</B> })}<Quiet className={tap} onClick={() => skip(`${foot.leg}|${foot.end}`)}>{t('I do not know')}</Quiet>{missingFeet(r).filter((f) => !skipped.has(`${f.leg}|${f.end}`)).length > 1 && <Quiet className={tap} onClick={() => skip(...missingFeet(r).map((f) => `${f.leg}|${f.end}`))}>{t('Do not ask about the stairs of this walk')}</Quiet>}</div></div>
      ) : doubt ? (
        <div data-testid="site-doubt-ask" className="mb-4 max-w-[78ch]"><p className="text-[15px]">{t('The picture of {{hour}} may be up to {{m}} from where it is drawn. If you know where it was, say it, and the ones beside it follow.', { hour: momentText(known.get(doubt.proof)?.when?.value ?? '', lang), m: metres(doubt.margin, lang) })}</p>
          <div className="mt-2.5 flex flex-wrap gap-2"><Quiet className={tap} onClick={() => sayPlace(r.shots.findIndex((s) => s.proof === doubt.proof))}>{t('Say where it was')}</Quiet><Quiet className={tap} onClick={() => skip(doubt.proof)}>{t('Leave it so')}</Quiet></div></div>
      ) : mode === 'here' || mode === 'turn' ? (
        <div className="mb-4 max-w-[78ch]"><p className="text-[16px] font-medium">{mode === 'here' ? t('Press on the plan where this picture was taken') : t('Put something that you know in the middle of the picture, a column or a door, and press it on the plan')}</p>{mode === 'here' && level && floor && level.key !== floor.key && <p role="status" data-testid="site-other-level" className="mt-1 text-[14px]">{t('This one is said to be on {{a}}. Pressing here puts it on {{b}}.', { a: whereText(level), b: whereText(floor) })}</p>}<div className="mt-3"><Quiet className={tap} onClick={() => { setMode('see'); setNote('') }}>{t('Leave it')}</Quiet></div></div>
      ) : null}
      {issue && <SiteIssue project={home} onClose={() => setIssue(false)} seen={{ picture: () => canvasOf(document.querySelector<HTMLCanvasElement>('[data-testid=site-walk] [data-testid=site-around] canvas')), spot: { proof: shot.proof, walk: r.id, to: Math.round(look.deg) }, where: [nameOf(i), when ? shortText(when, lang) : ''].filter(Boolean).join(' · '), camera: moved || guess || !me?.at || z === null ? null : cameraOf(me.at, look.deg, { v: look.field }, { z }, look.up, EYE_M) }} />}
      {removing && <div data-testid="site-remove-ask" role="alertdialog" aria-label={t('Undo the walk')} className="mb-4 max-w-[78ch] rounded-[10px] border border-[var(--border)] p-4"><p className="text-[15px] leading-relaxed">{many('Its {{n}} photo came out of a video. Erasing it takes away what was written on it; dropping the video again brings the photo back./Its {{n}} photos came out of a video. Erasing them takes away what was written on them; dropping the video again brings the photos back.', n)}</p>
        <div className="mt-3 flex flex-wrap gap-2"><Primary className={tap} onClick={() => { setRemoving(false); onOff() }}>{t('Undo the walk and keep its photos')}</Primary><Quiet className={tap} onClick={() => { setRemoving(false); onRemove?.() }}>{t('Erase its photos too')}</Quiet><Quiet className={tap} onClick={() => setRemoving(false)}>{t('Leave it')}</Quiet></div></div>}
      {note && <p role="alert" className="mb-4 text-[14px]">{note}</p>}

      {/* On a phone the picture and the plan are seen together; what is done less comes after them. */}
      <div className="grid gap-x-5 gap-y-3 lg:grid-cols-2 lg:grid-rows-[auto_1fr] items-start">
        <section aria-label={t('The picture')} className="min-w-0 lg:col-start-1 lg:row-start-1">
          {/* theme-allow-color: over a photo, that is the same in light and dark */}
          <div className="relative"><Around id={shot.proof} alt={[hour(i), nameOf(i)].filter(Boolean).join(', ')} centre={centre.deg} look={look} onLook={setLook} on={steps} covers={covers} onPress={press2} className={`rounded-[10px] ${comparing ? 'h-[30dvh] lg:h-[42dvh]' : beside ? 'h-[30dvh] lg:h-[34dvh]' : 'h-[30dvh] lg:h-[56dvh]'}`} />{comparing && <span className={DAY_TAG}>{shortText(when || r.day, lang)}</span>}{mode === 'turn' && <span aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center"><span className="w-9 h-9 rounded-full border-2 border-white shadow-[0_0_0_2px_rgba(0,0,0,.6)]" /></span>}</div>
          <div className="mt-2 flex items-center gap-1">
            <button type="button" className={icon} disabled={!i} onClick={() => go(i - 1)} aria-label={t('Picture before')}><ChevronLeft size={18} aria-hidden /></button>
            <input type="range" min={0} max={n - 1} value={i} onChange={(e) => go(+e.target.value)} aria-label={t('Along the walk')} aria-valuetext={[hour(i), nameOf(i)].filter(Boolean).join(', ')} className={`min-w-0 flex-1 h-11 sm:h-9 ${SLIDE}`} />
            <button type="button" className={icon} disabled={i >= n - 1} onClick={() => go(i + 1)} aria-label={t('Next picture')}><ChevronRight size={18} aria-hidden /></button>
          </div>
          <p data-testid="site-here" className="mt-1 text-[15px]"><span className="font-medium tabular-nums">{when ? hour(i) : t('No date')}</span>{nameOf(i) && ` · ${nameOf(i)}`}{me && <span className="text-[var(--text-dim)]"> · {r.pins.some((x) => Math.abs(x.t - shot.t) < 0.01) && `${t('its place was said by a person')} · `}{t('it may be off by {{m}}', { m: metres(me.margin, lang) })}{guess && ` · ${t('which way it looks is only supposed')}`}</span>}</p>
        </section>
        {/* Two days are compared side by side: the plan goes under them. */}
        {comparing && <Again me={me} places={places} others={again.others} with={again.with!} onWith={again.onWith} onOpen={again.onOpen} onStep={go} known={known} joined={joined} north={north} rooms={again.rooms} floorName={(l) => whereText(floorOf(l))} between={again.between} onHere={setHim} onTell={again.onTell} look={look} onLook={setLook} guess={guess} />}
        <section aria-label={t('Where it was')} className={`min-w-0 lg:col-start-2 ${comparing ? 'lg:row-start-2' : 'lg:row-start-1 lg:row-span-2 lg:sticky lg:top-4'}`}>
          {floors.length > 1 && <div role="group" aria-label={t('Floor')} className="mb-3 flex flex-wrap gap-1.5">{floors.map((f) => <button key={f.key} type="button" aria-pressed={f.key === floor?.key} onClick={() => onFloor(f.key)} className={`min-h-[44px] sm:min-h-[32px] px-3 rounded-[8px] text-[13.5px] border ${ring} ${f.key === floor?.key ? 'border-[var(--accent)] font-medium' : 'border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)]'}`}>{f.name || f.key}</button>)}</div>}
          {plan({ track, pick, onJoin: mode === 'way' ? (id) => pressJoin(id) : undefined })}
        </section>
        {mode === 'show' && <div className="min-w-0 lg:col-start-1 lg:row-start-2"><Showing levelName={(l) => whereText(floorOf(l))} title={[project, r.name || named].filter(Boolean).join(' · ')} show={show!} proof={shot.proof} centre={centre.deg} look={look} covering={covering} onCovering={setCovering} everywhere={everywhere} onEverywhere={setEverywhere} stopOf={stopOf} drawn={drawn} onTell={tellShow} onGo={onAt} onDone={() => { setCovering(false); void chain.current.then(() => setOwnShow(null)); setMode('see') }} /></div>}
        {mode === 'see' && <div className="min-w-0 lg:col-start-1 lg:row-start-2">
          {me && <p className="mb-3 text-[13px] text-[var(--text-dim)]">{centre.by === 'going' ? t('The camera does not say which way it looks: it is taken that it looked where it went.') : centre.by === 'camera' ? t('Which way it looks: as the camera says.') : centre.by === 'said' ? t('Which way it looks: put right by a person.') : centre.by === 'alike' ? t('Which way it looks: put as the one of another day, and of that one it was only supposed.') : t('Which way it looks: turned with the rest of the walk. Nobody has said it of this one.')}</p>}
          <div className="flex flex-wrap gap-2"><Quiet className={tap} onClick={() => { setIssue(true); scrollTo({ top: 0 }) }}>{t('Create an issue')}</Quiet>{me && <><Quiet className={tap} onClick={() => sayPlace(i)}>{t('Correct its place')}</Quiet><Quiet className={tap} onClick={() => { if (!pinned && me.margin > PLACE_FIRST) placeFirst(i); else { setMode('turn'); setNote('') } }}>{t('Correct where it looks')}</Quiet>{again.others.length > 0 && <Quiet className={tap} aria-pressed={comparing} onClick={() => { setBeside(false); again.onWith(comparing ? null : again.others[0].id) }}>{comparing ? t('See only this day') : t('Compare with another day')}</Quiet>}{models.versions.length > 0 && <Quiet className={tap} aria-pressed={beside} onClick={() => { setSlow(look); if (!beside && comparing) again.onWith(null); setBeside(!beside) }}>{beside ? t('Close the model') : t('See the model from here')}</Quiet>}</>}
            <Quiet className={tap} onClick={() => { setBeside(false); again.onWith(null); setMode('show'); setNote('') }}>{t('Show it to a client')}</Quiet><Quiet className={tap} onClick={() => { setMode('way'); setNote('') }}>{t('Change the way')}</Quiet><Quiet className={tap} onClick={() => (onRemove ? setRemoving(true) : onOff())}>{t('Undo the walk')}</Quiet></div>
          <IssuesOf proofs={r.shots.map((s) => s.proof)} projectId={home.id} />
          {!!unentered?.length && <div data-testid="site-unentered" className="mt-5 max-w-[62ch]"><p className="text-[14px] font-medium">{t('On {{level}}, the way that was drawn does not go into', { level: whereText(floor) })}</p><div className="mt-1 flex flex-wrap gap-x-4">{unentered.slice(0, 12).map((p) => <button key={p.id} type="button" onClick={() => onRoom(p.id)} className={`min-h-[44px] sm:min-h-[28px] text-[14px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`}>{p.name || p.code || t('Place without a name')}</button>)}{unentered.length > 12 && <span className="self-center text-[14px] text-[var(--text-dim)]">{t('and {{n}} more', { n: unentered.length - 12 })}</span>}</div></div>}
          {beside && <figure className="mt-4"><div className="h-[34dvh] rounded-[10px] bg-[var(--surface-2)] grid place-items-center overflow-hidden" style={{ containerType: 'size' }}>{camera ? <Suspense fallback={null}><Beside at="walk" camera={camera} versions={models.versions} move={models.move} shape={1.9} /></Suspense> : <p className="px-8 text-center text-[14px] text-[var(--text-dim)] max-w-[46ch]">{t('Nobody has said the height of this level, so the model cannot be looked at from here.')}</p>}</div>
            <figcaption className="mt-1.5 text-[13px] text-[var(--text-dim)]">{models.name ? t('The models of “{{name}}”, at eye height.', { name: models.name }) : models.now ? t('The models of today: there was none that day. At eye height.') : t('The models that counted that day, at eye height.')}</figcaption></figure>}
        </div>}
      </div>
    </article>
  )
}
