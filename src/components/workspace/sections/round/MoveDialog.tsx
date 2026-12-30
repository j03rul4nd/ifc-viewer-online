// A version that was put in the wrong project goes to the right one, with what was
// found and decided in it. Before pressing, it says what it will be there.

import { useEffect, useState } from 'react'
import { tradeOf } from '../../../../lib/workspace/projects/lines'
import { inStream, previous, streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { useProjects } from '../../../../lib/workspace/projects/store'
import { chainDiscipline, chainFor, disciplineOf } from '../../../../lib/workspace/round/intake'
import Cover from '../../../covers/Cover'
import { useTx, wsLocale } from '../../i18n'
import { Dialog, inputClass, Primary, Quiet } from '../../ui'
import What from '../../what/What'
import { useJ } from '../projects/strings'
import { remake } from './again'
import { clashes } from './clash/session'
import { useR } from './strings'
import { labelsText, roundPath } from './view'
import { chainText, DISCIPLINES, disciplineText } from './words'
import { openWorkspace } from '../MyChecklist'

type Engine = typeof import('../../../../lib/workspace/round/separate')
const row = 'flex items-center gap-3 min-h-[44px] py-2 cursor-pointer', dot = 'w-4 h-4 shrink-0 accent-[var(--accent)]'
/** Of a long list, and it is said how many more there are. */
const SHOWN = 6
/** Instead of the id of a project: one that is made for them. */
const NEW = 'new'
const plain = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export default function MoveDialog({ project, d, onClose }: { project: Project; d: Delivery; onClose: () => void }) {
  const r = useR(), j = useJ(), tx = useTx(), projects = useProjects(), [engine, setEngine] = useState<Engine | null>(null), [together, setTogether] = useState<string[] | null>(null)
  const [to, setTo] = useState(''), [trade, setTrade] = useState(''), [which, setWhich] = useState(0), [q, setQ] = useState(''), [busy, setBusy] = useState(false), [wrong, setWrong] = useState(''), [name, setName] = useState('')
  const alone = project.deliveries.length > 1 && !projects.some((p) => p.id !== project.id && !p.archived && !p.example)
  useEffect(() => { let live = true; void import('../../../../lib/workspace/round/separate').then(async (m) => { const l = await m.versionsTogether(project, d.id).catch(() => []); if (live) { /* With nowhere else to go, the new one is already chosen. */ if (alone) { setTo(NEW); setName(m.nameFor({ fileName: d.fileName, projectName: '' }, projects)) } setTogether(l.some((x) => x.id === d.id) ? l.map((x) => x.id) : [d.id]); setEngine(m) } }).catch(() => { if (live) setWrong(r('It could not be saved. Nothing changed.')) }); return () => { live = false } }, [project.id, d.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const others = projects.filter((p) => p.id !== project.id && !p.archived && !p.example), found = others.filter((p) => plain(p.name).includes(plain(q.trim()))), there = others.find((p) => p.id === to)
  // The one that is chosen stays in sight; the rest, the first ones: with more, the box above finds them.
  const shown = there && !found.slice(0, SHOWN).includes(there) ? [there, ...found.slice(0, SHOWN - 1)] : found.slice(0, SHOWN)
  const chain = inStream(project, streamOf(d)), sets = [...new Map([together ?? [d.id], [d.id], chain.map((x) => x.id)].map((ids) => [ids.join(), ids])).values()], ids = sets[Math.min(which, sets.length - 1)]
  // What the file says of itself goes first: it is in the wrong place, and what is around it may say something else.
  const itself = disciplineOf({ fileName: d.fileName, discipline: d.trade }), says = itself !== 'X' ? itself : tradeOf(streamOf(d)) || chainDiscipline(project)
  // Neither of the two says its discipline and there are models already: a person has to.
  const code = trade || (DISCIPLINES.includes(says) && says !== 'X' ? says : ''), known = !there?.deliveries.length || chainDiscipline(there) === 'X'
  const stream = there && (code || known) ? chainFor(there, code || 'X', d.fileName).stream : null
  const fresh = to === NEW, single = project.deliveries.length < 2, goes = fresh ? (name.trim().length > 1 ? { name } : null) : there && stream !== null ? { projectId: there.id, stream } : null
  const dry = engine && goes ? engine.splitProjects(projects, { from: project.id, ids, to: goes, at: '' }) : null
  const after = dry?.split ? dry.list.find((p) => p.id === dry.split!.to) : undefined, will = after?.deliveries.find((x) => x.id === d.id), before = will && after ? previous(after, will.id) : null, line = will && after ? inStream(after, streamOf(will)) : [], next = line.slice(line.findIndex((x) => x.id === d.id) + 1).find((x) => !ids.includes(x.id)), empty = ids.length === project.deliveries.length
  const why = !dry || dry.split ? '' : dry.why === 'twin' ? r('That project already has this file.') : dry.why === 'alone' ? r('It is all there is in {{project}}: change the name of the project instead.', { project: project.name }) : dry.why === 'no-room' && !fresh ? r('That project has no room for more versions.') : r('It could not be saved. Nothing changed.')

  const go = (): void => {
    if (!engine || !goes) return
    setBusy(true); setWrong('')
    void engine.separate(project.id, d.id, { ...('name' in goes ? goes : { to: goes.projectId, stream: goes.stream }), ids, remake }).then((x) => {
      if (!x.ok) { setWrong(x.why === 'no-room' ? r('Not saved: this browser has no space left.') : r('It could not be saved. Nothing changed.')); setBusy(false); return }
      // What was searched between the old neighbours says nothing of the new ones, and there is one model more to cross.
      clashes.again([...project.deliveries, ...(there?.deliveries ?? [])].map((y) => y.id))
      void import('./clash/alone').then((a) => a.searchArrived([{ projectId: x.projectId, deliveryId: x.deliveryId, kept: true }])).catch(() => undefined)
      onClose(); openWorkspace(roundPath(x.projectId, x.deliveryId))
    }).catch(() => { setWrong(r('It could not be saved. Nothing changed.')); setBusy(false) })
  }
  const labels = (l: readonly string[]): string => labelsText(l.flatMap((id) => project.deliveries.find((x) => x.id === id)?.label ?? []), wsLocale())

  return (
    <Dialog title={r('Move to another project')} onClose={onClose} footer={<><Quiet className="!h-[44px] sm:!h-[36px]" onClick={onClose}>{tx('Cancel')}</Quiet><Primary className="!h-[44px] sm:!h-[36px]" disabled={!dry?.split || busy} onClick={go}>{busy ? r('Moving…') : r('Move it')}</Primary></>}>
      <p className="text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{[chainText(r, project, d), d.label].filter(Boolean).join(' · ')} · {d.fileName}</p>
      {!others.length && <p className="mt-4 text-[14px]">{r('There is no other project yet.')}{single && ` ${r('It is all there is in {{project}}: change the name of the project instead.', { project: project.name })}`}</p>}
      {others.length > 6 && <input type="search" aria-label={r('Search a project')} placeholder={r('Search a project')} className={`${inputClass} mt-3`} value={q} onChange={(e) => setQ(e.target.value)} />}
      {(others.length > 0 || !single) && <fieldset className="mt-3 divide-y divide-[var(--border)] border-y border-[var(--border)]">
        <legend className="sr-only">{r('Which project does it go to?')}</legend>
        {shown.map((p) => <label key={p.id} data-cover-card className={row}><input type="radio" name="move-to" className={dot} checked={to === p.id} onChange={() => { setTo(p.id); setTrade('') }} /><Cover of={{ kind: 'project', project: p }} size="sm" /><span className="min-w-0 flex-1 text-[14px] [overflow-wrap:anywhere]">{p.name}</span><What of={{ kind: 'project', project: p }} mark={p.name} /></label>)}
        {found.length > shown.length && <p className="py-2.5 text-[13px] text-[var(--text-dim)]">{j('and {{n}} more', { n: found.length - shown.length })}</p>}
        {!single && <label className={row}><input type="radio" name="move-to" data-testid="move-new" className={dot} checked={fresh} onChange={() => { setTo(NEW); setTrade(''); if (engine) setName((n) => n || engine.nameFor({ fileName: d.fileName, projectName: '' }, projects)) }} disabled={!engine} /><span className="min-w-0 flex-1 text-[14px]">{r('A new project')}</span></label>}
        {!found.length && others.length > 0 && <p role="status" className="py-4 text-[13px] text-[var(--text-dim)]">{r('No project is called that.')}</p>}
      </fieldset>}
      {(there || fresh) && <div className="mt-4 text-[14px]">
        {fresh && <label className="block text-[13px] text-[var(--text-dim)]"><span>{r('Name of the project')}</span><input data-testid="move-name" className={`${inputClass} mt-1`} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} /></label>}
        {there && there.deliveries.length > 0 && <label className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-[var(--text-dim)]"><span>{r('Discipline')}</span><select data-testid="move-trade" className={`${inputClass} !w-auto`} value={code} onChange={(e) => setTrade(e.target.value)}>{!code && <option value="">{r('Choose which one')}</option>}{DISCIPLINES.map((c) => <option key={c} value={c}>{disciplineText(r, c)}</option>)}</select></label>}
        {sets.length > 1 && <fieldset className="mt-3"><legend className="text-[13px] text-[var(--text-dim)]">{r('Which versions go')}</legend>{sets.map((x, i) => <label key={x.join()} className="flex items-center gap-2.5 min-h-[44px] sm:min-h-[32px] cursor-pointer"><input type="radio" name="move-which" className={dot} checked={ids === x} onChange={() => setWhich(i)} />{x.length === 1 ? r('Only {{label}}', { label: labels(x) }) : labels(x)}</label>)}</fieldset>}
        {will && after && <p role="status" data-testid="move-says" className="mt-3 [overflow-wrap:anywhere]">{r('In {{project}} it will be {{name}}.', { project: after.name, name: [chainText(r, after, will), will.label].filter(Boolean).join(' · ') })} {[before && r('It is compared with {{label}}.', { label: before.label }), next && r('It goes before {{label}}, which came later.', { label: next.label })].filter(Boolean).join(' ')}</p>}
        {will && <p className="mt-1 text-[13px] text-[var(--text-dim)]">{r('Its issues and what was decided go with it. It can be undone there.')}{empty && ` ${r('{{project}} is left without models.', { project: project.name })}`}</p>}
      </div>}
      {(why || wrong) && <p role="alert" className="mt-3 text-[13px] text-[var(--danger)]">{wrong || why}</p>}
    </Dialog>
  )
}
