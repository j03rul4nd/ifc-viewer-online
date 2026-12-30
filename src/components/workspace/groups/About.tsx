// "About: Structure and Installations, 2 of 5 models": which models something is
// about. All of them, a group in one press, or one by one. Whoever uses it says
// what it is for; it keeps nothing but the groups that somebody gives a name to.

import { useMemo, useState, type ReactNode } from 'react'
import { Boxes, ChevronDown, Layers3, X } from 'lucide-react'
import { chosenOf, freeName, groupsOf, pressGroup, type ModelGroup, type ModelOf } from '../../../lib/workspace/groups/groups'
import { dropGroup, keepGroup, takeBack, useHandGroups } from '../../../lib/workspace/groups/store'
import { Tick } from '../kit/Bits'
import { TextField } from '../kit/Fields'
import { Pop } from '../Pop'
import { listText } from '../sections/round/clash/strings'
import { Quiet } from '../ui'
import { useG, type GroupWords } from './strings'

export interface AboutProps {
  projectId: string
  models: readonly ModelOf[]
  /** The chains that are chosen (streamOf). */
  value: ReadonlySet<string>
  onChange: (streams: Set<string>) => void
  /** Who may only look gives no name to a group. */
  readOnly?: boolean
  /** Under the name of a model, and beside it: what the page has to say of it. */
  why?: (stream: string) => ReactNode; beside?: (stream: string) => ReactNode
  /** One that cannot be chosen now. */
  off?: (stream: string) => boolean
}
/** What is chosen, in words: "Structure and Installations"; and how many when they are some. */
export function aboutText(w: GroupWords, models: readonly ModelOf[], groups: readonly ModelGroup[], on: ReadonlySet<string>): { what: string; count: string } {
  const c = chosenOf(models, groups, on), n = models.filter((m) => on.has(m.stream)).length, names = c.is === 'some' ? c.models.map((m) => m.name) : []
  const what = c.is === 'all' ? models.length === 1 ? models[0].name : w.t('All the models') : c.is === 'none' ? w.t('No model') : c.is === 'group' ? c.group.name : names.length > 3 ? '' : listText(w.lang, names)
  return { what, count: c.is === 'some' || c.is === 'group' ? w.t('{{n}} of {{m}} models', { n, m: models.length }) : '' }
}
export function useAbout(p: Pick<AboutProps, 'projectId' | 'models' | 'value'>): { groups: ModelGroup[]; text: string } {
  const w = useG(), hand = useHandGroups(p.projectId), groups = useMemo(() => groupsOf(p.models, hand), [p.models, hand]), { what, count } = aboutText(w, p.models, groups, p.value)
  return { groups, text: [what, count].filter(Boolean).join(', ') }
}

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--focus-ring)]'
export function AboutList(p: AboutProps) {
  const w = useG(), { t } = w, { groups } = useAbout(p), [before, setBefore] = useState<Set<string> | null>(null), [naming, setNaming] = useState<string | null>(null), [bad, setBad] = useState(''), [gone, setGone] = useState<{ name: string; undo: string } | null>(null)
  const chosen = chosenOf(p.models, groups, p.value), all = chosen.is === 'all'
  const press = (g: ModelGroup): void => { const r = pressGroup(g, p.value, before, p.models); setBefore(r.before); p.onChange(r.on) }
  const save = async (): Promise<void> => { const name = (naming ?? '').trim(); if (!name) return; if (!freeName(groups, name)) { setBad(t('There is one with this name.')); return } const id = await keepGroup(p.projectId, name, p.models.flatMap((m) => (p.value.has(m.stream) ? [m.stream] : []))); if (id) { setNaming(null); setBad('') } else setBad(t('It could not be kept: this browser has no room left.')) }
  const line = `k-row flex-1 min-w-0 flex items-center gap-2.5 min-h-[44px] sm:min-h-[28px] px-2 py-[5px] rounded-[6px] text-left text-[13px] hover:bg-[var(--surface-2)] aria-pressed:font-medium ${ring}`
  return (
    <div data-testid="about-models" className="px-2 text-[13px]">
      {p.models.length > 1 && <ul>
        {groups.length > 0 && <li className="flex"><button type="button" aria-pressed={all} onClick={() => { setBefore(null); p.onChange(new Set(p.models.map((m) => m.stream))) }} className={line}><Boxes aria-hidden size={15} className="shrink-0" />{t('All the models')}</button></li>}
        {groups.map((g) => <li key={g.id} className="group/g flex items-center">
          <button type="button" aria-pressed={chosen.is === 'group' && chosen.group.id === g.id} disabled={!g.streams.length} onClick={() => press(g)} className={`${line} disabled:opacity-50`}><Layers3 aria-hidden size={15} className="shrink-0" /><span className="min-w-0 [overflow-wrap:anywhere]">{g.name}{g.lost > 0 && <span className="block text-[12px] font-normal text-[var(--text-dim)]">{t('{{n}} is not here now', { n: g.lost })}</span>}</span><span className="ml-auto pl-2 text-[12px] font-normal tabular-nums text-[var(--text-dim)]">{g.streams.length}</span></button>
          {g.by === 'hand' && !p.readOnly && <button type="button" aria-label={t('Take the group away: {{name}}', { name: g.name })} title={t('Take the group away: {{name}}', { name: g.name })} onClick={() => void dropGroup(p.projectId, g.id).then((undo) => { if (undo) setGone({ name: g.name, undo }) })} className={`k-still grid place-items-center w-11 h-11 sm:w-7 sm:h-7 rounded-[6px] text-[var(--text-dim)] hover:text-[var(--text)] sm:opacity-0 sm:group-hover/g:opacity-100 focus-visible:opacity-100 ${ring}`}><X aria-hidden size={14} /></button>}
        </li>)}
      </ul>}
      {gone && <p role="status" className="flex items-center gap-2 px-2 py-1 text-[var(--text-dim)]"><span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{t('The group {{name}} is gone.', { name: gone.name })}</span><Quiet onClick={() => { void takeBack(p.projectId, gone.undo); setGone(null) }}>{t('Undo')}</Quiet></p>}
      <ul className={groups.length ? 'mt-1 pt-1 border-t border-[var(--hair,var(--border))]' : ''}>
        {p.models.map((m) => <li key={m.stream} className="flex items-start gap-1 px-2">
          <Tick className="flex-1 min-w-0" checked={p.value.has(m.stream)} disabled={p.off?.(m.stream)} why={p.why?.(m.stream)} onChange={(on) => { const n = new Set(p.value); if (on) n.add(m.stream); else n.delete(m.stream); setBefore(null); p.onChange(n) }}>{m.name}</Tick>
          {p.beside?.(m.stream)}
        </li>)}
      </ul>
      {!p.readOnly && chosen.is === 'some' && chosen.models.length > 1 && (naming === null
        ? <button type="button" onClick={() => setNaming('')} className={`${line} w-full text-[var(--text-dim)] hover:text-[var(--text)]`}>{t('Keep these with a name')}</button>
        : <form className="px-2 py-2 grid gap-2" onSubmit={(e) => { e.preventDefault(); void save() }}><TextField label={t('Name of the group')} value={naming} onChange={(v) => { setNaming(v); setBad('') }} autoFocus maxLength={60} />{bad && <p role="alert" className="text-[var(--danger)]">{bad}</p>}<div><Quiet type="submit" disabled={!naming.trim()}>{t('Keep')}</Quiet></div></form>)}
    </div>
  )
}

export default function About(p: AboutProps) {
  const { t } = useG(), { text } = useAbout(p)
  return (
    <Pop label={t('Which models')} width={300} button={({ open, toggle, ref }) => <button ref={ref} type="button" data-testid="about" aria-haspopup="dialog" aria-expanded={open} onClick={toggle} className="inline-flex items-center gap-1.5 max-w-full min-h-[44px] sm:min-h-[34px] px-3 py-1 rounded-[8px] border border-[var(--border)] text-left text-[13px] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><span className="min-w-0 [overflow-wrap:anywhere]">{t('About: {{what}}', { what: text })}</span><ChevronDown aria-hidden size={14} className="shrink-0" /></button>}>
      {() => <div className="py-2"><AboutList {...p} /></div>}
    </Pop>
  )
}
