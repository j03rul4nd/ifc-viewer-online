// What the round suggests about the issues: the ones that look fixed, in one
// click; the ones that fail again; and the ones only a person can decide.
// Nothing waits for a picture.

import { useEffect, useRef, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { Primary, Quiet, fmtInt } from '../../ui'
import { getShots } from '../../../../lib/workspace/round/store'
import type { IssueProposal, Round } from '../../../../lib/workspace/round/types'
import { goToIssue } from '../issues/shared'
import { byItself, settle, undo } from './decisions'
import { lookAtIssue, sortProposals, type Look } from './view'
import { clashSaid, clashStand, clashWhy, onlyThisModel } from './clash/issue-words'
import { useC } from './clash/strings'
import Unsearched, { unsearchedText } from './clash/Unsearched'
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

const link = 'min-h-[44px] min-w-[44px] sm:min-h-[28px] sm:min-w-0 rounded-[5px] text-[13px] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'

function Shots({ p, urls, taking }: { p: IssueProposal; urls: Readonly<Record<string, string>>; taking: boolean }) {
  const r = useR(), have = (['before', 'after'] as const).flatMap((s) => { const url = p.shots?.[s] && urls[p.shots[s]!]; return url ? [{ s, url }] : [] })
  // Only what there is: one side may be missing, or both. The picture has the shape of the 3D it was taken in, so it is cropped.
  if (!have.length) return p.shots ? null : <p className="mt-1 text-[12px] text-[var(--text-dim)]">{taking ? r('Taking the picture…') : r('No picture')}</p>
  return (
    <div className="mt-2 grid grid-cols-2 gap-2">
      {have.map(({ s, url }) => {
        const name = s === 'before' ? r('Before') : r('After')
        return (
          <figure key={s} className="m-0 min-w-0">
            <img src={url} alt={`${name}: #${p.n} ${p.title}`} className="block w-full aspect-[16/10] object-cover rounded-[7px] border border-[var(--border)]" />
            <figcaption className="mt-1 text-[12px] text-[var(--text-dim)]">{name}</figcaption>
          </figure>
        )
      })}
    </div>
  )
}

export default function IssuesBlock({ round, label, newer, chosen, onLook, onClashes, pictures, onPictures, can3d, taking }: {
  /** The version that came after: its round decides, not this one. */
  newer?: { label: string; open: () => void }
  round: Round; label: string; chosen: string | null; onLook: (l: Look) => void; /** Look for clashes with this version. */ onClashes: () => void
  /** The pictures are on show, and being taken. */
  pictures: boolean; onPictures: (on: boolean) => void; can3d: boolean; taking: string | null
}) {
  const r = useR(), c = useC(), { fixed, back, ask, unsearched, done } = sortProposals(round.proposals)
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(false), [said, setSaid] = useState('')
  const [urls, setUrls] = useState<Record<string, string>>({})
  const top = useRef<HTMLHeadingElement>(null)
  const keys = round.proposals.flatMap((p) => [p.shots?.before, p.shots?.after]).filter(Boolean).join('\n')
  useEffect(() => { let live = true; if (pictures && keys) void getShots(keys.split('\n')).then((u) => { if (live) setUrls(u) }); return () => { live = false } }, [keys, pictures])
  if (!round.proposals.length) return null
  if (newer) return round.proposals.every((p) => p.done) ? null : (
    <section data-testid="round-issues" className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
      <p className="flex-1 basis-[260px] text-[14px]">{r('There is a newer version. The issues are decided in {{label}}.', { label: newer.label })}</p>
      <Quiet className="!h-[44px] sm:!h-[34px]" onClick={newer.open}>{r('Open the round of {{label}}', { label: newer.label })}</Quiet>
    </section>
  )

  const act = async (run: () => Promise<boolean>, then: string): Promise<void> => {
    setBusy(true); setFailed(false)
    const ok = await run()
    setBusy(false); setFailed(!ok); setSaid(ok ? then : '')
    // The button that was pressed is gone: the focus stays in the block.
    if (ok && !document.activeElement?.closest('[data-testid="round-issues"]')) top.current?.focus()
  }
  const write = (list: IssueProposal[], what: 'resolved' | 'reopened' | 'kept'): void => void act(
    () => settle(round, label, list, what, (p) => commentText(r, p, label, p.clash && clashSaid(c, p))),
    what === 'kept' ? r('Left as it was.') : what === 'reopened' ? r('Opened again.') : list.length === 1 ? r('1 issue taken as fixed.') : r('{{n}} issues taken as fixed.', { n: list.length }),
  )
  const auto = done.filter((p) => p.suggest === 'reopen' && p.done!.what === 'reopened' && byItself(p, label)), rest = done.filter((p) => !auto.includes(p))

  const row = (p: IssueProposal, actions: React.ReactNode) => {
    const look = lookAtIssue(p), ok = p.now.length + p.before.length > 0
    return (
      <li key={p.guid} className="py-2.5" data-issue={p.n}>
        <div className={`-mx-2 px-2 py-1 rounded-[7px] ${chosen === look.key ? 'bg-[var(--surface-2)]' : ''}`}>
          <p className="text-[14px] [overflow-wrap:anywhere]">
            <button type="button" onClick={() => goToIssue(p.n)} aria-label={r('Open issue #{{n}}', { n: p.n })} className={`${link} tabular-nums text-[var(--text-dim)]`}>#{p.n}</button>{' '}
            {ok ? <button type="button" onClick={() => onLook(look)} className={`${link} !text-[14px] text-left font-medium`}>{p.title}</button> : <span className="font-medium">{p.title}</span>}
          </p>
          <p className="text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{[p.clash ? clashStand(c, p) : standText(r, p), p.assignee].filter(Boolean).join(' · ')}</p>
          {p.clash && clashWhy(c, p) && <p className="text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{clashWhy(c, p)}</p>}
          {pictures && !p.done && ok && <Shots p={p} urls={urls} taking={taking !== null && !p.shots} />}
          {pictures && !p.done && p.shots && p.clash && <p className="mt-1 text-[12px] text-[var(--text-dim)]">{onlyThisModel(c)}</p>}
          <div className="flex flex-wrap gap-x-4">{actions}</div>
        </div>
      </li>
    )
  }
  const text = (label_: string, run: () => void, quiet = false) => <button type="button" disabled={busy} onClick={run} className={`${link} disabled:opacity-50 ${quiet ? 'text-[var(--text-dim)]' : 'text-[var(--accent-text)]'}`}>{label_}</button>
  const waiting = fixed.length + back.length + ask.length
  const head = fixed.length ? (fixed.length === 1 ? r('1 issue looks fixed') : r('{{n}} issues look fixed', { n: fmtInt(fixed.length) })) : back.length ? (back.length === 1 ? r('1 issue fails again') : r('{{n}} issues fail again', { n: fmtInt(back.length) })) : ask.length ? (ask.length === 1 ? r('1 issue needs you to look') : r('{{n}} issues need you to look', { n: fmtInt(ask.length) })) : unsearched.length ? unsearchedText(c, unsearched.length) : r('No issues left to decide')
  const sub = 'mt-2 pt-2 border-t border-[var(--border)] text-[13.5px] font-medium'
  return (
    <section aria-labelledby="round-issues" data-testid="round-issues" className="mb-6 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
      <h2 id="round-issues" ref={top} tabIndex={-1} className="text-[15px] font-semibold outline-none">{head}</h2>
      {(fixed.length > 0 || (waiting > 0 && can3d)) && <div className="mt-2 flex flex-wrap gap-2">
        {fixed.length > 0 && <Primary className="!h-[44px] sm:!h-[34px]" disabled={busy} onClick={() => write(fixed, 'resolved')}>{fixed.length === 1 ? r('Take it as fixed') : r('Take as fixed ({{n}})', { n: fixed.length })}</Primary>}
        {waiting > 0 && can3d && <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => onPictures(!pictures)}>{pictures ? r('Hide the pictures') : r('See before and after')}</Quiet>}
      </div>}
      <p role="status" className={`text-[13px] text-[var(--text-dim)] ${said || (pictures && taking) ? 'mt-1' : ''}`}>{said || (pictures && taking) || ''}</p>
      {failed && <p role="alert" className="mt-1 text-[13px] text-[var(--danger)]">{r('It could not be saved. Nothing changed.')}</p>}
      {fixed.length > 0 && <ul className="mt-1 divide-y divide-[var(--border)]">{fixed.map((p) => row(p, <>{fixed.length > 1 && text(r('Take it as fixed'), () => write([p], 'resolved'))}{text(r('Leave it open'), () => write([p], 'kept'), true)}</>))}</ul>}
      {auto.map((p) => <div key={p.guid} className="mt-2 pt-2 border-t border-[var(--border)] flex flex-wrap items-baseline gap-x-4 text-[13.5px]"><p className="flex-1 basis-[220px] [overflow-wrap:anywhere]">{r('Issue #{{n}} was opened again: {{title}}. The problem is back in {{label}}.', { n: p.n, title: p.title, label })}</p>{text(r('Undo'), () => void act(() => undo(round, label, p), r('Left as it was.')))}</div>)}
      {back.length > 0 && <>{fixed.length > 0 && <p className={sub}>{back.length === 1 ? r('1 issue fails again') : r('{{n}} issues fail again', { n: fmtInt(back.length) })}</p>}<ul className="divide-y divide-[var(--border)]">{back.map((p) => row(p, <>{text(r('Open it again'), () => write([p], 'reopened'))}{text(r('Leave it as it is'), () => write([p], 'kept'), true)}</>))}</ul></>}
      {ask.length > 0 && <>{fixed.length + back.length > 0 && <p className={sub}>{ask.length === 1 ? r('1 issue needs you to look') : r('{{n}} issues need you to look', { n: fmtInt(ask.length) })}</p>}<ul className="divide-y divide-[var(--border)]">{ask.map((p) => row(p, <>{text(r('Take it as fixed'), () => write([p], 'resolved'))}{text(r('Leave it open'), () => write([p], 'kept'), true)}</>))}</ul></>}
      {unsearched.length > 0 && <Unsearched list={unsearched} title={waiting > 0} onSearch={onClashes} />}
      {rest.length > 0 && (
        <details className="group mt-1">
          <summary className="list-none cursor-pointer inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[32px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)]"><ChevronRight aria-hidden size={14} className="motion-safe:transition-transform group-open:rotate-90" />{r('Decided: {{n}}', { n: rest.length })}</summary>
          <ul className="divide-y divide-[var(--border)]">{rest.map((p) => row(p, <><span className="inline-flex items-center min-h-[44px] sm:min-h-[28px] text-[13px] text-[var(--text-dim)]">{p.done!.what === 'resolved' ? r('Taken as fixed') : p.done!.what === 'reopened' ? r('Opened again') : r('Left as it was')}</span>{text(r('Undo'), () => void act(() => undo(round, label, p), ''))}</>))}</ul>
        </details>
      )}
    </section>
  )
}
