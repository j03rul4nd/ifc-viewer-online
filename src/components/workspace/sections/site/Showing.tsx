// What of a walk is shown to a client: some places, a few words for each one,
// and what has to be covered. It ends in a file, and nothing is sent.

import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { loadCompanyBrand } from '../../../../lib/brand/company-brand'
import { MOST_PICKS, type Show } from '../../../../lib/evidence/covers'
import { turned, type Gaze } from '../../../../lib/evidence/sphere'
import { wsLocale } from '../../i18n'
import { Primary, Quiet } from '../../ui'
import { listText } from '../round/clash/strings'
import { useS } from './strings'
import { localNow, shortText } from './words'
import type { WalkStop } from './walk-html'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus-ring)]', tap = '!h-[44px] sm:!h-[34px]'
/** With few of them, wider: a phone shows a small part of the turn on all its screen. */
const wideFor = (n: number): number => (n <= 12 ? 3072 : 2048)

export interface Stop { when: string; place: string; centre: number; level: string | null; at: { x: number; y: number } | null }

export default function Showing({ title, show, proof, centre, look, covering, onCovering, everywhere, onEverywhere, stopOf, drawn, onTell, onGo, onDone, levelName }: {
  levelName: (level: string) => string;
  title: string; show: Show; /** The picture that is open. */ proof: string; centre: number; look: Gaze
  covering: boolean; onCovering: (on: boolean) => void; everywhere: boolean; onEverywhere: (on: boolean) => void; stopOf: (proof: string) => Stop | null; /** The lines of a level, when its model has them. */ drawn: (level: string) => { name: string; lines: ArrayLike<number>; origin: readonly [number, number] } | null
  onTell: (s: Show) => void; onGo: (proof: string) => void; onDone: () => void
}) {
  const { t, many } = useS(), lang = wsLocale(), mine = show.picks.find((p) => p.proof === proof), [checked, setChecked] = useState(''), [making, setMaking] = useState(0), [said, setSaid] = useState('')
  // What was looked at is this, and not what is chosen later.
  const sig = JSON.stringify([show.picks.map((p) => p.proof), show.covers]), sure = checked === sig
  const add = (): void => onTell({ ...show, picks: [...show.picks, { proof, deg: turned(look.deg - centre), up: look.up, field: look.field, text: '' }] })
  const change = (p: string, set: Partial<Show['picks'][number]>): void => onTell({ ...show, picks: show.picks.map((x) => (x.proof === p ? { ...x, ...set } : x)) })
  const make = async (): Promise<void> => {
    setSaid(''); setMaking(1)
    try {
      const [{ pictureFor }, { pathOf, walkHtml }] = await Promise.all([import('./walk-file'), import('./walk-html')]), stops: WalkStop[] = [], gone: string[] = []
      const levels = [...new Set(show.picks.flatMap((p) => stopOf(p.proof)?.level ?? []))], plans = levels.flatMap((level) => { const d = drawn(level), x = d && pathOf(d.lines, d.origin, show.picks.flatMap((p) => { const s = stopOf(p.proof); return s?.level === level && s.at ? [s.at] : [] })); return d && x ? [{ key: level, name: d.name, x }] : [] })
      const bare = levels.filter((l) => !plans.some((x) => x.key === l) && show.picks.some((p) => { const s = stopOf(p.proof); return s?.level === l && s.at }))
      for (const p of show.picks) {
        const s = stopOf(p.proof), i = await pictureFor(p, show.covers, wideFor(show.picks.length)); setMaking((n) => n + 1)
        if (!s || !i) { gone.push(s?.when ?? '?'); continue }
        const plan = s.level && s.at ? plans.findIndex((x) => x.key === s.level) : -1, at = plan >= 0 ? plans[plan].x.at(s.at!) : { x: 0, y: 0 }
        stops.push({ ...i, when: s.when, place: s.place, text: p.text.trim(), deg: p.deg, up: p.up, field: p.field, centre: s.centre, plan: plan >= 0 ? plan : null, ...at })
      }
      if (!stops.length) { setSaid(t('It could not be made. Try again.')); return }
      const own = loadCompanyBrand(), html = walkHtml({ title, sub: many('{{n}} photo/{{n}} photos', stops.length), stops, plans: plans.map((p) => ({ level: p.name, w: p.x.w, h: p.x.h, path: p.x.path })), foot: t('Made on {{day}}. The places on the plan are approximate: a 360 photo is to look at, not to measure.', { day: shortText(localNow(), lang) }), words: { before: t('Picture before'), next: t('Next picture'), drag: t('Drag to look around') } }, { studio: own?.name ?? '', logo: own?.logo ?? null }, lang)
      const b = new Blob([html], { type: 'text/html' }), url = URL.createObjectURL(b), a = document.createElement('a'); a.href = url; a.download = `${title.replace(/[\\/:*?"<>|]+/g, ' ').trim()}.html`; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60_000)
      setSaid([t('Saved in your downloads: one file of {{n}} MB. Send it as you like: it was not uploaded anywhere.', { n: (b.size / 1e6).toLocaleString(lang, { maximumFractionDigits: 1 }) }), bare.length && t('Without its plan: {{list}}. The plan of that level is a picture, and only the lines of a plan go in the file.', { list: listText(lang, bare.map((l) => levelName(l))) }), gone.length && many('{{n}} is not in it: its picture is not in this browser./{{n}} are not in it: their pictures are not in this browser.', gone.length)].filter(Boolean).join(' '))
    } catch { setSaid(t('It could not be made. Try again.')) } finally { setMaking(0) }
  }
  return (
    <div data-testid="site-showing" className="mt-3">
      <div className="flex flex-wrap gap-2">
        {mine ? <Quiet className={tap} onClick={() => change(proof, { deg: turned(look.deg - centre), up: look.up, field: look.field })}>{t('Begin looking this way')}</Quiet> : <Primary className={tap} disabled={show.picks.length >= MOST_PICKS} onClick={add}>{t('Show this place')}</Primary>}
        <Quiet className={tap} aria-pressed={covering} onClick={() => onCovering(!covering)}>{covering ? t('That is all') : t('Cover somebody')}</Quiet>
      </div>
      {covering && <p role="status" className="mt-2 max-w-[62ch] text-[14px] leading-relaxed">{t('Press on what has to be covered. Bring it nearer for a smaller circle. Pressing a circle takes it off.')}</p>}
      {covering && <label className="mt-1 min-h-[44px] sm:min-h-[32px] flex items-center gap-2.5 text-[14px]"><input type="checkbox" checked={everywhere} onChange={(e) => onEverywhere(e.target.checked)} className="w-[18px] h-[18px] shrink-0 accent-[var(--accent)]" />{t('In all the pictures: for whoever carries the camera')}</label>}
      <h2 className="mt-5 text-[16px] font-medium">{show.picks.length ? many('{{n}} place to show/{{n}} places to show', show.picks.length) : t('No place chosen yet')}</h2>
      <ol className="mt-2 grid gap-2">{show.picks.map((p, i) => { const s = stopOf(p.proof); return (
        <li key={p.proof} className={`flex items-center gap-2 rounded-[8px] border px-2.5 py-2 ${p.proof === proof ? 'border-[var(--accent)]' : 'border-[var(--border)]'}`}>
          <button type="button" onClick={() => onGo(p.proof)} className={`min-h-[44px] sm:min-h-[32px] shrink-0 text-left text-[13.5px] tabular-nums text-[var(--accent-text)] hover:underline rounded-[5px] ${ring}`}>{i + 1}. {s ? [s.when, s.place].filter(Boolean).join(' · ') : ''}</button>
          <input key={p.text} defaultValue={p.text} maxLength={200} aria-label={t('What is seen here')} placeholder={t('What is seen here')} onBlur={(e) => { if (e.target.value !== p.text) change(p.proof, { text: e.target.value }) }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} className={`min-w-0 flex-1 h-11 sm:h-8 rounded-[7px] border border-[var(--border-control)] bg-[var(--surface)] px-2.5 text-[14px] ${ring}`} />
          <button type="button" aria-label={t('Take it off')} onClick={() => onTell({ ...show, picks: show.picks.filter((x) => x !== p) })} className={`w-11 h-11 sm:w-8 sm:h-8 shrink-0 grid place-items-center rounded-[7px] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] ${ring}`}><Trash2 size={15} aria-hidden /></button>
        </li>) })}</ol>
      {show.picks.length > 0 && <label className="mt-4 flex items-start gap-2.5 max-w-[62ch] text-[14.5px] leading-relaxed"><input type="checkbox" checked={sure} onChange={(e) => setChecked(e.target.checked ? sig : '')} className="mt-1 w-[18px] h-[18px] shrink-0 accent-[var(--accent)]" /><span>{t('I have looked all around in each one, and nobody is seen that should not be.')}</span></label>}
      <div className="mt-4 flex flex-wrap items-center gap-2">{show.picks.length > 0 && <Primary className={tap} disabled={!sure || making > 0} onClick={() => void make()}>{making ? t('Making it: {{n}} of {{of}}', { n: Math.min(making, show.picks.length), of: show.picks.length }) : t('Save the file for the client')}</Primary>}<Quiet className={tap} onClick={onDone}>{t('Back to the walk')}</Quiet></div>
      {said && <p role="status" data-testid="site-showing-said" className="mt-3 max-w-[62ch] text-[14px] leading-relaxed">{said}</p>}
    </div>
  )
}
