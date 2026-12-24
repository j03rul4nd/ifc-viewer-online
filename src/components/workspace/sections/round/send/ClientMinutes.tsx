// The minutes for the client: what it will look like, and how to take it. Names
// and money stay out until the person says otherwise.

import { useEffect, useMemo, useState } from 'react'
import { Quiet, Skeleton, Toggle } from '../../../ui'
import { downloadText, printHtml } from '../../../../delivery/download'
import { loadCompanyBrand } from '../../../../../lib/brand/company-brand'
import type { Issue } from '../../../../../lib/workspace/issues/model'
import type { Delivery, Project, StoredIssue } from '../../../../../lib/workspace/projects/model'
import { getFindings } from '../../../../../lib/workspace/projects/store'
import type { Round } from '../../../../../lib/workspace/round/types'
import { roundCost } from '../../../../../lib/workspace/round/cost'
import { minutesData, minutesText } from '../../../../../lib/workspace/round-send/minutes'
import type { ClashCause, ClashRun } from '../../../../../lib/workspace/round-clash/types'
import { loadClashRun } from '../../../../../lib/workspace/round-clash/store'
import { contextFor } from '../../../../../lib/workspace/decide/open'
import { useDecisions } from '../../../../../lib/workspace/decide/log'
import { acceptedIn, type AcceptedLine } from '../../../../../lib/workspace/round-send/accepted'
import { minutesHtml } from '../minutes'
import { causeText, useClashT } from '../viewer/clash-strings'
import Failed from '../Failed'
import { useS } from './strings'

const tap = '!h-[44px] sm:!h-[34px]'

export interface Paper { html: string; text: string }

export default function ClientMinutes({ project, d, round, issues, name, onPaper }: { project: Project; d: Delivery; round: Round; /** Null when they cannot be read. */ issues: readonly Issue[] | null; /** Of the file, without its end. */ name: string; /** Null until what was accepted and what is left is known: before, it would say more than there is to do. */ onPaper: (make: (() => Paper) | null) => void }) {
  const { s, tr, lang } = useS(), ct = useClashT(), [clashes, setClashes] = useState<ClashRun | null | 'loading'>('loading'), [people, setPeople] = useState(false), [money, setMoney] = useState(false), [left, setLeft] = useState(false), [accepted, setAccepted] = useState<AcceptedLine[] | null>(null), [found, setFound] = useState<{ id: string; list: StoredIssue[] | null } | null>(null), log = useDecisions(project.id), [said, setSaid] = useState(''), [wrong, setWrong] = useState(false)
  const from = project.deliveries.find((x) => x.id === round.fromId) ?? null, priced = !!project.prices && roundCost(round, project.prices).cost?.total != null
  // Only what was measured already: nothing is worked out for the minutes.
  useEffect(() => { let live = true; setClashes('loading'); void loadClashRun(d.id).catch(() => null).then((r) => { if (live) setClashes(r) }); return () => { live = false } }, [d.id])
  useEffect(() => { let live = true; void getFindings(d.id).catch(() => null).then((list) => { if (live) setFound({ id: d.id, list }) }); return () => { live = false } }, [d.id])
  // What somebody left as it is, and still is as it was then.
  useEffect(() => {
    let live = true
    if (log === 'loading' || clashes === 'loading') return
    if (!log.some((x) => x.what === 'accept')) { setAccepted([]); return }
    void contextFor(project, d, round, clashes, issues ?? []).then((ctx) => { if (live) setAccepted(acceptedIn({ round, run: clashes, log, ctx })) }).catch(() => { if (live) setAccepted([]) })
    return () => { live = false }
  }, [log, project, d, round, clashes, issues])
  const paper = useMemo((): Paper | null => {
    if (clashes === 'loading' || !accepted || found?.id !== d.id) return null
    const data = minutesData({ project, delivery: d, from, round, issues, clashes, withPeople: people, withCost: money && priced, accepted, withReasons: left, found: found.list }), own = loadCompanyBrand(), cause = (c: ClashCause, run: ClashRun): string => causeText(c, run, ct).title
    return { html: minutesHtml(data, tr, { studio: own?.name ?? '', logo: own?.logo ?? null }, lang, cause), text: minutesText(data, tr, lang, cause) }
  }, [project, d, from, round, issues, people, money, priced, left, accepted, found, clashes, tr, ct, lang])
  onPaper(paper && (() => paper))
  const copy = async (): Promise<void> => { if (!paper) return; try { await navigator.clipboard.writeText(paper.text); setWrong(false); setSaid(s('Copied')) } catch { setSaid(''); setWrong(true) } }
  const row = 'flex items-start gap-3 py-[11px] sm:py-2 cursor-pointer', on = (set: (v: boolean) => void) => (v: boolean): void => { set(v); setSaid('') }
  return (
    <section aria-labelledby="send-minutes" data-testid="send-minutes">
      <h2 id="send-minutes" className="mb-1 text-[16px] font-semibold">{s('Minutes for the client')}</h2>
      <label className={row}><Toggle checked={people} onChange={on(setPeople)} label={s('Include people’s names')} /><span aria-hidden className="text-[13.5px]">{s('Include people’s names')}</span></label>
      {!!accepted?.length && <label className={row}><Toggle checked={left} onChange={on(setLeft)} label={s('Include why it was accepted')} /><span className="min-w-0"><span aria-hidden className="block text-[13.5px]">{s('Include why it was accepted')}</span><span className="block text-[12.5px] text-[var(--text-dim)]">{s('The reason, who accepted it and when. How many there are is always said, apart from what is to solve.')}</span></span></label>}
      {priced && <label className={row}><Toggle checked={money} onChange={on(setMoney)} label={s('Include the estimate of the cost')} /><span className="min-w-0"><span aria-hidden className="block text-[13.5px]">{s('Include the estimate of the cost')}</span><span className="block text-[12.5px] text-[var(--text-dim)]">{s('It is made with your prices. The client will see the amounts, not the price of each unit.')}</span></span></label>}
      <div className="mt-2 mb-3 flex flex-wrap items-center gap-2">
        <Quiet className={tap} disabled={!paper} onClick={() => paper && printHtml(paper.html)}>{s('Print or save as PDF')}</Quiet>
        <Quiet className={tap} disabled={!paper} onClick={() => paper && downloadText(paper.html, `${name}.html`, 'text/html')}>{s('Download')}</Quiet>
        <Quiet className={tap} disabled={!paper} onClick={() => void copy()}>{s('Copy text')}</Quiet>
        <span role="status" className="text-[13px] text-[var(--text-dim)]">{said}</span>
      </div>
      {wrong && <Failed className="mb-3 text-[13px]">{s('It could not be copied. Select the text and copy it.')}</Failed>}
      {/* A new frame for each change: a frame that loads again adds a step to the browser's way back. */}
      {/* theme-allow-color: a printed report is always on white paper */}
      {!paper ? <Skeleton rows={6} /> : <iframe key={paper.html} title={s('Minutes for the client')} sandbox="" srcDoc={paper.html} className="block w-full h-[560px] rounded-[10px] border border-[var(--border)] bg-white" />}
    </section>
  )
}
