// Of the issues, what the page of a version says by itself: that a newer one
// decides them, and which were opened again without asking. The rest is asked
// once, in the review.

import { useState } from 'react'
import { bare, numOf } from '../../../../lib/workspace/share/number'
import { Quiet } from '../../ui'
import type { IssueProposal, Round } from '../../../../lib/workspace/round/types'
import { byItself, undo } from './decisions'
import { sortProposals } from './view'
import { form, useR, type Rt } from './strings'

/** How one stands, in one line. */
export function standText(r: Rt, p: IssueProposal): string {
  if (p.suggest === 'resolve') return p.of === 1 ? r('It no longer fails') : r('None of the {{n}} fails any more', { n: p.of })
  const parts = [
    p.left > 0 && (p.suggest === 'reopen' ? form(r('{{n}} of {{of}} fails again/{{n}} of {{of}} fail again', { n: p.left, of: p.of }), p.left, '') : form(r('{{n}} of {{of}} still fails/{{n}} of {{of}} still fail', { n: p.left, of: p.of }), p.left, '')),
    p.gone > 0 && form(r('{{n}} of {{of}} was deleted/{{n}} of {{of}} were deleted', { n: p.gone, of: p.of }), p.gone, ''),
    p.unknown > 0 && form(r('{{n}} of {{of}} could not be compared', { n: p.unknown, of: p.of }), p.unknown, ''),
  ].filter(Boolean)
  return parts.join(' · ')
}
/** What stays written in the issue. */
export const commentText = (r: Rt, p: IssueProposal, label: string, stand = standText(r, p)): string =>
  (p.suggest === 'reopen' ? `${r('Opened again in {{label}}', { label })}: ${stand}.` : p.suggest === 'resolve' ? `${r('Fixed in {{label}}', { label })}: ${stand}.` : `${r('Taken as fixed in {{label}}', { label })}: ${stand}.`)

export default function IssuesBlock({ round, label, newer }: { round: Round; label: string; /** The version that came after: its round decides, not this one. */ newer?: { label: string; open: () => void } }) {
  const r = useR(), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false), { done } = sortProposals(round.proposals)
  if (newer) return round.proposals.every((p) => p.done) ? null : (
    <section data-testid="round-issues" className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2">
      <p className="text-[14px]">{r('There is a newer version. The issues are decided in {{label}}.', { label: newer.label })}</p>
      <Quiet className="!h-[44px] sm:!h-[34px]" onClick={newer.open}>{r('Open {{label}}', { label: newer.label })}</Quiet>
    </section>
  )
  const auto = done.filter((p) => p.suggest === 'reopen' && p.done!.what === 'reopened' && byItself(p, label))
  if (!auto.length) return null
  const back = async (p: IssueProposal): Promise<void> => { setBusy(true); setFailed(false); const ok = await undo(round, label, p); setBusy(false); setFailed(!ok) }
  return (
    <section data-testid="round-issues" className="mb-5">
      {auto.map((p) => <div key={p.guid} className="flex flex-wrap items-baseline gap-x-4 text-[13.5px]"><p className="[overflow-wrap:anywhere]">{bare(r('Issue #{{n}} was opened again: {{title}}. The problem is back in {{label}}.', { n: numOf(p), title: p.title, label }))}</p><button type="button" disabled={busy} onClick={() => void back(p)} className="min-h-[44px] min-w-[44px] sm:min-h-[28px] sm:min-w-0 rounded-[5px] text-[13px] text-[var(--accent-text)] hover:underline disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{r('Undo')}</button></div>)}
      {failed && <p role="alert" className="mt-1 text-[13px] text-[var(--danger)]">{r('It could not be saved. Nothing changed.')}</p>}
    </section>
  )
}
