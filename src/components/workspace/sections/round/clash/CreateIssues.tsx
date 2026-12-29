// One issue for a cause, or one for each of several: who gets it, and nothing else to fill in.

import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { Dialog, Field, Fold, Primary, Quiet, fmtInt, inputClass } from '../../../ui'
import type { Issue } from '../../../../../lib/workspace/issues/model'
import type { ClashCause, ClashRun } from '../../../../../lib/workspace/round-clash/types'
import { AssigneeField, Lacks, PersonField, useLacks, usePerson } from '../../issues/shared'
import { useJ } from '../../projects/strings'
import { useTeamTx } from '../../team/i18n'
import { useTogether } from '../../../../../lib/workspace/live/together'
import { everybody } from '../../all-work/names'
import { useR } from '../strings'
import { addPicture, createClashIssues, type Created, type ToCreate } from './create'
import { useC } from './strings'
import { page } from '../../../page'

const UsualLine = page(() => import('../../all-work/UsualLine'))

export default function CreateIssues({ run, causes, texts, sides, issues, onScreen, plain, real, shoot, onClose, onDone }: {
  run: ClashRun; causes: readonly ClashCause[]; texts: ReadonlyMap<string, { title: string; why: string }>; /** Which versions were compared. */ sides: string; issues: readonly Issue[]
  /** The crossing the person is looking at: the one that goes in the picture. */
  onScreen: number | null; shoot: (clash: number) => Promise<string | undefined>
  /** Which ones are not a clash. */ plain?: (x: ClashCause) => boolean; real?: number
  onClose: () => void; onDone: (made: Created) => void
}) {
  const c = useC(), r = useR(), tt = useTeamTx(), single = causes.length === 1 ? causes[0] : null
  const [title, setTitle] = useState(single ? texts.get(single.id)!.title : ''), [assignee, setAssignee] = useState('')
  const j = useJ(), [me, setMe] = usePerson(), [asked] = useState(!me), [busy, setBusy] = useState(''), [failed, setFailed] = useState(false)
  const [picture, setPicture] = useState<string | null | undefined>(undefined), live = useRef(true), saved = useRef<Created | null>(null)
  const { people: company } = useTogether(), known = useMemo(() => everybody(issues, me), [issues, me, company])
  // Once they are saved, to close is not to cancel: only the pictures that are missing are left out.
  const close = (): void => { if (saved.current) onDone(saved.current); else onClose() }
  useEffect(() => { live.current = true; return () => { live.current = false } }, [])
  // The picture of a single one is taken while the person writes the name.
  const taken = useRef<Promise<string | undefined> | null>(null), of = (x: ClashCause): number => (x === single ? onScreen ?? x.show : x.show)
  useEffect(() => {
    if (!single || taken.current) return
    taken.current = shoot(of(single)).catch(() => undefined)
    void taken.current.then((url) => { if (live.current) setPicture(url ?? null) })
    // Once: what is on the screen does not change under a dialog.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const create = async (): Promise<void> => {
    setFailed(false); setBusy(r('Saving…'))
    const list = causes.map((x): ToCreate => { const t = texts.get(x.id)!; return { cause: x, ...(plain?.(x) ? { plain: true as const } : {}), title: single ? title : t.title, description: [t.why, sides].filter(Boolean).join('\n') } })
    const made = await createClashIssues(run, list, assignee, me, real)
    saved.current = made && { made: made.made, had: made.had }
    for (const [k, x] of causes.entries()) {
      const issue = made?.of[k]; if (!issue || !live.current) continue
      setBusy(single ? r('Taking the picture…') : r('Pictures: {{n}} of {{of}}', { n: k + 1, of: causes.length }))
      const url = await (single ? taken.current : shoot(x.show).catch(() => undefined))
      if (url) await addPicture(run, issue, { url, clash: of(x) })
    }
    if (!live.current) return
    setBusy('')
    if (made) onDone(made); else setFailed(true)
  }
  const tall = '!h-[44px] sm:!h-[34px]', need = useLacks(true, !me.trim(), !!single && !title.trim()), can = !busy
  return (
    <Dialog title={single ? c('Create issue') : c('Create {{n}} issues', { n: fmtInt(causes.length) })} onClose={close}
      footer={<><Quiet className={tall} onClick={close}>{saved.current ? r('Close') : tt('Cancel')}</Quiet><Primary className={tall} disabled={!can} onClick={() => need.press(() => void create())}>{busy || (single ? c('Create issue') : c('Create {{n}} issues', { n: fmtInt(causes.length) }))}</Primary></>}>
      <div className="flex flex-col gap-4 [&_input]:h-[44px] sm:[&_input]:h-[34px]" data-testid="clash-issue"
        onKeyDown={(e) => { if (e.key === 'Enter' && !e.defaultPrevented && !e.nativeEvent.isComposing && e.target instanceof HTMLInputElement && can) { e.preventDefault(); need.press(() => void create()) } }}>
        {failed && <p role="alert" className="text-[13px] text-[var(--danger)]">{r('It could not be saved. Nothing changed.')}</p>}
        <AssigneeField value={assignee} people={known} onChange={setAssignee} tt={tt} />
        <Suspense fallback={null}><UsualLine className="-mt-2" like={{ projectId: run.projectId }} who={assignee} me={me} onWho={setAssignee} /></Suspense>
        {asked && <PersonField me={me} setMe={setMe} lacks={need.lacks[0]} />}
        {single && <Field label={tt('Title')} hint={need.lacks[1] && <Lacks>{j('Say in a few words what is wrong.')}</Lacks>}><input className={inputClass} aria-invalid={need.lacks[1] || undefined} value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} /></Field>}
        {/* Its place is there from the beginning: the buttons do not move under the hand. */}
        {single && picture !== null && <div className="grid place-items-center [&>img]:min-h-0 w-full aspect-[16/10] sm:aspect-[2/1] overflow-hidden rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)]">{picture ? <img src={picture} alt={title} className="w-full h-full object-contain" /> : <p role="status" className="text-[12.5px] text-[var(--text-dim)]">{r('Taking the picture…')}</p>}</div>}
        {single && picture === null && <p className="text-[12.5px] text-[var(--text-dim)]">{r('No picture')}</p>}
        {!single && <Fold label={r('See which')} open={causes.length <= 6}><ul className="text-[13px] text-[var(--text-dim)] [overflow-wrap:anywhere] divide-y divide-[var(--border)] border-y border-[var(--border)]">{causes.map((x) => <li key={x.id} className="py-1.5">{texts.get(x.id)!.title}</li>)}</ul></Fold>}
      </div>
    </Dialog>
  )
}
