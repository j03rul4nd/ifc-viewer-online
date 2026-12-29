// "What does each one have to get, and who is left?". One line per person: their
// message with the link, that somebody copies and sends. The app sends nothing,
// and does not say it did: it remembers what was copied and when.

import { Suspense, useEffect, useId, useMemo, useState } from 'react'
import { tagOf } from '../../../../../lib/workspace/share/number'
import { ExternalLink, MoreHorizontal } from 'lucide-react'
import { MenuItem, Pop } from '../../../Pop'
import { Field, Primary, Quiet, fmtInt, inputClass } from '../../../ui'
import { goToIssue, momentText, saveBlob, usePerson } from '../../issues/shared'
import type { Issue } from '../../../../../lib/workspace/issues/model'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import type { Round } from '../../../../../lib/workspace/round/types'
import { answersOf, type CameBack } from '../../../../../lib/workspace/round-send/answers'
import { took, type How, type Taken } from '../../../../../lib/workspace/round-send/copied'
import { gather } from '../../../../../lib/workspace/round-send/gather'
import type { Known } from '../../../../../lib/workspace/round-send/known'
import { sheetOf } from '../../../../../lib/workspace/round-send/link'
import { canPack } from '../../../../../lib/workspace/round-send/link-open'
import { messageParts, messageText, withLink } from '../../../../../lib/workspace/round-send/message'
import { modelsOf, modelsText } from '../../../../../lib/workspace/round-send/about'
import { partNames, partsBcf } from '../../../../../lib/workspace/round-send/parts'
import { ruleText } from '../../../../../lib/workspace/round-send/rule-text'
import { personKey } from '../../../../../lib/workspace/round-send/send'
import { isAnswered, repliesTo } from '../../../../../lib/workspace/round-send/talk'
import type { LinkSheet, Parcel } from '../../../../../lib/workspace/round-send/types'
import { linkOf, mailFor, teller, type Link } from './out'
import { personAsked } from './message-path'
import { answerIssue } from './paste'
import { saidText, whatText } from './said'
import Failed from '../Failed'
import Enclosed, { useOutside } from './Enclosed'
import { countsOf, issueThing, type Outside } from '../../../../../lib/workspace/round-send/files'
import { keepWritten, writtenOf, type Written } from './written'
import { useS } from './strings'
import { page } from '../../../page'

const Went = page(() => import('../../issues/Went'))

const tap = '!h-[44px] sm:!h-[34px]', ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'

/** What came back for this person's list: what asks for a word first, and "done" as what it is, something they say. */
function Answers({ list, of, still }: { list: readonly CameBack[]; of: number; /** By number of issue: the version that still has what they said was done. */ still: ReadonlyMap<number, string> }) {
  const { s } = useS(), first = (x: CameBack): boolean => x.said.what !== 'done' || still.has(x.issue.n), talk = list.filter(first), done = list.filter((x) => !first(x)), [all, setAll] = useState(false), id = useId()
  if (!list.length) return null
  const row = ({ issue, said }: CameBack) => (
    <li key={issue.guid} className="py-1.5 text-[13px] [overflow-wrap:anywhere]">
      <span className="tabular-nums text-[var(--text-dim)]">{tagOf(issue)}</span>{issue.title}
      <span className="block text-[var(--text-dim)]">{still.has(issue.n) ? saidText(s, said, still.get(issue.n)) : whatText(s, said)}{said.note && <>{still.has(issue.n) ? ' ' : ': '}<span className="text-[var(--text)]">“{said.note}”</span></>}</span>
      {repliesTo(issue, said).map((c) => <span key={c.guid} className="block text-[var(--text-dim)]">{s('Your reply')}: <span className="text-[var(--text)]">“{c.text}”</span></span>)}
      {said.what !== 'done' && !isAnswered(issue, said) && <button type="button" onClick={() => answerIssue(issue.guid)} aria-label={`${said.what === 'not-mine' ? s('Reply or give it to somebody else') : s('Reply')}: ${issue.title}`} className={`min-h-[44px] sm:min-h-0 text-[var(--accent-text)] hover:underline rounded-[4px] ${ring}`}>{said.what === 'not-mine' ? s('Reply or give it to somebody else') : s('Reply')}</button>}
    </li>
  )
  return (
    <div data-testid="person-answers" className="mt-1.5">
      <p className="text-[13px]">{s('{{n}} of {{of}} answered', { n: fmtInt(list.length), of: fmtInt(of) })}{done.length > 0 && <> · <button type="button" aria-expanded={all} aria-controls={id} onClick={() => setAll(!all)} className={`min-h-[44px] sm:min-h-0 text-[var(--accent-text)] hover:underline rounded-[4px] ${ring}`}>{done.length === 1 ? s('says 1 is done') : s('says {{n}} are done', { n: fmtInt(done.length) })}</button></>}</p>
      <ul id={id}>{[...talk, ...(all ? done : [])].map(row)}</ul>
    </div>
  )
}

function Person({ parcel, name, sheet, text, main, taken, stale, answers, onTaken, project, d, round, known, outside }: {
  parcel: Parcel; /** Of the file. */ name: string; /** Null while what the models say is being read. */ sheet: LinkSheet | null; /** As it is written by itself. */ text: string
  /** The next one to copy: its message is open and its button is the main one. */ main: boolean
  taken?: Taken; /** It is not what was taken any more. */ stale: boolean; answers: readonly CameBack[]; onTaken: (how: How) => void; project: Project; d: Delivery; round: Round; known: Known | null; /** Photos and files of its issues: they do not go in it. */ outside: readonly Outside[]
}) {
  const { s, tr, lang } = useS(), id = useId(), pack = canPack()
  const [missing, setMissing] = useState<string[]>([]), [link, setLink] = useState<Link | null>(null), draftKey = `${project.id}|${personKey(parcel.who)}`, [draft, setDraft] = useState(() => writtenOf(draftKey)), mine = draft?.text ?? null, [shown, setShown] = useState<boolean | null>(null), [said, setSaid] = useState(''), [wrong, setWrong] = useState('')
  const key = sheet && JSON.stringify(sheet), open = shown ?? (main || !!draft)
  useEffect(() => { let live = true; setLink(null); if (pack && key) void linkOf(JSON.parse(key) as LinkSheet).then((l) => { if (live) setLink(l) }).catch(() => { if (live) setWrong(s('The file could not be made.')) }); return () => { live = false } }, [key, pack, s])
  const write = (x: Written | null): void => { setDraft(x); keepWritten(draftKey, x) }
  // What was taken already has done its job: when the list changes, the next message is of the new one.
  const old = !!sheet && draft?.base !== undefined && draft.base !== text, spent = old && !!draft?.used
  useEffect(() => { if (spent) { setDraft(null); keepWritten(draftKey, null) } }, [spent, draftKey])
  const gone = (how: How): void => { if (draft) write({ ...draft, used: true }); onTaken(how) }
  const whole = (url: string): string => (url ? withLink(mine ?? text, url, tr) : mine ?? text)

  const copy = async (then = '', how: How = 'message'): Promise<void> => {
    setWrong('')
    try { await navigator.clipboard.writeText(whole(link?.url ?? '')); setSaid(then || s('Copied. Paste it in a message to {{who}}.', { who: parcel.who })); gone(how) } catch { setShown(true); setSaid(''); setWrong(s('It could not be copied. Select the text and copy it.')) }
  }
  const mail = async (): Promise<void> => {
    const to = link && sheet ? await mailFor([project.name, modelsText(tr, modelsOf(project, parcel.issues))].filter(Boolean).join(' · '), whole, sheet, link).catch(() => null) : null
    if (to) { gone('mail'); location.href = to } else void copy(s('It is too long for a mail link, so it is copied. Paste it in the mail.'))
  }
  const bcf = async (): Promise<void> => {
    setWrong(''); setMissing([])
    try { const [f] = await partsBcf([parcel], { project, delivery: d, nobody: '', tr, round, ...(known ? { tell: teller(project, known, tr, lang) } : {}) }); saveBlob(name, f.blob); setMissing(f.missing); if (parcel.who) onTaken('bcf') } catch { setWrong(s('The file could not be made.')) }
  }
  const all = parcel.issues.length, one = all === 1, n = fmtInt(all)
  // All of them are new, or all came back: it is one thing to say and not two.
  const facts = parcel.fresh === all ? (one ? s('1 new issue') : s('{{n}} new issues', { n })) : parcel.back === all ? (one ? s('1 issue that failed again') : s('{{n}} issues that failed again', { n }))
    : [one ? s('1 issue') : s('{{n}} issues', { n }), parcel.fresh === 1 ? s('1 new') : parcel.fresh > 1 && s('{{n}} new', { n: fmtInt(parcel.fresh) }), parcel.back === 1 ? s('1 failed again') : parcel.back > 1 && s('{{n}} failed again', { n: fmtInt(parcel.back) })].filter(Boolean).join(' · ')
  const before = taken && (taken.how === 'mail' ? s('You opened it in your mail: {{when}}', { when: momentText(taken.at) }) : taken.how === 'bcf' ? s('You downloaded the BCF: {{when}}', { when: momentText(taken.at) }) : s('You copied it: {{when}}', { when: momentText(taken.at) }))
  const still = new Map((sheet?.items ?? []).flatMap((i) => (i.said?.still ? [[i.n, (i.in && sheet!.models?.[i.in[0]]?.v) ?? sheet!.version] as const] : [])))
  const Copy = main ? Primary : Quiet, wait = !sheet || (pack && !link && !wrong)
  return (
    <li data-person={parcel.who} className="py-4 scroll-mt-20">
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex-1 min-w-[min(100%,170px)]">
          <h3 tabIndex={-1} className="text-[15px] font-medium outline-none [overflow-wrap:anywhere]">{parcel.who || s('Without a person')}</h3>
          <p className="text-[13px] text-[var(--text-dim)]">{facts}</p>
          {before && !said && <p className="text-[13px] text-[var(--text-dim)]">{before}{stale && <> · <span className="text-[var(--text)]">{s('It has changed since. Copy it again.')}</span></>}</p>}
        </div>
        {parcel.who ? (
          <div className="flex shrink-0 gap-2">
            <Copy className={tap} disabled={wait} aria-label={`${s('Copy message')}: ${parcel.who}`} onClick={() => void copy()}>{s('Copy message')}</Copy>
            <Pop label={s('More for {{who}}', { who: parcel.who })} align="end" width={230} button={({ open: up, toggle, ref }) => (
              <button ref={ref} type="button" aria-expanded={up} aria-haspopup="dialog" aria-label={s('More for {{who}}', { who: parcel.who })} onClick={toggle} className={`grid place-items-center w-11 h-11 sm:w-[34px] sm:h-[34px] rounded-[8px] border border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${ring}`}><MoreHorizontal aria-hidden size={17} /></button>
            )}>{(close) => (
              <div className="py-1.5">
                <MenuItem onClick={() => { setShown(!open); close() }}>{open ? s('Hide the message') : s('See the message')}</MenuItem>
                <MenuItem disabled={wait} onClick={() => { close(); void mail() }}>{s('Open in your mail')}</MenuItem>
                <MenuItem disabled={!sheet} onClick={() => { close(); void bcf() }}>{s('Download BCF')}</MenuItem>
              </div>
            )}</Pop>
          </div>
        ) : <Quiet className={`${tap} shrink-0`} onClick={() => goToIssue(null)}>{s('See the issues')}</Quiet>}
      </div>
      {!parcel.who && <p className="mt-1 text-[13px] text-[var(--text-dim)]">{s('Nobody has them yet, so there is nobody to write to.')}</p>}
      <p role="status" className="text-[13px] [&:not(:empty)]:mt-1">{said || (parcel.who && wait && (main || open) ? <span className="text-[var(--text-dim)]">{s('Preparing the list…')}</span> : '')}</p>
      <Answers list={answers} of={parcel.issues.length} still={still} />
      {parcel.who && open && (
        <div id={`${id}m`} className="mt-3">
          <textarea aria-label={s('Message for {{who}}', { who: parcel.who })} rows={Math.min(12, whole('').split('\n').length + 1)} value={mine ?? text} onChange={(e) => write(e.target.value === text ? null : { text: e.target.value, base: draft?.base ?? text })} className={`${inputClass} !h-auto py-2.5 leading-[1.5] !text-[13.5px]`} />
          {draft && <p role="status" data-testid="message-kept" className="mt-1.5 text-[12.5px] text-[var(--text-dim)]">{old ? s('The list has changed since you wrote this.') : s('What you wrote is kept.')} <button type="button" onClick={() => write(null)} className={`min-h-[44px] sm:min-h-0 text-[var(--accent-text)] hover:underline rounded-[4px] ${ring}`}>{s('Write it again from the list')}</button></p>}
          {link && <p className="mt-1.5 text-[12.5px] text-[var(--text-dim)]">{s('The link to the list is added at the end.')} <a href={link.url} target="_blank" rel="noopener noreferrer" className={`inline-flex items-center gap-1 min-h-[44px] sm:min-h-0 text-[var(--accent-text)] hover:underline rounded-[4px] ${ring}`}>{s('See what it opens')}<ExternalLink aria-hidden size={13} /></a></p>}
        </div>
      )}
      {parcel.who && <Enclosed className="mt-3" items={outside} who={parcel.who} text={() => whole(link?.url ?? '')} onTaken={() => gone('message')} />}
      {/* What the link lacks is said whether its message is open or not. */}
      {parcel.who && link && link.issues > 0 ? <p className="mt-1 text-[12.5px] text-[var(--text-dim)]">{s('{{n}} issues do not fit in the link. All of them are in the BCF.', { n: fmtInt(link.issues) })}</p> : parcel.who && link?.elements && <p className="mt-1 text-[12.5px] text-[var(--text-dim)]">{s('Some elements do not fit in the link. All of them are in the BCF.')}</p>}
      {parcel.who && link?.replies && <p className="mt-1 text-[12.5px] text-[var(--text-dim)]">{s('A long reply does not fit whole in the link. It is in the BCF.')}</p>}
      {missing.length > 0 && <Suspense fallback={null}><Went className="mt-2" missing={missing} /></Suspense>}
      {wrong && <Failed className="mt-2 text-[13px]">{wrong}</Failed>}
    </li>
  )
}

/** What the last versions say of the elements of these issues. Null while it is read; a list without it is still good. */
/** Of the last list: coming back to it does not wait for big models. It is read again behind, for a search or an answer that came meanwhile. */
let lastKnown: { key: string; known: Known } | null = null
function useKnown(project: Project, issues: readonly Issue[], round: Round): Known | null {
  const [known, set] = useState<{ key: string; known: Known } | null>(lastKnown)
  // Only what changes which elements are looked for: an answer or a comment does not read the models again.
  const key = [round.id, ...project.deliveries.map((x) => x.id), ...issues.map((i) => `${i.guid}:${i.elements.length}`)].join('|')
  useEffect(() => {
    let live = true
    if (lastKnown?.key === key) set(lastKnown)
    void gather(project, issues, round).then((k) => { lastKnown = { key, known: k }; return k }, (): Known => ({ models: new Map(), asks: new Map() })).then((k) => { if (live) set({ key, known: k }) })
    return () => { live = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return known?.key === key ? known.known : null
}

/** Its main button is the one that takes a message: of who was asked for in the address, or of the next one without theirs. */
export default function People({ project, d, round, parcels, issues, only }: { project: Project; d: Delivery; round: Round; parcels: readonly Parcel[]; issues: readonly Issue[]; /** Asked for from an issue: the message of this person, and nothing else (personKey). */ only?: string }) {
  const { s, tr, lang } = useS(), [me, setMe] = usePerson(), [asked] = useState(!me)
  const open = useMemo(() => parcels.flatMap((p) => p.issues), [parcels]), known = useKnown(project, open, round), came = useMemo(() => answersOf(project, issues), [project, issues]), outside = useOutside(useMemo(() => open.map(issueThing), [open])), files = useMemo(() => outside && countsOf(outside), [outside])
  const names = partNames(parcels, { project, delivery: d, nobody: s('Without a person'), tr }), [to, setTo] = useState(personAsked), next = (parcels.find((p) => to && personKey(p.who) === to && p.waits) ?? parcels.find((p) => p.waits))?.who, some = parcels.some((p) => p.who)
  // Sent here from an answer: that person's line, also when this page was already open.
  useEffect(() => { const look = (): void => setTo(personAsked()); addEventListener('workspace:navigate', look); return () => removeEventListener('workspace:navigate', look) }, [])
  useEffect(() => {
    const li = to ? [...document.querySelectorAll<HTMLElement>('#send-list > [data-person]')].find((x) => personKey(x.dataset.person ?? '') === to) : null
    li?.querySelector<HTMLElement>('h3')?.focus({ preventScroll: true }); li?.scrollIntoView({ block: 'start' })
  }, [to])
  return (
    <section aria-labelledby="send-people" data-testid="send-people" className="mb-8">
      <h2 id="send-people" tabIndex={-1} className={only ? 'sr-only' : 'mb-1 text-[16px] font-semibold outline-none'}>{s('Messages')}</h2>
      {!parcels.length && <p className="text-[13.5px] text-[var(--text-dim)]">{s('Nobody has open issues.')}</p>}
      {some && <p className="max-w-[62ch] text-[13.5px] text-[var(--text-dim)]">{s('Copy each message and send it yourself.')} {canPack() ? s('Whoever has the link can read the list.') : s('This browser is too old to make the link. The message goes without it: attach the BCF.')}</p>}
      {some && asked && <div className="mt-3 max-w-[280px]"><Field label={s('Your name')} hint={s('They will see it in the list.')}><input className={`${inputClass} !h-[44px] sm:!h-[34px]`} value={me} maxLength={120} autoComplete="name" onChange={(e) => setMe(e.target.value)} /></Field></div>}
      <ul id="send-list" className="divide-y divide-[var(--border)]">
        {parcels.map((p, k) => (only && personKey(p.who) !== only ? null :
          <Person key={p.who} parcel={p} name={names[k]} project={project} d={d} round={round} main={only ? true : p.who === next} taken={p.taken} stale={!!p.stale} known={known} onTaken={(how) => took(d.id, p.who, how, undefined, p.waits ? p.taken?.at : p.taken?.before)}
            answers={came.filter((x) => p.issues.some((i) => i.guid === x.issue.guid))}
            outside={(outside ?? []).filter((o) => o.of.some((id) => p.issues.some((i) => i.guid === id)))}
            sheet={known && files && sheetOf(p, { files, project, delivery: d, by: me, round, known, title: (rule) => ruleText(tr, rule, lang), lang, tr })} text={messageText(messageParts(p, { project, delivery: d, ...(known ? { known } : {}) }), tr, lang)} />
        ))}
      </ul>
    </section>
  )
}
