// Work on the rules of the house: a set of rules, an IDS, an EIR or the problems
// of a BCF, and what has to be done with it. The task opens it and says how it is.
// When it is approved the task offers to close, and somebody says yes.

import { useEffect, useState } from 'react'
import { ArrowUpRight, ChevronRight } from 'lucide-react'
import { usePaidLive } from '../../../../hooks/usePaidQuery'
import { inForce, useRuleSets } from '../../../../lib/workspace/rules/store'
import { stateOf } from '../../../../lib/workspace/rules/team'
import { JOB_DO, JOB_OF, patchWork, type Job, type JobDo, type JobOf, type WorkItem, type WorkLink } from '../../../../lib/workspace/work/model'
import { Field, fmtInt, inputClass, Primary } from '../../ui'
import { openWorkspace } from '../MyChecklist'
import type { RuleSet } from '../rules/rules-lib'
import type { All } from './data'
import { isDone } from './accept'
import { ring } from './pick'
import { useA, type At } from './strings'

export const doText = (a: At, d: JobDo): string => (d === 'write' ? a('Write') : d === 'fix' ? a('Correct') : d === 'review' ? a('Review') : d === 'withdraw' ? a('Withdraw') : a('Send'))
export const ofText = (a: At, o: JobOf): string => (o === 'rules' ? a('Rules') : o.toUpperCase())
export interface JobValue { job: Job; links: WorkLink[] }
const setOf = (l: readonly WorkLink[]): string => l.find((x) => x.type === 'rules')?.id ?? ''
/** "Doors (IDS): correct". What is written by hand is never touched. */
export const jobTitle = (a: At, v: JobValue): string => { const name = v.links.find((l) => l.type === 'rules')?.label; return `${name ? `${name} (${ofText(a, v.job.of)})` : ofText(a, v.job.of)}: ${doText(a, v.job.do).toLocaleLowerCase()}` }

/** The sets of this browser, or those of the company. */
export function useSets(): RuleSet[] {
  const own = useRuleSets(), live = usePaidLive(), [team, setTeam] = useState<RuleSet[] | null>(null)
  useEffect(() => { if (!live) { setTeam(null); return } let on = true; void import('../rules/library-sync').then((m) => m.loadLibrary()).then((r) => { if (on && r.ok) setTeam(r.sets) }).catch(() => undefined); return () => { on = false } }, [live])
  return team ?? own
}

/** What was waited for has come: a later version approved, or taken out of use. */
export function isAnswered(job: Job, s: RuleSet | undefined): boolean {
  if (!s || job.of === 'bcf') return false
  return job.do === 'withdraw' ? !!s.withdrawn : !s.withdrawn && stateOf(s) === 'approved' && (inForce(s)?.version ?? 0) > (job.from ?? 0)
}

export function JobFields({ value, onChange, onNone, sets }: { value: JobValue; onChange: (v: JobValue) => void; /** It is about nothing of this after all. */ onNone: () => void; sets: readonly RuleSet[] }) {
  const a = useA(), { job, links } = value, id = setOf(links), rest = links.filter((l) => l.type !== 'rules')
  const pick = (next: string): void => { const s = sets.find((x) => x.id === next), v = s && inForce(s)?.version; const { from: _, ...j } = job; onChange({ job: { ...j, ...(s ? { from: v ?? 0 } : {}) }, links: s ? [...rest, { type: 'rules', id: s.id, label: s.name }] : rest }) }
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
      <Field label={a('It is to')}><select value={job.do} onChange={(e) => onChange({ job: { ...job, do: e.target.value as JobDo }, links })} className={inputClass}>{JOB_DO.map((d) => <option key={d} value={d}>{doText(a, d)}</option>)}</select></Field>
      <Field label={a('With what')}><select value={job.of} onChange={(e) => { if (!e.target.value) { onNone(); return } const of = e.target.value as JobOf; onChange({ job: { ...job, of }, links: of === 'bcf' ? rest : links }) }} className={inputClass}>{JOB_OF.map((o) => <option key={o} value={o}>{ofText(a, o)}</option>)}<option value="">{a('None of these')}</option></select></Field>
      {job.of !== 'bcf' && sets.length > 0 && <Field label={a('Which one')} className="col-span-2"><select value={id} onChange={(e) => pick(e.target.value)} className={inputClass}><option value="">{job.do === 'write' ? a('A new one') : a('Not chosen yet')}</option>{sets.filter((s) => !s.withdrawn || s.id === id).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}{id && !sets.some((s) => s.id === id) && <option value={id}>{links.find((l) => l.id === id)?.label}</option>}</select></Field>}
    </div>
  )
}

/** A task that speaks of rules, in any of the ten languages. The others are not asked about it at once: it is with their days. */
export const speaksOfRules = (text: string): boolean => /(^|[^\p{L}])(ids|eir|bcf|rules?|reglas?|regles?|règles?|regeln?|regol[ae]|regras?)(?![\p{L}])|ルール|规则|กฎ/iu.test(text)

export default function JobBlock({ w, all, projectId, onClose }: { w: WorkItem; all: All; projectId: string; /** Somebody says yes. */ onClose: () => void }) {
  const a = useA(), sets = useSets(), id = setOf(w.links), set = sets.find((s) => s.id === id)
  const save = (v: { job?: Job; links: WorkLink[] }): void => { if (!all.work.commit((l) => patchWork(l, w.n, v))) all.say(a('It was not saved: this browser has no room left.'), null, true) }
  if (!w.job) return <button type="button" onClick={() => save({ job: { do: 'fix', of: 'rules' }, links: w.links })} className={`mt-2 inline-flex items-center gap-1.5 min-h-[var(--tap,36px)] sm:min-h-[28px] text-[13px] text-[var(--text-dim)] hover:underline rounded-[4px] ${ring}`}><ChevronRight aria-hidden size={14} />{a('It is about rules')}</button>
  const job = w.job, s = set && stateOf(set), last = set?.versions[set.versions.length - 1], answered = w.state !== 'done' && isAnswered(job, set), left = all.issues.filter((i) => (!projectId || i.projectId === projectId) && !isDone(i)).length
  const to = job.of === 'bcf' ? `issues${projectId ? `?project=${projectId}` : ''}` : id ? `rules/library?set=${encodeURIComponent(id)}` : job.do === 'write' ? 'rules' : 'rules/library'
  return (
    <div data-testid="job" className="mt-4">
      <JobFields sets={sets} value={{ job, links: w.links }} onChange={save} onNone={() => save({ job: undefined, links: w.links.filter((l) => l.type !== 'rules') })} />
      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px]">
        <button type="button" onClick={() => openWorkspace(to)} className={`inline-flex items-center gap-1.5 min-h-[var(--tap,36px)] sm:min-h-[28px] text-[var(--accent-text)] hover:underline rounded-[4px] ${ring}`}>{job.of === 'bcf' ? a('Open the problems') : id ? a('Open it') : a('Open the rules')}<ArrowUpRight aria-hidden size={14} /></button>
        <span className="text-[var(--text-dim)]">{job.of === 'bcf' ? a('Open problems: {{n}}', { n: fmtInt(left) }) : set ? `${s === 'withdrawn' ? a('Withdrawn') : s === 'approved' ? a('Approved') : s === 'review' ? a('To review') : a('Draft')} · v${last!.version}` : id ? a('It is not in this browser.') : ''}</span>
      </p>
      {answered && <div data-testid="job-answered" className="mt-2 flex flex-wrap items-center gap-3 rounded-[8px] border border-[var(--border)] px-3 py-2 text-[13px]"><span className="flex-1 min-w-[160px]">{job.do === 'withdraw' ? a('It is withdrawn. Is this finished?') : a('Version {{n}} is approved. Is this finished?', { n: inForce(set!)!.version })}</span><Primary onClick={onClose}>{a('Yes, close it')}</Primary></div>}
    </div>
  )
}
