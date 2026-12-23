// One line per person: their message, the link with their list inside, and their
// BCF. The person copies and sends: the app sends nothing, and does not say it did.

import { useEffect, useId, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { Field, Primary, Quiet, fmtInt, inputClass } from '../../../ui'
import { goToIssue, saveBlob, usePerson } from '../../issues/shared'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import type { Round } from '../../../../../lib/workspace/round/types'
import { sheetOf } from '../../../../../lib/workspace/round-send/link'
import { canPack } from '../../../../../lib/workspace/round-send/link-open'
import { messageParts, messageText, withLink } from '../../../../../lib/workspace/round-send/message'
import { partNames, partsBcf } from '../../../../../lib/workspace/round-send/parts'
import type { LinkSheet, Parcel } from '../../../../../lib/workspace/round-send/types'
import { linkOf, mailFor, type Link } from './out'
import { useS } from './strings'

const tap = '!h-[44px] sm:!h-[34px]'

function Person({ parcel, name, sheet, text, main, copied, onCopied, project, d, round }: {
  parcel: Parcel; /** Of the file. */ name: string; sheet: LinkSheet; /** As it is written by itself. */ text: string
  /** The next one to copy: its message is open and its button is the main one. */ main: boolean
  copied: boolean; onCopied: () => void; project: Project; d: Delivery; round: Round
}) {
  const { s, tr } = useS(), id = useId(), pack = canPack()
  const [link, setLink] = useState<Link | null>(null), [mine, setMine] = useState<string | null>(null), [shown, setShown] = useState<boolean | null>(null), [said, setSaid] = useState(''), [wrong, setWrong] = useState('')
  const key = JSON.stringify(sheet), open = shown ?? main
  useEffect(() => { let live = true; setLink(null); if (pack) void linkOf(JSON.parse(key) as LinkSheet).then((l) => { if (live) setLink(l) }).catch(() => { if (live) setWrong(s('The file could not be made.')) }); return () => { live = false } }, [key, pack, s])
  const whole = (url: string): string => (url ? withLink(mine ?? text, url, tr) : mine ?? text)

  const copy = async (then = ''): Promise<void> => {
    setWrong('')
    try { await navigator.clipboard.writeText(whole(link?.url ?? '')); setSaid(then || s('Copied')); setShown((was) => was ?? null); onCopied() } catch { setShown(true); setSaid(''); setWrong(s('It could not be copied. Select the text and copy it.')) }
  }
  const mail = async (): Promise<void> => {
    const to = link ? await mailFor(`${project.name} · ${d.label}`, whole, sheet, link).catch(() => null) : null
    if (to) location.href = to; else void copy(s('It is too long for a mail link, so it is copied. Paste it in the mail.'))
  }
  const bcf = async (): Promise<void> => {
    setWrong('')
    try { const [f] = await partsBcf([parcel], { project, delivery: d, nobody: '', round }); saveBlob(name, f.blob) } catch { setWrong(s('The file could not be made.')) }
  }
  const facts = [parcel.issues.length === 1 ? s('1 issue') : s('{{n}} issues', { n: fmtInt(parcel.issues.length) }), parcel.fresh === 1 ? s('1 new') : parcel.fresh > 1 && s('{{n}} new', { n: fmtInt(parcel.fresh) }), parcel.back === 1 ? s('1 failed again') : parcel.back > 1 && s('{{n}} failed again', { n: fmtInt(parcel.back) })].filter(Boolean).join(' · ')
  const Copy = main ? Primary : Quiet
  return (
    <li data-person={parcel.who} className="py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h3 className="text-[14.5px] font-medium [overflow-wrap:anywhere]">{parcel.who || s('Without a person')} <span className="ml-1 text-[13px] font-normal text-[var(--text-dim)]">{facts}</span></h3>
        {parcel.who && <span role="status" className="text-[13px] text-[var(--text-dim)]">{said || (copied ? s('Copied') : '')}</span>}
      </div>
      {!parcel.who ? (
        <>
          <p className="mt-1 text-[13px] text-[var(--text-dim)]">{s('Nobody has them yet, so there is nobody to write to.')}</p>
          <div className="mt-2 flex flex-wrap gap-2"><Quiet className={tap} onClick={() => goToIssue(null)}>{s('See the issues')}</Quiet><Quiet className={tap} onClick={() => void bcf()}>{s('Download BCF')}</Quiet></div>
        </>
      ) : (
        <>
          {open && (
            <div id={`${id}m`} className="mt-2">
              <textarea aria-label={s('Message for {{who}}', { who: parcel.who })} rows={Math.min(14, whole('').split('\n').length + 1)} value={mine ?? text} onChange={(e) => setMine(e.target.value)} className={`${inputClass} !h-auto py-2.5 leading-[1.5] !text-[13.5px]`} />
              {link && <p className="mt-1.5 text-[12.5px] text-[var(--text-dim)]">{s('The link to the list is added at the end.')} <a href={link.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 min-h-[44px] sm:min-h-0 text-[var(--accent-text)] hover:underline rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{s('See what it opens')}<ExternalLink aria-hidden size={12} /></a></p>}
              {link && link.issues > 0 ? <p className="mt-1 text-[12.5px] text-[var(--text-dim)]">{s('{{n}} issues do not fit in the link. All of them are in the BCF.', { n: fmtInt(link.issues) })}</p> : link?.elements && <p className="mt-1 text-[12.5px] text-[var(--text-dim)]">{s('Some elements do not fit in the link. All of them are in the BCF.')}</p>}
            </div>
          )}
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Copy className={tap} disabled={pack && !link && !wrong} aria-label={`${s('Copy message')}: ${parcel.who}`} onClick={() => void copy()}>{s('Copy message')}</Copy>
            <Quiet className={tap} disabled={pack && !link} aria-label={`${s('Open in your mail')}: ${parcel.who}`} onClick={() => void mail()}>{s('Open in your mail')}</Quiet>
            <Quiet className={tap} aria-label={`${s('Download BCF')}: ${parcel.who}`} onClick={() => void bcf()}>{s('Download BCF')}</Quiet>
            <button type="button" aria-expanded={open} aria-controls={`${id}m`} onClick={() => setShown(!open)} className="min-h-[44px] sm:min-h-[34px] px-1.5 text-[13px] text-[var(--text-dim)] hover:text-[var(--text)] rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{open ? s('Hide the message') : s('See the message')}</button>
          </div>
        </>
      )}
      {wrong && <p role="alert" className="mt-2 text-[13px] text-[var(--danger)]">{wrong}</p>}
    </li>
  )
}

/** `free`: nothing before this is waiting, so the main button is here. */
export default function People({ project, d, round, parcels, free }: { project: Project; d: Delivery; round: Round; parcels: readonly Parcel[]; free: boolean }) {
  const { s, tr, lang } = useS(), [me, setMe] = usePerson(), [asked] = useState(!me), [copied, setCopied] = useState<ReadonlySet<string>>(new Set())
  const names = partNames(parcels, { project, delivery: d, nobody: s('Without a person') }), next = parcels.find((p) => p.who && !copied.has(p.who))?.who, some = parcels.some((p) => p.who)
  return (
    <section aria-labelledby="send-people" data-testid="send-people" className="mb-8">
      <h2 id="send-people" tabIndex={-1} className="mb-1 text-[16px] font-semibold outline-none">{s('Messages')}</h2>
      {!parcels.length && <p className="text-[13.5px] text-[var(--text-dim)]">{s('Nobody has open issues.')}</p>}
      {some && <p className="max-w-[62ch] text-[13.5px] text-[var(--text-dim)]">{s('Copy each message and send it yourself.')} {canPack() ? s('The link carries this list inside. Whoever has it can read it.') : s('This browser is too old to make the link. The message goes without it: attach the BCF.')}</p>}
      {some && asked && <div className="mt-3 max-w-[280px]"><Field label={s('Your name')} hint={s('They will see it in the list.')}><input className={`${inputClass} !h-[44px] sm:!h-[34px]`} value={me} maxLength={120} autoComplete="name" onChange={(e) => setMe(e.target.value)} /></Field></div>}
      <ul className="divide-y divide-[var(--border)]">
        {parcels.map((p, k) => (
          <Person key={p.who} parcel={p} name={names[k]} project={project} d={d} round={round} main={free && p.who === next} copied={copied.has(p.who)} onCopied={() => setCopied((c) => new Set(c).add(p.who))}
            sheet={sheetOf(p, { project, delivery: d, by: me, round })} text={messageText(messageParts(p, { project, delivery: d }), tr, lang)} />
        ))}
      </ul>
    </section>
  )
}
