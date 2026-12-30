// What is pressed in a photo is said to be built, or not, from there. The photo
// only proposes the piece and the day: who says it is the person who looks, and
// the photo goes with it as its proof.

import { useEffect, useRef, useState } from 'react'
import { localDate } from '../../../../lib/site/local-date'
import { untellRows, usePlaces } from '../../../../lib/evidence/rows'
import type { Piece } from '../../../../lib/evidence/solid'
import { loadPerson, savePerson } from '../../../../lib/workspace/projects/gate'
import { streamOf, type Project } from '../../../../lib/workspace/projects/model'
import { builtIn, wholeOf } from '../../../../lib/workspace/round-built/check'
import { sayBuilt, type BuiltOne, type BuiltState } from '../../../../lib/workspace/round-built/said'
import { wsLocale } from '../../i18n'
import { Field, inputClass, Quiet } from '../../ui'
import { useQ } from '../../what/strings'
import { dayText } from '../round/review/say'
import { useMay } from '../../together/may'
import { useS } from './strings'

const STATES: readonly BuiltState[] = ['done', 'part', 'none']
export default function SayHere({ project, piece, photo }: { project: Project; piece: Piece; photo: { id: string; /** yyyy-mm-dd. */ day: string } }) {
  const { t } = useS(), q = useQ(), { change: may } = useMay(project.id), lang = wsLocale(), places = usePlaces(project.id), d = project.deliveries.find((x) => x.id === piece.d), key = `${piece.d}|${piece.g}`
  const [now, setNow] = useState<{ of: string; one: BuiltOne | null } | null>(null), [undo, setUndo] = useState<{ of: string; id: string } | null>(null), [failed, setFailed] = useState(false), busy = useRef(false), who_ = useRef<HTMLInputElement>(null), [asks, setAsks] = useState(false)
  useEffect(() => {
    if (!d || !piece.g || places === 'loading') return
    let live = true
    void Promise.all([builtIn(project, d), wholeOf(d, piece.g)]).then(([b, ids]) => { if (live) setNow({ of: key, one: b && b !== 'blocked' ? ids.map((g) => b.of.get(g)).find(Boolean) ?? null : null }) }, () => undefined)
    return () => { live = false }
  }, [project, d, key, piece.g, places])
  if (!d || !piece.g || photo.day > localDate()) return null
  const word = { done: t('Built'), part: t('Half done'), none: t('Not built') }, one = now?.of === key ? now.one : null, who = one?.since.by.trim() || q('somebody'), v = one && { who, day: dayText(one.since.day, lang) }
  const say = async (state: BuiltState): Promise<void> => {
    if (busy.current) return
    // Who says it is half of what is said.
    if (!loadPerson()) { setAsks(true); requestAnimationFrame(() => who_.current?.focus()); return }
    setAsks(false); busy.current = true; setFailed(false)
    const id = await wholeOf(d, piece.g).then((ids) => sayBuilt(project.id, loadPerson(), { state, ids, d: d.id, s: streamOf(d), day: photo.day, proof: [photo.id] })).catch(() => null)
    busy.current = false; setFailed(id === null); if (id) setUndo({ of: key, id })
  }
  const back = async (): Promise<void> => { if (undo && await untellRows(project.id, undo.id)) setUndo(null); else setFailed(true) }
  return (
    <div data-testid="say-here" className="mt-3 pt-2.5 border-t border-[var(--border)]">
      <p role="status" className="text-[14px]">{v ? one!.state === 'done' ? q('Already built on {{day}}, says {{who}}', v) : one!.state === 'part' ? q('Half built on {{day}}, says {{who}}', v) : q('Not built on {{day}}, says {{who}}', v) : q('Nobody has said if it is built.')}</p>
      {may && <div role="group" aria-label={t('On {{day}} it was:', { day: dayText(photo.day, lang) })} className="mt-1.5 flex flex-wrap items-center gap-2"><span aria-hidden className="text-[14px] text-[var(--text-dim)]">{t('On {{day}} it was:', { day: dayText(photo.day, lang) })}</span>
        {STATES.map((s) => <Quiet key={s} className="!h-[44px] sm:!h-[34px]" onClick={() => void say(s)}>{word[s]}</Quiet>)}
        {undo?.of === key && <button type="button" onClick={() => void back()} className="min-h-[44px] sm:min-h-[34px] px-1 text-[14px] text-[var(--accent-text)] hover:underline rounded-[5px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{t('Undo')}</button>}
      </div>}
      {asks && <Field label={t('Write your name first: what is built is always said by somebody.')} className="mt-2 max-w-[260px]"><input ref={who_} data-testid="say-who" maxLength={120} autoComplete="name" defaultValue="" onChange={(e) => { if (e.target.value.trim()) savePerson(e.target.value.trim()) }} className={inputClass} /></Field>}
      {one && one.since.day > photo.day && <p className="mt-1 text-[13px] text-[var(--text-dim)]">{t('What was said of a later day still counts.')}</p>}
      {failed && <p role="alert" className="mt-1 text-[14px] text-[var(--danger)]">{t('It could not be saved, and nothing changed. Try again.')}</p>}
    </div>
  )
}
