// What is worth doing now, from this person's own files, scenes and tasks
// (lib/workspace/context). Each line says why it is there and does it in one
// click; waved away twice, that kind of idea stops coming.

import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, X } from 'lucide-react'
import type { SectionProps } from './registry'
import { notifyNav, type Tone } from './ui'
import { ME, openWorkspace, today, useChecklists } from './sections/MyChecklist'
import { myItems } from '../../lib/workspace-workflows/checklists'
import { useTx, type Tx } from './i18n'
import { useJ, type Jt } from './sections/projects/strings'
import { dayText } from './dates'
import { useAccess } from './roles'
import { dismiss, loadDismissed, nextSteps, type NextStep } from '../../lib/workspace/context/next-steps'
import { loadPages } from '../../lib/client-pages/config'
import { localCdeStore } from '../../lib/workspace/cde/store'
import type { CdeState } from '../../lib/workspace/cde/model'
import { newFileScene } from '../../lib/workspace/cde/file-scenes'
import { mostUsed } from '../../lib/workspace/quick-access'
import { useScenes } from './studio/useScenes'
import { FILES_EVENT, useWork } from './work/useWork'
import { showsSamples } from './sample-data'
import { useIssueAlerts } from './sections/issues/useIssueAlerts'

/** Waiting work of the same kind shows once, saying how much more there is. */
export const withMore = (w: ReturnType<typeof words>, s: NextStep, j: Jt) => (s.more && ['review', 'late', 'today', 'fix'].includes(s.kind) ? { ...w, why: `${w.why} · ${j('And {{n}} more', { n: s.more })}` } : w)

export function words(tx: Tx, j: Jt, s: NextStep): { title: string; why: string; action: string } {
  const { name, other = '', count = 0 } = s
  switch (s.kind) {
    case 'review': return { title: name, why: tx('They are waiting for your approval.'), action: tx('Review') }
    case 'publish': return { title: name, why: tx('Everyone approved it. Only publishing is left.'), action: tx('Publish') }
    case 'late': return { title: name, why: s.due ? tx('Overdue: {{date}}', { date: dayText(s.due) }) : tx('It is yours and its date has passed.'), action: tx('Open') }
    case 'today': return { title: name, why: j('Due today'), action: tx('Open') }
    case 'fix': return { title: name, why: tx('A reviewer asked for changes.'), action: tx('See what') }
    case 'compare-scan': return { title: tx('Compare the scan with the model'), why: tx('{{scan}} and {{model}} are in the same project and no scene shows them together.', { scan: name, model: other }), action: tx('Compare') }
    case 'first-scene': return { title: tx('Make a scene of {{name}}', { name }), why: tx('It is in Files and nobody can see it in 3D yet.'), action: tx('Open in 3D') }
    case 'views': return { title: tx('Save the first views of {{name}}', { name }), why: tx('Without views it cannot be presented or put on a client page.'), action: tx('Open') }
    case 'client-page': return { title: tx('Show {{name}} to the client', { name }), why: tx('It has a certificate and the client has nowhere to see it.'), action: tx('Make a page') }
    case 'unassigned': return { title: tx('{{count}} tasks without an owner', { count }), why: name, action: tx('Assign') }
    case 'score-drop': return { title: tx('{{name}} dropped {{count}} points', { name, count }), why: j('The newest version has more problems than the one before.'), action: tx('See which') }
  }
}

/** A line the account adds: credits running out, a job that failed. */
export interface Attention { tone: Tone; title: string; detail: string; action: string; run: () => void }
/** One list for the whole page, and never longer than this. */
const MAX = 5

/** The steps of ../../lib/workspace/context for this person, what each one does, and how to wave it away. */
/** `own`: only what is the person's, never a sample, however new the account is. */
export function useNextSteps({ data, actions }: SectionProps, { limit, own = false }: { limit?: number; own?: boolean } = {}): { steps: NextStep[]; run: (s: NextStep) => void; drop: (s: NextStep) => void } {
  const { can } = useAccess()
  const shows = showsSamples(data), sample = shows && !own
  const work = useWork({ sample })
  const { scenes, save } = useScenes(sample)
  const [cde, setCde] = useState<CdeState | null>(null)
  const [gone, setGone] = useState(() => loadDismissed())
  useEffect(() => {
    let live = true
    const read = (): void => { void localCdeStore.load().then((s) => { if (live) setCde(s) }).catch(() => { /* no files here */ }) }
    read(); if (own) addEventListener(FILES_EVENT, read)
    return () => { live = false; removeEventListener(FILES_EVENT, read) }
  }, [own])
  const steps = useMemo(() => nextSteps({
    me: work.me, today: work.today, cde, scenes, work: work.items, pageProjects: loadPages().map((p) => p.projectId), dismissed: gone,
    projects: (shows && own ? [] : data.projects).map((p) => ({ id: p.id, name: p.name, scores: p.versions.map((v) => v.score), certified: data.certificates.some((c) => c.project === p.name && !c.revoked) })),
    visits: Object.fromEntries(mostUsed(20).filter((e) => e.kind === 'section').map((e) => [e.id, e.count])),
    can: { pages: data.account.plan === 'team' && can('version.publish'), scenes: can('version.upload') },
  }, limit), [work, cde, scenes, gone, data, can, limit, own, shows])

  const at = (section: Parameters<typeof actions.go>[0], rest: string) => { actions.go(section); history.replaceState(null, '', `/workspace/${section}/${rest}${location.search}`); notifyNav() }
  const run = (s: NextStep) => {
    // Several late: the list of them, not only the first.
    if (s.kind === 'late' && s.more) { const p = new URLSearchParams(location.search); p.set('q', 'is:late'); return openWorkspace(`work?${p}`) }
    if (s.workN) return at('work', String(s.workN))
    if (s.projectId) return s.kind === 'client-page' ? openWorkspace(`pages/new/${s.projectId}`) : actions.openProject(s.projectId)
    if (s.sceneId) return at('scenes', s.sceneId)
    if (s.fileIds && cde) { const scene = { ...newFileScene(s.kind === 'compare-scan' ? s.other!.replace(/\.[^.]+$/, '') : s.name.replace(/\.[^.]+$/, ''), s.fileIds, cde), map: false, terrain: false }; save(scene); at('scenes', scene.id) }
  }
  return { steps, run, drop: (s) => setGone(dismiss(s)) }
}

/** quiet: say nothing at all when nothing waits (the first-steps page has its own list). */
export default function NextSteps({ data, actions, account = [], quiet = false }: SectionProps & { account?: Attention[]; quiet?: boolean }) {
  const tx = useTx(), j = useJ()
  const { steps, run, drop } = useNextSteps({ data, actions })
  const { lists, seeded } = useChecklists()
  const alerts = useIssueAlerts()
  const late = (seeded && !showsSamples(data) ? [] : myItems(lists, ME, today())).filter((i) => i.overdue)
  const urgent = account.filter((a) => a.tone === 'danger' || a.tone === 'warn'), rest = account.filter((a) => !urgent.includes(a))
  // Urgent account lines, then what people wait for, then the rest.
  const lines: Array<{ id: string; title: string; why: string; action: string; run: () => void; drop?: () => void }> = [
    ...urgent.map((a, i) => ({ id: `u${i}`, title: a.title, why: a.detail, action: a.action, run: a.run })),
    ...late.map((i) => ({ id: `c${i.list}${i.id}`, title: i.text, why: tx('Overdue: {{date}}', { date: i.due ? dayText(i.due) : '' }), action: tx('Open'), run: () => openWorkspace('workflows/checklists') })),
    ...alerts.map((a) => ({ ...a, action: tx('Open'), run: () => openWorkspace(a.to) })),
    ...steps.map((x) => ({ id: x.id, ...withMore(words(tx, j, x), x, j), run: () => run(x), drop: () => drop(x) })),
    ...rest.map((a, i) => ({ id: `r${i}`, title: a.title, why: a.detail, action: a.action, run: a.run })),
  ].slice(0, MAX)
  if (quiet && lines.length === 0) return null
  return (
    <section aria-labelledby="next" className="mb-8" data-testid="next-steps" data-tour="next-steps">
      <h2 id="next" className="mb-1 text-[16px] font-semibold">{tx('What comes next')}</h2>
      {lines.length === 0 && <p className="py-2 text-[14px] text-[var(--text-dim)]">{tx('Nothing is waiting for you.')}</p>}
      <ol className="divide-y divide-[var(--border)]">
        {lines.map((l) => (
          <li key={l.id} className="group flex items-center gap-1">
            <button type="button" onClick={l.run} className="flex-1 min-w-0 flex items-center gap-4 py-3 text-left rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">
              <span className="flex-1 min-w-0"><span className="block text-[14px] font-medium [overflow-wrap:anywhere] group-hover:underline underline-offset-2">{l.title}</span><span className="block mt-0.5 text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{l.why}</span></span>
              <span className="shrink-0 inline-flex items-center gap-1.5 text-[14px] font-medium text-[var(--accent-text)] whitespace-nowrap">{l.action}<ArrowRight aria-hidden size={15} /></span>
            </button>
            {l.drop
              ? <button type="button" onClick={l.drop} aria-label={tx('Not now: {{name}}', { name: l.title })} title={tx('Not now')} className="shrink-0 w-[var(--tap,38px)] h-[var(--tap,38px)] sm:w-[30px] sm:h-[30px] grid place-items-center rounded-[7px] text-[var(--text-faint)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><X aria-hidden size={15} /></button>
              : <span aria-hidden className="shrink-0 w-[38px] sm:w-[30px]" />}
          </li>
        ))}
      </ol>
    </section>
  )
}
