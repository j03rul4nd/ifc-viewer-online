// What this version changed, and what of what was decided still holds. Two
// lines; the names of each thing are one click below.

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { tagOf } from '../../../../lib/workspace/share/number'
import { ChevronRight } from 'lucide-react'
import { undoDecision } from '../../../../lib/workspace/decide/log'
import type { ReviewInput } from '../../../../lib/workspace/decide/review'
import { sinceOf, type OldIssue } from '../../../../lib/workspace/decide/since'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { loadClashRun } from '../../../../lib/workspace/round-clash/store'
import type { ClashRun } from '../../../../lib/workspace/round-clash/types'
import { openWorkspace } from '../MyChecklist'
import { acceptedIn } from './review/accepted'
import { officialOf } from '../../../../lib/workspace/projects/lines'
import { streamOf } from '../../../../lib/workspace/projects/model'
import { chainText } from './words'
import { fmtInt } from '../../ui'
import { many, useR } from './strings'
import { elementText } from './viewer/clash-strings'

const PAGE = 30
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'
const link = `shrink-0 min-h-[44px] min-w-[44px] sm:min-h-[32px] px-2 text-[13px] text-[var(--accent-text)] hover:underline rounded-[6px] disabled:opacity-50 ${ring}`

function Fold({ says, testId, children }: { says: ReactNode; testId: string; children: ReactNode }) {
  return (
    <details className="group" data-testid={testId}>
      <summary className={`list-none cursor-pointer flex items-start gap-1.5 py-[11px] sm:py-1.5 text-[13.5px] leading-[1.5] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] ${ring}`}><ChevronRight aria-hidden size={14} className="mt-[3px] shrink-0 motion-safe:transition-transform group-open:rotate-90" /><span className="min-w-0 [overflow-wrap:anywhere]">{says}</span></summary>
      <div className="pl-5 pb-3">{children}</div>
    </details>
  )
}
function Rows<T>({ list, row }: { list: readonly T[]; row: (x: T) => ReactNode }) {
  const r = useR(), [shown, setShown] = useState(PAGE)
  return <><ul className="border-t border-[var(--border)]">{list.slice(0, shown).map(row)}</ul>{list.length > shown && <button type="button" onClick={() => setShown((n) => n + PAGE * 5)} className={link}>{r('Show more ({{n}})', { n: fmtInt(list.length - shown) })}</button>}</>
}
const li = 'flex items-start gap-3 py-2.5 border-b border-[var(--border)]', small = 'block text-[12.5px] text-[var(--text-dim)]', body = 'min-w-0 flex-1 text-[13.5px] leading-[1.45] [overflow-wrap:anywhere]'

export default function Since({ input, lang }: { input: ReviewInput; lang: string }) {
  const r = useR(), from = input.trend?.fromId ?? null, [before, setBefore] = useState<ClashRun | null>(null), [busy, setBusy] = useState(''), [failed, setFailed] = useState(false)
  useEffect(() => { let live = true; setBefore(null); if (from) void loadClashRun(from).catch(() => null).then((x) => { if (live) setBefore(x) }); return () => { live = false } }, [from])
  const { clashes, issues } = useMemo(() => sinceOf(input, before), [input, before]), accepted = useMemo(() => acceptedIn(input, lang), [input, lang])
  const label = input.project.deliveries.find((x) => x.id === input.round.fromId)?.label ?? '', n = (said: string, k: number): string => many(said, k, lang)
  const back = async (id: string): Promise<void> => { setBusy(id); setFailed(false); const ok = await undoDecision(id, loadPerson()).catch(() => null); setBusy(''); setFailed(!ok) }

  // The others may have come first: what they solved is in their version, and not in this line.
  // Said against today's, that is always so. Against the search of that day, only when no other one has changed since: what those solved would be in the line.
  const already = useMemo(() => {
    const all = input.project.deliveries, own = officialOf(streamOf(input.delivery)), today = !!clashes?.today, sides = today ? input.clashes?.sides : before?.sides
    const mine = all.find((x) => x.id === before?.sides.find((s) => officialOf(s.stream) === own)?.deliveryId), others = (sides ?? []).filter((s) => officialOf(s.stream) !== own)
    if (!sides || (!today && (!mine || others.some((s) => !input.clashes?.sides.some((x) => x.deliveryId === s.deliveryId))))) return []
    return others.flatMap((s) => { const it = all.find((x) => x.id === s.deliveryId); return it && (today || it.at > mine!.at) && all.some((x) => streamOf(x) === s.stream && x.at < it.at) ? [[chainText(r, input.project, { stream: s.stream }), it.label].filter(Boolean).join(' ')] : [] })
  }, [before, clashes, input, r])
  const of = (is: OldIssue['is']): OldIssue[] => issues.filter((x) => x.is === is && !x.closed), claimed = issues.filter((x) => x.claimed && x.is === 'still'), shut = issues.filter((x) => x.closed)
  const moved = clashes && [clashes.new === 0 && clashes.unknown + clashes.lost === 0 && r('none is new'), clashes.new > 0 && n(r('{{n}} is new/{{n}} are new'), clashes.new), clashes.went.length > 0 && n(r('{{n}} is no longer there/{{n}} are no longer there'), clashes.went.length), clashes.same > 0 && n(r('{{n}} goes on/{{n}} go on'), clashes.same), clashes.unknown + clashes.lost > 0 && n(r('{{n}} could not be told/{{n}} could not be told'), clashes.unknown + clashes.lost)].filter(Boolean).join(' · ')
  const held = [accepted.length > 0 && n(r('{{n}} accepted decision still holds/{{n}} accepted decisions still hold'), accepted.length), of('still').length > 0 && n(r('{{n}} issue is still there/{{n}} issues are still there'), of('still').length), of('fixed').length > 0 && n(r('{{n}} issue looks fixed/{{n}} issues look fixed'), of('fixed').length), of('gone').length > 0 && n(r('{{n}} issue lost its elements/{{n}} issues lost their elements'), of('gone').length), of('unknown').length > 0 && n(r('{{n}} issue could not be told/{{n}} issues could not be told'), of('unknown').length)].filter(Boolean).join(' · ')
  const fate = (x: OldIssue): string => [x.issue.assignee, x.closed ? r('Closed, and it is still there') : x.claimed && x.is === 'still' ? r('Said to be done, and it is still there') : x.is === 'still' ? r('It is still there') : x.is === 'fixed' ? r('It looks fixed') : x.is === 'gone' ? r('Its elements are not in this version') : r('This version cannot tell'), x.left !== undefined && x.of !== undefined && x.is === 'still' && x.left < x.of && r('{{n}} of {{of}} left', { n: fmtInt(x.left), of: fmtInt(x.of) })].filter(Boolean).join(' · ')
  // What contradicts somebody goes first: it is the one that somebody has to be told.
  const order = [...shut, ...claimed, ...of('still').filter((x) => !x.claimed), ...of('fixed'), ...of('gone'), ...of('unknown')]
  if (!moved && !held && !shut.length) return null
  return (
    <div data-testid="round-since" className="mt-2">
      {moved && label && <Fold testId="since-clashes" says={<><span className="text-[var(--text)]">{r('Clashes since {{label}}', { label })}:</span> {moved}{already.length > 0 && <span className="block" data-testid="since-already">{r('Here, only what this file changed. {{list}} have changed too and are counted apart.', { list: already.join(', ') })}</span>}</>}>
        {clashes!.went.length > 0 ? <Rows list={clashes!.went} row={(x) => <li key={`${x.clash.a.g}|${x.clash.b.g}|${x.clash.a.n}`} className={li}><span className={body}>{elementText(x.clash.a)} × {elementText(x.clash.b)}<span className={small}>{[x.is === 'gone' ? r('One of the two is not in this version') : r('They no longer cross'), x.clash.a.s || x.clash.b.s].filter(Boolean).join(' · ')}</span></span></li>} />
          : <p className="text-[13px] text-[var(--text-dim)]">{r('None of the ones of {{label}} is gone.', { label })}</p>}
        {clashes!.untold.length > 0 && <><p className="mt-3 mb-1 text-[13px]">{n(r('{{n}} could not be told/{{n}} could not be told'), clashes!.untold.length)}</p><Rows list={clashes!.untold} row={(x) => <li key={`${x.a.g}|${x.b.g}|${x.a.n}`} className={li}><span className={body}>{elementText(x.a)} × {elementText(x.b)}{(x.a.s || x.b.s) && <span className={small}>{x.a.s || x.b.s}</span>}</span></li>} /></>}
      </Fold>}
      {(held || shut.length > 0) && <Fold testId="round-accepted" says={<><span className="text-[var(--text)]">{r('What was already decided')}:</span> {held}{claimed.length > 0 && <span className="block text-[var(--danger)]">{n(r('{{n}} was said to be done, and it is still there/{{n}} were said to be done, and they are still there'), claimed.length)}</span>}{shut.length > 0 && <span className="block text-[var(--danger)]" data-testid="since-closed">{n(r('{{n}} is closed, and it is still there/{{n}} are closed, and they are still there'), shut.length)}</span>}</>}>
        {order.length > 0 && <Rows list={order} row={(x) => <li key={x.issue.guid} className={li}><span className={body}>{tagOf(x.issue)}{x.issue.title}<span className={small}>{fate(x)}</span></span><button type="button" className={link} aria-label={`${r('Open')}: ${x.issue.title}`} onClick={() => openWorkspace(`issues/${x.issue.guid}`)}>{r('Open')}</button></li>} />}
        {accepted.length > 0 && <>
          <p className="mt-3 mb-1 max-w-[60ch] text-[12.5px] leading-relaxed text-[var(--text-dim)]">{r('Accepted things still count as problems. They are only not asked about again.')}</p>
          <Rows list={accepted} row={(x) => <li key={x.line.id} className={li}><span className={body}>{x.text}<span className={small}>{[r('Accepted'), x.line.by, x.line.label, x.line.why && `“${x.line.why}”`].filter(Boolean).join(' · ')}</span></span><button type="button" disabled={!!busy} aria-label={`${r('Undo')}: ${x.text}`} onClick={() => void back(x.line.id)} className={link}>{r('Undo')}</button></li>} />
        </>}
      </Fold>}
      {failed && <p role="alert" className="mt-1 text-[13px] text-[var(--danger)]">{r('It could not be undone. It stays as it was.')}</p>}
    </div>
  )
}
