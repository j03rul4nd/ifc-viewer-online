// "We keep the current one": it is a decision too, with who and why. And what an
// option tries and who draws it, in their words.

import { useRef, useState } from 'react'
import { Dialog, Field, Primary, Quiet, inputClass } from '../../../ui'
import { useTx } from '../../../i18n'
import { latestIn, type Project } from '../../../../../lib/workspace/projects/model'
import type { Then } from '../../../../../lib/workspace/round/choose'
import { openOptions } from '../../../../../lib/workspace/projects/lines'
import { draft, keepDraft } from '../../../../../lib/workspace/keep/draft'
import { PersonField, useLacks, usePerson } from '../../issues/shared'
import { describeOption, keepCurrent } from '../choosing'
import { useR } from '../strings'
import { Aside, big, useDecision } from './Deciding'
import { laneOf } from './lanes'
import { useO } from './strings'
import { letterText } from './words'

/** `streams`: the options that were on the screen, already ticked. */
export default function KeepDialog({ project, stream, streams, then, onClose }: { project: Project; stream: string; streams: readonly string[]; /** What is compared and thought now: it is kept with the decision. */ then: () => Then; onClose: () => void }) {
  const tx = useTx(), o = useO(), { by, why, press, done, fields } = useDecision(project.id, stream, true), [failed, setFailed] = useState(false), current = latestIn(project, stream)?.label ?? ''
  const all = openOptions(project, stream), [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set(streams)), [seen] = useState(current), ticked = all.filter((s) => picked.has(s)), once = useRef(false)
  const go = async (): Promise<void> => { if (once.current) return; once.current = true; if (await keepCurrent(project.id, ticked, { by, why, ...then() }, [o('{{current}} stays as the current one', { current }), why && `«${why}»`].filter(Boolean).join(': ')).catch(() => false)) { done(); onClose() } else { once.current = false; setFailed(true) } }
  return (
    <Dialog title={o('{{current}} stays as the current one', { current })} onClose={onClose} footer={<><Quiet className={big} onClick={() => { done(); onClose() }}>{tx('Cancel')}</Quiet><Primary className={big} disabled={!ticked.length} onClick={() => press(() => void go())}>{o('We keep the current one')}</Primary></>}>
      <div className="space-y-4">
        {failed && <p role="alert" className="text-[13px] text-[var(--danger)]">{o('It could not be saved. Nothing changed.')}</p>}
        {seen !== current && <p role="alert" className="text-[14px]">{o('Something arrived meanwhile. Read again what will happen.')}</p>}
        <p className="text-[14px]">{all.length ? o('No version is made and nothing changes in it.') : o('No option is waiting any more: somebody already decided.')}</p>
        <Aside project={project} streams={all} picked={picked} onPick={setPicked} />
        {fields}
      </div>
    </Dialog>
  )
}

export function DescribeDialog({ project, stream, onClose }: { project: Project; stream: string; onClose: () => void }) {
  const tx = useTx(), r = useR(), o = useO(), l = laneOf(project, stream), key = `option:${project.id}|${stream}`, [kept] = useState(() => draft<{ name: string; who: string }>(key)), [name, setName] = useState(kept?.name ?? l.line?.name ?? ''), [who, setWho] = useState(kept?.who ?? l.line?.who ?? ''), [failed, setFailed] = useState(false), [me, setMe] = usePerson(), [ask] = useState(!me.trim()), renames = name.trim() !== (l.line?.name ?? ''), { lacks, press } = useLacks(true, renames && !me.trim())
  const write = (n: string, w: string): void => { setName(n); setWho(w); keepDraft(key, n === (l.line?.name ?? '') && w === (l.line?.who ?? '') ? null : { name: n, who: w }) }, end = (): void => { keepDraft(key, null); onClose() }
  const go = async (): Promise<void> => { if (await describeOption(project.id, stream, { name, who, by: me.trim() }).catch(() => false)) end(); else setFailed(true) }
  return (
    <Dialog title={o('What {{option}} tries', { option: letterText(r, l) })} onClose={onClose} footer={<><Quiet className={big} onClick={end}>{tx('Cancel')}</Quiet><Primary className={big} onClick={() => press(() => void go())}>{tx('Save')}</Primary></>}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); press(() => void go()) }}>
        {failed && <p role="alert" className="text-[13px] text-[var(--danger)]">{o('It could not be saved. Nothing changed.')}</p>}
        <Field label={o('In a few words')}><input className={inputClass} value={name} maxLength={80} placeholder={o('The stairs on the north side')} onChange={(e) => write(e.target.value, who)} /></Field>
        <Field label={o('Who draws it')}><input className={inputClass} value={who} maxLength={120} onChange={(e) => write(name, e.target.value)} /></Field>
        {ask && renames && <PersonField me={me} setMe={setMe} lacks={lacks[0]} />}
        <button type="submit" hidden aria-hidden />
      </form>
    </Dialog>
  )
}
