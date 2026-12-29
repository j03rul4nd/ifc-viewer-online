// The way into the review from the page of a version, and what of before still
// holds in it, for who never opens the review.

import { useEffect, useMemo, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Fold, Primary, Quiet } from '../../../ui'
import { useTx } from '../../../i18n'
import { sinceOf } from '../../../../../lib/workspace/decide/since'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { openWorkspace } from '../../MyChecklist'
import { sendPath } from '../send/SendBar'
import { useClashRun } from '../clash/session'
import Since from '../Since'
import { tallyOf } from './list'
import { reviewPath } from './place'
import { wordsOf } from './say'
import { useReview } from './useReview'

export default function Entry({ project, deliveryId, old, onLeft, more }: { project: Project; deliveryId: string; /** There is a newer version: this one is not the main thing any more. */ old: boolean; onLeft: (n: number) => void; /** The page already says two things of it: this and what still holds go under one “More”. */ more?: ReactNode }) {
  const tx = useTx(), { i18n } = useTranslation(), { job, placed } = useClashRun(project, deliveryId), looking = !!job && job.state !== 'failed', lang = i18n?.language || 'en', w = useMemo(() => wordsOf(lang), [lang]), state = useReview(project, deliveryId)
  const review = state.is === 'ready' ? state.review : null, /** Reading the files is the first half. */ far = job?.state !== 'working' ? 0 : job.step === 'read' ? Math.round(job.pct / 2) : job.step === 'cross' ? 50 + Math.round(job.pct / 2) : 0, tally = tallyOf(review?.items ?? [], review?.input.delivery.label ?? ''), left = tally.of - tally.done
  useEffect(() => { if (state.is !== 'loading') onLeft(left) }, [state.is, left, onLeft])
  if (!review) return state.is === 'loading' ? null : <>{more}</>
  const since = <Since input={review.input} lang={lang} />, wrong = !!more && sinceOf(review.input, null).issues.some((x) => x.closed || (x.claimed && x.is === 'still'))
  const onSite = review.items.filter((i) => i.about === 'built' && !i.done).reduce((n, i) => n + i.size, 0)
  const Button = left && !old ? Primary : Quiet
  const said = left ? w.n('{{n}} decision is left/{{n}} decisions are left', left) : tally.of ? w.t('The round is reviewed') : review.checked.sure ? w.t('There is nothing to decide') : w.t('Nothing to decide in what was checked')
  return (
    <div data-testid="round-review" className="mb-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button className="!h-[44px] sm:!h-[34px]" onClick={() => openWorkspace(reviewPath(project.id, deliveryId))}>{w.t('Review')}</Button>
        <p className="text-[13px] text-[var(--text-dim)]">{said}{tally.later > 0 && ` · ${w.n('{{n}} for later/{{n}} for later', tally.later)}`}{looking && ` · ${w.t('Looking for clashes…')}${far > 0 ? ` ${far} %` : ''}`}</p>
        {left > 0 && !old && <Quiet className="!h-[44px] sm:!h-[34px] sm:ml-auto" onClick={() => openWorkspace(sendPath(project.id, deliveryId))}>{w.t('Prepare to send')}</Quiet>}
      </div>
      {onSite > 0 && !old && <p data-testid="round-built" className="mt-2 text-[15px] font-medium">{w.n('{{n}} piece already on site changes in this version./{{n}} pieces already on site change in this version.', onSite)}</p>}
      {review.input.built?.whole && !old && <p data-testid="round-whole" className="mt-2 text-[15px] font-medium">{w.n('The whole model moved {{d}} m, and {{n}} piece already on site did not go with it./The whole model moved {{d}} m, and {{n}} pieces already on site did not go with it.', review.input.built.whole.n, { d: review.input.built.whole.by.toLocaleString(lang, { maximumFractionDigits: 2 }) })}</p>}
      {review.input.elsewhere && placed && !looking && <p className="mt-2 text-[13px] text-[var(--text-dim)]">{w.t('One of the models has been put in another place since the clashes were looked for.')}</p>}
      {more ? <div className="mt-2"><Fold label={tx('More')} open={wrong} testid="round-more">{since}{more}</Fold></div> : since}
    </div>
  )
}
