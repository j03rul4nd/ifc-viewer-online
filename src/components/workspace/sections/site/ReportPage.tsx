// The report that the shift takes away. It is all worked out already: what is
// left is to write two lines, take off the photos that must not go, and take it.

import { useEffect, useMemo, useRef, useState } from 'react'
import { loadCompanyBrand } from '../../../../lib/brand/company-brand'
import type { Joined } from '../../../../lib/evidence/connectors'
import type { LevelFloor } from '../../../../lib/evidence/levels'
import { byPlace, isNight, outNow, type ShownPhoto } from '../../../../lib/evidence/report'
import type { Walked } from '../../../../lib/evidence/route'
import { localDayOf } from '../../../../lib/site/local-date'
import { fileOf } from '../../../../lib/evidence/store'
import type { Visit } from '../../../../lib/evidence/visits'
import { printHtml } from '../../../delivery/download'
import { wsLocale } from '../../i18n'
import { Primary, Quiet } from '../../ui'
import { typeText } from './Joins'
import { reportHtml, reportText, smallCopy, type ReportPage as Page } from './report-html'
import { useS } from './strings'
import Thumb from './Thumb'
import { dayText, hourText, shortText } from './words'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]', tap = '!h-[44px] sm:!h-[36px]'

export default function ReportPage({ project, visit, photos, floors, joined, walks, by, written, onWrite, onSee }: {
  project: string; visit: Visit; photos: readonly ShownPhoto[]; floors: readonly LevelFloor[]; joined: readonly Joined[]; walks: readonly Walked[]; by: string
  written: ReadonlyArray<{ id: string; text: string }>; /** Kept while it is written. */ onWrite: (text: string) => Promise<boolean>; onSee: (id: string) => void
}) {
  const { t, many } = useS(), lang = wsLocale(), [text, setText] = useState(written.map((w) => w.text).join('\n\n')), [off, setOff] = useState<ReadonlySet<string>>(new Set()), [making, setMaking] = useState(false), [said, setSaid] = useState(''), kept = useRef(text)
  useEffect(() => { if (text === kept.current) return; const h = setTimeout(() => { kept.current = text; void onWrite(text) }, 700); return () => clearTimeout(h) }, [text, onWrite])
  // Leaving in the middle of a word keeps it too.
  const last = useRef({ text, onWrite }); last.current = { text, onWrite }; useEffect(() => () => { const { text: x, onWrite: w } = last.current; if (x !== kept.current) void w(x) }, [])
  const nameOf = (key: string | null): string => { const f = key ? floors.find((x) => x.key === key) : undefined; return f ? f.name || f.key : t('It is not known on which level') }
  const groups = useMemo(() => byPlace(photos, floors.map((f) => f.key)), [photos, floors]), shown = photos.length - photos.filter((p) => off.has(p.id)).length, out = outNow(joined), night = isNight(visit.from, visit.to)
  const title = night ? t('Report of the night') : t('Report of the visit'), across = visit.from && visit.to && visit.from.slice(0, 10) !== visit.to.slice(0, 10), when = visit.from && visit.to ? `${dayText(visit.day, lang)}, ${hourText(visit.from, lang)} – ${across ? `${dayText(visit.to.slice(0, 10), lang)}, ` : ''}${hourText(visit.to, lang)}` : dayText(visit.day, lang)
  const outItems = out.map((c) => ({ what: `${c.code} (${typeText(c.type, t).toLocaleLowerCase(lang)}, ${[...c.at].reverse().map((s) => s.floor.name || s.floor.key).join(' – ')})`, why: c.out!.why, since: [t('since {{day}}', { day: shortText(c.out!.since, lang) }), localDayOf(c.out!.since) > (visit.to ?? visit.day).slice(0, 10) && t('said after this visit')].filter(Boolean).join(' · ') }))
  const walkItems = walks.map((w) => { const of = new Set(w.legs.flatMap((l) => (l.level ? [nameOf(floors.find((f) => f.ids.includes(l.level!))?.key ?? null)] : []))); return `${many('{{n}} panorama/{{n}} panoramas', w.shots.length)}${of.size ? `: ${[...of].join(', ')}` : ''}` })
  const levels = useMemo(() => { const l: Array<{ level: string | null; places: typeof groups }> = []; for (const g of groups) { const x = l[l.length - 1]; if (x && x.level === g.level) x.places.push(g); else l.push({ level: g.level, places: [g] }) } return l }, [groups])

  const page = async (pictures: boolean): Promise<Page> => {
    const src = new Map<string, string>(); if (pictures) for (const p of photos) if (!off.has(p.id)) src.set(p.id, await smallCopy(await fileOf(p.id, 'work') ?? await fileOf(p.id, 'thumb')))
    return {
      title: `${title} · ${project}`, sub: [when, by].filter(Boolean).join(' · '), written: text.trim() ? [text.trim()] : [],
      out: { title: t('Out of service'), none: t('Nobody has said that anything is out of service.'), items: outItems }, walks: { title: t('Walks'), items: walkItems },
      photos: { title: t('Photos by place'), groups: levels.map((l) => ({ level: nameOf(l.level), places: l.places.map((g) => ({ name: g.place ?? '', photos: g.photos.filter((p) => !off.has(p.id)).map((p) => ({ src: src.get(p.id) ?? '', under: p.at ? hourText(p.at, lang) : t('No date'), note: p.note })) })).filter((g) => g.photos.length).map((g) => ({ ...g, count: many('{{n}} photo/{{n}} photos', g.photos.length) })) })).filter((l) => l.places.length) },
      foot: t('Made on {{day}}. The place of each photo is the one that its record has.', { day: shortText(localNow(), lang) }),
    }
  }
  const take = async (how: 'print' | 'file' | 'text'): Promise<void> => {
    if (making) return
    setMaking(true); setSaid('')
    try {
      if (text !== kept.current) { kept.current = text; await onWrite(text) }
      const d = await page(how !== 'text')
      if (how === 'text') { await navigator.clipboard.writeText(reportText(d)); setSaid(t('Copied, without the photos')); return }
      const own = loadCompanyBrand(), html = reportHtml(d, { studio: own?.name ?? '', logo: own?.logo ?? null }, lang)
      if (how === 'print') { printHtml(html); return }
      const url = URL.createObjectURL(new Blob([html], { type: 'text/html' })), a = document.createElement('a'); a.href = url; a.download = `${title} ${visit.day}.html`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000); setSaid(t('Saved: one file with its photos inside, that opens on any phone'))
    } catch { setSaid(t('It could not be made. Try again.')) } finally { setMaking(false) }
  }
  return (
    <article data-testid="site-report" className="max-w-[860px]">
      <header className="mb-5"><h1 className="text-[24px] sm:text-[28px] leading-tight font-semibold tracking-[-0.015em]">{title}</h1><p className="mt-1.5 text-[14px] text-[var(--text-dim)]">{when}</p></header>
      <label className="block text-[15px] font-medium">{t('What was done, and what is left')}<textarea value={text} onChange={(e) => setText(e.target.value)} rows={4} maxLength={4000} className={`mt-2 w-full rounded-[9px] border border-[var(--border-control)] bg-[var(--surface-2)] px-3 py-2.5 text-[15px] font-normal leading-relaxed ${ring}`} /></label>

      <section className="mt-7"><h2 className="text-[17px] font-semibold tracking-[-0.01em]">{t('Out of service')}</h2>{outItems.length ? <ul className="mt-2 grid gap-2">{outItems.map((x) => <li key={x.what} className="text-[14.5px] [overflow-wrap:anywhere]"><span className="font-medium text-[var(--danger)]">{x.what}</span>{x.why && `: ${x.why}`} <span className="text-[var(--text-dim)]">{x.since}</span></li>)}</ul> : <p className="mt-2 text-[14.5px] text-[var(--text-dim)]">{t('Nobody has said that anything is out of service.')}</p>}</section>

      {photos.length > 0 && <section className="mt-7"><h2 className="text-[17px] font-semibold tracking-[-0.01em]">{t('Photos by place')}</h2><p className="mt-1 text-[14px] text-[var(--text-dim)] max-w-[68ch]">{t('Look at them before sending it: people can be recognised. The ones you take off stay here, and do not go in the report.')}</p>
        {levels.map((l) => <div key={l.level ?? '-'} className="mt-5"><h3 className="text-[15.5px] font-medium">{nameOf(l.level)}</h3>{l.places.map((g) => <div key={g.place ?? '-'} className="mt-2">{g.place && <p className="mb-1.5 text-[14px]">{g.place}</p>}
          <ul className="grid grid-cols-2 sm:grid-cols-4 gap-3">{g.photos.map((p) => { const no = off.has(p.id); return <li key={p.id} className="min-w-0"><button type="button" onClick={() => onSee(p.id)} aria-label={t('Open the photo')} className={`block w-full aspect-[4/3] rounded-[7px] overflow-hidden ${no ? 'opacity-30' : ''} ${ring}`}><Thumb id={p.id} alt="" turn={1} /></button>
            <p className={`mt-1 text-[13px] ${no ? 'text-[var(--text-faint)]' : ''}`}>{p.note && <span className="block [overflow-wrap:anywhere]">{p.note}</span>}<span className="text-[var(--text-dim)] tabular-nums">{p.at ? hourText(p.at, lang) : t('No date')}</span></p>
            <button type="button" onClick={() => setOff((s) => { const n = new Set(s); if (!n.delete(p.id)) n.add(p.id); return n })} className={`min-h-[44px] sm:min-h-[26px] text-[13px] text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`}>{no ? t('Put it back') : t('Take it off')}</button></li> })}</ul></div>)}</div>)}</section>}
      {walkItems.length > 0 && <section className="mt-7"><h2 className="text-[17px] font-semibold tracking-[-0.01em]">{t('Walks')}</h2>{walkItems.map((x) => <p key={x} className="mt-1.5 text-[14.5px]">{x}</p>)}</section>}

      <div className="sticky bottom-[calc(72px+env(safe-area-inset-bottom))] md:bottom-0 mt-8 -mx-1 px-1 py-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] bg-[var(--bg)]"><Primary className={tap} disabled={making} onClick={() => void take('print')}>{t('Print it, or save it as PDF')}</Primary><Quiet className={tap} disabled={making} onClick={() => void take('file')}>{t('Save it for the phone')}</Quiet><Quiet className={tap} disabled={making} onClick={() => void take('text')}>{t('Copy as a message')}</Quiet><p role="status" className="text-[13.5px] text-[var(--text-dim)]">{making ? t('Making it…') : said || (off.size ? many('With {{n}} photo/With {{n}} photos', shown) : '')}</p></div>
    </article>
  )
}
const localNow = (): string => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 19) }
