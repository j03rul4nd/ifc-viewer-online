// ─── "There are rules for this" ──────────────────────────────────────────────
// One line for each, with what it was seen in, a button, and a way to say no
// that is remembered. Nothing changes until it is pressed, and it can be undone.

import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Lightbulb } from 'lucide-react'
import type { Clues } from '../../lib/requirements/suggest/clues'
import { propose, type Proposal } from '../../lib/requirements/suggest/suggest'
import { ready } from '../../lib/requirements/asks/sources'
import { countryOf } from '../../lib/requirements/asks/find-sources'
import { ruleSetCheck, usable } from '../../lib/workspace/rules/store'
import { useAllRules, useCompanyRules } from '../../lib/workspace/rules/company'
import { usePaidLive } from '../../hooks/usePaidQuery'
import { useOwnProjects } from '../../lib/workspace/projects/store'
import type { Project, ProjectCheck } from '../../lib/workspace/projects/model'
import { notifyNav, Quiet } from './ui'
import { useSuggestWords } from './suggest-i18n'

const KEY = 'ifc:workspace-suggest:v1'
function told(id: string): string[] { try { const v = (JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>)[id]; return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [] } catch { return [] } }
function tell(id: string, l: string[]): void { try { localStorage.setItem(KEY, JSON.stringify({ ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as object), [id]: l })) } catch { /* it will be asked again */ } }

export function useCountryName(): (c: string) => string {
  const { i18n } = useTranslation()
  return useMemo(() => { try { const d = new Intl.DisplayNames([i18n.language], { type: 'region' }); return (c) => d.of(c) ?? c } catch { return (c) => c } }, [i18n.language])
}

export function Suggestions({ project, clues, onUse, place = true }: {
  project: Pick<Project, 'id' | 'client' | 'check'>; clues: Clues
  onUse: (c: ProjectCheck) => void
  /** Also what is published where they are. Not while they still write the name of the project. */ place?: boolean
}) {
  const w = useSuggestWords(), country = useCountryName(), live = usePaidLive(), theirs = useCompanyRules(live), all = useAllRules(live), projects = useOwnProjects()
  // Of a company, only what somebody has approved there.
  const sets = useMemo(() => all.filter((s) => !live || usable(s, theirs?.find((x) => x.id === s.id) ?? null, true)), [all, live, theirs])
  const [not, setNot] = useState(() => told(project.id)), [done, setDone] = useState<{ name: string; was: ProjectCheck } | null>(null)
  const list = useMemo(() => propose({ project, clues, sets, projects, not, ...(place ? { home: countryOf(typeof navigator === 'undefined' ? [] : navigator.languages) } : {}) }), [project, clues, sets, projects, not, place])
  const go = (q: string): void => { history.pushState(null, '', `${import.meta.env.BASE_URL}workspace/rules?${q}${project.id ? `&project=${encodeURIComponent(project.id)}` : ''}`); notifyNav() }
  const why = (p: Proposal): string => {
    const x = p.why
    if (x.kind === 'client') return w('client', { project: x.project, client: x.client, name: p.set!.name })
    if (x.kind === 'data') { const what = x.names.slice(0, 2).join(', ') + (x.names.length > 2 ? ` +${x.names.length - 2}` : ''); return p.set ? w('dataSet', { name: p.set.name, what }) : w('dataSource', { who: p.source!.publisher, what }) }
    return p.browse ? w('browse', { country: country(x.country), n: p.browse.count }) : w('one', { country: country(x.country), who: p.source!.publisher })
  }
  const act = async (p: Proposal): Promise<void> => {
    if (p.browse) { go(`country=${p.browse.country}`); return }
    if (p.source) { go(ready(p.source) ? `source=${encodeURIComponent(p.source.id)}` : `country=${p.source.country}&find=${encodeURIComponent(p.source.publisher)}`); return }
    const check = p.set && await ruleSetCheck(p.set)
    if (check) { setDone({ name: p.set!.name, was: project.check }); onUse(check) }
  }
  if (done && project.check.kind === 'ids') return <p role="status" className="mb-4 flex flex-wrap items-center gap-3 text-[13px]">{w('done', { name: done.name })}<Quiet onClick={() => { onUse(done.was); setDone(null) }}>{w('undo')}</Quiet></p>
  if (!list.length) return null
  return (
    <ul className="mb-4 space-y-2">
      {list.map((p) => (
        <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-[10px] border border-[var(--border)] px-3 py-2 text-[13px]">
          <Lightbulb size={15} aria-hidden className="shrink-0 text-[var(--text-faint)]" />
          <span className="min-w-0 flex-1 basis-[220px] [overflow-wrap:anywhere]">{why(p)}</span>
          <Quiet onClick={() => void act(p)}>{p.set ? w('use') : w('see')}</Quiet>
          {project.id && <button type="button" className="min-h-[32px] text-[12.5px] text-[var(--text-dim)] underline underline-offset-2 hover:text-[var(--text)]" onClick={() => { const l = [...not, p.id]; setNot(l); tell(project.id, l) }}>{w('no')}</button>}
        </li>
      ))}
    </ul>
  )
}
