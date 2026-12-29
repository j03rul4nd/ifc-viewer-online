// What happened on that day, by kinds. Pressing something opens it as it is
// today: here it is only looked at.

import { Fragment, useState } from 'react'
import { tagOf } from '../../../../lib/workspace/share/number'
import { hasHour, whenOf } from '../../../../lib/evidence/facts'
import type { Proof } from '../../../../lib/evidence/types'
import { dayOfIn, floorOfPhoto, type Memory } from '../../../../lib/workspace/memory/data'
import type { Thing } from '../../../../lib/workspace/memory/happened'
import { pairsOf } from '../../../../lib/workspace/memory/pairs'
import { decidedBy } from '../../../../lib/workspace/projects/lines'
import type { Project } from '../../../../lib/workspace/projects/model'
import type { BuiltThen } from '../../../../lib/workspace/round-built/check'
import Cover from '../../../covers/Cover'
import { wsLocale } from '../../i18n'
import { fmtInt } from '../../ui'
import What from '../../what/What'
import { goToIssue } from '../issues/shared'
import { openWorkspace } from '../MyChecklist'
import { toldText, whoOf } from '../round/history/words'
import { useH } from '../round/history/strings'
import { useR } from '../round/strings'
import { noun, shortName } from '../round/review/say'
import { asideOfIssue, chainText } from '../round/words'
import { sitePath } from '../site/path'
import Thumb from '../site/Thumb'
import { hourText } from '../site/words'
import PhotoLook from './PhotoLook'
import { useD } from './strings'
import { dateText, groupOf, GROUPS, groupText, type Group } from './words'

type Of<K extends Thing['kind']> = Extract<Thing, { kind: K }>
const of = <K extends Thing['kind']>(l: readonly Thing[], ...k: K[]): Array<Of<K>> => l.filter((x): x is Of<K> => (k as string[]).includes(x.kind))
const dim = 'text-[13px] text-[var(--text-dim)]', MANY = 12, NAMED = 5
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]'
const link = `text-left min-h-[44px] sm:min-h-[28px] text-[14px] text-[var(--accent-text)] hover:underline rounded-[5px] [overflow-wrap:anywhere] ${ring}`

export default function OfDay({ m, day: at, project, things, models, stands }: { /** What the pieces that were spoken of are called. */ stands?: readonly BuiltThen[]; m: Memory; /** The one that is looked at: a photo comes back to it. */ day: string; project: Project; things: readonly Thing[]; /** The versions that counted, in a sentence. */ models: string }) {
  const w = useD(), { t, many } = w, r = useR(), h = useH(), lang = wsLocale(), [look, setLook] = useState<Of<'photo'> | null>(null), [n, setN] = useState(MANY)
  const day = (d: string): string => dateText(d, lang), who = (by: string): React.ReactNode => (by.trim() ? <> · <What of={{ kind: 'person', who: by }}>{by}</What></> : null)
  const came = (x: Thing): string => (x.brought ? t('brought on {{day}}', { day: day(x.brought) }) : ''), wrote = (x: Thing): string => (x.brought ? t('said on {{day}}', { day: day(x.brought) }) : '')
  const floor = (p: Proof): string => floorOfPhoto(m, p)?.name ?? ''
  const photos = of(things, 'photo'), walks = of(things, 'walk'), scans = of(things, 'scan'), papers = of(things, 'plan', 'document'), built = of(things, 'built'), issues = of(things, 'issue'), lines = of(things, 'decision').map((x) => x.line)
  const dayOf = dayOfIn(m), then = (iso: string): Project => decidedBy(project, dayOf(iso), dayOf)
  const since = [...new Set(photos.map((x) => x.brought ?? ''))].sort(), byVersion = [...new Set(lines.map((l) => l.deliveryId))].map((id) => lines.filter((l) => l.deliveryId === id))
  const words = { done: t('Built'), part: t('Half done'), none: t('Not built') }, turned = { opened: t('Opened'), closed: t('Closed'), reopened: t('Opened again') }

  const body = (g: Group): React.ReactNode => {
    switch (g) {
      case 'versions': return <ul className="grid gap-3 sm:grid-cols-2">{of(things, 'version').map(({ d, id }) => <li key={id} className="flex items-center gap-3"><span className="shrink-0"><Cover of={{ kind: 'version', project, delivery: d }} size="sm" /></span><span className="min-w-0 text-[14.5px] [overflow-wrap:anywhere]">{chainText(r, project, d) && <span className="block">{chainText(r, project, d)}</span>}<What of={{ kind: 'version', project, delivery: d }}>{d.label}</What></span></li>)}</ul>
      case 'photos': return <>
        {photos.length > 0 && <ul className="grid grid-cols-3 sm:grid-cols-4 gap-2">{photos.slice(0, n).map((x) => { const at = whenOf(x.p)?.value ?? '', hour = at && hasHour(at) ? hourText(at, lang) : ''; return <li key={x.id}><button type="button" onClick={() => setLook(x)} className={`block w-full aspect-[4/3] overflow-hidden rounded-[8px] ${ring}`}><Thumb id={x.id} turn={0} alt={[t('Photo of {{day}}', { day: day(x.day) }), hour, floor(x.p)].filter(Boolean).join(', ')} /></button><span className="block mt-0.5 text-[12.5px] text-[var(--text-dim)] tabular-nums [overflow-wrap:anywhere]">{[hour, floor(x.p)].filter(Boolean).join(' · ')}</span></li> })}</ul>}
        {photos.length > n && <button type="button" onClick={() => setN(n + 60)} className={link}>{t('Show more ({{n}})', { n: fmtInt(photos.length - n) })}</button>}
        {since.filter(Boolean).map((b) => { const k = photos.filter((x) => x.brought === b).length; return <p key={b} data-testid="day-brought" className={`mt-1.5 ${dim}`}>{since.length === 1 ? t('Brought on {{day}}', { day: day(b) }) : many('{{n}} brought on {{day}}/{{n}} brought on {{day}}', k, { day: day(b) })}</p> })}
        {photos.length + walks.length > 0 && models && <p data-testid="day-in-force" className={`mt-1.5 ${dim}`}>{models}</p>}
        {walks.map((x) => <p key={x.id} className="mt-1"><button type="button" className={link} onClick={() => openWorkspace(`${sitePath(project.id)}?walk=${encodeURIComponent(x.id)}`)}>{x.walk.name || t('Walk')}</button> <span className={dim}>{[many('{{n}} picture/{{n}} pictures', x.walk.shots.length), came(x)].filter(Boolean).join(' · ')}</span></p>)}
        {scans.map((x) => <p key={x.id} className="mt-1 text-[14px] [overflow-wrap:anywhere]">{x.p.name} <span className={dim}>{[t('Scan'), came(x)].filter(Boolean).join(' · ')}</span></p>)}
      </>
      case 'papers': return <ul className="space-y-1.5">{papers.map((x) => <li key={x.id} className="text-[14px] [overflow-wrap:anywhere]">{x.kind === 'plan' ? x.o.name : x.p.name} <span className={dim}>{[x.kind === 'plan' ? (x.guess ? t('brought that day: nobody has said since when it counts') : t('counts from that day')) : '', came(x)].filter(Boolean).join(' · ')}</span></li>)}</ul>
      case 'built': return <ul className="space-y-1.5">{built.map((x, at) => { /** Said again in another way, and that is what counts. */ const later = new Set(built.slice(at + 1).filter((z) => z.line.s === x.line.s && z.line.state !== x.line.state).flatMap((z) => z.line.ids)), y = stands?.find((s) => s.stream === x.line.s), its = new Set(x.line.ids), l = y?.said?.get(x.id) ?? [...(y?.floors ?? []).flatMap((f) => f.pieces), ...(y?.away ?? [])].filter((q) => its.has(q.g)); return <li key={x.id} className="text-[14px] [overflow-wrap:anywhere]">{words[x.line.state]}: {l.length && l.length <= NAMED ? l.map((q, i) => <Fragment key={q.g}>{i > 0 && ', '}{y?.d ? <What of={{ kind: 'element', project, delivery: project.deliveries.find((v) => v.id === x.line.d) ?? y.d, el: { g: q.g, n: q.n, c: q.c } }}>{shortName(q.n) || noun(lang, [q.c], 1)}</What> : shortName(q.n)}{later.has(q.g) && ` (${t('corrected later')})`}</Fragment>) : `${many('{{n}} piece/{{n}} pieces', l.length || x.line.ids.length)}${x.line.ids.some((g) => later.has(g)) ? ` (${t('corrected later in part')})` : ''}`} <span className={dim}>{[chainText(r, project, { stream: x.line.s }), wrote(x)].filter(Boolean).join(' · ')}{who(x.line.by)}</span>{x.line.note && <span className="block">{x.line.note}</span>}</li> })}</ul>
      case 'issues': return <ul>{issues.map((x) => <li key={x.id} className="flex flex-wrap items-baseline gap-x-2"><button type="button" className={link} onClick={() => goToIssue(x.i.guid)}>{tagOf(x.i)}{x.i.title}</button><span className={dim}>{[turned[x.was], x.aside && asideOfIssue(r, then(x.at), x.i), came(x)].filter(Boolean).join(' · ')}{who(x.by)}</span></li>)}</ul>
      case 'removed': return <ul className="space-y-1.5">{of(things, 'removed').map((x) => <li key={x.id} className="text-[14px] [overflow-wrap:anywhere]">{x.was === 'issue' ? t('Issue {{label}}', { label: x.label }) : t('Version {{label}}', { label: x.label })} <span className={dim}>{new Date(x.at).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' })}{who(x.by)}</span></li>)}</ul>
      default: return <ul className="space-y-1.5">{byVersion.map((l) => { const d = project.deliveries.find((x) => x.id === l[0].deliveryId), by = whoOf(l); return <li key={l[0].deliveryId} className="text-[14px] [overflow-wrap:anywhere]">{toldText({ h, r, lang }, l, 0)} <span className={dim}>{chainText(r, project, { stream: l[0].stream })} {d ? <What of={{ kind: 'version', project, delivery: d }}>{d.label}</What> : t('{{label}}, deleted since', { label: l[0].label })}{by && ` · ${by}`}</span></li> })}</ul>
    }
  }
  const groups = GROUPS.filter((g) => things.some((x) => groupOf(x.kind) === g))
  return <>
    <div className="mt-3 space-y-5">{groups.map((g) => <div key={g} data-testid={`day-${g}`}><h3 className="mb-1.5 text-[13px] text-[var(--text-dim)]">{groupText(w, g)}</h3>{body(g)}</div>)}</div>
    {look && <PhotoLook key={look.id} p={look.p} floor={floor(look.p)} models={models} brought={came(look)} pairs={pairsOf(look.p, m.proofs ?? [], m)} onClose={() => setLook(null)} onSite={() => openWorkspace(`${sitePath(project.id)}?photo=${encodeURIComponent(look.id)}&day=${at}`)} />}
  </>
}
