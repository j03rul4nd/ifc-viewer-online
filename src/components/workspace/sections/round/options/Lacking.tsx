// What the current version went on to change while the option was being drawn,
// and the option does not have. Each number opens its pieces; what nobody can
// tell is said. Nothing is joined: whoever drew the option brings it.

import { useEffect, useMemo, useState } from 'react'
import { Fold, Quiet, fmtInt } from '../../../ui'
import { wsLocale } from '../../../i18n'
import type { Project } from '../../../../../lib/workspace/projects/model'
import type { Lacked, Lacks } from '../../../../../lib/workspace/round/lacks'
import { personKey } from '../../../../../lib/workspace/round-send/person'
import { and } from '../../../../../lib/workspace/round-send/strings'
import { useAll } from '../../all-work/data'
import { make } from '../../all-work/make'
import { lacking } from '../choosing'
import { useR } from '../strings'
import { useRoundText } from '../useRoundText'
import { laneOf } from './lanes'
import { useO, type Ot } from './strings'
import type { LacksGot } from './told'
import { letterText } from './words'

const MOST = 40, KINDS = ['lacks', 'differs', 'gone', 'unknown'] as const

const unknownText = (o: Ot, l: Extract<Lacks, { known: false }>, names: { origin: string; current: string; option: string }): string => {
  const of = names[l.of ?? 'option']
  switch (l.why) {
    case 'no-origin': return o('The version it was made from may be one that is not here any more.')
    case 'not-told': return o('It does not look like any version more than like the others.')
    case 'no-model': return o('The model of {{label}} is not in this browser.', { label: of })
    case 'new-ids': return o('The identifiers of {{label}} were made again when it was exported.', { label: of })
    case 'other-model': return o('{{label}} does not look like the same building.', { label: of })
  }
}

/** A task for who draws it, with the pieces by their name. */
function AskToBring({ project, id: version, who, option, current, pieces, say }: { project: Project; /** The version of the option that lacks them. */ id: string; who: string; option: string; current: string; pieces: readonly Lacked[]; say: (p: Lacked) => string }) {
  const o = useO(), all = useAll(), [did, setDid] = useState<'made' | 'failed' | null>(null)
  const ask = async (): Promise<void> => {
    const id = all.people.find((x) => personKey(x.name) === personKey(who))?.id ?? who, rest = pieces.length - MOST
    const made = await make(all, { kind: 'task', title: o('Bring to {{option}} what changed in {{current}}', { option, current }), text: [...pieces.slice(0, MOST).map((x) => `- ${say(x)}`), ...(rest > 0 ? [`+${rest}`] : [])].join('\n'), who: [id], projectId: project.id, more: { links: [{ type: 'options', id: version, parent: project.id, label: o('See them side by side') }] } }).catch(() => null)
    setDid(made ? 'made' : 'failed')
  }
  return <div className="flex flex-wrap items-center gap-x-3 gap-y-2">{did === 'made' ? null : <Quiet className="!h-[44px] sm:!h-[32px]" onClick={() => void ask()}>{o('Give {{who}} this as a task', { who })}</Quiet>}<span role="status" className="text-[13px] text-[var(--text-dim)]">{did === 'made' ? o('{{who}} has it in Work.', { who }) : did === 'failed' ? o('It could not be saved. Nothing changed.') : ''}</span></div>
}

/** `onGot`: what is on the screen, for who has to keep it. */
export default function Lacking({ project, stream, onGot }: { project: Project; stream: string; onGot?: (g: LacksGot) => void }) {
  const o = useO(), r = useR(), text = useRoundText(), lane = laneOf(project, stream), option = letterText(r, lane), [got, setGot] = useState<LacksGot>('reading')
  const ids = project.deliveries.map((d) => d.id).join()
  useEffect(() => { const c = new AbortController(); setGot('reading'); void lacking(project.id, stream, c.signal).then((x) => { if (!c.signal.aborted) setGot(x) }, () => { if (!c.signal.aborted) setGot('failed') }); return () => c.abort() }, [project.id, stream, ids])
  useEffect(() => { onGot?.(got) }, [got]) // eslint-disable-line react-hooks/exhaustive-deps
  const lacks = got && typeof got === 'object' ? got.lacks : null, by = useMemo(() => (lacks?.known ? KINDS.map((k) => ({ k, n: lacks.counts[k], list: lacks.pieces.filter((x) => x.option === k) })).filter((x) => x.n > 0) : []), [lacks])
  // It has the elements of the current version: there is nothing that it could be missing, and nothing to say.
  if (got === null || (typeof got === 'object' && got.lacks.known && got.since?.length === 0)) return null
  const list = got && typeof got === 'object' && got.since ? and((got.since.length > 4 ? [`${got.since[0].label}–${got.since[got.since.length - 1].label}`] : got.since.map((d) => d.label)), wsLocale()) : ''
  const say = (x: Lacked): string => [x.el.n || text.className(x.el.c) || r('Element'), x.el.storey, x.did === 'added' ? o('new') : x.did === 'removed' ? (x.option === 'lacks' ? o('taken out, and it comes back') : o('taken out')) : o('changed')].filter(Boolean).join(' · ')
  const label = (k: Lacked['option'], n: number): string => { const v = { n: fmtInt(n), option }; return k === 'lacks' ? o('{{option}} does not have it: {{n}}', v) : k === 'differs' ? o('Changed in both, each in its way: {{n}}', v) : k === 'gone' ? o('It changed, and {{option}} took it out: {{n}}', v) : o('Nobody can tell: {{n}}', v) }
  const who = lane.line?.who?.trim(), missing = lacks?.known ? lacks.pieces.filter((x) => x.option !== 'unknown') : []
  return (
    <section data-testid="lacking" className="rounded-[8px] bg-[var(--surface-2)] px-4 py-3 space-y-2 text-[14px]">
      {got === 'reading' ? <p role="status" className="text-[var(--text-dim)]">{o('Looking at what changed since {{option}} was made…', { option })}</p>
        : got === 'failed' ? <p>{o('What {{option}} may be missing could not be read.', { option })}</p>
          : !lacks!.known ? <><p className="font-medium">{o('It cannot be known if {{option}} is missing something of the last versions', { option })}</p><p className="text-[13px]">{unknownText(o, lacks as Extract<Lacks, { known: false }>, { origin: got.origin?.label ?? '', current: got.current?.label ?? '', option })}</p></>
            : <>
              <p className="font-medium">{by.length || (lacks as Extract<Lacks, { known: true }>).moved ? o('{{option}} does not have all that changed in {{list}}', { option, list }) : o('{{option}} has all that changed in {{list}}', { option, list })}</p>
              {by.map(({ k, n, list: l }) => <Fold key={k} label={label(k, n)}><ul className="space-y-1 text-[13px]">{l.slice(0, MOST).map((x, i) => <li key={`${x.el.g}|${i}`} className="[overflow-wrap:anywhere]">{say(x)}</li>)}{n > Math.min(MOST, l.length) && <li className="text-[var(--text-dim)]">{o('and {{n}} more', { n: fmtInt(n - Math.min(MOST, l.length)) })}</li>}</ul></Fold>)}
              {lacks!.known && lacks!.has > 0 && by.length > 0 && <p className="text-[13px] text-[var(--text-dim)]">{o('Of what changed, it already has {{n}}.', { n: fmtInt(lacks!.has) })}</p>}
              {lacks!.known && lacks!.moved && <p className="text-[13px]">{o('The whole model was moved since then, and {{option}} was not.', { option })}</p>}
              {lacks!.known && lacks!.cut && <p className="text-[13px]">{o('There were too many changes to look at all of them: there may be more.')}</p>}
              {missing.length > 0 && <p className="text-[13px]">{who ? o('Here nothing is joined: {{who}} has to bring it in their own program.', { who }) : o('Here nothing is joined: whoever draws it has to bring it in their own program.')}</p>}
              {missing.length > 0 && who && lane.last && <AskToBring project={project} id={lane.last.id} who={who} option={option} current={got.current?.label ?? ''} pieces={missing} say={say} />}
            </>}
    </section>
  )
}
