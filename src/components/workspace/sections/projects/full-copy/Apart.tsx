// Two copies decided about one discipline, each on its own. The last one stands,
// and that is said here with both, whole: who, when, why and what was compared.
// If the good one was the other, one button makes it stand.

import { useEffect, useState, type ReactNode } from 'react'
import { Quiet } from '../../../ui'
import { useLacks, PersonField, usePerson } from '../../issues/shared'
import { shortMoment } from '../../../dates'
import type { Apart as One, Taken } from '../../../../../lib/workspace/projects/decided'
import { loadLog } from '../../../../../lib/workspace/projects/gate'
import { latestIn, type Project } from '../../../../../lib/workspace/projects/model'
import { useProjects } from '../../../../../lib/workspace/projects/store'
import { heldText, refused } from '../../round/options/Deciding'
import { fileHere, standAgain, type Stood } from '../../round/options/stand'
import { useO, type Ot } from '../../round/options/strings'
import Then from '../../round/options/Then'
import { thenText } from '../../round/options/words'
import { useR, type Rt } from '../../round/strings'
import { chainText } from '../../round/words'
import { useC, type Ct } from './strings'

/** What was decided, by the names of that day. */
function whatText(o: Ot, r: Rt, p: Project, x: Taken): string[] {
  const kept = x.end.there?.current?.label
  return [x.option ? (x.label ? o('{{option}} was chosen: it is {{label}}', { option: thenText(r, p, x.end, x.option), label: x.label }) : o('{{option}} was chosen', { option: thenText(r, p, x.end, x.option) })) : kept ? o('{{current}} stays as the current one', { current: kept }) : '', ...x.aside.map((s) => o('{{option}} was put away', { option: thenText(r, p, x.end, s) }))].filter(Boolean)
}
function noText(c: Ct, o: Ot, r: Rt, x: Extract<Stood, { ok: false }>): string {
  if ('plan' in x) return x.plan === 'newer' ? c('That option has a newer version now. Choose it in the page of the options.') : x.plan === 'later' ? c('Another version came after it, and what it said would not be true any more.') : c('It stands already.')
  return 'held' in x ? `${o('It was not done.')} ${heldText(o, r, x.held)}` : `${refused(o, x.no)}${x.half ? ` ${c('The other one was taken back, and the options are being studied again: decide in their page.')}` : ''}`
}

export default function Apart({ of: x }: { of: One }) {
  const c = useC(), o = useO(), r = useR(), p = useProjects().find((y) => y.id === x.projectId), [me, setMe] = usePerson(), [ask] = useState(!me.trim()), { lacks, press } = useLacks(true, !me.trim()), [busy, setBusy] = useState(false), [did, setDid] = useState<Stood | null>(null), [bare, setBare] = useState(false)
  // As it was said when it came in: what is done here afterwards does not change what is read.
  const [was] = useState(p), current = was && latestIn(was, x.stream), stands = x.stands, made = did?.ok ? p && latestIn(p, x.stream) : stands?.as ? was?.deliveries.find((d) => d.id === stands.as) : undefined, noFile = bare && made ? c('The file of {{label}} is not in this browser: its result is here, and its 3D is not.', { label: made.label }) : ''
  useEffect(() => { let on = true; if (made) void fileHere(made).then((ok) => { if (on) setBare(!ok) }); return () => { on = false } }, [made])
  if (!was) return null
  const trade = chainText(r, was, { stream: x.stream }), out = x.other.as && loadLog().find((e) => (e.type === 'published' || e.type === 'withdrawn') && e.projectId === was.id && e.deliveryId === x.other.as)?.type === 'published'
  const told = (t: Taken): string => [...whatText(o, r, was, t), t.why && `«${t.why}»`].filter(Boolean).join('. ')
  const go = async (): Promise<void> => { setBusy(true); setDid(null); setDid(await standAgain(was.id, x.stream, x.other, me.trim(), told(x.other)).catch((): Stood => ({ ok: false, no: 'failed', half: false }))); setBusy(false) }
  const block = (t: Taken, head: string, id: string, does?: ReactNode) => (
    <section data-testid={id} className="mt-3 rounded-[8px] bg-[var(--surface-2)] px-4 py-3 text-[14px] leading-[1.5] [overflow-wrap:anywhere]">
      <h4 className="text-[13px] text-[var(--text-dim)]">{head}</h4>
      {whatText(o, r, was, t).map((y) => <p key={y} className="font-medium">{y}</p>)}
      <p className="text-[var(--text-dim)]">{[t.by.trim(), shortMoment(t.at)].filter(Boolean).join(' · ')}</p>
      <p>{t.why ? `«${t.why}»` : o('Nobody wrote why.')}</p>
      <Then end={t.end} project={was} />
      {does}
    </section>
  )
  return (
    <section data-testid="copy-apart" className="mb-6">
      <h3 className="text-[15px] font-medium">{trade ? c('Two decisions about {{discipline}}', { discipline: trade }) : c('Two decisions about the same thing')}</h3>
      <p className="mt-1 text-[13.5px] text-[var(--text-dim)]">{c('Each copy decided on its own. The last one stands, and the other stays in the history.')}</p>
      {did?.ok ? <p role="status" className="mt-3 text-[14px]">{did.label ? c('The other one stands now, signed by {{name}}: it is {{label}}.', { name: me.trim(), label: did.label }) : c('The other one stands now, signed by {{name}}.', { name: me.trim() })}{noFile && ` ${noFile}`}</p> : <>
        {stands ? block(stands, c('It stands'), 'apart-stands') : <p className="mt-3 text-[14px]">{c('The last thing that was done, on {{date}}, was to take the choice back: the options are being studied again.', { date: shortMoment(x.last.at) })}</p>}
        {(bare || out || (current && made?.id !== current.id)) && <ul className="mt-2 text-[13.5px] space-y-1">
          {current && made?.id !== current.id && <li>{o('The current version is {{label}}.', { label: current.label })}</li>}
          {noFile && <li>{noFile}</li>}
          {out && <li>{c('{{label}} was the published one. Nothing is published now.', { label: x.other.label ?? '' })}</li>}
        </ul>}
        {/* Inside it: «this one» has to be the one it is written in. */}
        {block(x.other, c('It was replaced'), 'apart-other', <>
          {ask && <div className="mt-3"><PersonField me={me} setMe={setMe} lacks={lacks[0]} /></div>}
          <div className="mt-3 flex flex-wrap items-center gap-3"><Quiet className="!h-[44px] sm:!h-[34px]" disabled={busy} onClick={() => press(() => void go())}>{c('Make this one stand')}</Quiet><span role="status" className="text-[13px] text-[var(--text-dim)]">{busy ? c('Doing it…') : !ask ? c('It will be signed by {{name}}.', { name: me.trim() }) : ''}</span></div>
          {did && !did.ok && <p role="alert" className="mt-2 text-[14px] text-[var(--danger)]">{noText(c, o, r, did)}</p>}
        </>)}
      </>}
    </section>
  )
}
