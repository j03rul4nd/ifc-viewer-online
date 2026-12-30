// A version of another building: one button takes it, and the ones after it that
// go with it, to a project of their own. What the file has of its own is shown
// in the meantime, because there is nothing to compare.

import { Suspense, useEffect, useState } from 'react'
import { page } from '../../page'
import { Banner, inputClass, Primary, Quiet } from '../../ui'
import { wsLocale } from '../../i18n'
import { streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { tradeOf } from '../../../../lib/workspace/projects/lines'
import { chainDiscipline, disciplineOf } from '../../../../lib/workspace/round/intake'
import { getFindings, useProjects } from '../../../../lib/workspace/projects/store'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { changeRound } from '../../../../lib/workspace/round/store'
import { isOtherModel } from '../../../../lib/workspace/round/stale'
import type { Round } from '../../../../lib/workspace/round/types'
import { openWorkspace } from '../MyChecklist'
import { remake } from './again'
import { clashes } from './clash/session'
import { labelsText, roundPath } from './view'
import { useR } from './strings'
import { chainText, DISCIPLINES, disciplineText } from './words'

const InSets = page(() => import('../site/InSets')), MoveDialog = page(() => import('./MoveDialog'), true)
const load = () => import('../../../../lib/workspace/round/separate')
/** The page may be there already: it follows its version by itself. */
const arrive = (projectId: string, deliveryId: string): void => { const to = roundPath(projectId, deliveryId); if (!location.pathname.endsWith(`/${to}`)) openWorkspace(to) }
const tap = '!h-[44px] sm:!h-[34px]'

/** Its problems, as the first version it is: nothing of it is new, fixed or the same. Null while they are read. */
export function useOwn(round: Round, project: Project, d: Delivery): Round | null {
  const [own, set] = useState<{ of: Round; round: Round } | null>(null), other = round.model.failure === 'other-model'
  useEffect(() => {
    if (!other) return
    let live = true
    void Promise.all([import('../../../../lib/workspace/round/compute'), getFindings(d.id)]).then(([m, findings]) => {
      if (!live) return
      const o = m.compareVersions({ project, from: null, to: { delivery: d, findings, snapshot: null }, failure: 'first', issues: [], timings: round.timings }).round
      // The names and storeys were found when its model was read.
      const known = new Map(round.items.flatMap((i) => (i.el?.g ? [[i.el.g, i.el] as const] : [])))
      set({ of: round, round: { ...o, items: o.items.map((i) => (i.el?.g && known.has(i.el.g) ? { ...i, el: known.get(i.el.g)! } : i)), proposals: isOtherModel(round) ? [] : round.proposals } })
    })
    return () => { live = false }
  }, [round, other, project, d])
  return !other ? round : own?.of === round ? own.round : null
}

function useMove(project: Project, d: Delivery): { move: () => void; /** To another discipline of this project. */ to: (trade: string) => void; busy: boolean; wrong: string } {
  const r = useR(), [busy, setBusy] = useState(false), [wrong, setWrong] = useState('')
  const move = (): void => {
    setBusy(true); setWrong('')
    void load().then((m) => m.separate(project.id, d.id, { remake })).then((x) => {
      if (!x.ok) { setWrong(x.why === 'no-room' ? r('Not saved: this browser has no space left.') : r('It could not be saved. Nothing changed.')); setBusy(false); return }
      clashes.again(project.deliveries.map((y) => y.id))
      if (x.home === x.projectId) arrive(x.projectId, x.deliveryId); else openWorkspace(roundPath(x.projectId, x.deliveryId))
    }).catch(() => { setWrong(r('It could not be saved. Nothing changed.')); setBusy(false) })
  }
  const to = (trade: string): void => {
    setBusy(true); setWrong('')
    void load().then((m) => m.retrade(project.id, d.id, trade, { remake })).then((x) => {
      if (!x.ok) { setWrong(x.why === 'no-room' ? r('Not saved: this browser has no space left.') : r('It could not be saved. Nothing changed.')); setBusy(false); return }
      // What was searched between the old neighbours says nothing of the new ones.
      clashes.again(project.deliveries.map((y) => y.id)); setBusy(false)
      // And now there is one model more to cross.
      void import('./clash/alone').then((a) => a.searchArrived([{ projectId: project.id, deliveryId: d.id, kept: true }]))
    }).catch(() => { setWrong(r('It could not be saved. Nothing changed.')); setBusy(false) })
  }
  return { move, to, busy, wrong }
}

export function OtherNotice({ round, project, d }: { round: Round; project: Project; d: Delivery }) {
  const r = useR(), { move, to, busy, wrong } = useMove(project, d), [together, setTogether] = useState<string[]>([]), [failed, setFailed] = useState(false)
  const before = project.deliveries.find((x) => x.id === round.fromId)?.label ?? '', many = together.length > 1, one = together[0]
  // The one it is in now, and the one its own name or its elements say.
  const now = tradeOf(streamOf(d)) || chainDiscipline({ ...project, deliveries: project.deliveries.filter((x) => x.id !== d.id) }), says = disciplineOf({ fileName: d.fileName, discipline: d.trade }), other = says !== now && DISCIPLINES.includes(says) ? says : ''
  useEffect(() => { let live = true; void load().then((m) => m.versionsTogether(project, d.id)).then((l) => { if (live) setTogether(l.length ? l.map((x) => x.label) : [d.label]) }).catch(() => { if (live) setTogether([d.label]) }); return () => { live = false } }, [project, d.id, d.label])
  return (
    <Banner tone="warn" title={other && !many ? r('{{label}} looks like {{discipline}}', { label: d.label, discipline: disciplineText(r, other) }) : !one ? r('It looks like another building') : many ? r('{{list}} look like another building', { list: labelsText(together, wsLocale()) }) : r('{{label}} looks like another building', { label: one })}
      action={<div className="flex flex-col lg:flex-row gap-2 shrink-0">
        {other
          ? <><Primary className="!h-auto min-h-[44px] sm:min-h-[34px] py-1.5 !whitespace-normal" disabled={busy || !one} onClick={() => to(other)}>{busy ? r('Moving…') : r('Take it to {{discipline}}', { discipline: disciplineText(r, other) })}</Primary><Quiet className="!h-auto min-h-[44px] sm:min-h-[34px] py-1.5 !whitespace-normal" disabled={busy || !one} onClick={move}>{many ? r('Move them to their own project') : r('Move it to its own project')}</Quiet></>
          : <Primary className="!h-auto min-h-[44px] sm:min-h-[34px] py-1.5 !whitespace-normal" disabled={busy || !one} onClick={move}>{busy ? r('Moving…') : many ? r('Move them to their own project') : r('Move it to its own project')}</Primary>}
        <Quiet className={tap} disabled={busy} onClick={() => void changeRound(d.id, (x) => ({ ...x, sameProject: true })).then((ok) => setFailed(!ok))}>{r('It is the same project')}</Quiet>
      </div>}>
      {wrong || failed ? <span role="alert" className="text-[var(--danger)]">{wrong || r('It could not be saved. Nothing changed.')}</span> : r('Almost none of the elements of {{label}} are in {{before}}, so there is nothing to compare.', { label: d.label, before })}
      {other ? null : <label className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">{r('Is it of another discipline of this building?')}<select data-testid="other-trade" value="" disabled={busy || !one} onChange={(e) => { if (e.target.value) to(e.target.value) }} className={`${inputClass} !w-auto !h-[44px] sm:!h-[32px]`}><option value="">{r('Choose which one')}</option>{DISCIPLINES.filter((c) => c !== now).map((c) => <option key={c} value={c}>{disciplineText(r, c)}</option>)}</select></label>}
    </Banner>
  )
}

const quiet = 'min-h-[44px] sm:min-h-[32px] text-[13px] text-[var(--text-dim)] underline decoration-[var(--border-strong)] underline-offset-[3px] hover:text-[var(--text)] disabled:opacity-50 rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'
/** It was put in the wrong project. */
export function MoveTo({ project, d }: { project: Project; d: Delivery }) {
  const r = useR(), [open, setOpen] = useState(false)
  return <><button type="button" data-testid="move-to" className={quiet} onClick={() => setOpen(true)}>{r('Move to another project')}</button>{open && <Suspense fallback={null}><MoveDialog project={project} d={d} onClose={() => setOpen(false)} /></Suspense>}</>
}
/** At the end of the page: the ways out that are seldom the good one. */
export function OtherFoot({ round, project, d, onRemove }: { round: Round; project: Project; d: Delivery; onRemove: () => Promise<boolean> }) {
  const r = useR(), { move, busy, wrong } = useMove(project, d), [sure, setSure] = useState(false), [failed, setFailed] = useState(false)
  return (
    <div className="mt-6 pt-2 border-t border-[var(--border)] flex flex-wrap items-center gap-x-5">
      {round.sameProject && <button type="button" className={quiet} disabled={busy} onClick={move}>{busy ? r('Moving…') : r('Move it to its own project')}</button>}
      <MoveTo project={project} d={d} />
      <button type="button" className={`${quiet} ${sure ? '!text-[var(--danger)]' : ''}`} disabled={busy} onBlur={() => setSure(false)} onClick={() => { if (!sure) setSure(true); else void onRemove().then((ok) => setFailed(!ok)) }}>{sure ? r('Press again to remove it') : r('Remove this version')}</button>
      {sure && isSiteOn() && <Suspense fallback={null}><InSets project={project} d={d} /></Suspense>}
      {(wrong || failed) && <p role="alert" className="text-[13px] text-[var(--danger)]">{wrong || r('It could not be saved. Nothing changed.')}</p>}
    </div>
  )
}

const WEEK = 7 * 24 * 60 * 60 * 1000
/** Shown while the last move to this project can be taken back, and for a week: later it is just its project. */
export function MovedLine({ project, d }: { project: Project; d: Delivery }) {
  const r = useR(), projects = useProjects(), split = project.split, [can, setCan] = useState(false), [busy, setBusy] = useState(false), [wrong, setWrong] = useState('')
  const here = !!split && split.ids.includes(d.id) && (!!split.todo || Date.now() - Date.parse(split.at) < WEEK)
  useEffect(() => { let live = true; if (!here) setCan(false); else void load().then((m) => { if (live) setCan(m.whyNoUndo(projects, project.id) === null) }).catch(() => undefined); return () => { live = false } }, [here, projects, project.id])
  if (!split || !here || (!can && !split.todo && !wrong)) return null
  const undo = (): void => {
    setBusy(true); setWrong('')
    void load().then((m) => m.undoSeparate(project.id, { remake })).then((x) => {
      if (x.ok) { clashes.again([...split.before.from, ...split.before.to]); arrive(x.projectId, d.id); return }
      setWrong(x.why === 'no-room' ? r('Not saved: this browser has no space left.') : r('It cannot be undone any more: one of the two projects has changed.')); setBusy(false)
    }).catch(() => { setWrong(r('It could not be saved. Nothing changed.')); setBusy(false) })
  }
  const finish = (): void => { setBusy(true); void load().then((m) => m.finishSeparation(project.id, { remake })).catch(() => false).then(() => setBusy(false)) }
  const act = 'min-h-[44px] sm:min-h-[28px] px-1 text-[13px] text-[var(--accent-text)] hover:underline disabled:opacity-50 rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'
  return (
    <p data-testid="round-moved" className="mb-4 flex flex-wrap items-center gap-x-2 text-[13px] text-[var(--text-dim)]">
      {wrong ? <span role="alert" className="text-[var(--danger)]">{wrong}</span> : <span role="status">{split.todo && !busy ? r('Moved. Some of it could not be saved yet.') : split.from === split.to ? r('Now it is in {{discipline}}, as {{label}}.', { discipline: chainText(r, project, d), label: d.label }) : split.made ? r('It was in {{project}} and now it has its own project.', { project: split.names[0] }) : r('It was in {{project}} and now it is here.', { project: split.names[0] })}</span>}
      {split.todo && <button type="button" className={act} disabled={busy} onClick={finish}>{r('Try again')}</button>}
      {can && !wrong && <button type="button" className={act} disabled={busy} onClick={undo}>{r('Undo')}</button>}
    </p>
  )
}
