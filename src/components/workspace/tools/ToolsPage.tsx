// ─── Tools ────────────────────────────────────────────────────────────────────
// Everything that is not in the menu, by what somebody wants to do: a clip, a
// name and one line. One that is done inside a project asks which one, and with
// only one project it does not ask.

import { useMemo, useState } from 'react'
import { Bug, ChevronRight } from 'lucide-react'
import { askWhat } from '../../../lib/compare/any/open'
import { ofDelivery } from '../../../lib/compare/any/version'
import { isSiteOn } from '../../../lib/evidence/flag'
import { latest, streamOf, type Project } from '../../../lib/workspace/projects/model'
import { useProjects } from '../../../lib/workspace/projects/store'
import { FUNCTIONS } from '../../covers/functions'
import { useK } from '../../covers/strings'
import { FunctionPicture } from '../../covers/WhatItDoes'
import { useW } from '../clean/strings'
import { useTx } from '../i18n'
import PickProject from '../PickProject'
import { canUse, SECTIONS, type SectionDef, type SectionProps } from '../registry'
import { openWorkspace } from '../sections/MyChecklist'
import { chainName } from '../sections/projects/chain-name'
import { useJ } from '../sections/projects/strings'
import { bestScore } from '../search/fuzzy'
import { Dialog, Head, inputClass } from '../ui'
import { GOALS, toolsFor, type Tool } from './list'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
const plain = (e: React.MouseEvent): boolean => !(e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0)

export default function ToolsPage({ data, actions, visible = SECTIONS, account = [] }: SectionProps & { /** The sections of this person, with the names of their menu. */ visible?: readonly SectionDef[]; /** On a phone there is no other place where they are. */ account?: readonly SectionDef[] }) {
  const w = useW(), k = useK(), tx = useTx(), j = useJ(), all = useProjects(), [q, setQ] = useState(''), [ask, setAsk] = useState<Tool | null>(null)
  // The example of the app counts only while there is nothing else.
  const real = all.filter((p) => !p.archived && p.deliveries.length > 0), own = real.filter((p) => !p.example), projects = own.length ? own : real
  const list = useMemo(() => toolsFor(visible, isSiteOn()).map((t) => ({
    ...t, name: t.fn && FUNCTIONS[t.fn].title ? k(FUNCTIONS[t.fn].title!) : t.def ? tx(t.def.label) : '',
    line: t.fn ? k(FUNCTIONS[t.fn].says) : t.says ? w(t.says) : '',
  })), [visible, w, k, tx])
  const words = q.trim(), found = words ? list.map((t) => ({ t, n: bestScore(words, t.name, [t.line, w(GOALS.find((g) => g.id === t.goal)!.title), ...(t.def ? [tx(t.def.label), t.def.label] : [])]) })).filter((x) => x.n !== null).sort((a, b) => b.n! - a.n!).map((x) => x.t) : null
  const into = (t: Tool, p: Project): void => {
    setAsk(null)
    if (t.inProject === 'compare') { const d = latest(p)!; askWhat({ bases: [ofDelivery(p, d, chainName(j, p, streamOf(d)))], projectId: p.id }) } else if (t.inProject) openWorkspace(t.inProject(p))
  }
  const open = (t: Tool): void => { if (!t.inProject) openWorkspace(t.section!); else if (!projects.length) openWorkspace('projects'); else if (projects.length === 1) into(t, projects[0]); else setAsk(t) }
  const card = (t: (typeof list)[number]) => {
    const Icon = t.def?.icon ?? ChevronRight, locked = !!t.def && !canUse(data.account.plan, t.def)
    const inside = <>
      {t.fn ? <span aria-hidden className="contents"><FunctionPicture id={t.fn} small className="w-[112px] sm:w-full shrink-0 self-start rounded-[8px] sm:rounded-[10px] border border-[var(--border-subtle)]" /></span>
        : <span aria-hidden className="w-[112px] sm:w-full aspect-[8/5] shrink-0 self-start grid place-items-center rounded-[8px] sm:rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-2)] text-[var(--text-dim)]"><Icon size={26} strokeWidth={1.3} /></span>}
      <span className="min-w-0 block sm:mt-2.5"><span className="block text-[15px] font-medium [overflow-wrap:anywhere]">{t.name}</span><span className="block mt-0.5 text-[13.5px] leading-[1.45] text-[var(--text-dim)] [overflow-wrap:anywhere]">{t.line}</span>
        {locked && <span className="block mt-0.5 text-[12.5px] text-[var(--text-dim)]">{w('{{plan}} plan', { plan: tx(t.def!.requires === 'team' ? 'Project' : 'Pro') })}</span>}</span>
    </>
    const box = `flex sm:block gap-3.5 w-full text-left rounded-[10px] no-underline text-[var(--text)] outline-offset-4 ${ring}`
    return <li key={t.id} data-testid="tool" data-tool={t.id} data-do={`tool-${t.id}`}>{t.inProject
      ? <button type="button" data-cover-card aria-haspopup={projects.length > 1 ? 'dialog' : undefined} className={box} onClick={() => open(t)}>{inside}</button>
      : <a href={`${import.meta.env.BASE_URL ?? '/'}workspace/${t.section}`} data-cover-card className={box} onClick={(e) => { if (plain(e)) { e.preventDefault(); open(t) } }}>{inside}</a>}</li>
  }
  const grid = 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-5 gap-y-4 sm:gap-y-7'
  return (
    <div data-testid="tools-page">
      <Head title={tx('Tools')} help="tools" action={<input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label={w('What do you want to do?')} placeholder={w('What do you want to do?')} className={`${inputClass} !h-[44px] sm:!h-[38px] w-full sm:!w-[300px]`} />} />
      <div role="status" className="empty:hidden text-[14px]">{found && !found.length && w('Nothing with “{{q}}”.', { q: words })}</div>
      {found ? <ul className={grid}>{found.map(card)}</ul> : <div className="space-y-9">{GOALS.map((g) => { const its = list.filter((t) => t.goal === g.id); return its.length > 0 && (
        <section key={g.id} aria-labelledby={`goal-${g.id}`}><h2 id={`goal-${g.id}`} className="mb-3.5 text-[16px] font-semibold">{w(g.title)}</h2><ul className={grid}>{its.map(card)}</ul></section>) })}</div>}
      {!found && account.length > 0 && <section aria-labelledby="tools-account" className="md:hidden mt-9 border-t border-[var(--border)] pt-4"><h2 id="tools-account" className="mb-1 text-[16px] font-semibold">{w('Your account')}</h2><ul>
        {account.map((s) => <li key={s.id}><a href={`${import.meta.env.BASE_URL ?? '/'}workspace/${s.id}`} onClick={(e) => { if (plain(e)) { e.preventDefault(); openWorkspace(s.id) } }} className={`flex items-center gap-3 min-h-[46px] text-[15px] text-[var(--text)] no-underline rounded-[8px] ${ring}`}><s.icon aria-hidden size={18} strokeWidth={1.7} className="text-[var(--text-dim)]" />{tx(s.label)}</a></li>)}
        <li><button type="button" onClick={() => actions.contact('bug')} className={`flex items-center gap-3 min-h-[46px] w-full text-left text-[15px] rounded-[8px] ${ring}`}><Bug aria-hidden size={18} strokeWidth={1.7} className="text-[var(--text-dim)]" />{tx('Report a problem')}</button></li></ul></section>}
      {ask && <Dialog title={w('In which project?')} onClose={() => setAsk(null)}><PickProject projects={projects} onPick={(p) => into(ask, p)} /></Dialog>}
    </div>
  )
}
