// "Copy the message": what somebody has to do, ready to paste. No mail goes out
// by itself, and where it is copied it is said.

import { useMemo } from 'react'
import { deliveryIn, ME, workIn, type Entry } from '../../../../lib/workspace/work/work-all'
import { messageFor, tellable, type MessageWords } from '../../../../lib/workspace/work/message'
import { lookKey, took } from '../../../../lib/workspace/round-send/copied'
import type { Reach } from '../../../../lib/workspace/links/reach'
import { putTold } from '../../../../lib/workspace/first-steps'
import { wsLocale } from '../../i18n'
import { reachText } from '../../links/CopyLink'
import { useL } from '../../links/strings'
import { useLinker } from '../../links/useLink'
import { Quiet } from '../../ui'
import { taskThing } from '../../../../lib/workspace/round-send/files'
import { and } from '../../../../lib/workspace/round-send/strings'
import Enclosed, { useOutside } from '../round/send/Enclosed'
import type { All } from './data'
import { useA, type At } from './strings'

const day = (d: string): string => new Intl.DateTimeFormat(wsLocale(), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${d}T00:00:00Z`))
export const wordsOf = (a: At): MessageWords => ({ hello: (x) => a('Hello, {{who}}:', { who: x }), one: a('This is for you:'), several: a('These things are for you:'), by: (d) => a('For {{day}}', { day: d }), day, answer: a('When it is done, or if something is not clear, answer this message.'), look: (name) => a('Look at {{name}} and say if it is right', { name }) })
/** The words, with the links of what is asked about, and who can open them: '' when there are none or everybody who has to can. */
export function useWords(a: At): { words: MessageWords; reach: (list: readonly Entry[]) => string } {
  const l = useL(), { linkOf, live } = useLinker()
  const of = (e: Entry): Array<{ text: string; reach: Reach }> => (workIn(e)?.links ?? []).flatMap((x) => { if (x.type !== 'options' || !x.parent) return []; const { url, reach } = linkOf({ kind: 'options', project: x.parent, id: x.id }); /* For somebody who has not the project it opens nothing: the message says it all in words. */ return url && (reach === 'company' || reach === 'soon') ? [{ text: `${x.label}: ${url}`, reach }] : [] })
  return {
    words: { ...wordsOf(a), links: (e) => of(e).map((x) => x.text) },
    reach: (list) => { const bad = list.flatMap(of).find((x) => x.reach !== 'company'); return bad ? `${l('The link')}: ${reachText(l, bad.reach, live, 'options')}` : '' },
  }
}
/** They know now that they are asked to look at these. */
export const tookLooks = (who: string, list: readonly Entry[]): void => { for (const e of list) { const d = deliveryIn(e); if (d) took(lookKey(d.delivery.id), who, 'message') } }

/** Of one thing: it is copied at once. What a person has altogether is ./Write. */
export default function Tell({ who, list, all, className = '', main, onCopied }: { /** Now, and not before, it matters what the message does not carry. */ onCopied?: () => void; who: string; list: readonly Entry[]; all: All; className?: string; /** Several people have it: each button says whose it is. */ main?: boolean }) {
  const a = useA(), { words, reach } = useWords(a), name = all.name(who), told = list.filter(tellable)
  if (who === ME || !told.length) return null
  const copy = async (): Promise<void> => {
    try { await navigator.clipboard.writeText(messageFor(name, told, all.me, words)) } catch { all.say(a('It could not be copied. Try again.'), null, true); return }
    tookLooks(name, told); putTold(); onCopied?.(); all.say([a('The message for {{who}} is copied: paste it in a mail or a chat. Nothing has been sent.', { who: name }), reach(told)].filter(Boolean).join(' '))
  }
  return <Quiet className={className} onClick={() => void copy()} aria-label={`${a('Copy the message')}: ${name}`}>{main ? a('Copy the message for {{who}}', { who: name }) : a('Copy the message')}</Quiet>
}

/** The photos and files of what is told: the message has only its words. */
export function TellFiles({ e, all }: { e: Entry; all: All }) {
  const a = useA(), w = workIn(e), names = e.who.filter((x) => x !== ME).map(all.name), who = and(names, wsLocale())
  const outside = useOutside(useMemo(() => (w?.created && e.projectId && names.length ? [taskThing(w, e.projectId)] : []), [w?.created, e.projectId, names.length]))
  return <Enclosed className="mt-3" items={outside} who={who} text={() => messageFor(who, [e], all.me, wordsOf(a))} />
}
