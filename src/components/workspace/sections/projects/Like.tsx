// "Which one is it like?": the first question of a new project. What comes with
// it is in sight, and what is not wanted is unticked before anything is made.

import { useMemo } from 'react'
import { Field, Fold, inputClass } from '../../ui'
import { Tick } from '../../kit/Bits'
import { wsLocale } from '../../i18n'
import { personOf } from '../../work/useWork'
import type { WorkItem } from '../../../../lib/workspace/work/model'
import type { Project } from '../../../../lib/workspace/projects/model'
import { bringsOf, canBeLike, dayFrom, type Brings } from '../../../../lib/workspace/projects/like'
import { blankForm, checkName, type FormState } from './ProjectForm'
import { useJ } from './strings'

/** What was chosen of it: nothing of what is unticked. */
export function wantedOf(f: Pick<FormState, 'like' | 'off'>, projects: readonly Project[], items: readonly WorkItem[]): Brings | null {
  const p = projects.find((x) => x.id === f.like)
  if (!p) return null
  const b = bringsOf(p, items), off = new Set(f.off ?? [])
  return { ...b, follow: off.has('follow') ? null : b.follow, prices: off.has('prices') ? null : b.prices, tasks: b.tasks.filter((t) => !off.has(`t${t.n}`)) }
}

export default function Like({ value: f, onChange, projects, items, today }: { value: FormState; onChange: (f: FormState) => void; projects: readonly Project[]; items: readonly WorkItem[]; today: string }) {
  const j = useJ(), list = useMemo(() => canBeLike(projects), [projects]), from = list.find((p) => p.id === f.like), b = useMemo(() => (from ? bringsOf(from, items) : null), [from, items])
  if (!list.length) return null
  const off = new Set(f.off ?? [])
  const pick = (id: string): void => {
    const p = list.find((x) => x.id === id), none = blankForm()
    onChange({ ...f, like: p?.id, off: undefined, check: p?.check ?? none.check, min: p?.minScore == null ? '' : String(p.minScore), discipline: p?.discipline ?? '' })
  }
  const flip = (key: string) => (on: boolean): void => { const next = new Set(off); if (on) next.delete(key); else next.add(key); onChange({ ...f, off: [...next] }) }
  const when = (after: number | null): string => { const d = dayFrom(today, after); return d ? new Date(`${d}T12:00:00`).toLocaleDateString(wsLocale(), { weekday: 'short', day: 'numeric', month: 'short' }) : '' }
  const who = (ids: readonly string[]): string => ids.map((id) => personOf(id).name).join(', ')
  return (
    <div className="mb-4" data-testid="like">
      <Field label={j('Which one is it like?')}>
        <select className={inputClass} value={from?.id ?? ''} onChange={(e) => pick(e.target.value)}>
          <option value="">{j('None: it starts empty')}</option>
          {list.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
      </Field>
      {b && from && (
        <div className="mt-3" data-testid="like-brings">
          <p className="text-[13px] mb-1">{j('Rules: {{name}}', { name: checkName(b.check, j) })}{b.minScore !== null && <> · {j('Lowest score accepted')}: {b.minScore}</>}</p>
          {b.follow && <Tick checked={!off.has('follow')} onChange={flip('follow')} why={b.follow.open !== 'none' && b.follow.assignee ? j('For {{who}}', { who: b.follow.assignee }) : undefined}>{j('What is done when a version arrives')}</Tick>}
          {b.prices && <Tick checked={!off.has('prices')} onChange={flip('prices')}>{j('Your prices: {{n}}', { n: Object.keys(b.prices.prices).length })}</Tick>}
          {b.tasks.length > 0 && (
            <Fold open={b.tasks.length <= 6} label={j('Tasks, with their days from today: {{n}}', { n: b.tasks.filter((t) => !off.has(`t${t.n}`)).length })}>
              {b.tasks.map((t) => <Tick key={t.n} checked={!off.has(`t${t.n}`)} onChange={flip(`t${t.n}`)} why={[when(t.after), who(t.assignees)].filter(Boolean).join(' · ') || undefined}>{t.title}</Tick>)}
            </Fold>
          )}
          <p className="mt-1 text-[12px] text-[var(--text-dim)]">{j('Its files, its problems and what was decided stay in “{{name}}”.', { name: from.name })}</p>
        </div>
      )}
    </div>
  )
}
