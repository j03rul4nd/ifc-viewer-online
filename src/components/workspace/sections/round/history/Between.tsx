// What happened to the problems between two versions of a discipline, inside the
// comparison (components/compare/any/CompareOver). One right after the other: it
// is what its round says. With others in between it is worked out now, and it is
// not kept. Nothing is decided here.

import { useEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { Banner, Quiet, Skeleton } from '../../../ui'
import { useProjects } from '../../../../../lib/workspace/projects/store'
import { compareAny, wayBetween } from '../../../../../lib/workspace/round/free'
import type { Step } from '../../../../../lib/workspace/round/prepare'
import { isStale } from '../../../../../lib/workspace/round/stale'
import { useRound } from '../../../../../lib/workspace/round/store'
import type { RoundState } from '../../../../../lib/workspace/round/types'
import { openWorkspace } from '../../MyChecklist'
import { Numbers, Problems } from '../Lists'
import { useR } from '../strings'
import { firstState, roundPath, type Listed, type Look } from '../view'
import { stepText } from '../words'
import { useH } from './strings'

type Got = { is: 'working'; step?: Step; pct: number } | { is: 'done'; round: Listed } | { is: 'stopped' } | { is: 'failed'; file?: string }

export default function Between({ projectId, fromId, toId, chosen, onLook }: {
  projectId: string; /** In the order of the comparison, that somebody may have turned round. */ fromId: string; toId: string; chosen: string | null; onLook: (l: Look) => void
}) {
  const h = useH(), r = useR(), p = useProjects().find((x) => x.id === projectId), way = p && wayBetween(p, fromId, toId), from = way?.[0], to = way?.[way.length - 1], next = way?.length === 2
  const kept = useRound(next ? to!.id : null), [turn, setTurn] = useState(0), [free, setFree] = useState<Got>({ is: 'working', pct: 0 }), stop = useRef<AbortController | null>(null), [picked, setPicked] = useState<RoundState | null>(null)
  const a = from?.id, b = to?.id
  useEffect(() => {
    if (!a || !b || next) return
    const c = new AbortController(); stop.current = c; let live = true
    setFree({ is: 'working', pct: 0 })
    void compareAny(projectId, a, b, { signal: c.signal, onStep: (step, pct) => { if (live) setFree({ is: 'working', step, pct }) } })
      .then((round) => { if (live) setFree(round ? { is: 'done', round } : { is: 'stopped' }) }, (e: Error) => { if (live) setFree({ is: 'failed', ...(/\.ifc$/i.test(e.message) ? { file: e.message } : {}) }) })
    return () => { live = false; c.abort() }
  }, [projectId, a, b, next, turn])
  if (!p || !from || !to) return null
  const ok = next && kept && kept !== 'loading' && !isStale(p, kept) ? kept : null, got: Got | null = !next ? free : kept === 'loading' ? { is: 'working', pct: 0 } : ok ? { is: 'done', round: ok } : null
  // The older one is always "before" here, whatever way round the comparison is.
  const turned = from.id !== fromId, look = (l: Look): void => onLook(turned ? { ...l, now: l.before, before: l.now, side: l.side === 'after' ? 'before' : 'after' } : l)
  const again = <Quiet className="!h-[44px] sm:!h-[32px]" onClick={() => setTurn((n) => n + 1)}>{r('Try again')}</Quiet>, state = got?.is === 'done' ? picked ?? firstState(got.round) : 'new'
  return (
    <>
      <p className="pt-3 pb-3 text-[13px] text-[var(--text-dim)]">{h('From {{a}} to {{b}}', { a: from.label, b: to.label })}. {h('Only to look: nothing is decided here.')}{' '}<button type="button" onClick={() => openWorkspace(roundPath(p.id, to.id))} className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-0 text-[var(--accent-text)] hover:underline rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{h('Go to {{label}}', { label: to.label })}<ArrowRight aria-hidden size={13} /></button></p>
      {!got ? <p className="text-[13.5px]">{h('Nobody compared {{label}} with {{before}}.', { label: to.label, before: from.label })}</p>
        : got.is === 'working' ? (next ? <Skeleton rows={3} /> : <div role="status" className="text-[14px]"><p>{h('Comparing {{a}} with {{b}}…', { a: from.label, b: to.label })}</p>{got.step && <p className="mt-1 text-[13px] text-[var(--text-dim)] tabular-nums">{stepText(r, { id: 0, name: '', state: 'working', at: 0, pct: got.pct, step: got.step })}{got.pct > 0 && got.pct < 100 ? ` ${Math.round(got.pct)} %` : ''}</p>}<div className="mt-3"><Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => stop.current?.abort()}>{h('Stop')}</Quiet></div></div>)
          : got.is === 'stopped' ? <Banner tone="info" title={h('It was stopped.')} action={again} />
            : got.is === 'failed' ? <Banner tone="warn" title={r('The two models could not be compared')} action={again}>{got.file ? r('The file of {{label}} is not in this browser', { label: got.file }) : null}</Banner>
              : <><div className="mb-4"><Numbers round={got.round} value={state} onChange={setPicked} /></div><Problems key={state} round={got.round} project={p} d={to} state={state} chosen={chosen} onLook={look} /></>}
    </>
  )
}
