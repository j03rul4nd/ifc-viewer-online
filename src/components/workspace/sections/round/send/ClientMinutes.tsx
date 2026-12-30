// The minutes for the client: what it will look like, and how to take it. Names
// and money stay out until the person says otherwise. The ones that tell which
// solution was chosen are of the team, and they do say who chose it.

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { ChevronRight } from 'lucide-react'
import { Quiet, Skeleton, Toggle } from '../../../ui'
import { printHtml } from '../../../../delivery/download'
import { useBrandPaper } from '../../brand/useBrandPaper'
import type { Issue } from '../../../../../lib/workspace/issues/model'
import type { Delivery, Project, StoredIssue } from '../../../../../lib/workspace/projects/model'
import { getFindings } from '../../../../../lib/workspace/projects/store'
import type { Round } from '../../../../../lib/workspace/round/types'
import MoneySaid from './MoneySaid'
import { optionsSaid, optionTasks } from '../../../../../lib/workspace/round-send/options-said'
import { minutesData, minutesText, type ClashWords } from '../../../../../lib/workspace/round-send/minutes'
import type { ClashRun } from '../../../../../lib/workspace/round-clash/types'
import { contextFor, openReview, runOf } from '../../../../../lib/workspace/decide/open'
import { useDecisions } from '../../../../../lib/workspace/decide/log'
import { scopeRun } from '../../../../../lib/workspace/decide/scope'
import type { ReviewInput } from '../../../../../lib/workspace/decide/review'
import type { ReviewItem } from '../../../../../lib/workspace/decide/types'
import { acceptedIn, type AcceptedLine } from '../../../../../lib/workspace/round-send/accepted'
import { leftToDecide } from '../asks'
import { officialStreams } from '../../../../../lib/workspace/projects/lines'
import { openWorkspace } from '../../MyChecklist'
import { minutesHtml } from '../minutes'
import { noun, sentenceOf } from '../review/say'
import Failed from '../Failed'
import { useAll } from '../../all-work/data'
import { reportPath } from './period'
import { useS } from './strings'

const tap = '!h-[44px] sm:!h-[34px]'

export interface Paper { html: string; text: string }

export default function ClientMinutes({ project, d, round, issues, onPaper, onLeft, open, more }: { /** The only thing to do here: an old version. */ open: boolean; /** What else is taken with them. */ more?: ReactNode; /** How many decisions of the review are left, once it is known. */ onLeft: (n: number) => void; project: Project; d: Delivery; round: Round; /** Null when they cannot be read. */ issues: readonly Issue[] | null; /** Null until what was accepted and what is left is known: before, it would say more than there is to do. */ onPaper: (make: (() => Paper) | null) => void }) {
  const { s, tr, lang } = useS(), [all, setAll] = useState<ClashRun | null | 'loading'>('loading'), options = useMemo(() => optionsSaid(project, { as: d }), [project, d]), [people, setPeople] = useState(options.length > 0), [undecided, setUndecided] = useState(0), [money, setMoney] = useState(false), [told, setTold] = useState(false), [left, setLeft] = useState(false), [accepted, setAccepted] = useState<AcceptedLine[] | null>(null), [found, setFound] = useState<{ id: string; list: StoredIssue[] | null } | null>(null), log = useDecisions(project.id), [said, setSaid] = useState(''), [wrong, setWrong] = useState(false)
  const { entries, name } = useAll(), tasks = useMemo(() => (options.length ? optionTasks(project, entries, name) : []), [project, entries, options]) // eslint-disable-line react-hooks/exhaustive-deps
  const from = project.deliveries.find((x) => x.id === round.fromId) ?? null, priced = !!from && !!Object.keys(project.prices?.prices ?? {}).length
  // Only what was measured already: nothing is worked out for the minutes. Several models that arrive together are one search, kept with one of them.
  useEffect(() => { let live = true; setAll('loading'); void runOf(project, d.id).catch(() => null).then((r) => { if (live) setAll(r) }); return () => { live = false } }, [project, d.id])
  useEffect(() => { let live = true; void getFindings(d.id).catch(() => null).then((list) => { if (live) setFound({ id: d.id, list }) }); return () => { live = false } }, [d.id])
  // Of the clashes between all the models, the ones of this one.
  const { clashes, others } = useMemo(() => { if (all === 'loading' || !all) return { clashes: all, others: 0 }; const x = scopeRun(all, null, d.id); return { clashes: x.run, others: x.others + (x.twins ?? 0) } }, [all, d.id])
  // What somebody left as it is, and still is as it was then.
  useEffect(() => {
    let live = true
    if (log === 'loading' || clashes === 'loading') return
    if (!log.some((x) => x.what === 'accept')) { setAccepted([]); return }
    void contextFor(project, d, round, clashes, issues ?? []).then((ctx) => { if (live) setAccepted(acceptedIn({ round, run: clashes, log, ctx })) }).catch(() => { if (live) setAccepted([]) })
    return () => { live = false }
  }, [log, project, d, round, clashes, issues])
  useEffect(() => {
    let live = true
    if (log !== 'loading' && clashes !== 'loading') void openReview(project.id, d.id).then((o) => { if (!live) return; const n = o.ok ? leftToDecide(o.input).left.filter((x) => !x.done).length : 0; setUndecided(n); onLeft(n) }).catch(() => { /* nothing is said of it */ if (live) onLeft(0) })
    return () => { live = false }
  }, [log, project.id, d.id, clashes, issues, onLeft])
  const look = useBrandPaper({ doc: 'minutes', project, version: d.label, names: people })
  const paper = useMemo((): Paper | null => {
    if (clashes === 'loading' || !accepted || found?.id !== d.id) return null
    const data = minutesData({ project, delivery: d, from, round, issues, clashes, others, withPeople: people, tasks, withCost: money && priced, withMoney: told, accepted, withReasons: left, found: found.list, undecided }),
      // The sentence of the review: without the names of the elements, that say nothing to a client.
      words: ClashWords = { cause: (c, run) => sentenceOf({ about: 'cause', cause: run.causes.indexOf(c) } as ReviewItem, { clashes: run } as ReviewInput, lang), cls: (c) => { const x = noun(lang, [c], 2); return x === noun(lang, [], 2) ? '' : x } }
    return { html: minutesHtml(data, tr, look.brand, lang, words), text: minutesText(data, tr, lang, words) }
  }, [project, d, from, round, issues, people, tasks, money, priced, told, left, accepted, found, clashes, others, undecided, tr, lang, look.brand])
  onPaper(paper && (() => paper))
  const copy = async (): Promise<void> => { if (!paper) return; try { await navigator.clipboard.writeText(paper.text); setWrong(false); setSaid(s('Copied')) } catch { setSaid(''); setWrong(true) } }
  const row = 'flex items-start gap-3 py-[11px] sm:py-2 cursor-pointer', on = (set: (v: boolean) => void) => (v: boolean): void => { set(v); setSaid('') }
  return (
    <details open={open} data-testid="send-minutes" className="group border-t border-[var(--border)]">
      <summary className="list-none cursor-pointer flex items-center gap-2 min-h-[52px] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><ChevronRight aria-hidden size={16} className="shrink-0 text-[var(--text-dim)] motion-safe:transition-transform group-open:rotate-90" /><h2 id="send-minutes" className="text-[16px] font-semibold">{options.length ? s('Minutes of what was decided') : s('Minutes for the client')}</h2></summary>
      <label className={row}><Toggle checked={people} onChange={on(setPeople)} label={s('Include people’s names')} /><span className="min-w-0"><span aria-hidden className="block text-[13.5px]">{s('Include people’s names')}</span>{options.length > 0 && people && <span className="block text-[12.5px] text-[var(--text-dim)]">{s('They say who chose and what each one thought. Take them out if it goes to the client.')}</span>}</span></label>
      {!!accepted?.length && <label className={row}><Toggle checked={left} onChange={on(setLeft)} label={s('Include why it was accepted')} /><span aria-hidden className="text-[13.5px]">{s('Include why it was accepted')}</span></label>}
      {priced && <label className={row}><Toggle checked={money} onChange={on(setMoney)} label={s('Include the estimate of the cost')} /><span className="min-w-0"><span aria-hidden className="block text-[13.5px]">{s('Include the estimate of the cost')}</span><span className="block text-[12.5px] text-[var(--text-dim)]">{s('It is made with your prices. The client will see the amounts, not the price of each unit.')}</span></span></label>}
      {!(money && priced) && <MoneySaid of={options} on={told} onChange={on(setTold)} />}
      {look.line}
      <div className="mt-2 mb-3 flex flex-wrap items-center gap-2">
        <Quiet className={tap} disabled={!paper} onClick={() => paper && printHtml(paper.html)}>{s('Print or save as PDF')}</Quiet>
        <Quiet className={tap} disabled={!paper} onClick={() => void copy()}>{s('Copy text')}</Quiet>
        {more}
        {officialStreams(project).length > 1 && <Quiet className={tap} onClick={() => openWorkspace(reportPath(project.id, null, true))}>{s('Report of the whole project, as it is now')}</Quiet>}
        <span role="status" className="text-[13px] text-[var(--text-dim)]">{said}</span>
      </div>
      {wrong && <Failed className="mb-3 text-[13px]">{s('It could not be copied. Select the text and copy it.')}</Failed>}
      {/* A new frame for each change: a frame that loads again adds a step to the browser's way back. */}
      {/* theme-allow-color: a printed report is always on white paper */}
      {!paper ? <Skeleton rows={6} /> : <iframe key={paper.html} title={s('Minutes for the client')} sandbox="" srcDoc={paper.html} className="block w-full h-[560px] rounded-[10px] border border-[var(--border)] bg-white" />}
    </details>
  )
}
