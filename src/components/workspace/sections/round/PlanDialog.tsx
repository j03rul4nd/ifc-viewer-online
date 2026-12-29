// Several files dropped together: where each one goes, already worked out. One
// screen and one yes; each file can still be put somewhere else.

import { useEffect, useMemo, useRef, useState } from 'react'
import { Dialog, Primary, Quiet, inputClass } from '../../ui'
import { useTx } from '../../i18n'
import { shortDay } from '../../dates'
import { localDay } from '../../../../lib/workspace/work/model'
import { arrange, freeName, isNewId, retarget, type PlanProject } from '../../../../lib/workspace/round/plan'
import { onlyTrade } from '../../../../lib/workspace/round/intake'
import { goalsOf } from './goals'
import type { Goal, Line, Plan } from './session'
import { officialOf } from '../../../../lib/workspace/projects/lines'
import { disciplineText, reasonText, rowText, troubleText } from './words'
import { useR } from './strings'
import Cover from '../../../covers/Cover'
import What from '../../what/What'

const OUT = 'out', OWN = 'own'

export default function PlanDialog({ plan, lines, onAnswer }: { plan: Plan; /** The files of the drop, the ones that could not be read too. */ lines: readonly Line[]; onAnswer: (goals: ReadonlyMap<number, Goal> | null) => void }) {
  const tx = useTx(), r = useR(), { files, projects, guess } = plan
  const [choice, setChoice] = useState<ReadonlyMap<number, string | null>>(guess.choice), [moved, setMoved] = useState<ReadonlySet<number>>(new Set())
  const [made, setMade] = useState<PlanProject[]>(guess.projects), [typed, setNames] = useState<ReadonlyMap<string, string>>(new Map(guess.projects.map((p) => [p.id, onlyTrade(p.name) ? '' : p.name])))
  // "plumb" is no name of a building: it is asked, and without an answer the day it came in is at least true.
  const nameless = guess.projects.filter((p) => onlyTrade(p.name)).map((p) => p.id), spare = r('Project of {{day}}', { day: shortDay(localDay(new Date())) })
  const names: ReadonlyMap<string, string> = new Map([...typed].map(([id, n]) => [id, n.trim() || !nameless.includes(id) ? n : spare]))
  const [open, setOpen] = useState<number | null>(null), body = useRef<HTMLDivElement>(null)
  // It is already worked out: the keyboard starts on the yes, not on a name (which opens the keyboard of a phone).
  useEffect(() => { [...(body.current?.closest('[role="dialog"]')?.querySelectorAll('button') ?? [])].pop()?.focus() }, [])
  const [streams, setStreams] = useState(guess.streams)
  const rows = useMemo(() => arrange(projects, made, files, choice, streams), [projects, made, files, choice, streams])
  const groups = [...new Set(rows.map((x) => x.to))], fileName = (key: number): string => files.find((f) => f.key === key)?.facts.fileName ?? ''
  const nameOf = (id: string): string => (isNewId(id) ? names.get(id)?.trim() : projects.find((p) => p.id === id)?.name) || r('New project')

  const move = (key: number, to: string): void => {
    let id: string | null = to === OUT ? null : to
    if (to === OWN) {
      const facts = files.find((f) => f.key === key)!.facts, name = freeName([...projects, ...made.map((m) => ({ name: names.get(m.id) ?? m.name }))], facts)
      id = `new:${made.length + 1}`
      setMade([...made, { id, name, isNew: true }]); setNames(new Map([...typed, [id, name]]))
    }
    setChoice(new Map([...choice, [key, id]])); setMoved(new Set([...moved, key])); setOpen(null)
  }
  const what = (key: number, as: 'option' | 'part' | 'next'): void => {
    setStreams(new Map([...streams, [key, [choice.get(key)!, retarget(projects, made, files, choice, streams, key, as)]]])); setMoved(new Set([...moved, key])); setOpen(null)
  }
  // Only the projects in play and the ones they have: an emptied new one is gone.
  const places = [...groups.filter(isNewId), ...projects.filter((p) => !p.archived).map((p) => p.id)]
  const where = (key: number, now: string): React.ReactNode => (open !== key
    ? <Quiet className="shrink-0 self-start sm:self-auto !h-[44px] sm:!h-[32px]" aria-label={`${r('Change')}: ${fileName(key)}`} onClick={() => setOpen(key)}>{r('Change')}</Quiet>
    : <select autoFocus aria-label={r('Where {{name}} goes', { name: fileName(key) })} value={now} onChange={(e) => { const as = /^as:(option|part|next)$/.exec(e.target.value)?.[1]; if (as) what(key, as as 'option' | 'part' | 'next'); else move(key, e.target.value) }} className={`${inputClass} !h-[44px] sm:!h-[32px] !w-full sm:!w-[220px] shrink-0 !text-[13px]`}>
      {places.map((id) => <option key={id} value={id}>{nameOf(id)}</option>)}
      {now !== OUT && (rows.filter((x) => x.to === now).length > 1 || projects.some((p) => p.id === now && p.deliveries.length > 0)) && <optgroup label={r('What is this file?')}>
        <option value="as:next">{r('The next version')}</option>
        <option value="as:option">{r('Another option')}</option>
        <option value="as:part">{r('Another part: a building, a zone or a storey')}</option>
      </optgroup>}
      <option value={OWN}>{r('A project of its own')}</option>
      <option value={OUT}>{r('Do not add it')}</option>
    </select>
  )
  const unnamed = groups.some((id) => isNewId(id) && (names.get(id)?.trim().length ?? 0) < 2)
  const out = files.filter((f) => !choice.get(f.key)), failed = lines.filter((l) => l.state === 'failed')
  const why = (key: number): string => {
    const a = guess.aside.find((x) => x.key === key)
    if (!a) return ''
    if (a.why === 'older') return r('It is older than {{label}}, which you already have.', { label: a.of })
    return a.why === 'repeated' ? r('It is the same file as {{label}}.', { label: a.of }) : r('It is the same file as {{label}} of {{project}}. Nothing was added.', { label: a.of, project: projects.find((p) => p.id === a.projectId)?.name ?? '' }).trim()
  }
  /** Several versions of one model at once: the day each one was made, which its file says, tells why one goes before another. */
  const saved = (x: (typeof rows)[number]): string => { const at = files.find((f) => f.key === x.key)?.facts.exported, d = at ? new Date(at) : null; return d && !Number.isNaN(+d) && rows.some((y) => y !== x && y.to === x.to && y.stream === x.stream) ? r('made on {{day}}', { day: shortDay(localDay(d)) }) : '' }
  const go = (): void => onAnswer(goalsOf({ ...plan, guess: { ...guess, projects: made, streams } }, choice, { names, moved, discipline: (c) => disciplineText(r, c), row: (x, p) => rowText(r, x, p) }))

  return (
    <Dialog size="lg" title={r('Where each file goes')} onClose={() => onAnswer(null)}
      footer={<><Quiet className="!h-[44px] sm:!h-[36px]" onClick={() => onAnswer(null)}>{tx('Cancel')}</Quiet><Primary className="!h-[44px] sm:!h-[36px]" disabled={!rows.length || unnamed} onClick={go}>{rows.length === 1 ? r('Add the version') : rows.every((x) => isNewId(x.to)) ? r('Add {{n}} files', { n: rows.length }) : r('Add {{n}} versions', { n: rows.length })}</Primary></>}>
      <div ref={body} className="space-y-6">
        {groups.map((id) => (
          <section key={id} aria-label={nameOf(id)}>
            {isNewId(id)
              ? <label className="block text-[12.5px] text-[var(--text-dim)]">{r('New project')}<input className={`${inputClass} mt-1 !font-medium`} value={typed.get(id) ?? ''} placeholder={nameless.includes(id) ? spare : undefined} maxLength={120} onChange={(e) => setNames(new Map([...typed, [id, e.target.value]]))} />{nameless.includes(id) && <span className="block mt-1">{r('The file only says its discipline. What is the building called?')}</span>}</label>
              : <h3 data-cover-card className="flex items-center gap-3 text-[15px] font-semibold [overflow-wrap:anywhere]"><Cover of={{ kind: 'project', project: projects.find((p) => p.id === id)! }} size="sm" /><span className="min-w-0"><What of={{ kind: 'project', project: projects.find((p) => p.id === id)! }}>{nameOf(id)}</What></span></h3>}
            <ul className="mt-2 divide-y divide-[var(--border)] border-y border-[var(--border)]">
              {rows.filter((x) => x.to === id).map((x) => {
                const found = !moved.has(x.key) && guess.doubts.get(x.key), /* That names are alike says nothing where there was nothing before. */ doubt = found && !(isNewId(id) && found.every((w) => w === 'similar-name')) && found, said = x.older ? r('It is older than {{label}}, which you already have.', { label: x.older }) : doubt ? reasonText(r, { projectId: id, stream: x.stream, newStream: false, label: x.label, afterId: null, score: 0, reasons: doubt, shared: guess.shared?.get(x.key) }, projects.find((p) => p.id === id), rows.slice(0, rows.indexOf(x)).reverse().find((y) => y.to === id && y.stream === officialOf(x.stream))?.label) : ''
                return (
                  <li key={x.key} className={`py-2 flex items-center gap-3${open === x.key ? ' max-sm:flex-col max-sm:items-stretch' : ''}`} data-testid="plan-row">
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] [overflow-wrap:anywhere]">{fileName(x.key)}</p>
                      <p className="text-[12.5px] text-[var(--text-dim)]">{[rowText(r, x, projects.find((p) => p.id === id)), x.label, saved(x), said].filter(Boolean).join(' · ')}</p>
                    </div>
                    {where(x.key, id)}
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
        {(out.length > 0 || failed.length > 0) && (
          <section aria-label={r('Not added')}>
            <h3 className="text-[15px] font-semibold">{r('Not added')}</h3>
            <ul className="mt-2 divide-y divide-[var(--border)] border-y border-[var(--border)]">
              {out.map((f) => (
                <li key={f.key} className={`py-2 flex items-center gap-3${open === f.key ? ' max-sm:flex-col max-sm:items-stretch' : ''}`}>
                  <div className="min-w-0 flex-1"><p className="text-[13.5px] [overflow-wrap:anywhere]">{f.facts.fileName}</p>{why(f.key) && <p className="text-[12.5px] text-[var(--text-dim)]">{why(f.key)}</p>}</div>
                  {!guess.aside.some((a) => a.key === f.key && a.why !== 'older') && where(f.key, OUT)}
                </li>
              ))}
              {failed.map((l) => <li key={l.id} className="py-2"><p className="text-[13.5px] [overflow-wrap:anywhere]">{l.name}</p><p className="text-[12.5px] text-[var(--text-dim)]">{troubleText(r, l)}</p></li>)}
            </ul>
          </section>
        )}
      </div>
    </Dialog>
  )
}
