// The third door: somebody else has it. One of the company sees it in Today; to
// somebody outside goes the link of the project, in a message that is copied and
// sent as each one likes. Nothing is sent from here.

import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { usePaidLive, usePaidQuery } from '../../../hooks/usePaidQuery'
import type { Version } from '../../../lib/compare/any/version'
import { projectLinkUrl } from '../../../lib/cloud/inbox'
import { paidApi, type ApiTeam } from '../../../lib/cloud/paid-client'
import { usePlaces } from '../../../lib/evidence/rows'
import { answerTo, askFor, asksIn, withdraw } from '../../../lib/workspace/ask/ask'
import { loadPerson } from '../../../lib/workspace/projects/gate'
import { isOption, officialStreams } from '../../../lib/workspace/projects/lines'
import { streamOf, type Project } from '../../../lib/workspace/projects/model'
import { useProjects } from '../../../lib/workspace/projects/store'
import { againNow, startSharing, useSharing } from '../../../lib/workspace/share/live'
import { chainName } from '../../workspace/sections/projects/chain-name'
import { useJ } from '../../workspace/sections/projects/strings'
import { useI } from '../../workspace/sections/inbox/strings'
import { createLink, useInbox } from '../../workspace/sections/inbox/useInbox'
import { useA } from './strings'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)]'
const field = `w-full h-[44px] sm:h-[36px] px-2.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface)] text-[14px] text-[var(--text)] ${ring}`
const button = `inline-flex items-center justify-center min-h-[44px] sm:min-h-[36px] px-3.5 rounded-[8px] border border-[var(--border)] text-[13.5px] hover:bg-[var(--surface-2)] disabled:opacity-50 ${ring}`
const NONE: ApiTeam = { members: [], seats: { paid: 0, used: 0 } }

export default function AskDoor({ base, projectId }: { base: Version; projectId?: string }) {
  const a = useA(), live = usePaidLive(), [open, setOpen] = useState(false), head = useRef<HTMLButtonElement>(null)
  // In a low window what opens would be below, out of sight.
  useEffect(() => { if (open) head.current?.scrollIntoView({ block: 'start' }) }, [open])
  if (!live) return <section data-testid="compare-ask"><h3 className="text-[14px] font-medium">{a('Ask somebody for it')}</h3><p className="mt-0.5 text-[13px] text-[var(--text-dim)]">{a('To ask somebody you need an account with your team.')}</p></section>
  return (
    <section data-testid="compare-ask">
      <button ref={head} type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)} className={`w-full flex items-center gap-2 min-h-[44px] sm:min-h-[36px] text-left rounded-[8px] ${ring}`}>
        <span className="flex-1 min-w-0"><span className="block text-[14px] font-medium">{a('Ask somebody for it')}</span><span className="block text-[13px] text-[var(--text-dim)]">{a('You will see here when it arrives.')}</span></span>
        <ChevronDown size={16} aria-hidden className={`shrink-0 text-[var(--text-dim)] ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <Form base={base} projectId={projectId} />}
    </section>
  )
}

function Form({ base, projectId }: { base: Version; projectId?: string }) {
  const a = useA(), projects = useProjects().filter((p) => !p.archived && !p.example), [chosen, setChosen] = useState(''), p = projects.find((x) => x.id === (chosen || projectId))
  useEffect(() => startSharing(), [])
  if (!projects.length) return <p className="mt-2 text-[13px] text-[var(--text-dim)]">{a('A request lives in a project. Add this model to one first.')}</p>
  return (
    <div className="mt-3 space-y-3">
      {!projects.some((x) => x.id === projectId) && <label className="block text-[13px] text-[var(--text-dim)]">{a('In which project')}<select className={`mt-1 ${field}`} value={p?.id ?? ''} onChange={(e) => setChosen(e.target.value)}><option value="" disabled>—</option>{projects.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>}
      {p && <Of key={p.id} project={p} base={base} />}
    </div>
  )
}

function Of({ project: p, base }: { project: Project; base: Version }) {
  const a = useA(), j = useJ(), team = usePaidQuery(() => paidApi.members(), NONE), { list, mine } = useSharing(), places = usePlaces(p.id)
  const streams = useMemo(() => [...officialStreams(p), ...(base.of?.projectId === p.id && isOption(base.of.stream) ? [base.of.stream] : [])], [p, base.of]), [stream, setStream] = useState(() => (base.of?.projectId === p.id ? base.of.stream : streams[0] ?? '')), name = (s: string): string => chainName(j, p, s)
  const others = team.data.members.filter((m) => m.user_id !== team.data.me && m.role !== 'viewer' && m.role !== 'guest'), [to, setTo] = useState(''), who = others.find((m) => m.user_id === to) ?? (others.length === 1 ? others[0] : undefined)
  const [text, setText] = useState<string | null>(null), what = text ?? (name(stream) ? a('The new version of {{what}}', { what: name(stream) }) : a('The new version')), [state, setState] = useState<'' | 'busy' | 'failed'>('')
  const me = team.data.members.find((m) => m.user_id === team.data.me), myName = me?.name || loadPerson().trim(), asks = places === 'loading' ? [] : asksIn(places.rows).filter((x) => x.from.id === team.data.me && !x.seen && !answerTo(x, p))
  const shared = !!mine[p.id] || !!list?.some((x) => x.id === p.id), files = mine[p.id]?.withFiles ?? list?.find((x) => x.id === p.id)?.with_files

  const ask = async (): Promise<void> => {
    if (!who || !team.data.me) return
    setState('busy')
    const ok = await askFor(p.id, { what, stream, to: { id: who.user_id, name: who.name ?? '' }, from: { id: team.data.me, name: myName }, ...(base.of?.projectId === p.id ? { about: base.of.deliveryId } : {}) })
    setState(ok ? '' : 'failed')
    if (ok) againNow()
  }
  if (team.source === 'loading' || list === null) return <div aria-busy="true" className="h-[44px] rounded-[8px] bg-[var(--surface-2)]" />
  return (
    <>
      {asks.map((x) => (
        <p key={x.id} data-testid="compare-asked" role="status" className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[8px] bg-[var(--surface-2)] px-3 py-2 text-[13.5px]">
          <span className="flex-1 min-w-[180px] [overflow-wrap:anywhere]">{a('Asked to {{who}}: {{what}}', { who: x.to.name || a('Somebody'), what: x.what })}</span>
          <button type="button" className={`min-h-[44px] sm:min-h-[28px] underline text-[13px] rounded ${ring}`} onClick={() => void withdraw(x, myName).then((ok) => { if (ok) againNow() })}>{a('Withdraw')}</button>
        </p>
      ))}
      {team.source === 'error' ? <p role="alert" className="text-[13px] text-[var(--danger)]">{a('The server could not be reached. Check your connection.')}</p>
        : !others.length ? <p className="text-[13px] text-[var(--text-dim)]">{a('There is nobody else in your company yet. You can still ask somebody outside.')}</p>
          : !shared ? <p className="text-[13px] text-[var(--text-dim)]">{a('{{project}} is only on this computer. Share it with your company, on its page, and you can ask for versions in it.', { project: p.name })}</p>
            : (
              <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); void ask() }}>
                <label className="block text-[13px] text-[var(--text-dim)]">{a('Who')}<select data-testid="compare-ask-who" className={`mt-1 ${field}`} value={who?.user_id ?? ''} onChange={(e) => setTo(e.target.value)}><option value="" disabled>—</option>{[...others].sort((x, y) => Number(!x.name) - Number(!y.name)).map((m, _, l) => <option key={m.user_id} value={m.user_id} disabled={!m.name && l.filter((x) => !x.name).length > 1}>{m.name || a('No name yet')}</option>)}</select></label>
                {streams.length > 1 && <label className="block text-[13px] text-[var(--text-dim)]">{a('Of what')}<select className={`mt-1 ${field}`} value={stream} onChange={(e) => { setStream(e.target.value); setText(null) }}>{streams.map((s) => <option key={s} value={s}>{name(s) || p.name}</option>)}</select></label>}
                <label className="block sm:col-span-2 text-[13px] text-[var(--text-dim)]">{a('What do you need?')}<input className={`mt-1 ${field}`} value={what} maxLength={200} onChange={(e) => setText(e.target.value)} /></label>
                <div className="sm:col-span-2 flex flex-wrap items-center gap-3"><button type="submit" data-testid="compare-ask-send" disabled={!who || !what.trim() || state === 'busy'} className={`${button} font-medium`}>{a('Ask for it')}</button>
                  <span className="flex-1 min-w-[200px] text-[12.5px] text-[var(--text-dim)]">{files === false ? a('It appears in their Today. The IFC files of this project are not shared: you will know that it came, and not see it.') : a('It appears in their Today. No e-mail is sent.')}</span></div>
                {state === 'failed' && <p role="alert" className="sm:col-span-2 text-[13px] text-[var(--danger)]">{a('It could not be kept. Try again.')}</p>}
              </form>
            )}
      <Outside project={p} what={what} />
    </>
  )
}

/** The link of the project (sections/inbox), with the same message as there. */
function Outside({ project: p, what }: { project: Project; what: string }) {
  const a = useA(), { t } = useI(), { is, set, reload } = useInbox(p), [open, setOpen] = useState(false), [state, setState] = useState<'' | 'busy' | 'failed' | 'copied'>('')
  if (is === 'off') return null
  const url = set?.link ? projectLinkUrl(location.origin, set.link) : '', message = url ? t('Hello. Please send the IFC of {{project}} here: {{link}} You do not need an account. It is checked when you choose it, and you see at once if anything is missing.', { project: p.name, link: url }) + (what.trim() ? `\n\n${what.trim()}` : '') : ''
  const make = async (): Promise<void> => { setState('busy'); const r = await createLink(p, set); setState(r.ok ? '' : 'failed'); if (r.ok) reload() }
  if (!open) return <button type="button" onClick={() => setOpen(true)} className={`min-h-[44px] sm:min-h-[32px] text-left text-[13px] text-[var(--accent-text)] rounded ${ring}`}>{a('Is it somebody outside your company?')}</button>
  return (
    <div data-testid="compare-outside" className="rounded-[10px] border border-[var(--border)] p-3">
      <p className="text-[13px] text-[var(--text-dim)]">{a('Copy this message and send it as you like. What they send arrives in the project.')}</p>
      {message ? <><textarea readOnly rows={6} value={message} onFocus={(e) => e.target.select()} aria-label={a('Message')} className={`mt-2 w-full p-2.5 rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)] text-[13px] ${ring}`} />
        <button type="button" className={`${button} mt-2`} onClick={() => void navigator.clipboard.writeText(message).then(() => setState('copied'), () => setState('failed'))}>{state === 'copied' ? a('Copied') : a('Copy the message')}</button></>
        : is === 'loading' ? <div aria-busy="true" className="mt-2 h-[44px] rounded-[8px] bg-[var(--surface-2)]" />
          : <button type="button" disabled={state === 'busy'} onClick={() => void make()} className={`${button} mt-2`}>{a('Make the link')}</button>}
      {(state === 'failed' || is === 'error') && <p role="alert" className="mt-2 text-[13px] text-[var(--danger)]">{a('This could not be done. Try again.')}</p>}
    </div>
  )
}
