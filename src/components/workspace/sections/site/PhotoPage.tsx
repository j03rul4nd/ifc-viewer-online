// One photo, and the model from the same place. What is known of it, where each
// thing comes from, and how to put it right.

import type { Placing } from '../../../../lib/evidence/fit'
import type { Valid } from '../../../../lib/evidence/revisions'
import { doubtText, sinceText } from './Sheets'
import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cameraOf } from '../../../../lib/evidence/beside'
import { clockWrong, fieldOf, whenOf } from '../../../../lib/evidence/facts'
import type { LevelFloor as Floor } from '../../../../lib/evidence/levels'
import type { Place } from '../../../../lib/evidence/rooms'
import type { Fact, PlanPoint, Proof } from '../../../../lib/evidence/types'
import { fileOf } from '../../../../lib/evidence/store'
import type { Delivery } from '../../../../lib/workspace/projects/model'
import { wsLocale } from '../../i18n'
import { inputClass, Primary, Quiet } from '../../ui'
import Beside from './Beside'
import Around from './Around'
import { isWhole, type Gaze } from '../../../../lib/evidence/sphere'
import Share from './Share'
import SiteIssue, { IssuesOf } from './SiteIssue'
import type { Project } from '../../../../lib/workspace/projects/model'
import Find, { type Found } from './Find'
import { useS } from './strings'
import { usePicture } from './Thumb'
import { canvasOf, metres, shortText, sourceText, spanText, towardsText } from './words'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
const icon = `w-11 h-11 sm:w-9 sm:h-9 grid place-items-center rounded-[8px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] disabled:opacity-40 ${ring}`

export interface Known { p: Proof; when: Fact<string> | null; where: Fact<PlanPoint> | null; look: Fact<number> | null; floor: Fact<Floor> | null; /** Metres from the building, when it is too far to be on its plan. */ away: number | null }

function Row({ name, value, source, wide = false, children }: { /** What answers it needs its own line on a phone. */ wide?: boolean; name: string; value: string; source?: string; children?: React.ReactNode }) {
  return (
    <div className={`py-3 border-t border-[var(--border)] grid ${wide ? 'grid-cols-[110px_minmax(0,1fr)] sm:grid-cols-[minmax(84px,110px)_minmax(0,1fr)_auto]' : 'grid-cols-[minmax(84px,110px)_minmax(0,1fr)_auto]'} gap-x-3 gap-y-2 items-baseline`}>
      <dt className="text-[13px] text-[var(--text-dim)]">{name}</dt>
      <dd className="min-w-0 text-[14.5px] [overflow-wrap:anywhere]">{value}{source && <span className="block mt-0.5 text-[13px] text-[var(--text-dim)]">{source}</span>}</dd>
      <dd className={wide ? 'col-start-2 sm:col-start-auto min-w-0' : undefined}>{children}</dd>
    </div>
  )
}

/** What is half written, by photo. */
const DRAFT = 'ifc:site-note-draft:', draftOf = (id: string): { text: string; over: string } | null => { try { const d = JSON.parse(localStorage.getItem(DRAFT + id) ?? 'null') as { text?: unknown; over?: unknown } | null; return d && typeof d.text === 'string' ? { text: d.text, over: typeof d.over === 'string' ? d.over : '' } : null } catch { return null } }
const keepDraft = (id: string, d: { text: string; over: string } | null): void => { try { if (d) localStorage.setItem(DRAFT + id, JSON.stringify(d)); else localStorage.removeItem(DRAFT + id) } catch { /* there is no room: it is still on the screen */ } }
/** What was done there, or what is seen: it goes in the report. */
function NoteLine({ id, note, onNote }: { id: string; note: string; onNote: (text: string) => Promise<boolean> }) {
  const { t } = useS(), [text, setText] = useState<string | null>(() => draftOf(id)?.text ?? null)
  // A reload in the middle of a sentence does not lose it. And what another tab wrote meanwhile is not written over without knowing it.
  const [over, setOver] = useState(() => draftOf(id)?.over ?? note), write = (x: string | null): void => { setText(x); keepDraft(id, x === null || x === note ? null : { text: x, over: text === null ? note : over }); if (text === null) setOver(note) }
  if (text === null) return <p className="mt-4 text-[15px] [overflow-wrap:anywhere]">{note} <button type="button" onClick={() => write(note)} className={`min-h-[44px] sm:min-h-[28px] text-[13.5px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`}>{note ? t('Change the note') : t('Write a note')}</button></p>
  return (
    <form className="mt-4 max-w-[720px]" onSubmit={(e) => { e.preventDefault(); void onNote(text.trim()).then((ok) => { if (ok) write(null) }) }}>
      <label className="block text-[14px]">{t('What was done here, or what is seen?')}<input autoFocus value={text} maxLength={400} onChange={(e) => write(e.target.value)} onKeyDown={(e) => { if (e.key === 'Escape') write(null) }} className={`${inputClass} mt-1 w-full`} /></label>
      {over !== note && <p role="alert" data-testid="site-note-other" className="mt-2 text-[14px] [overflow-wrap:anywhere]">{note ? t('Meanwhile somebody has written: “{{text}}”. If you keep yours, it takes its place.', { text: note }) : t('Meanwhile somebody has taken the note away. If you keep yours, it comes back.')}{note && <> <button type="button" onClick={() => { write([note, text.trim()].filter(Boolean).join('. ').slice(0, 400)); setOver(note) }} className={`min-h-[44px] sm:min-h-[28px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`}>{t('Join both')}</button></>}</p>}
      <div className="mt-2 flex gap-2"><Primary type="submit" className="!h-[44px] sm:!h-[34px]">{t('Keep it')}</Primary><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => write(null)}>{t('Leave it')}</Quiet></div>
    </form>
  )
}

function PairPicture({ p }: { p: Proof }) {
  const url = usePicture(p.id, 'work')
  return <div className="h-[46dvh] lg:h-[58dvh] rounded-[10px] bg-[var(--surface-2)] grid place-items-center overflow-hidden">{url && <img src={url} alt={p.name} className="w-full h-full object-contain" />}</div>
}

export default function PhotoPage({ k, shows = null, along = '', aim = '', project, moved, spot, note = '', onNote, plans = [], room, floors, versions, nameOf, move, turn, place, prev, next, onGo, onPlace, onFloor, onWhen, clock, pair, onRepeat, after, onBack, onDrop }: {
  k: Known; /** Its number and its side along an axis, where there is one. */ along?: string; /** Which way it looks, along that axis or across it. */ aim?: string; /** Where the pieces are told apart, as on a bridge: which one it shows, and those near it. */ shows?: { said: string | null; name: string | null; /** Where that piece is. */ at?: string; near: ReadonlyArray<{ id: string; name: string }>; all: readonly Found[]; onSay: (id: string | null) => void } | null; project: Project; /** The model is not where its file says: this camera is not one of the file. */ moved: boolean; /** Its floor and its room, in words. */ spot: string; /** What somebody wrote of it. */ note?: string; onNote: (text: string) => Promise<boolean>; /** The sheets that counted on its day, on its floor. */ plans?: readonly Valid[]; /** The smallest room or zone it is in. */ room: { p: Place; sure: boolean } | null; floors: readonly Floor[]; versions: readonly Delivery[]; nameOf: (d: Delivery) => string; move: (stream: string) => Placing | null; turn: number
  place: string; prev: string | null; next: string | null; onGo: (id: string) => void
  onPlace: () => void; onFloor: (key: string, /** The ones after it in the visit too. */ rest: boolean) => void; after: number; /** Somebody or a walk put it: back to what the phone says, or to nothing. */ onBack?: () => void; /** Out of this browser, original included. */ onDrop: () => void; onWhen: (at: string, /** The others of that device too, by the same time. */ all: boolean) => void
  /** The device, and how many more photos are on its clock. */
  clock: { device: string; n: number }
  /** Of the same frame at another time. */
  pair: Proof | null
  /** Only where there is a camera. */
  onRepeat?: () => void
}) {
  const { t, many } = useS(), lang = wsLocale(), { p, when, where, look, floor } = k, url = usePicture(p.id, 'work', turn), field = fieldOf(p), [fix, setFix] = useState(false), [at, setAt] = useState(when?.value.slice(0, 16) ?? ''), [whole, setWhole] = useState(false), [shape, setShape] = useState(4 / 3), [issue, setIssue] = useState(false), [share, setShare] = useState(false), [other, setOther] = useState(false), [rest, setRest] = useState(false), [sure, setSure] = useState(false), wrong = when?.how === 'camera-clock' ? clockWrong(p) : null, heic = /\.hei[cf]$/i.test(p.name) || /hei[cf]/i.test(p.type)
  const blind = !!floor?.value.unknown, camera = where && look && floor && !blind ? cameraOf(where.value, look.value, field, floor.value, p.read.drone?.pitch ?? 0) : null, hand = where?.from === 'person' && look?.from === 'person'
  const [gaze, setGaze] = useState<Gaze>({ deg: 0, up: 0, field: 75 })
  useEffect(() => { setGaze({ deg: 0, up: 0, field: 75 }); setShare(false); setIssue(false); setOther(false); setRest(false); setSure(false) }, [p.id])
  useEffect(() => { setFix(false); setWhole(false); setAt(when?.value.slice(0, 16) ?? '') }, [p.id, when?.value])
  const pairAt = pair && whenOf(pair)?.value, both = !!pair && (other || !camera)
  const link = (label: string, run: () => void) => <button type="button" onClick={run} className={`min-h-[44px] sm:min-h-[28px] px-1 text-[13.5px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`}>{label}</button>
  const far = k.away === null ? '' : t('The phone says it was taken {{m}} from this building.', { m: metres(k.away, lang) })
  /** No model, and no other photo of the same frame: there is nothing to put beside it. */
  const alone = !versions.length && !both
  /** Why it is not on the plan. The file may have a place, and then it is not said that it has none. */
  const nowhere = !p.read.place ? t('This photo does not say where it was taken.') : floor?.value.under ? t('Below ground a phone gives the last place it had in the street, so it is not used') : versions.length ? t('It has a place in the world, and this model has none on the map') : t('The photo says where it was taken, but nobody has said where this project is on the map')
  return (
    <article data-testid="site-photo" data-photo={p.id}>
      <div className="flex items-center gap-1 mb-3">
        <button type="button" className={icon} disabled={!prev} onClick={() => prev && onGo(prev)} aria-label={t('Photo before')}><ChevronLeft size={18} aria-hidden /></button>
        <button type="button" className={icon} disabled={!next} onClick={() => next && onGo(next)} aria-label={t('Photo after')}><ChevronRight size={18} aria-hidden /></button>
        <h2 className="ml-1 min-w-0 text-[17px] font-semibold tracking-[-0.01em] [overflow-wrap:anywhere]">{when ? shortText(when.value, lang) : t('No date')}{place && <span className="font-normal text-[var(--text-dim)]"> · {place}</span>}</h2>
      </div>
      {issue ? <SiteIssue project={project} onClose={() => setIssue(false)} seen={{ picture: async () => (isWhole(p) ? await canvasOf(document.querySelector<HTMLCanvasElement>('[data-testid=site-around] canvas')) : null) ?? await fileOf(p.id, 'work'), title: note, element: shows?.said && shows.name ? { g: shows.said.split('|')[1], n: shows.name } : undefined, spot: { proof: p.id }, where: [shows?.said && shows.name ? [shows.name, shows.at].filter(Boolean).join(', ') : along, shows && floors.length < 2 ? '' : spot, when ? shortText(when.value, lang) : ''].filter(Boolean).join(' · '), camera: moved ? null : camera }} /> : share && url ? <Share p={p} url={url} shape={shape} onClose={() => setShare(false)} /> : <div className={`grid gap-3 ${alone ? '' : 'lg:grid-cols-2'}`}>
        <figure className="min-w-0">
          <div className="h-[46dvh] lg:h-[58dvh] rounded-[10px] bg-[var(--surface-2)] grid place-items-center overflow-hidden">
            {url && isWhole(p) ? <Around id={p.id} alt={p.name} centre={0} look={gaze} onLook={setGaze} className="w-full h-full" /> : url ? <img src={url} alt={p.name} onLoad={(e) => setShape(e.currentTarget.naturalWidth / Math.max(1, e.currentTarget.naturalHeight))} className="w-full h-full object-contain" /> : url === false ? <p className="px-8 text-center text-[13.5px] text-[var(--text-dim)] max-w-[46ch]">{p.kept.original && !heic ? t('This file is cut or damaged, and its picture cannot be seen.') : p.kept.original ? t('This browser cannot draw this kind of photo ({{kind}}). The original is kept; Safari can open it.', { kind: p.name.split('.').pop()?.toUpperCase() ?? '' }) : t('Its data is here, but not the picture. Drop the photo again to add it.')}</p> : null}
          </div>
          <figcaption className="mt-1.5 flex items-baseline justify-between gap-3 text-[13px] text-[var(--text-dim)]"><span className="min-w-0 [overflow-wrap:anywhere]">{p.name}</span>{!url && p.kept.original && link(t('Save the original, with its data'), () => void fileOf(p.id, 'original').then((b) => { if (!b) return; const a = document.createElement('a'), u = URL.createObjectURL(b); a.href = u; a.download = p.name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60_000) }))}{url && <span className="shrink-0 flex gap-3">{onRepeat && link(t('Repeat it'), onRepeat)}{link(t('Create an issue'), () => { setShare(false); setIssue(true) })}{link(t('Share'), () => setShare(true))}</span>}</figcaption>
        </figure>
        {!alone && <figure className="min-w-0">
          {both ? <PairPicture p={pair} /> : camera ? <div className="h-[46dvh] lg:h-[58dvh] rounded-[10px] bg-[var(--surface-2)] grid place-items-center overflow-hidden" style={{ containerType: 'size' }}><Beside at={p.id} camera={camera} versions={versions} nameOf={nameOf} move={move} shape={shape} /></div>
            : <div className="py-6 lg:py-0 lg:h-[58dvh] rounded-[10px] border border-dashed border-[var(--border)] grid place-items-center px-8 text-center"><div>
              <p className="text-[14.5px] max-w-[42ch]">{far ? far : !floor ? t('To see the model from the same place, it has to be known on which floor it was taken.') : !where ? nowhere : blind ? t('Nobody has said the height of this level, so the model cannot be looked at from here.') : t('It is known where it was taken, but not which way it looked.')}</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2 empty:hidden">{blind && where ? null : floor ? <Primary className="!h-[44px] sm:!h-[38px]" onClick={onPlace}>{t('Put it on the plan')}</Primary> : floors.map((f) => <Quiet key={f.key} className="!h-[44px] sm:!h-[36px]" onClick={() => onFloor(f.key, false)}>{f.name || f.key}</Quiet>)}</div></div></div>}
          <figcaption className="mt-1.5 flex items-baseline justify-between gap-3 text-[13px] text-[var(--text-dim)]"><span className="min-w-0">{both ? t('The same frame, {{when}}', { when: pairAt ? shortText(pairAt, lang) : t('No date') }) : camera && (hand ? t('The model from where somebody put the photo, at eye height.') : where?.how === 'walk' ? t('The model from its place on the walk, at eye height. It may be somewhere else.') : where?.from === 'person' ? t('The model from where somebody put the photo, towards where the phone says.') : t('The model from where the phone says, at eye height. It may be somewhere else.'))}</span>{pair && camera && <span className="shrink-0">{link(both ? t('See the model') : t('See the other photo'), () => setOther(!both))}</span>}</figcaption>
        </figure>}
      </div>}
      <IssuesOf proofs={[p.id]} projectId={project.id} />
      <NoteLine key={p.id} id={p.id} note={note} onNote={onNote} />
      <dl className="mt-5 max-w-[720px] border-b border-[var(--border)]">
        <Row name={t('When')} value={when ? shortText(when.value, lang) : t('Not known')} source={when ? [sourceText(when, t, lang), ...(wrong ? [wrong.by === null ? t('It does not match its satellites: check the hour') : wrong.by > 0 ? t('Its satellites say that clock was {{m}} ahead', { m: spanText(wrong.by, lang) }) : t('Its satellites say that clock was {{m}} behind', { m: spanText(-wrong.by, lang) })] : [])].join('. ') : undefined}>{link(t('Correct'), () => setFix(!fix))}</Row>
        {fix && <form className="pb-3 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (at) { if (at !== when?.value.slice(0, 16)) onWhen(`${at}:00`, whole); setFix(false) } }}><input type="datetime-local" required value={at} max="2099-12-31T23:59" onChange={(e) => setAt(e.target.value)} aria-label={t('When it was taken')} className={`${inputClass} !w-auto`} />{clock.n > 0 && <label className="basis-full flex items-start gap-2 min-h-[44px] sm:min-h-0 py-1 text-[14px] cursor-pointer"><input type="checkbox" checked={whole} onChange={(e) => setWhole(e.target.checked)} className="mt-1 accent-[var(--accent)]" /><span className="min-w-0 [overflow-wrap:anywhere]">{many('Its clock was wrong: move {{n}} more photo of {{device}} by the same time/Its clock was wrong: move {{n}} more photos of {{device}} by the same time', clock.n, { device: clock.device })}</span></label>}<Primary type="submit">{t('Save')}</Primary></form>}
        {!(shows && floors.length < 2) && <Row name={t('Floor')} value={floor ? floor.value.name || floor.value.key : t('Not known')} source={floor ? sourceText(floor, t, lang) : undefined}>
          {floors.length > 1 && <select aria-label={t('Floor')} value={floor?.value.key ?? ''} onChange={(e) => e.target.value && onFloor(e.target.value, rest)} className={`${inputClass} !w-auto max-w-[180px]`}><option value="" disabled>{t('Which one?')}</option>{floors.map((f) => <option key={f.key} value={f.key}>{f.name || f.key}</option>)}</select>}
        </Row>}
        {floors.length > 1 && after > 0 && <label className="-mt-2 pb-3 flex items-start gap-2 min-h-[44px] sm:min-h-0 text-[14px] cursor-pointer"><input type="checkbox" checked={rest} onChange={(e) => setRest(e.target.checked)} className="mt-1 accent-[var(--accent)]" /><span>{many('When changing it, take the {{n}} after it in this visit too/When changing it, take the {{n}} after it in this visit too', after)}</span></label>}
        <Row name={t('Where')} value={where && floor ? (!room ? along || t('On the plan') : room.sure ? room.p.name : t('{{room}}, or just beside it', { room: room.p.name })) : where ? t('The spot is known, but not the floor') : far ? far : p.read.place ? nowhere : t('Not known')} source={where ? sourceText(where, t, lang) : undefined}>{floor && link(where ? t('Correct') : t('Put it'), onPlace)}</Row>
        {shows && <Row wide name={t('It shows')} value={shows.said ? shows.name ?? t('It is not in the models of today') : t('Nobody has said it')} source={shows.said ? t('Said by a person') : undefined}>
          {(shows.near.length > 0 || shows.said) && <select aria-label={t('What it shows')} value={shows.said ?? ''} onChange={(e) => shows.onSay(e.target.value || null)} className={`${inputClass} !w-auto max-w-[220px]`}><option value="">{t('Nobody has said it')}</option>{shows.said && !shows.near.some((x) => x.id === shows.said) && <option value={shows.said}>{shows.name ?? t('It is not in the models of today')}</option>}{shows.near.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
          {shows.all.length > 0 && !(shows.said && shows.near.length) && <Find all={shows.all} onPick={(x) => shows.onSay(x.id)} />}
        </Row>}
        {onBack && <div className="-mt-2 pb-2">{link(p.read.place ? t('Leave it where the phone says') : t('Take it off the plan'), onBack)}</div>}
        {plans.length > 0 && <Row name={t('Plan of that day')} value={plans.map((x) => (x.doubt ? t('Perhaps {{name}}', { name: x.o.name }) : x.o.name)).join(', ')} source={plans.map((x) => (x.doubt ? doubtText(x, t) : `${sinceText(x.o, t, (d) => shortText(d, lang))}.`)).join(' ')}>{null}</Row>}
        <Row name={t('Looking')} value={look ? aim || towardsText(t, look.value) : t('Not known')} source={look ? [sourceText(look, t, lang), ...(look.how === 'device-compass' && p.read.look?.north === 'magnetic' ? [t('It is from magnetic north, and is not corrected')] : []), ...(field.known ? [] : [t('How wide it sees is a guess')])].join('. ') : undefined}>{null}</Row>
      </dl>
      <div className="mt-3 flex flex-wrap items-center gap-3 text-[13.5px]">{sure ? <><span>{t('It goes from this browser with its original, and it cannot be undone.')}</span><Quiet className="!h-[44px] sm:!h-[34px] !text-[var(--danger)]" onClick={onDrop}>{t('Delete the photo')}</Quiet><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => setSure(false)}>{t('Leave it')}</Quiet></> : link(t('Delete the photo'), () => setSure(true))}</div>
    </article>
  )
}
