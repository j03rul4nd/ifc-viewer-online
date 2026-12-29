// What a person said of a piece on the building site: built or not, that day.
// Nothing said is said as that, and only where something was said of the model.

import type { Delivery, Project } from '../../../lib/workspace/projects/model'
import type { BuiltCheck } from '../../../lib/workspace/round-built/changed'
import { builtIn } from '../../../lib/workspace/round-built/check'
import { localDayOf } from '../../../lib/site/local-date'
import { useProofCount } from '../../../lib/evidence/store'
import { wsLocale } from '../i18n'
import { dayText } from '../sections/round/review/say'
import { donePath, sitePath } from '../sections/site/path'
import Thumb from '../sections/site/Thumb'
import { dim, link, Part, told, useRead, type In } from './parts'
import { useQ } from './strings'

export default function OnSite({ p, d, g, storey, i }: { p: Project; d: Delivery; g: string; /** As its model calls it. */ storey?: string; /** Without `onMore`, the name of who said it is only written. */ i: Pick<In, 'go'> & Partial<Pick<In, 'onMore'>> }) {
  const q = useQ(), got = useRead<{ b: BuiltCheck | null }>(`${p.id}|${d.id}`, () => builtIn(p, d).then((b) => ({ b: b === 'blocked' ? null : b }), () => ({ b: null }))), b = got?.b
  const photos = useProofCount(p.id), seen = photos > 0 && <button type="button" className={link} onClick={() => i.go(`${sitePath(p.id)}?wall=${encodeURIComponent(g)}${storey ? `&floor=${encodeURIComponent(storey)}` : ''}`)}>{q('See the photos of it')}</button>
  if (!b?.of.size) return seen ? <Part title={q('On the site')}>{seen}</Part> : null
  const one = b.of.get(g), who = one?.since.by?.trim() || q('somebody'), v = one && { who, day: dayText(one.since.day, wsLocale()) }
  const say = (state: string, w: { who: string; day: string }): string => (state === 'done' ? q('Already built on {{day}}, says {{who}}', w) : state === 'part' ? q('Half built on {{day}}, says {{who}}', w) : q('Not built on {{day}}, says {{who}}', w))
  const line = one && v ? say(one.state, v) : '', old = one?.before && q('Before: {{text}}', { text: say(one.before.state, { who: one.before.by.trim() || q('somebody'), day: dayText(one.before.day, wsLocale()) }) })
  // Compared with the version it was built with, and not with the one before this one: those can be the same and this still be true.
  const struck = b.changed.find((c) => c.el.g === g), then = struck && p.deliveries.find((x) => x.id === struck.built.d)?.label, wrote = one?.since.at ? localDayOf(one.since.at) : ''
  return (
    <Part title={q('On the site')}>
      {line ? <p>{i.onMore ? told(line, one?.since.by?.trim() ?? '', { onMore: i.onMore }) : line}</p> : <p className={dim}>{q('Nobody has said if it is built.')}</p>}
      {one && wrote && wrote !== one.since.day && <p className={dim}>{q('Written down on {{day}}', { day: dayText(wrote, wsLocale()) })}</p>}
      {old && <p className={dim}>{old}</p>}
      {one?.note && <p className={dim}>“{one.note}”</p>}
      {!!one?.proof?.length && <ul className="my-1.5 flex gap-1.5">{one.proof.slice(0, 3).map((id) => <li key={id}><button type="button" aria-label={q('The photo that shows it')} onClick={() => i.go(`${sitePath(p.id)}?photo=${encodeURIComponent(id)}`)} className="block w-[88px] h-[66px] overflow-hidden rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><Thumb id={id} alt="" turn={0} /></button></li>)}</ul>}
      {struck && <p>{then ? q('In {{now}} it is not as in {{then}}, the version it was built with.', { now: d.label, then }) : q('In {{now}} it is not as it was in the version it was built with.', { now: d.label })}</p>}
      <button type="button" className={link} onClick={() => i.go(donePath(p.id))}>{q('See what is built')}</button>
      {seen && <p>{seen}</p>}
    </Part>
  )
}
