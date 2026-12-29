// Activity, first: how the project goes by discipline. What is open, what is
// finished (solved or closed) and how long that takes; what each version found and left is one press
// away, and a line only when there are versions enough for one. No people in it.

import { Suspense, useMemo } from 'react'
import type { Issue } from '../../../../../lib/workspace/issues/model'
import { useIssues } from '../../../../../lib/workspace/issues/store'
import { goingOf, LINE_FROM, ENOUGH, stillest, type Going, type Turn } from '../../../../../lib/workspace/round/going'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { isKept } from '../../../figures/kept'
import { page } from '../../../page'
import { fmtInt, Fold, Quiet } from '../../../ui'
import { wsLocale } from '../../../i18n'
import { openWorkspace } from '../../MyChecklist'
import { chainText } from '../words'
import { useR } from '../strings'
import { useH } from './strings'

const LeftOpen = page(() => import('../../../figures/LeftOpen'))
const dayOf = (iso: string): string => new Date(iso).toLocaleDateString(wsLocale(), { day: 'numeric', month: 'short' })

/** The open ones that each version left. The table under it says the same in numbers. */
function Left({ turns, project, stream, issues, name }: { turns: readonly Turn[]; project: Project; stream: string; issues: readonly Issue[]; name: string }) {
  const h = useH(), last = turns[turns.length - 1]
  return (
    <div className="mt-3" data-testid="going-line">
      <p className="text-[13px] text-[var(--text-dim)]">{h('Open when the next version came')} · <span className="text-[var(--text)] tabular-nums">{last.label}: {fmtInt(last.open)}</span></p>
      <div className="mt-2 min-h-[128px]"><Suspense fallback={null}><LeftOpen project={project} stream={stream} issues={issues} name={name} /></Suspense></div>
    </div>
  )
}

function Versions({ turns, ...of }: Parameters<typeof Left>[0]) {
  const h = useH(), num = 'py-1.5 pl-3 text-right tabular-nums'
  return <>
    {turns.length >= LINE_FROM && <Left turns={turns} {...of} />}
    <table className="mt-3 w-full max-w-[460px] text-[13px]">
      <thead><tr className="text-[12px] text-[var(--text-dim)]"><th scope="col" className="py-1 text-left font-normal">{h('While it was the last one')}</th><th scope="col" className="py-1 pl-3 text-right font-normal">{h('Opened')}</th><th scope="col" className="py-1 pl-3 text-right font-normal">{h('Finished')}</th><th scope="col" className="py-1 pl-3 text-right font-normal">{h('Left open')}</th></tr></thead>
      <tbody>{[...turns].reverse().map((t) => <tr key={t.id} className="border-t border-[var(--border)]"><th scope="row" className="py-1.5 text-left font-normal">{t.label} <span className="text-[var(--text-dim)]">{dayOf(t.at)}</span></th><td className={num}>{fmtInt(t.opened)}</td><td className={num}>{fmtInt(t.closed)}</td><td className={num}>{fmtInt(t.open)}</td></tr>)}</tbody>
    </table>
    {turns.length < LINE_FROM && <p className="mt-2 text-[12.5px] text-[var(--text-dim)]">{h('From the fourth version, a line shows whether it gets better.')}</p>}
  </>
}

export default function HowItGoes({ project }: { project: Project }) {
  const h = useH(), r = useR(), issues = useIssues(), all = useMemo(() => (issues ? goingOf(project, issues) : null), [issues, project]), still = useMemo(() => (issues ? stillest(project, issues, Date.now()) : null), [issues, project])
  if (!all) return null
  const nameOf = (g: Going): string => (g.of === 'between' ? h('Between disciplines') : g.of === 'none' ? h('Of no model') : g.of === 'aside' ? h('Of options that do not count') : chainText(r, project, { stream: g.of.stream || undefined }) || h('The model'))
  const long = (g: Going): string => {
    if (g.days === null) return g.closed ? h('To say how long they take, {{n}} finished ones are needed. There are {{m}}.', { n: ENOUGH, m: g.timed }) : ''
    const d = Math.ceil(g.days); return d <= 1 ? h('Half of them were finished in a day or less.') : h('Half of them were finished in {{n}} days or less.', { n: fmtInt(d) })
  }
  return (
    <section aria-labelledby="going" className="mb-8" data-testid="how-it-goes">
      <h2 id="going" className="text-[15px] font-semibold">{h('How it goes')}</h2>
      {!all.length ? <p className="mt-1 text-[13px] text-[var(--text-dim)]">{h('There are no issues yet. When there are, here you will see how many are open and how long they take to finish.')}</p> : <>
        <ul className="mt-2 divide-y divide-[var(--border)] border-y border-[var(--border)]">
          {all.map((g) => <li key={typeof g.of === 'string' ? g.of : `s:${g.of.stream}`} className="py-3">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <h3 className="min-w-0 flex-1 basis-[180px] text-[14px] font-medium [overflow-wrap:anywhere]">{nameOf(g)}</h3>
              <span className="text-[13px]"><b className="text-[16px] font-semibold tabular-nums">{fmtInt(g.open)}</b> {g.open === 1 ? h('is open now') : h('are open now')}</span>
              <span className="text-[13px] text-[var(--text-dim)]"><b className="text-[16px] font-semibold tabular-nums">{fmtInt(g.closed)}</b> {g.closed === 1 ? h('was finished') : h('were finished')}</span>
            </div>
            {long(g) && <p className="mt-0.5 text-[12.5px] text-[var(--text-dim)]">{long(g)}</p>}
            {g.turns.length > 0 && <div className="mt-1"><Fold label={h('Version by version')} open={typeof g.of !== 'string' && isKept(`left.${g.of.stream}`)}><Versions turns={g.turns} project={project} stream={typeof g.of === 'string' ? '' : g.of.stream} issues={issues!} name={nameOf(g)} /></Fold></div>}
          </li>)}
        </ul>
        {still && <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2" data-testid="going-still">
          <p className="min-w-0 flex-1 basis-[240px] text-[13.5px] [overflow-wrap:anywhere]">{h('Nobody has touched “{{title}}” for {{n}} days.', { title: still.issue.title, n: fmtInt(still.days) })}</p>
          <Quiet onClick={() => openWorkspace(`issues/${still.issue.guid}`)}>{h('Look at it')}</Quiet>
        </div>}
      </>}
    </section>
  )
}
