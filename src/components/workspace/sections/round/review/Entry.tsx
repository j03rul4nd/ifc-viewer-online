// The way into the review from the page of the round, and what was accepted:
// counted, listed and taken back here too, for who never opens the review.

import { useEffect, useMemo, useState } from 'react'
import { ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Primary, Quiet } from '../../../ui'
import { undoDecision } from '../../../../../lib/workspace/decide/log'
import { loadPerson } from '../../../../../lib/workspace/projects/gate'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { openWorkspace } from '../../MyChecklist'
import { sendPath } from '../send/SendBar'
import { useClashRun } from '../clash/session'
import { acceptedIn } from './accepted'
import { tallyOf } from './list'
import { reviewPath } from './place'
import { wordsOf } from './say'
import { useReview } from './useReview'

const PAGE = 30
export default function Entry({ project, deliveryId, old, onLeft }: { project: Project; deliveryId: string; /** There is a newer version: this one is not the main thing any more. */ old: boolean; onLeft: (n: number) => void }) {
  const { i18n } = useTranslation(), { job } = useClashRun(project, deliveryId), looking = !!job && job.state !== 'failed', lang = i18n?.language || 'en', w = useMemo(() => wordsOf(lang), [lang]), state = useReview(project, deliveryId)
  const review = state.is === 'ready' ? state.review : null, tally = tallyOf(review?.items ?? [], review?.input.delivery.label ?? ''), left = tally.of - tally.done
  const list = useMemo(() => (review ? acceptedIn(review.input, lang) : []), [review, lang]), many = list.reduce((n, x) => n + x.problems + x.clashes, 0)
  const [busy, setBusy] = useState(''), [failed, setFailed] = useState(false), [shown, setShown] = useState(PAGE)
  useEffect(() => { if (state.is !== 'loading') onLeft(left) }, [state.is, left, onLeft])
  if (!review) return null
  const back = async (id: string): Promise<void> => {
    setBusy(id); setFailed(false)
    const ok = await undoDecision(id, loadPerson()).catch(() => null)
    setBusy(''); setFailed(!ok)
  }
  const Button = left && !old ? Primary : Quiet
  const said = left ? w.n('{{n}} decision is left/{{n}} decisions are left', left) : tally.of ? w.t('The round is reviewed') : review.checked.sure ? w.t('There is nothing to decide') : w.t('Nothing to decide in what was checked')
  return (
    <div data-testid="round-review" className="mb-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button className="!h-[44px] sm:!h-[36px]" onClick={() => openWorkspace(reviewPath(project.id, deliveryId))}>{w.t('Review')}</Button>
        <p className="text-[13px] text-[var(--text-dim)]">{said}{looking && ` · ${w.t('Looking for clashes…')}`}</p>
        {left > 0 && !old && <Quiet className="!h-[44px] sm:!h-[36px] sm:ml-auto" onClick={() => openWorkspace(sendPath(project.id, deliveryId))}>{w.t('Prepare to send')}</Quiet>}
      </div>
      {list.length > 0 && (
        <details className="group mt-1" data-testid="round-accepted">
          <summary className="list-none cursor-pointer inline-flex items-center gap-1.5 min-h-[44px] sm:min-h-[32px] text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]"><ChevronRight aria-hidden size={14} className="shrink-0 motion-safe:transition-transform group-open:rotate-90" />{w.n('{{n}} accepted, and still there/{{n}} accepted, and still there', many)}</summary>
          <p className="mb-1 max-w-[60ch] text-[12.5px] leading-relaxed text-[var(--text-dim)]">{w.t('Accepted things still count as problems. They are only not asked about again.')}</p>
          <ul className="border-t border-[var(--border)]">
            {list.slice(0, shown).map((x) => (
              <li key={x.line.id} className="flex items-start gap-3 py-2.5 border-b border-[var(--border)]">
                <span className="min-w-0 flex-1 text-[13.5px] leading-[1.45] [overflow-wrap:anywhere]">{x.text}<span className="block text-[12.5px] text-[var(--text-dim)]">{[x.line.by, x.line.label, x.line.why && `“${x.line.why}”`].filter(Boolean).join(' · ')}</span></span>
                <button type="button" disabled={!!busy} aria-label={`${w.t('Undo')}: ${x.text}`} onClick={() => void back(x.line.id)} className="shrink-0 min-h-[44px] min-w-[44px] sm:min-h-[32px] px-2 text-[13px] text-[var(--accent-text)] hover:underline rounded-[6px] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{w.t('Undo')}</button>
              </li>
            ))}
          </ul>
          {list.length > shown && <button type="button" onClick={() => setShown((n) => n + PAGE * 5)} className="min-h-[44px] sm:min-h-[32px] text-[13px] text-[var(--accent-text)] hover:underline rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{w.t('Show more ({{n}})', { n: list.length - shown })}</button>}
        </details>
      )}
      {failed && <p role="alert" className="mt-1 text-[13px] text-[var(--danger)]">{w.t('It could not be undone. It stays as it was.')}</p>}
    </div>
  )
}
