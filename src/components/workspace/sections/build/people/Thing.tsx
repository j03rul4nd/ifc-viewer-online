// One thing of the job, beside the 3D: whose it is, for when, on what, and in
// which stage. The rest of it is in Work: it is the same one.

import { inCompany } from '../../../../../lib/workspace/share/number'
import { Suspense, useState } from 'react'
import { onDay, toldOf } from '../../../../../lib/workspace/build-people/history'
import { doneOf, inStage, isStage, movedOf, piecesOf, whereOf, type Begins } from '../../../../../lib/workspace/build-people/bar'
import type { Spot } from '../../../../../lib/evidence/spots'
import { addDays, dayNumber, isLate, isOpen, issueIn, workIn, type Entry } from '../../../../../lib/workspace/work/work-all'
import { ReviewBox } from '../../../work/parts'
import { page } from '../../../page'
import { MenuItem, Pop } from '../../../Pop'
import { useMay } from '../../../together/may'
import { Quiet } from '../../../ui'
import type { All } from '../../all-work/data'
import { workPath } from '../../all-work/address'
import { DayPick, field, kindText, StatePick, WhoPick } from '../../all-work/pick'
import { about, givable, oneOnly } from '../../all-work/List'
import { useA } from '../../all-work/strings'
import { openWorkspace } from '../../MyChecklist'
import { shortName } from '../../round/review/say'
import type { Here } from '../lanes'
import { Line, link, Rows } from './Rows'
import { dayText, spanDays, useP } from './strings'
import Write from './Write'

const Attached = page(() => import('../../../attach/Attached'))

export interface ThingProps { e: Entry; all: All; here: Here; begins: Begins; stages: readonly Entry[]; names: ReadonlyMap<string, string>; looks: boolean; onOpen: (key: string) => void; onStage: (e: Entry, stage: string) => void }
export default function Thing(props: ThingProps) {
  const { e, all, here, begins, names } = props, { change: may } = useMay(e.projectId), looks = props.looks || !may
  const p = useP(), { t, many, lang } = p, a = useA(), i = issueIn(e), w = workIn(e), stage = isStage(e), moved = movedOf(e, begins), at = whereOf(e, moved), pieces = piecesOf(e), told = i && toldOf(i), [all2, setAll2] = useState(false)
  const how = told ? onDay(told, here.day) : null, spot: Spot | null = i ? { to: 'issue', id: i.guid, name: i.title } : w ? { to: 'task', id: w.created, name: w.title } : null, shown = all2 ? pieces : pieces.slice(0, 6)
  const text = i?.description ?? w?.body ?? ''
  const later = (): void => { if (moved?.is !== 'moved') return; const by = moved.by; void all.act([[e, { ...(e.start ? { start: addDays(e.start, by) } : {}), due: addDays(e.due, by) }]]) }
  return (
    <div data-testid="bar-thing" data-key={e.key}>
      <p className="px-4 pb-1.5 text-[12px] text-[var(--text-dim)]">{kindText(a, e.kind, e.as)}{e.n && !inCompany(e.projectId) ? ` ${e.n}` : ''}{e.by && ` · ${all.nameAt(e.by, e.created)}`}</p>
      {text && <p className="px-4 pb-2 text-[13px] whitespace-pre-wrap [overflow-wrap:anywhere]">{text}</p>}
      {moved?.is === 'gone' && <p role="note" className="px-4 pb-2 text-[13px]">{t('What it was put on is not in the model any more. It stays on its day.')}</p>}
      {moved?.is === 'moved' && <div role="note" className="px-4 pb-2 text-[13px]"><p>{many(moved.by > 0 ? 'The plan has moved: what it is on begins {{n}} day later, on {{day}} and not on {{was}}./The plan has moved: what it is on begins {{n}} days later, on {{day}} and not on {{was}}.' : 'The plan has moved: what it is on begins {{n}} day earlier, on {{day}} and not on {{was}}./The plan has moved: what it is on begins {{n}} days earlier, on {{day}} and not on {{was}}.', Math.abs(moved.by), { day: dayText(moved.now, lang), was: dayText(moved.was, lang) })}</p>
        {!at?.own ? <p className="text-[12px] text-[var(--text-dim)]">{t('It has gone with it.')}</p> : !looks && isOpen(e) && e.due && <Quiet className="mt-1.5" onClick={later}>{t('Move its day to {{day}} too', { day: dayText(addDays(e.due, moved.by), lang) })}</Quiet>}</div>}
      {told && how === 'shut' && <p role="note" className="px-4 pb-2 text-[13px] text-[var(--text-dim)]">{t('It is closed, and it is not known since when: the file that brought it does not say it.')}</p>}
      {told && how !== 'shut' && how !== null && (how === 'open') !== (told.now === 'open') && <p role="note" className="px-4 pb-2 text-[13px] text-[var(--text-dim)]">{how === 'open' ? t('On this day it was still open.') : t('On this day it was closed.')}</p>}
      {told && how === null && <p role="note" className="px-4 pb-2 text-[13px] text-[var(--text-dim)]">{t('On this day it had not been made: it is of {{day}}.', { day: dayText(told.made, lang) })}</p>}
      {looks ? <p className="px-4 pb-1 text-[13px]">{[e.who.map(all.name).join(', ') || a('Nobody'), at && spanDays(at.from, at.to, lang)].filter(Boolean).join(' · ')}</p> : <>
        {e.as !== 'note' && <Line label={a('Status')}><StatePick wide e={e} all={all} onOpen={() => {}} /></Line>}
        {e.as !== 'note' && givable(e) && <Line label={a('Who')}><WhoPick wide hand value={e.who} all={all} about={about(e)} single={oneOnly(e)} label={a('Who')} onChange={(who) => void all.act([[e, { who }]])} /></Line>}
        {stage ? <><Line label={t('Begins')}><DayPick wide value={e.start || e.due} all={all} label={t('Begins')} onChange={(start) => void all.act([[e, { start, ...(start > e.due ? { due: start } : {}) }]])} /></Line><Line label={t('Ends')}><DayPick wide value={e.due} from={e.start} all={all} label={t('Ends')} onChange={(due) => { if (due) void all.act([[e, { due }]]) }} /></Line></>
          : e.as === 'note' ? at && <Line label={a('Day')}>{dayText(at.from, lang)}</Line> : <Line label={a('Day')}><DayPick wide value={e.due} all={all} late={isLate(e, all.today)} label={a('Day')} onChange={(due) => void all.act([[e, { due }]])} /></Line>}
        {!stage && props.stages.length > 0 && <Line label={t('Stage')}><StagePick {...props} /></Line>}
      </>}
      {!looks && at && <div className="px-4"><button type="button" onClick={() => here.go(at.from)} className={link}>{t('Go to its day')}</button></div>}
      {pieces.length > 0 && <div className="px-4 pt-1"><p className="text-[12px] text-[var(--text-dim)]">{t('On')}</p><ul>{shown.map((x) => { const on = here.has(x.m ?? '', x.g), name = shortName(x.n || names.get(x.g) || '') || t('A piece'); return <li key={x.g}>{on ? <button type="button" onClick={() => here.look(x.m ?? '', x.g)} className={link}>{name}</button> : <span className="block py-1 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{name}</span>}</li> })}</ul>{pieces.length > shown.length && <button type="button" onClick={() => setAll2(true)} className={link}>{t('See all {{n}}', { n: pieces.length })}</button>}</div>}
      {!pieces.length && !!e.on?.tasks?.length && <div className="px-4 pt-1 text-[13px]"><p className="text-[12px] text-[var(--text-dim)]">{t('On')}</p>{e.on.tasks.join(', ')}</div>}
      {w?.kind === 'review' && !looks && <div className="px-4 pt-2"><ReviewBox item={w} work={all.work} /></div>}
      {stage && <Of {...props} />}
      {spot && e.projectId && !stage && !looks && <div className="px-4 pt-2"><Suspense fallback={null}><Attached projectId={e.projectId} spot={spot} quiet onAll={(path) => openWorkspace(path)} /></Suspense></div>}
      <div className="px-4 pt-2 flex flex-wrap items-center gap-x-4"><button type="button" onClick={() => openWorkspace(workPath({ open: e.key }))} className={link}>{t('Open it in Work')}</button>{!looks && <button type="button" onClick={() => void all.erase([e])} className={`${link} !text-[var(--text-dim)]`}>{t('Delete')}</button>}</div>
    </div>
  )
}

/** What goes in a stage, and one more. */
function Of({ e, all, here, begins, looks, onOpen }: ThingProps) {
  const { t, many } = useP(), its = inStage(all.entries, e.key), n = doneOf(its)
  return (
    <div className="pt-2">
      <h3 className="px-4 pb-1 text-[13px] font-medium">{n.of ? many('{{done}} of {{n}} done/{{done}} of {{n}} done', n.of, { done: n.done }) : t('Nothing in it yet')}</h3>
      <Rows looks={looks} list={[...its].sort((x, y) => Number(!isOpen(x)) - Number(!isOpen(y)) || (x.due || '9').localeCompare(y.due || '9'))} all={all} onOpen={onOpen} moved={(x) => movedOf(x, begins)} />
      {!looks && <div className="px-4 pt-2"><Write all={all} here={here} at={{ day: e.start || e.due, ...(dayNumber(e.due || e.start) > dayNumber(e.start || e.due) ? { to: e.due } : {}), pieces: [], tasks: [] }} begins="" stage={e} /></div>}
    </div>
  )
}
function StagePick({ e, stages, onStage }: ThingProps) {
  const { t } = useP(), now = stages.find((s) => s.key === e.in)
  return <Pop label={t('Stage')} align="end" width={220} button={({ toggle, ref, open }) => <button ref={ref} type="button" onClick={toggle} aria-expanded={open} className={field}><span className="truncate">{now?.title ?? t('None')}</span></button>}>
    {(close) => <div className="py-1">{stages.map((s) => <MenuItem key={s.key} checked={s === now} onClick={() => { close(); onStage(e, s.key) }}>{s.title}</MenuItem>)}{now && <MenuItem onClick={() => { close(); onStage(e, '') }}>{t('None')}</MenuItem>}</div>}
  </Pop>
}
