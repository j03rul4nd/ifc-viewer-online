// The report that the shift takes away. It is all worked out already: what is
// left is to write two lines, take off the photos that must not go, and take it.

import { useEffect, useMemo, useRef, useState } from 'react'
import { useBrandPaper } from '../brand/useBrandPaper'
import { sameRound } from '../../../../lib/evidence/again'
import { listText } from '../round/clash/strings'
import type { Joined } from '../../../../lib/evidence/connectors'
import type { LevelFloor } from '../../../../lib/evidence/levels'
import { byPlace, isNight, nightOf, outOn, type ShownPhoto, type Written } from '../../../../lib/evidence/report'
import type { Walked } from '../../../../lib/evidence/route'
import { localDayOf } from '../../../../lib/site/local-date'
import { coversNow, toGive, useCovers } from '../../../../lib/evidence/covered'
import type { Visit } from '../../../../lib/evidence/visits'
import { printHtml } from '../../../delivery/download'
import { wsLocale } from '../../i18n'
import { inputClass, Primary, Quiet } from '../../ui'
import { loadPerson, savePerson } from '../../../../lib/workspace/projects/gate'
import type { Level } from '../../../../lib/evidence/inspection'
import InspectionList, { besideOf, tableOf, tableXlsx, type Inspected } from './Inspection'
import { saveBlob } from '../issues/shared'
import CoverPhoto, { Covered } from './CoverPhoto'
import PutBuilt from './PutBuilt'
import type { Project } from '../../../../lib/workspace/projects/model'
import { typeText } from './Joins'
import { reportHtml, reportText, smallCopy, type ReportPage as Page } from './report-html'
import { useS } from './strings'
import { dropUnsaved, leaveUnsaved, leftBy, missingIn, takeUnsaved } from '../../../../lib/evidence/unsaved'
import { dayText, hourText, shortText, visitText, localNow } from './words'

/** Nobody loses more than this if the computer goes off. */
const LONGEST_MS = 5000
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]', tap = '!h-[44px] sm:!h-[36px]'

export default function ReportPage({ of, projectId, project, visit, photos, floors, joined, walks, signed, after = [], added = '', me, onSign, written, onWrite, off, onOff, onSee, planOf, rows = [], sides = '', fileName = () => '', wait = '', hold = false, onSettle, onLevel, planAlong }: { /** The plans, one for each level, of the things that were looked at along an axis, as numbers. */ planAlong?: (things: ReadonlyArray<{ key: string; n: number; x: number; y: number }>) => Promise<string[]>; /** The table is not whole yet, or cannot be made: said, and nothing goes out as if it were. */ wait?: string; /** And until then it is not sent. */ hold?: boolean; onSettle?: (photos: string[], yes: boolean) => void; onLevel?: (photos: string[], level: Level | '') => void;
  /** To put in what was said of its pieces. */ of?: Project; projectId?: string; project: string; visit: Visit; photos: readonly ShownPhoto[]; floors: readonly LevelFloor[]; joined: readonly Joined[]; walks: ReadonlyArray<Walked & { /** Of its first and its last picture. */ hours: [string, string] | null }>; /** Who signs it. Empty: nobody has written it nor sent it yet. */ signed: string; /** Who wrote in it once it was signed. */ after?: readonly string[]; /** And the sentences that came with it. */ added?: string; /** Who is at the computer. */ me: string; onSign: (name: string) => Promise<boolean>
  written: Written; /** Kept while it is written; `after`: the texts it was written over. It gives its id, or null when it was not kept. */ onWrite: (text: string, after: string[]) => Promise<string | null>; /** Not in the report. */ off: ReadonlySet<string>; onOff: (id: string, off: boolean) => void; onSee: (id: string) => void
  /** What was looked at along an axis; empty when there is none. */ rows?: readonly Inspected[]; sides?: string; fileName?: (id: string) => string
  /** The plan of a level with those photos as numbers. Empty: nothing is drawn there. */ planOf: (level: string, photos: ReadonlyArray<{ id: string; n: number }>) => Promise<string>
}) {
  const cov = useCovers(projectId ?? ''), [covering, setCovering] = useState('')
  const { t, many } = useS(), [signing, setSigning] = useState(false), lang = wsLocale(), [unsaved] = useState(() => takeUnsaved(visit.id, written)), [text, setText] = useState(unsaved?.text ?? written.text), [both, setBoth] = useState(false), [making, setMaking] = useState(false), [said, setSaid] = useState(''), kept = useRef(written.text), area = useRef<HTMLTextAreaElement>(null)
  /** What was in sight when it is written, the last one written from here, and how many are on their way. */
  const seen = useRef(unsaved?.after ?? written.heads), mine = useRef(''), going = useRef(0), line = useRef<Promise<void>>(Promise.resolve())
  // One after another: each one is written over the one before.
  const keep = (x: string): Promise<void> => (line.current = line.current.then(() => keepNow(x)))
  const keepNow = async (x: string): Promise<void> => { const had = kept.current; kept.current = x; going.current++; const id = await onWrite(x, seen.current); going.current--; if (id) { mine.current = id; seen.current = [id]; if (last.current.text === x) { dropUnsaved(visit.id); if (unsaved) dropUnsaved(visit.id, unsaved.tab) } } else if (kept.current === x) kept.current = had }
  // At each rest, and also every few seconds for who writes without one.
  const since = useRef(0)
  useEffect(() => {
    if (text === kept.current) { since.current = 0; return }
    since.current ||= Date.now()
    const h = setTimeout(() => { since.current = 0; void keep(text) }, Math.max(0, Math.min(700, since.current + LONGEST_MS - Date.now()))); return () => clearTimeout(h)
  }, [text]) // eslint-disable-line react-hooks/exhaustive-deps
  // Another tab, or another copy, wrote too: what is not being written now takes both, and the cursor stays.
  useEffect(() => {
    if (going.current || text !== kept.current || (mine.current && !written.has.has(mine.current))) return
    seen.current = written.heads; if (written.heads.length > 1) setBoth(true); if (written.text === text) return
    const el = area.current, at = el && document.activeElement === el ? el.selectionStart : null; kept.current = written.text; setText(written.text)
    if (at !== null && written.text.slice(0, at) === text.slice(0, at)) requestAnimationFrame(() => el!.setSelectionRange(at, at))
  }, [written, text])
  // Another tab was closed in the middle of a word: what it left is kept from here, and it comes back as any other text.
  const now = useRef({ written, onWrite }); now.current = { written, onWrite }
  useEffect(() => {
    const on = (e: StorageEvent): void => {
      const left = leftBy(visit.id, e); if (!left) return
      // What it was keeping while it was closed may still arrive.
      setTimeout(() => { const x = missingIn(left, now.current.written); if (!x) dropUnsaved(visit.id, left.tab); else void now.current.onWrite(x.text, x.after).then((id) => { if (id) dropUnsaved(visit.id, left.tab) }) }, 500)
    }
    addEventListener('storage', on); return () => removeEventListener('storage', on)
  }, [visit.id])
  // Leaving in the middle of a word keeps it too.
  const last = useRef({ text, keep }); last.current = { text, keep }
  // Reloading and closing do not wait: what is not kept yet is left at hand for the next time.
  useEffect(() => {
    const go = (e: Event): void => { const x = last.current.text; if ((x !== kept.current || going.current) && !leaveUnsaved(visit.id, { text: x, after: seen.current }) && e.type === 'beforeunload') e.preventDefault() }
    addEventListener('beforeunload', go); addEventListener('pagehide', go); return () => { removeEventListener('beforeunload', go); removeEventListener('pagehide', go) }
  }, [visit.id])
  useEffect(() => () => { const { text: x, keep: k } = last.current; if (x !== kept.current) void k(x) }, [])
  const nameOf = (key: string | null): string => { const f = key ? floors.find((x) => x.key === key) : undefined; return f ? f.name || f.key : t('It is not known on which level') }
  const groups = useMemo(() => byPlace(photos, floors.map((f) => f.key)), [photos, floors]), shown = photos.length - photos.filter((p) => off.has(p.id)).length, night = isNight(visit.from, visit.to), days = [(visit.from ?? visit.day).slice(0, 10), (visit.to ?? visit.day).slice(0, 10)], out = outOn(joined, days[0], days[1])
  const afterText = signed && after.length ? t('{{names}} wrote in it after it was signed', { names: listText(lang, [...after]) }) + (added ? `: «${added.length > 280 ? `${added.slice(0, 280)}…` : added}»` : '') : ''
  const fullDay = (d: string): string => new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${d}T12:00:00Z`))
  const title = night ? t('Report of the night') : t('Report of the visit'), across = !night && visit.from && visit.to && visit.from.slice(0, 10) !== visit.to.slice(0, 10), when = visit.from && visit.to ? `${night ? visitText(visit, t, lang) : fullDay(visit.day)}, ${hourText(visit.from, lang)} – ${across ? `${dayText(visit.to.slice(0, 10), lang)}, ` : ''}${hourText(visit.to, lang)}` : fullDay(visit.day)
  const outItems = out.map(({ c, o }) => ({ id: `${c.id}|${o.since}`, what: `${c.code} (${typeText(c.type, t).toLocaleLowerCase(lang)}, ${[...c.at].reverse().map((s) => s.floor.name || s.floor.key).join(' – ')})`, why: o.why, since: [t('since {{day}}', { day: shortText(o.since, lang) }), o.until && t('it worked again on {{day}}', { day: shortText(o.until, lang) }), localDayOf(o.since) > days[1] && t('said after this visit')].filter(Boolean).join(' · ') }))
  /** Added up, more would have been done than was. */
  const twice = (w: (typeof walks)[number], k: number): boolean => walks.slice(0, k).some((x) => sameRound(x.hours, w.hours))
  const walkItems = walks.map((w, k) => { const of = new Set(w.legs.flatMap((l) => (l.level ? [nameOf(floors.find((f) => f.ids.includes(l.level!))?.key ?? null)] : []))); return `${w.hours ? `${hourText(w.hours[0], lang)} – ${hourText(w.hours[1], lang)} · ` : ''}${many('{{n}} panorama/{{n}} panoramas', w.shots.length)}${w.video ? ` (${t('from a video')})` : ''}${of.size ? `: ${[...of].join(', ')}` : ''}${twice(w, k) ? `. ${t('At the same hour as another one: it may be the same round.')}` : ''}` })
  /** On a level with places that have a name, the rest are not of the one before. */
  const placeName = (g: (typeof groups)[number], all: typeof groups, message = false): string => g.place ?? (g.level === null || all.length < 2 ? '' : g.placed ? message ? t('Elsewhere on this level') : t('Elsewhere on this level, on the plan') : t('It is not known where on this level'))
  /** The level of some of them is taken from there being no other. Who reads the report has to know it. */
  const guessText = (places: typeof groups): string => { const l = places.flatMap((g) => g.photos.filter((p) => !off.has(p.id))), n = l.filter((p) => p.guess).length; return !n ? '' : n === l.length ? t('Nobody has said that they are of this level: there is no other in the project.') : many('Of {{n}} nobody has said that it is of this level: there is no other in the project./Of {{n}} nobody has said that they are of this level: there is no other in the project.', n) }
  const inIt = photos.filter((p) => !off.has(p.id)), footText = inIt.some((p) => p.placed) ? ` ${t('Put on the plan by a person: {{n}} of {{of}}.', { n: inIt.filter((p) => p.hand).length, of: inIt.length })}` : ''
  const levels = useMemo(() => { const l: Array<{ level: string | null; places: typeof groups }> = []; for (const g of groups) { const x = l[l.length - 1]; if (x && x.level === g.level) x.places.push(g); else l.push({ level: g.level, places: [g] }) } return l }, [groups])

  const page = async (pictures: boolean): Promise<Page> => {
    const src = new Map<string, string>(), hidden = pictures && projectId ? await coversNow(projectId) : new Map(); if (pictures) for (const p of photos) if (!off.has(p.id)) src.set(p.id, await smallCopy(await toGive(p.id, hidden)))
    // What was seen the time before goes beside, smaller.
    if (pictures) for (const r of rows) for (const id of besideOf(r)) if (!src.has(id) && !off.has(id)) src.set(id, await smallCopy(await toGive(id, hidden, ['thumb', 'work']), 480))
    // Counted as they are read, and only the ones that are on a plan.
    const number = new Map<string, number>(), plans = new Map<string, string>()
    // Along an axis what is numbered is what was looked at: its photos may have no place of their own.
    const seen = rows.filter((r) => r.spot && (!r.now.length || r.now.some((p) => !off.has(p.id)))), spots = new Map(seen.map((r, i) => [r.key, i + 1])), along = pictures && seen.length && planAlong ? await planAlong(seen.map((r, i) => ({ key: r.key, n: i + 1, ...r.spot! }))).catch(() => []) : []
    if (pictures && !rows.length) for (const l of levels) {
      if (l.level === null) continue
      const on = l.places.flatMap((g) => g.photos.filter((p) => p.placed && !off.has(p.id))), numbered = on.map((p, i) => ({ id: p.id, n: number.size + i + 1 })), plan = numbered.length ? await planOf(l.level, numbered).catch(() => '') : ''
      if (plan) { plans.set(l.level, plan); for (const x of numbered) number.set(x.id, x.n) }
    }
    const one = new Map(photos.map((p) => [p.id, p]))
    return {
      ...(rows.length ? { table: { ...tableOf(rows, sides, (id) => { if (off.has(id)) return null; const p = one.get(id); return !p ? { src: src.get(id) ?? '', under: '', note: '' } : { src: src.get(id) ?? '', under: p.at ? hourText(p.at, lang) : t('No date'), note: p.note } }, t, lang, along.length ? spots : undefined), plans: along } } : {}),
      title: `${title} · ${project}`, sub: [when, signed || me, afterText].filter(Boolean).join(' · '), written: text.trim() ? [text.trim()] : [],
      out: { title: t('Out of service'), none: t('Nobody has said that anything is out of service.'), items: outItems }, walks: { title: t('Walks'), items: walkItems },
      photos: { title: t('Photos by place'), groups: levels.map((l) => ({ level: nameOf(l.level), sure: guessText(l.places), plan: l.level === null ? '' : plans.get(l.level) ?? '', places: l.places.map((g) => ({ name: placeName(g, l.places, !pictures), photos: g.photos.filter((p) => !off.has(p.id)).map((p) => ({ src: src.get(p.id) ?? '', n: number.get(p.id), under: p.at ? hourText(p.at, lang) : t('No date'), note: p.note })) })).filter((g) => g.photos.length).map((g) => ({ ...g, count: many('{{n}} photo/{{n}} photos', g.photos.length) })) })).filter((l) => l.places.length) },
      foot: t('Made on {{day}}. The place of each photo is the one that its record has.', { day: shortText(localNow(), lang) }) + footText,
    }
  }
  const look = useBrandPaper({ doc: 'visit', project: of, who: signed || me, day: visit.day, photos: inIt.map((x) => x.id) })
  const take = async (how: 'print' | 'file' | 'text' | 'sheet'): Promise<void> => {
    if (making || hold) return
    setMaking(true); setSaid('')
    try {
      if (text !== kept.current) await keep(text)
      // From here on it is theirs, whoever opens it later.
      if (!signed && me) await onSign(me)
      if (how === 'sheet') { saveBlob(`${title} ${visit.day}.xlsx`, new Blob([(await tableXlsx(rows, off, fileName, t, lang, [...(look.brand.dress && look.brand.studio ? [[look.brand.studio, ''] as const] : []), [t('Project'), project], [title, when], [t('Signed by'), [signed || me, afterText].filter(Boolean).join(' · ')], ...(text.trim() ? [[t('What was done, and what is left'), text.trim()] as const] : [])])) as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); setSaid(t('Saved: the table, without the photos')); return }
      const d = await page(how !== 'text')
      if (how === 'text') { await navigator.clipboard.writeText(reportText(d)); setSaid(t('Copied, without the photos')); return }
      const html = reportHtml(d, look.brand, lang)
      if (how === 'print') { printHtml(html); return }
      const url = URL.createObjectURL(new Blob([html], { type: 'text/html' })), a = document.createElement('a'); a.href = url; a.download = `${title} ${(nightOf(visit.from, visit.to) ?? [visit.day]).join('_')}.html`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000); setSaid(t('Saved: one file with its photos inside, that opens on any phone'))
    } catch { setSaid(t('It could not be made. Try again.')) } finally { setMaking(false) }
  }
  // Ctrl+P prints the report, and not the page of the app with its menu and its buttons.
  const print = useRef(take); print.current = take
  useEffect(() => {
    const on = (e: KeyboardEvent): void => { if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'p') { e.preventDefault(); if (!e.repeat) void print.current('print') } }
    window.addEventListener('keydown', on); return () => window.removeEventListener('keydown', on)
  }, [])
  const copy = <>{rows.length > 0 && <Quiet className={tap} disabled={making || hold} onClick={() => void take('sheet')}>{t('Table for Excel')}</Quiet>}<Quiet className={tap} disabled={making || hold} onClick={() => void take('text')}>{t('Copy as a message')}</Quiet></>
  return (
    <article data-testid="site-report" className="max-w-[860px]">
      <header className="mb-5"><h1 className="text-[24px] sm:text-[28px] leading-tight font-semibold tracking-[-0.015em]">{title}</h1><p className="mt-1.5 text-[14px] text-[var(--text-dim)]">{when}</p>{signing || !(signed || me) ? <label className="mt-3 flex flex-wrap items-center gap-2 text-[14.5px]">{signed || me ? t('Who signs it:') : t('Nobody signs it yet. Your name:')}<input data-testid="site-sign" autoFocus={signing} maxLength={120} autoComplete="name" defaultValue={signed || me} onBlur={(e) => { const x = e.target.value.trim(); setSigning(false); if (!x || x === signed) return; if (!me) savePerson(x); void onSign(x) }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); if (e.key === 'Escape') { e.currentTarget.value = ''; e.currentTarget.blur() } }} className={`${inputClass} !w-[240px] max-w-full`} /></label>
        : <p data-testid="site-signed" className="mt-1 flex flex-wrap items-center gap-x-3 text-[14px] text-[var(--text-dim)]"><span className="[overflow-wrap:anywhere]">{signed ? t('Signed by {{name}}', { name: signed }) : t('{{name}} will sign it when it is sent', { name: me })}</span><button type="button" data-testid="site-sign-other" onClick={() => setSigning(true)} className={`min-h-[44px] sm:min-h-[26px] text-[13.5px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`}>{t('Another name')}</button>{afterText && <span role="status" data-testid="site-sign-after" className="basis-full text-[var(--text)]">{afterText}. {me && me !== signed && <button type="button" onClick={() => void onSign(listText(lang, [signed, ...after]))} className={`min-h-[44px] sm:min-h-[26px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`}>{t('Let all of them sign')}</button>}</span>}</p>}</header>
      <label className="block text-[15px] font-medium">{t('What was done, and what is left')}<textarea ref={area} value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={4000} className={`mt-2 w-full rounded-[9px] border border-[var(--border-control)] bg-[var(--surface-2)] px-3 py-2.5 text-[15px] font-normal leading-relaxed ${ring}`} /></label>
      {!text.trim() && <p data-testid="site-report-blank" className="mt-1.5 text-[13.5px] text-[var(--text-dim)]">{t('Nobody has written anything yet: it would go out with the photos alone.')}</p>}
      {of && <PutBuilt project={of} from={days[0]} to={days[1]} text={text} onPut={setText} />}
      {both && <p role="status" data-testid="site-both" className="mt-1.5 text-[14px]">{t('Somebody else wrote here at the same time: both texts are kept.')}</p>}

      <section className="mt-7"><h2 className="text-[17px] font-semibold tracking-[-0.01em]">{t('Out of service')}</h2>{outItems.length ? <ul className="mt-2 grid gap-2">{outItems.map((x) => <li key={x.id} className="text-[14.5px] [overflow-wrap:anywhere]"><span className="font-medium text-[var(--danger)]">{x.what}</span>{x.why && `: ${x.why}`} <span className="text-[var(--text-dim)]">{x.since}</span></li>)}</ul> : <p className="mt-2 text-[14.5px] text-[var(--text-dim)]">{t('Nobody has said that anything is out of service.')}</p>}</section>

      {rows.length > 0 && <InspectionList projectId={projectId} rows={rows} sides={sides} off={off} onSee={onSee} onSettle={onSettle} onLevel={onLevel} lang={lang} />}
      {wait && <p role="status" data-testid="site-report-wait" className="mt-7 text-[14.5px]">{wait}</p>}
      {photos.length > 0 && <section className="mt-7">{!rows.length && <h2 className="text-[17px] font-semibold tracking-[-0.01em]">{t('Photos by place')}</h2>}<p className="mt-1 text-[14px] text-[var(--text-dim)] max-w-[68ch]">{t('Look at them before sending it: people can be recognised. The ones you take off stay here, and do not go in the report.')}</p>
        {((list): JSX.Element => (rows.length ? <details data-testid="site-report-photos" className="mt-2"><summary className={`min-h-[44px] sm:min-h-[30px] py-1.5 cursor-pointer text-[14.5px] text-[var(--accent-text)] rounded-[5px] ${ring}`}>{many('{{n}} photo by place/{{n}} photos by place', photos.length)}</summary>{list}</details> : <>{list}</>))(levels.map((l) => <div key={l.level ?? '-'} className="mt-5"><h3 className="text-[15.5px] font-medium">{nameOf(l.level)}</h3>{guessText(l.places) && <p data-testid="site-report-guess" className="mt-0.5 text-[14px]">{guessText(l.places)}</p>}{l.places.map((g) => <div key={g.place ?? (g.placed ? '+' : '-')} className="mt-2">{placeName(g, l.places) && <p className={`mb-1.5 text-[14px] ${g.place ? '' : 'text-[var(--text-dim)]'}`}>{placeName(g, l.places)}</p>}
          <ul className="grid grid-cols-2 sm:grid-cols-4 gap-3">{g.photos.map((p) => { const no = off.has(p.id); return <li key={p.id} className="min-w-0"><button type="button" onClick={() => onSee(p.id)} aria-label={t('Open the photo')} className={`block w-full aspect-[4/3] rounded-[7px] overflow-hidden ${no ? 'opacity-30' : ''} ${ring}`}><Covered id={p.id} covers={cov.of(p.id)} turn={1} /></button>
            <p className={`mt-1 text-[13px] ${no ? 'text-[var(--text-faint)]' : ''}`}>{p.note && <span className="block [overflow-wrap:anywhere]">{p.note}</span>}<span className="text-[var(--text-dim)] tabular-nums">{p.at ? hourText(p.at, lang) : t('No date')}</span></p>
            <button type="button" onClick={() => onOff(p.id, !no)} className={`min-h-[44px] sm:min-h-[26px] text-[13px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`}>{no ? t('Put it back') : t('Take it off')}</button>{!no && <button type="button" data-testid="site-cover" onClick={() => setCovering(p.id)} aria-label={t('Cover part of the photo')} className={`ml-3 min-h-[44px] sm:min-h-[26px] text-[13px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`}>{t('Cover')}</button>}</li> })}</ul></div>)}</div>))}</section>}
      {walkItems.length > 0 && <section className="mt-7"><h2 className="text-[17px] font-semibold tracking-[-0.01em]">{t('Walks')}</h2>{walkItems.map((x) => <p key={x} className="mt-1.5 text-[14.5px]">{x}</p>)}</section>}

      {look.line}
      {/* On a phone only the first one stays in view: three rows of buttons hid a fifth of the report. */}
      <div className="mt-8 flex flex-wrap gap-2 md:hidden"><Quiet className={tap} disabled={making || hold} onClick={() => void take('print')}>{t('Print it, or save it as PDF')}</Quiet>{copy}</div>
      <div className="sticky bottom-[calc(60px+env(safe-area-inset-bottom))] md:bottom-0 mt-3 md:mt-8 -mx-1 px-1 py-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] bg-[var(--bg)]"><span className="md:hidden"><Primary className={tap} disabled={making || hold} onClick={() => void take('file')}>{t('Save it for the phone')}</Primary></span><span className="hidden md:contents"><Primary className={tap} disabled={making || hold} onClick={() => void take('print')}>{t('Print it, or save it as PDF')}</Primary><Quiet className={tap} disabled={making || hold} onClick={() => void take('file')}>{t('Save it for the phone')}</Quiet>{copy}</span><p role="status" className="text-[13.5px] text-[var(--text-dim)]">{making ? t('Making it…') : said || (off.size ? many('With {{n}} photo/With {{n}} photos', shown) : '')}</p></div>
      {covering && <CoverPhoto id={covering} covers={cov.of(covering)} onCovers={(l) => cov.put(covering, loadPerson(), l)} onClose={() => setCovering('')} />}
    </article>
  )
}
