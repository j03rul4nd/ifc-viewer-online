// The one question on the way in, and only when there is one: which model is
// this a version of. What is already known is said, not asked.

import { useEffect, useState } from 'react'
import { Dialog, Primary, Quiet, inputClass } from '../../ui'
import { useTx } from '../../i18n'
import { useProjects } from '../../../../lib/workspace/projects/store'
import { lineParts, tradeOf } from '../../../../lib/workspace/projects/lines'
import { beforeNext, latestIn, nextLabel, type Project } from '../../../../lib/workspace/projects/model'
import { chainDiscipline, chainFor, suggestName } from '../../../../lib/workspace/round/intake'
import type { IntakeCandidate, IntakeProposal } from '../../../../lib/workspace/round/types'
import { blankForm } from '../projects/ProjectForm'
import { openWorkspace } from '../MyChecklist'
import type { Answer, Line } from './session'
import { preselect, roundPath, screenFor, type Screen } from './view'
import { DISCIPLINES, disciplineText, linesText, reasonText, rowText } from './words'
import { useR } from './strings'

/** "CASA · Arquitectura · v3, después de v2" */
function Place({ c, p, discipline, twin = false }: { c: IntakeCandidate; p: Project | undefined; discipline: string; /** Another one in the list has the same name: its last file tells them apart. */ twin?: boolean }) {
  const r = useR(), after = p?.deliveries.find((d) => d.id === c.afterId)?.label, line = lineParts(c.stream)
  // The question is what it is: that goes first, and then what happens to the ones that are there.
  if (c.as) {
    const title = c.as === 'option' ? r('Another option') : c.as === 'part' ? r('Another part: a building, a zone or a storey') : line?.kind === 'option' ? r('The next one of {{what}}', { what: linesText(r, p, c.stream).slice(-1)[0] }) : r('The next version')
    const now = line?.kind === 'option' && p ? latestIn(p, line.base)?.label : undefined
    const what = now ? r('{{label}}. {{current}} is still the current version.', { label: c.label, current: now }) : after ? r('{{label}}, after {{before}}', { label: c.label, before: after }) : r('{{label}}, the first one', { label: c.label })
    return <><span className="font-medium">{title}</span><span className="block text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{[p?.name, disciplineText(r, tradeOf(c.stream) || discipline), what].filter(Boolean).join(' · ')}</span></>
  }
  const what = [disciplineText(r, tradeOf(c.stream) || discipline), ...linesText(r, p, c.stream), after ? r('{{label}}, after {{before}}', { label: c.label, before: after }) : r('{{label}}, the first one', { label: c.label })].filter(Boolean).join(' · ')
  return <><span className="font-medium [overflow-wrap:anywhere]">{p?.name}</span><span className="block text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{[what, twin && p && latestIn(p, c.stream)?.fileName].filter(Boolean).join(' · ')}</span></>
}

const NEW = 'new', OTHER = 'other', HERE = 'here'

/** Which model of the project it goes to. The file may say nothing of it, and then it is asked: read as "the same", an architecture would go on top of a structure. */
function Trade({ value, onChange, after }: { value: string; onChange: (c: string) => void; /** What it will be: "v2, after v1". */ after: string }) {
  const r = useR()
  return <label className="mb-3 ml-7 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-[var(--text-dim)]"><span>{r('Discipline')}</span><select data-testid="intake-trade" className={`${inputClass} !w-auto`} value={value} onChange={(e) => onChange(e.target.value)}>{!value && <option value="">{r('Choose which one')}</option>}{DISCIPLINES.map((c) => <option key={c} value={c}>{disciplineText(r, c)}</option>)}</select>{after && <span aria-live="polite">{after}</span>}</label>
}

export default function IntakeDialog({ line, here, onAnswer }: { line: Line; /** Project on screen. */ here?: string; onAnswer: (a: Answer | null) => void }) {
  const tx = useTx(), r = useR(), projects = useProjects()
  const p = line.opened!.proposal
  // Dropped with a project open, that one is offered too: the file may just not know its name.
  const home = here ? projects.find((x) => x.id === here && !x.example && !x.archived) : undefined
  const [screen, setScreen] = useState<Screen>(() => (p.kind === 'new' && home ? 'choose' : screenFor(p)))
  const candidates = p.kind === 'ask' ? p.candidates : p.kind === 'sure' ? [p.pick, ...p.others] : []
  const [first] = useState(() => preselect(p, here))
  const [pick, setPick] = useState<string>(() => (first === null ? '' : String(first)))
  const [other, setOther] = useState(''), [trade, setTrade] = useState('')
  const [name, setName] = useState(p.kind === 'ask' || p.kind === 'new' ? p.newName : suggestName(line.opened!.facts))
  const discipline = p.kind === 'twin' ? '' : p.discipline
  const find = (id: string): Project | undefined => projects.find((x) => x.id === id)
  // Every other project of theirs, for a file that says nothing about itself.
  const own = home && !candidates.some((c) => c.projectId === home.id) ? home : undefined
  const rest = projects.filter((x) => !x.archived && !x.example && x.id !== own?.id && !candidates.some((c) => c.projectId === x.id))
  /** Where it goes in a project that says nothing of this file. `asks`: neither says its discipline, and the project has models already. */
  const into = (x: Project): { at: ReturnType<typeof join> | null; code: string; label: string; after: string } => {
    const said = trade || (discipline === 'X' ? '' : discipline), known = !x.deliveries.length || chainDiscipline(x) === 'X'
    const s = chainFor(x, said || 'X', line.name).stream, label = nextLabel(x, s), before = beforeNext(x, s)?.label
    return { at: said || known ? join({ projectId: x.id, stream: s, label }, said || 'X') : null, code: said, label, after: !said && !known ? '' : before ? r('{{label}}, after {{before}}', { label, before }) : r('{{label}}, the first one', { label }) }
  }

  // The keyboard starts on the answer, not on the way out; and again when the question changes.
  useEffect(() => {
    const box = [...document.querySelectorAll('[role="dialog"]')].pop(), all = (q: string): HTMLElement[] => [...(box?.querySelectorAll<HTMLElement>(q) ?? [])]
    if (screen === 'confirm' || screen === 'twin') all('button').pop()?.focus()
    else if (screen === 'choose') (all('input[type=radio]:checked')[0] ?? all('input[type=radio]')[0])?.focus()
  }, [screen])

  function join(c: Pick<IntakeCandidate, 'projectId' | 'stream' | 'label'>, discipline: string = p.kind === 'twin' ? '' : p.discipline): Answer { const x = find(c.projectId); return { to: { projectId: c.projectId, stream: c.stream, discipline }, where: [x?.name, rowText(r, { stream: c.stream, discipline }, x), c.label].filter(Boolean).join(' · ') } }
  const chosen = pick === HERE ? own : pick === OTHER ? find(other) : undefined, spot = chosen && into(chosen)
  const create = (): Answer => ({ to: { newProject: { ...blankForm(), name: name.trim(), discipline: disciplineText(r, discipline), minScore: null }, discipline }, where: [name.trim(), disciplineText(r, discipline), 'v1'].filter(Boolean).join(' · ') })
  const answer = (): Answer | null => {
    if (screen === 'confirm') return join(candidates[0])
    if (screen === 'new' || pick === NEW) return name.trim().length > 1 ? create() : null
    if (pick === HERE || pick === OTHER) return spot?.at ?? null
    return candidates[Number(pick)] && pick !== '' ? join(candidates[Number(pick)]) : null
  }
  const go = (): void => { const a = answer(); if (a) onAnswer(a) }
  const file = <p className="mb-4 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{line.name}</p>
  const nameField = <input aria-label={r('Name of the project')} className={inputClass} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); go() } }} />
  const copied = candidates[0]?.reasons.includes('copied') ? candidates[0] : undefined
  const strange = candidates[0]?.reasons.includes('nothing-shared') ? candidates[0] : undefined, inside = line.opened!.facts.projectName
  const ready = <Primary className="!h-[44px] sm:!h-[36px]" disabled={!answer()} onClick={go}>{r('Add the version')}</Primary>
  const quiet = '!h-[44px] sm:!h-[36px]'

  if (screen === 'twin' && p.kind === 'twin') {
    const t: Extract<IntakeProposal, { kind: 'twin' }> = p
    return (
      <Dialog title={r('You already have this version')} onClose={() => onAnswer(null)}
        footer={<><Quiet className={quiet} onClick={() => onAnswer(null)}>{tx('Close')}</Quiet><Primary className="!h-[44px] sm:!h-[36px]" onClick={() => { onAnswer(null); openWorkspace(roundPath(t.projectId, t.deliveryId)) }}>{r('Open {{label}}', { label: t.label })}</Primary></>}>
        {file}
        <p className="text-[15px]">{r('It is the same file as {{label}} of {{project}}. Nothing was added.', { label: t.label, project: find(t.projectId)?.name ?? '' })}</p>
      </Dialog>
    )
  }
  // The good answer to an older file is nearly always to leave it: as the newest one it would tell the changes backwards.
  if (screen === 'confirm' && line.older) return (
    <Dialog title={r('It is older than {{label}}, which you already have.', { label: line.older })} onClose={() => onAnswer(null)} footer={<><Quiet className={quiet} onClick={go}>{r('Add it as {{label}} anyway', { label: candidates[0].label })}</Quiet><Primary className="!h-[44px] sm:!h-[36px]" onClick={() => onAnswer(null)}>{r('Do not add it')}</Primary></>}>
      {file}
      <p className="text-[15px]">{r('If you add it, it becomes the current version and the changes are told backwards.')}</p>
      <button type="button" className="mt-3 min-h-[44px] sm:min-h-[32px] text-[13px] text-[var(--accent-text)] hover:underline" onClick={() => { setPick(''); setScreen('choose') }}>{r('It is not this one')}</button>
    </Dialog>
  )
  if (screen === 'confirm') return (
    <Dialog title={r('New version')} onClose={() => onAnswer(null)} footer={<><Quiet className={quiet} onClick={() => { setPick(''); setScreen('choose') }}>{r('It is not this one')}</Quiet>{ready}</>}>
      {file}
      <p className="text-[16px]"><Place c={candidates[0]} p={find(candidates[0].projectId)} discipline={discipline} /></p>
      <p className="mt-2 text-[13px] text-[var(--text-dim)]">{reasonText(r, candidates[0], find(candidates[0].projectId))}</p>
    </Dialog>
  )
  if (screen === 'new') return (
    <Dialog title={r('New project')} onClose={() => onAnswer(null)}
      footer={<>{rest.length > 0 && <Quiet className={quiet} onClick={() => { setPick(OTHER); setScreen('choose') }}>{r('It is from another project')}</Quiet>}{ready}</>}>
      {file}
      <label className="block text-[13px] text-[var(--text-dim)]">{r('Name of the project')}<span className="block mt-1.5">{nameField}</span></label>
    </Dialog>
  )

  const asks = candidates[0]?.as ? r('What is this file?') : r('Which model is it a version of?')
  const row = 'flex items-start gap-3 min-h-[44px] py-2.5 cursor-pointer'
  const radio = (value: string) => <input type="radio" name="round-where" value={value} checked={pick === value} onChange={() => setPick(value)} className="mt-[3px] w-4 h-4 shrink-0 accent-[var(--accent)]" />
  return (
    <Dialog title={asks} onClose={() => onAnswer(null)} footer={<><Quiet className={quiet} onClick={() => onAnswer(null)}>{tx('Cancel')}</Quiet>{ready}</>}>
      {file}
      {line.older && <p className="mb-4 text-[14px]">{r('It is older than {{label}}, which you already have.', { label: line.older })}</p>}
      {strange && <p className="mb-4 text-[14px]" data-testid="intake-strange">{inside ? r('Nothing in this file points to {{project}}: inside, its project is called “{{name}}”.', { project: find(strange.projectId)?.name ?? '', name: inside }) : r('Nothing in this file says that it belongs to this project.')}</p>}
      {copied && <p className="mb-4 text-[14px]" data-testid="intake-copied">{reasonText(r, copied, find(copied.projectId))}</p>}
      <fieldset className="divide-y divide-[var(--border)] border-y border-[var(--border)]">
        <legend className="sr-only">{asks}</legend>
        {candidates.map((c, i) => <label key={`${c.projectId}|${c.stream}`} className={row}>{radio(String(i))}<span className="min-w-0 flex-1 text-[14px]"><Place c={c} p={find(c.projectId)} discipline={discipline} twin={candidates.some((o) => o.projectId !== c.projectId && find(o.projectId)?.name === find(c.projectId)?.name)} /></span></label>)}
        {own && (
          <div>
            <label className={row}>{radio(HERE)}<span className="min-w-0 text-[14px]"><span className="font-medium [overflow-wrap:anywhere]">{own.name}</span><span className="block text-[13px] text-[var(--text-dim)]">{r('The project you have open')}</span></span></label>
            {pick === HERE && spot && <Trade value={spot.code} onChange={setTrade} after={spot.after} />}
          </div>
        )}
        {rest.length > 0 && (
          <div>
            <label className={row}>{radio(OTHER)}<span className="text-[14px] font-medium">{r('Another project')}</span></label>
            {pick === OTHER && <select aria-label={r('Another project')} className={`${inputClass} mb-3 ml-7 !w-[calc(100%-28px)]`} value={other} onChange={(e) => setOther(e.target.value)}><option value="">{r('Choose it')}</option>{rest.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
            {pick === OTHER && spot && <Trade value={spot.code} onChange={setTrade} after={spot.after} />}
          </div>
        )}
        <div>
          <label className={row}>{radio(NEW)}<span className="text-[14px] font-medium">{r('A new project')}</span></label>
          {pick === NEW && <div className="mb-3 ml-7">{nameField}</div>}
        </div>
      </fieldset>
    </Dialog>
  )
}
