// One decision of the review, outside of it: the same sentence, the same proof,
// the same three places and the same log. A decision is the same wherever it is
// taken (docs/MEETING_AND_CLIENT.md, A).

import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { people } from '../../../../../lib/workspace/issues/model'
import { useIssues } from '../../../../../lib/workspace/issues/store'
import { loadPerson } from '../../../../../lib/workspace/projects/gate'
import type { Project } from '../../../../../lib/workspace/projects/model'
import type { ReviewAction, ReviewItem } from '../../../../../lib/workspace/decide/types'
import { page } from '../../../page'
import { Quiet, Skeleton } from '../../../ui'
import { useR } from '../strings'
import type { ReviewViewerHandle } from '../viewer/ReviewViewer'
import { chainText } from '../words'
import * as act from './act'
import { LookOnly, useMay } from '../../../together/may'
import Actions, { type Answer } from './Actions'
import { byText, doneText, untilText } from './decided'
import { useFiles } from './files'
import { isLater } from './list'
import { draftOf, keepDraft } from './place'
import Proof from './Proof'
import { behindIt, becauseText, forWhoGetsIt, sentenceOf, whyNow, wordsOf } from './say'
import Moment, { pictureOf } from './Moment'
import { momentOf, sceneOf, signsOf } from './scene-of'
import { useReview, type Review } from './useReview'

const ReviewViewer = page(() => import('../viewer/ReviewViewer'), true)
/** Bigger than this, the 3D waits to be asked for. */
const SELF_3D = 80 * 1024 * 1024

export default function One({ project, deliveryId, id, none, onDone }: { project: Project; deliveryId: string; id: string; /** What is said when it is not there any more. */ none: string; /** What was decided, in words; '' when it was undone. */ onDone: (said: string) => void }) {
  const state = useReview(project, deliveryId)
  if (state.is === 'loading') return <Skeleton rows={4} />
  const item = state.is === 'ready' ? state.review.items.find((x) => x.id === id) : undefined
  return state.is === 'ready' && item ? <Shown key={id} project={project} review={state.review} item={item} onDone={onDone} /> : <p className="text-[20px] text-[var(--text-dim)]">{none}</p>
}

function Shown({ project, review, item, onDone }: { project: Project; review: Review; item: ReviewItem; onDone: (said: string) => void }) {
  const { i18n } = useTranslation(), lang = i18n?.language || 'en', w = useMemo(() => wordsOf(lang), [lang]), r = useR(), { input } = review, d = input.delivery, live = useIssues() ?? input.issues
  const [busy, setBusy] = useState(false), [failed, setFailed] = useState(''), viewer = useRef<ReviewViewerHandle>(null), [ask3d, setAsk3d] = useState(false), [three, setThree] = useState(false)
  const scene = useMemo(() => sceneOf(item, input, false), [item, input]), ids = useMemo(() => [...new Set((scene?.parts ?? []).map((x) => x.d))].sort(), [scene]), files = useFiles(project, ids), signs = useMemo(() => signsOf(input), [input])
  const known = !!scene && scene.show.every((x) => files[x] !== undefined), here = known && scene.show.some((x) => files[x]), size = Math.max(0, ...(scene?.show ?? []).map((x) => files[x]?.size ?? 0)), seen = here && (ask3d || size <= SELF_3D)
  const shot = useMemo(() => (scene ? momentOf(item, input, scene, sentenceOf(item, input, lang), signs) : null), [item, input, scene, signs, lang]), pictured = !!shot && !three && !(scene?.stand && seen)
  const name = (of: string): string => { const x = project.deliveries.find((y) => y.id === of); return x ? [chainText(r, project, x), x.label].filter(Boolean).join(' ') : '' }
  const line = item.done?.decision ? input.decisions.find((x) => x.id === item.done!.decision) : undefined, said = item.done ? [doneText(item, input, w), untilText(line, w), line?.why && `“${line.why}”`].filter(Boolean).join(' · ') : '', tell = useRef(onDone); tell.current = onDone
  // Read from what was kept: decided in another tab, it is told the same.
  useEffect(() => { tell.current(said) }, [said])
  const { change: may } = useMay(project.id), suggest = item.actions.includes('assign') ? act.suggestFor(item, input, live) : null, names = useMemo(() => people(live.filter((x) => x.projectId === project.id && x.assignee), loadPerson()), [live, project.id])
  const save = async (a: ReviewAction, x: Answer): Promise<void> => {
    if (busy) return
    setBusy(true); setFailed('')
    const by = loadPerson(), picture = a !== 'assign' || !scene ? undefined : pictured ? pictureOf(shot!) : viewer.current?.picture()
    const done = await (a === 'accept' ? act.accept([item], input, by, x.why ?? '') : a === 'later' ? act.later([item], input, by, x.day)
      : act.assign([{ i: item, title: sentenceOf(item, input, lang), description: forWhoGetsIt(item, input, lang) }], input, by, { who: x.who ?? '', ...(x.day ? { due: x.day } : {}) })).catch(() => null)
    setBusy(false)
    if (!done) { setFailed(w.t('It could not be saved, and nothing changed. What you wrote is still here. If this browser is full, delete a project you do not need and try again.')); return }
    keepDraft(d.id, item.id, '')
    const given = 'lines' in done.back ? done.back.lines[0]?.issue : undefined
    if (picture && given) void picture.then((url) => { if (url) void act.addPicture(given.guid, url, item.els.map((e) => e.g)) })
  }
  const undo = async (): Promise<void> => {
    setBusy(true); setFailed('')
    const back = await act.backOf(item, input).catch(() => null), ok = !!back && await act.takeBack(back, input).catch(() => false)
    setBusy(false); if (!ok) setFailed(w.t('It could not be undone. It stays as it was.'))
  }
  const why = whyNow(item, input, lang), behind = behindIt(item, input, lang).why
  return (
    <div data-testid="one" className="lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-10 lg:items-start">
      <div className="min-w-0">
        {why && <p className="text-[17px] sm:text-[19px] leading-relaxed text-[var(--text-dim)]">{why}</p>}
        {behind && <p className="mt-2 text-[17px] leading-relaxed">{behind}</p>}
        <div className="mt-6 empty:hidden"><Proof i={item} input={input} w={w} /></div>
        <div className="mt-8">
          {item.done && <div data-testid="one-done" role="status" className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2"><p className="text-[18px] font-medium [overflow-wrap:anywhere]">{[said, byText(item, input)].filter(Boolean).join(' · ')}</p><Quiet className="!h-[44px]" disabled={busy} onClick={() => void undo()}>{w.t('Undo')}</Quiet></div>}
          <LookOnly project={project.id} />
          {may && (!item.done || isLater(item)) && <Actions projectId={project.id} ask={{ slots: ['assign', 'accept', 'later'], can: item.actions, propose: item.propose ?? 'assign', suggest: suggest && { who: suggest.who, because: becauseText(suggest, w, (stream) => chainText(r, project, { stream })) }, names, reasons: act.reasonsOf(input.decisions, act.sameThing(item, input), undefined).slice(0, 3) }}
            w={w} busy={busy} failed={failed} draft={draftOf(d.id, item.id)} onDraft={(t) => keepDraft(d.id, item.id, t)} onDo={(a, x) => void save(a, x)} />}
          {item.done && failed && <p role="alert" className="mt-2 text-[14px] text-[var(--danger)]">{failed}</p>}
        </div>
      </div>
      {scene && <div className={`mt-6 lg:mt-0 flex flex-col ${pictured ? '' : 'h-[38dvh] min-h-[220px] lg:h-[min(560px,calc(100dvh-330px))]'}`}>
        {pictured ? <Moment of={shot!} next={null} w={w} onNone={() => setThree(true)} on3d={() => { setThree(true); setAsk3d(true) }} />
          : seen ? <Suspense fallback={<div className="flex-1 rounded-[10px] bg-[var(--surface-2)]" aria-busy="true" />}><ReviewViewer ref={viewer} className="flex-1" scene={scene} next={null} files={files} name={name} signs={signs} /></Suspense>
          : known && <div className="flex-1 grid place-items-center rounded-[10px] border border-[var(--border)] p-6 text-center text-[15px] text-[var(--text-dim)]">{here ? <Quiet className="!h-[44px]" onClick={() => setAsk3d(true)}>{w.t('See it in the model')}</Quiet> : w.t('The file of {{name}} is not in this browser, so it cannot be seen. You can decide all the same.', { name: name(scene.show[0]) })}</div>}
      </div>}
    </div>
  )
}
