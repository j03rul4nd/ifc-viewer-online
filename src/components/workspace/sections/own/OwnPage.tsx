// "Bring something": the door, the map with what there is, and the list. What is
// kept here is seen in every plan of the project (docs/OWN_RESOURCES.md).

import { useEffect, useMemo, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { drawLand } from '../../../../lib/evidence/land'
import { kindOf, lookOf } from '../../../../lib/evidence/own/drawing'
import { asOf, daysHere } from '../../../../lib/evidence/own/days'
import { broughtId, type Drawing } from '../../../../lib/evidence/own/said'
import type { Project } from '../../../../lib/workspace/projects/model'
import { Banner, Head, inputClass, Quiet, Skeleton } from '../../ui'
import { LookOnly } from '../../together/may'
import { openWorkspace } from '../MyChecklist'
import { photosFrom } from '../site/drop'
import type { LandOn } from '../site/Lands'
import { shortText } from '../site/words'
import { sitePath } from '../site/path'
import PlanView, { type OverMap, type Sheet } from '../site/PlanView'
import { allowStreets } from '../site/streets-ok'
import { whichAt } from './which'
import Door, { type Dropped } from './Door'
import Kept from './Kept'
import MapDay from './MapDay'
import Put, { type Putting } from './Put'
import { useO } from './strings'
import type { Trial } from './trial'
import TwoDays, { type Two } from './TwoDays'
import { sheetOf } from './useBrought'
import { useOwn } from './useOwn'
import Where from './Where'

const NOBODY: ReadonlySet<string> = new Set(), nothing = (): void => undefined, HERE = { x: 0, y: 0 }
/** Where a sheet is, and how much of the screen it wants. */
const aim = (s: Sheet): { x: number; y: number; wide: number } => { const p = s.placement, c = Math.cos(p.rotation) * p.scale, n = Math.sin(p.rotation) * p.scale, q = s.seat; return q ? { x: q.o.x + (q.a.x + q.d.x) / 2, y: q.o.y + (q.a.y + q.d.y) / 2, wide: Math.hypot(q.a.x, q.a.y) * 1.6 } : { x: p.x + c / 2 + (n * s.tall) / 2, y: p.y + n / 2 - (c * s.tall) / 2, wide: p.scale * 1.6 } }

const NO_SHEETS: Sheet[] = []
export default function OwnPage({ project }: { project: Project }) {
  const [day, setDay] = useState(() => { const d = new URLSearchParams(location.search).get('day') ?? ''; return /^\d{4}-\d\d-\d\d$/.test(d) ? d : '' }), o = useOwn(project, day), { t, lang } = useO(), [here, setHere] = useState<{ x: number; y: number; id: string | null } | null>(null), [trial, setTrial] = useState<Trial | null>(null), [put, setPut] = useState<(Putting & { id: string | null }) | null>(null), [dropped, setDropped] = useState<Dropped | null>(null), [over, setOver] = useState(false), [moving, setMoving] = useState(false), [go, setGo] = useState<{ x: number; y: number; wide?: number } | null>(null), depth = useRef(0), { frame, plan, box } = o
  useEffect(() => { const on = (e: ClipboardEvent): void => { const f = [...(e.clipboardData?.files ?? [])]; if (f.length && !e.defaultPrevented && !document.querySelector('[role=dialog]')) { e.preventDefault(); setDropped({ files: f }) } }; addEventListener('paste', on); return () => removeEventListener('paste', on) }, [])

  // While it is being placed what is under it shows; once kept it covers it, or two days of the ground would be seen mixed.
  const tryingSheet = useMemo((): Sheet | null => (trial?.as === 'drawing' && frame ? sheetOf({ id: 'trial', corners: trial.seat.guesses[trial.at].corners, pins: [], opacity: trial.look.ink ? 1 : 0.85, cut: null }, trial.look, frame) : null), [trial, frame])
  const tryingLand = useMemo((): LandOn | null => (trial?.as === 'land' && frame && box ? { id: 'trial', ...drawLand(trial.data, frame, plan.origin, box) } : null), [trial, frame, plan, box])
  const tryingMap = useMemo((): OverMap | null => (trial?.as === 'map' ? { id: `trial|${trial.ground.url}`, opacity: 1, source: { id: `trial|${trial.name}|${trial.item.id}`, urlTemplate: trial.ground.url, maxZoom: trial.ground.maxZoom, tileDimension: trial.ground.side, attribution: trial.ground.attribution, ...(trial.ground.levels ? { levels: trial.ground.levels } : {}) } } : null), [trial])
  useEffect(() => { if (tryingSheet) setGo(aim(tryingSheet)) }, [tryingSheet])
  const sheets = useMemo(() => [...o.sheets.filter((s) => s.id !== put?.id), ...(tryingSheet ? [tryingSheet] : [])], [o.sheets, tryingSheet, put]), lands = useMemo(() => [...o.lands, ...(tryingLand ? [tryingLand] : [])], [o.lands, tryingLand]), maps = useMemo(() => [...o.maps, ...(tryingMap ? [tryingMap] : [])], [o.maps, tryingMap])

  // Photos of the ground, one over another: of which day, and which one is seen where it is pressed.
  const days = useMemo(() => daysHere(o.drawings), [o.drawings]), photos = o.sheets.some((s) => s.url && !s.ink), asked = useRef(0), under = here?.id ? o.drawings.find((d) => d.id === here.id) : null
  const [two, setTwo] = useState<Two | null>(null), facing = two && days.includes(two.a) && days.includes(two.b) && !trial ? two : null
  // Each side is the ground whole as it was that day, and not only what was flown on it.
  const split = useMemo(() => { if (!facing) return null; const on = o.drawings.filter((d) => d.on), side = (d: string): Sheet[] => asOf(on, d).flatMap((x) => o.sheets.find((s) => s.id === x.id) ?? []); return { left: side(facing.a), right: side(facing.b), at: facing.at } }, [facing, o.drawings, o.sheets])
  useEffect(() => { if (o.ready && day && !days.includes(day) && !o.dated.length) setDay('') }, [o.ready, day, days, o.dated]); useEffect(() => { asked.current++; setHere(null) }, [o.sheets])
  const which = (p: { x: number; y: number }): void => { const n = ++asked.current; void whichAt(o.sheets, p).then((id) => { if (n === asked.current) setHere({ ...p, id }) }) }
  const keep = (x: Trial, name: string, rest: boolean): Promise<boolean> => {
    const text = t('{{name}} is on the map', { name })
    return x.as === 'map' ? o.keepMap({ ...x.ground, name }, x.clear, rest, x.s, text) : x.as === 'land' ? o.keepLand(x.file, name, x.host ? { host: x.host, ...(x.more ? { more: true } : {}) } : undefined, x.s, text)
      : o.keepDrawing(x.file, { name, page: 1, corners: x.seat.guesses[x.at].corners, pins: [], system: x.seat.guesses[x.at].code, guessed: !x.seat.said && x.seat.guesses[x.at].code !== 'EPSG:4326', opacity: 1 }, text)
  }
  const again = async (d: Drawing): Promise<void> => { const look = await lookOf(d.proof, d.name, d.page); if (typeof look === 'object') setPut({ id: d.id, name: d.name, file: null, proof: d.proof, page: d.page, look, lost: false, pins: d.pins }) }
  /** The file that says where a drawing goes can come after it. Anything else waits until this one is done. */
  const bring = (files: File[]): void => { if (put?.file && files.every((f) => kindOf(f) === 'beside')) { setDropped({ files: [put.file, ...files] }); setPut(null) } else setDropped({ files }) }
  const drag = (on: 1 | -1) => (e: React.DragEvent): void => { if (![...e.dataTransfer.types].includes('Files')) return; e.preventDefault(); depth.current += on; setOver(depth.current > 0) }
  const back = <Quiet onClick={() => openWorkspace(sitePath(project.id))}>{t('To the photos and plans')}</Quiet>

  return (
    <div data-testid="own-page" onDragEnter={drag(1)} onDragLeave={drag(-1)} onDragOver={(e) => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault() }} onDrop={(e) => { depth.current = 0; setOver(false); if (!e.dataTransfer.files.length) return; e.preventDefault(); void photosFrom(e.dataTransfer).then(bring) }} className={`rounded-[12px] ${over && !put ? 'outline outline-2 outline-offset-4 outline-[var(--accent)]' : ''}`}>
      <Head title={t('Maps and drawings of the place')} sub={project.name} action={back} />
      <LookOnly adds project={project.id} className="mb-4" />
      {o.failed && <div className="mb-4"><Banner tone="danger" title={t('It could not be saved, and nothing changed. Try again.')} action={<Quiet onClick={() => o.setFailed(false)}>{t('Close')}</Quiet>} /></div>}
      {!o.ready ? <Skeleton rows={6} />
        : !frame || !o.heart || !box || moving ? <Where was={o.spoken} onLeave={moving ? () => setMoving(false) : null} onSay={async (at) => { const ok = await o.sayPlace(at, ''); if (ok) { setMoving(false); setTrial(null) } return ok }} onModel={o.adrift ? () => openWorkspace(sitePath(project.id)) : null} />
        : put ? <Put of={put} frame={frame} plan={plan} base={o.base} own={o.own} onBase={(b) => void o.setBase(b)} lands={o.lands} maps={o.maps} sheets={sheets} onLeave={() => setPut(null)} onKeep={async (pins, page) => {
          const text = t('{{name}} is on the map', { name: put.name }), ok = await (put.id ? o.tell(broughtId(put.id), { pins, page, corners: null, system: '', guessed: false }, text) : o.keepDrawing(put.file!, { name: put.name, page, corners: null, pins, system: '', guessed: false, opacity: 1 }, text)); if (ok) { setPut(null); setTrial(null) } return ok }} />
        : <div className="grid gap-6 lg:grid-cols-[360px_minmax(0,1fr)] items-start">
          <div className="min-w-0 grid gap-7"><Door at={o.heart} epsg={o.epsg} trial={trial} dropped={dropped} onTaken={() => setDropped(null)} onTrial={setTrial} onKeep={keep} onLoose={(l) => setPut({ id: null, proof: '', page: 1, pins: [], ...l })} onPress={() => { if (trial?.as === 'drawing') setPut({ id: null, name: trial.name, file: trial.file, proof: '', page: 1, look: trial.look, lost: false, pins: [] }) }} />
            <div className="max-lg:hidden"><Kept o={o} onAgain={(d) => void again(d)} onSee={(d) => { const s = o.sheets.find((x) => x.id === d.id); if (s) setGo(aim(s)) }} /></div></div>
          <section aria-label={t('The map')} className="min-w-0 lg:sticky lg:top-4">
            <PlanView plan={plan} frame={frame} base={o.base} onBase={(b) => void o.setBase(b)} own={o.then} sheets={split ? NO_SHEETS : sheets} split={split} lands={lands} maps={maps} roam={3000} pin={here ?? (o.spoken ? HERE : null)} onPress={photos && !split ? which : undefined} go={go} marks={[]} chosen={null} wall={null} lit={NOBODY} onPhoto={nothing} onSpot={nothing} onWall={nothing} placing={false} onPlace={nothing} className="h-[46dvh] lg:h-[calc(100dvh-232px)] lg:min-h-[420px]" />
            {o.dated.length > 0 && !split && <MapDay dated={o.dated} day={day} onDay={setDay} />}
            {(days.length > 0 || photos) && <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
              {facing ? <TwoDays days={days} two={facing} lang={lang} onChange={setTwo} /> : <>{days.length > 0 && !o.dated.length && <label className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">{t('Day of the ground')}<select data-testid="own-day" value={day} onChange={(e) => setDay(e.target.value)} className={`${inputClass} !w-auto max-w-full`}><option value="">{t('All of them, as in the list')}</option>{days.map((d) => <option key={d} value={d}>{shortText(d, lang)}</option>)}</select></label>}
              {days.length > 0 && !trial && <Quiet onClick={() => { setDay(''); setHere(null); setTwo({ a: days[0], b: days[days.length - 1], at: 0.5 }) }}>{t('Compare two days')}</Quiet>}
              {photos && <p role="status" data-testid="own-here" className="min-w-0 text-[var(--text-dim)] [overflow-wrap:anywhere]">{!here ? t('Press the map to know which photo is seen there.') : !under ? t('None of the photos has anything here.') : under.day ? t('Here it is {{name}}, of {{day}}.', { name: under.name, day: shortText(under.day, lang) }) : t('Here it is {{name}}. Nobody has said its day.', { name: under.name })}</p>}</>}
            </div>}
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] text-[var(--text-dim)]">{!o.base && <Quiet onClick={() => { allowStreets(); void o.setBase({ id: 'vt-standard', opacity: 1 }) }}>{t('Draw the streets')}</Quiet>}{o.spoken && <Quiet onClick={() => setMoving(true)}>{t('The project is somewhere else')}</Quiet>}{o.adrift && <p>{t('The model is not drawn: nobody has put it on the map.')}</p>}</div>
          </section>
          <div className="lg:hidden min-w-0"><Kept o={o} onAgain={(d) => void again(d)} onSee={(d) => { const s = o.sheets.find((x) => x.id === d.id); if (s) setGo(aim(s)) }} /></div>
        </div>}
      {o.last && <div role="status" data-testid="own-said" className="sticky bottom-[calc(72px+var(--dock,0px)+env(safe-area-inset-bottom))] md:bottom-[calc(12px+var(--dock,0px))] z-[5] mt-4 mx-auto lg:mx-0 w-fit max-w-full lg:max-w-[360px] flex items-center gap-3 rounded-[12px] border border-[var(--border)] bg-[var(--surface)] shadow-[var(--shadow)] pl-4 pr-2 py-1.5 text-[13px]"><span className="min-w-0 [overflow-wrap:anywhere]">{o.last.text}</span>{o.last.undo && <Quiet onClick={() => { const u = o.last!.undo!; void u().then((ok) => { if (ok) o.setLast(null); else o.setFailed(true) }) }}>{t('Undo')}</Quiet>}<button type="button" onClick={() => o.setLast(null)} aria-label={t('Close')} className="w-[44px] h-[44px] sm:w-[34px] sm:h-[34px] shrink-0 grid place-items-center rounded-[8px] text-[var(--text-dim)] hover:text-[var(--text)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><X size={15} aria-hidden /></button></div>}
    </div>
  )
}
