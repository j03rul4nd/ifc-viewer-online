// The one door: an address or a file. It says what it is and shows it in its
// place; when it cannot be, it says why and what to ask. Nobody has to know what
// a WMS is.

import { useEffect, useRef, useState } from 'react'
import { hostOf, isWrong, whatIs, type What, type Wrong } from '../../../../lib/evidence/own/what'
import type { World } from '../../../../lib/evidence/world'
import HelpButton from '../../help/HelpButton'
import { fmtInt, Fold, inputClass, Primary, Quiet } from '../../ui'
import { useS } from '../site/strings'
import { noLandText } from '../site/Lands'
import { metres } from '../site/words'
import Keep from './Keep'
import { askText, kindText, noFileText, noThingsText, reachText, wrongText } from './say'
import { useO } from './strings'
import { sorted, tryDrawing, tryLand, tryMap, tryThings, type Loose, type Trial } from './trial'

const RADII = [200, 500, 2000], ACCEPT = '.png,.jpg,.jpeg,.webp,.tif,.tiff,.svg,.pdf,.dxf,.pgw,.jgw,.tfw,.wld,.pngw,.jpgw,.tifw,.prj,.geojson,.json,.gpkg,.zip,.kml,.kmz,.gpx,.gml'
/** What came by dropping, by pasting or from the button; a new one each time. */
export interface Dropped { files: File[] }

export default function Door({ at, epsg, trial, dropped, onTaken, onTrial, onLoose, onKeep, onPress }: {
  at: World; /** The system of the model, for the drawings that do not say theirs. */ epsg: string | null; trial: Trial | null; dropped: Dropped | null
  onTrial: (t: Trial | null) => void; /** It has what was dropped: it is not given again. */ onTaken: () => void; onLoose: (l: Loose) => void; onKeep: (t: Trial, name: string, rest: boolean) => Promise<boolean>; onPress: () => void
}) {
  const w = useO(), { t, many, lang } = w, { t: s } = useS(), [text, setText] = useState(''), [busy, setBusy] = useState(''), [what, setWhat] = useState<What | null>(null), [item, setItem] = useState(-1), [radius, setRadius] = useState(RADII[0]), [bad, setBad] = useState<{ text: string; ask: string } | null>(null), [rest, setRest] = useState(0)
  /** Only the last thing that was asked for counts. */
  const turn = useRef(0), box = useRef<HTMLInputElement>(null), file = useRef<HTMLInputElement>(null); useEffect(() => () => { turn.current = -1 }, [])
  const begin = (say: string, all = true): number => { onTrial(null); setBad(null); setBusy(say); if (all) { setWhat(null); setItem(-1); setRest(0) } return ++turn.current }
  const wrong = (x: Wrong): void => setBad({ text: wrongText(x, w, s), ask: askText(x, w) })
  const end = (n: number, f: () => void): void => { if (turn.current === n) { setBusy(''); f() } }
  const leave = (): void => { turn.current++; onTrial(null); setWhat(null); setBad(null); setBusy(''); setText(''); setRest(0); box.current?.focus() }

  const show = async (x: What, i: number): Promise<void> => {
    setItem(i); const one = x.items[i]; if (x.draws !== 'picture' || !one) return
    const n = begin(t('Looking at how it is in your place…'), false), r = await tryMap(x, one, at).catch(() => 'silent' as const)
    end(n, () => (typeof r === 'string' ? wrong({ why: r, host: x.host }) : onTrial(r)))
  }
  const look = async (as?: 'WFS' | 'WMS'): Promise<void> => {
    const n = begin(t('Asking {{host}} what it is…', { host: hostOf(text.trim()) || '…' })), x = await whatIs(text, at, as).catch((): Wrong => ({ why: 'silent', host: hostOf(text.trim()) })); if (turn.current !== n) return
    setBusy(''); if (isWrong(x)) { wrong(x); return }
    // What is of here goes first; the first one is seen without asking for it.
    const rank = (i: What['items'][number]): number => (i.reach?.here ? 0 : i.reach ? 2 : 1), sortedItems = [...x.items].sort((a, b) => rank(a) - rank(b)), y = { ...x, items: sortedItems }; setWhat(y)
    if (sortedItems[0] && rank(sortedItems[0]) < 2) void show(y, 0)
  }
  const bring = async (): Promise<void> => {
    const one = what?.items[item]; if (!what || !one) return
    const n = begin(t('Bringing what is around the project…'), false), r = await tryThings(what, one, at, radius).catch(() => 'silent' as const)
    end(n, () => (typeof r === 'string' ? setBad({ text: noThingsText(r, metres(radius, lang), w, s), ask: '' }) : onTrial(r)))
  }
  const take = async (files: File[]): Promise<void> => {
    if (!files.length) return
    const { main, kind, beside, rest: more } = sorted(files), n = begin(main ? t('Reading {{name}}…', { name: main.name }) : ''), no = (why: Parameters<typeof noFileText>[0]): void => setBad({ text: noFileText(why, w, s), ask: '' }); setText(''); setRest(more)
    if (!main || (kind !== 'drawing' && kind !== 'data')) { end(n, () => no(main ? kind as 'scan' | 'model' | 'other' : 'beside')); return }
    if (kind === 'data') { const r = await tryLand(main).catch(() => 'not-land' as const); end(n, () => (typeof r === 'string' ? setBad({ text: noLandText(s, r), ask: '' }) : onTrial(r))); return }
    const r = await tryDrawing(main, beside, at, epsg).catch(() => 'broken' as const)
    end(n, () => (typeof r === 'string' ? no(r) : 'loose' in r ? onLoose(r.loose) : onTrial(r)))
  }
  useEffect(() => { if (dropped) { onTaken(); void take(dropped.files) } }, [dropped]) // eslint-disable-line react-hooks/exhaustive-deps

  const near = what?.items.filter((i) => !i.reach || i.reach.here) ?? [], far = (what?.items.length ?? 0) - near.length, one = what?.items[item], days = one?.times
  const day = (n: number): string => new Date(n).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }), dim = 'text-[13px] leading-snug text-[var(--text-dim)]'
  return (
    <div data-testid="own-door">
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) void look() }}>
        <div data-help-host><span className="flex items-center gap-1 mb-1 text-[12px] text-[var(--text-dim)]"><label htmlFor="own-at">{t('An address, or a file')}</label><HelpButton id="bring" name={t('An address, or a file')} /></span>
          <input id="own-at" ref={box} value={text} onChange={(e) => { setText(e.target.value); setBad(null) }} autoComplete="off" spellCheck={false} inputMode="url" placeholder="https://…" aria-describedby="own-at-says" className={inputClass} /></div>
        <p id="own-at-says" className={`mt-1.5 ${dim}`}>{t('What the town hall gave you, a drawing or a photo of the ground. Drop a file anywhere on the page. Whoever gives a map sees which area you look at.')}</p>
        <input ref={file} type="file" multiple accept={ACCEPT} className="sr-only" tabIndex={-1} aria-hidden data-testid="own-file" onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ''; void take(f) }} />
        <div className="mt-3 flex flex-wrap gap-2">{!trial && !(what && what.draws === 'data') && <Primary type="submit" disabled={!text.trim() || !!busy}>{t('See what it is')}</Primary>}{(trial || (what && what.draws === 'data')) && <Quiet type="submit" disabled={!text.trim() || !!busy}>{t('See what it is')}</Quiet>}<Quiet onClick={() => file.current?.click()}>{t('Choose a file')}</Quiet></div>
      </form>
      <p role="status" className={`mt-3 empty:hidden ${dim}`}>{busy}</p>
      {what && <div data-testid="own-what" className="mt-4 grid gap-2.5">
        <p className="text-[15px] leading-snug [overflow-wrap:anywhere]">{kindText(what, w)} {reachText(what, w)}</p>
        {near.length > 1 && <label className="block text-[12px] text-[var(--text-dim)]">{t('Which one?')}<select data-testid="own-item" value={item} onChange={(e) => { const i = Number(e.target.value); if (what.draws === 'data') { onTrial(null); setBad(null) } void show(what, i) }} className={`${inputClass} mt-1`}>{near.map((x, i) => <option key={x.id} value={i}>{x.title}</option>)}</select></label>}
        {!near.length && what.items.length > 0 && <Ask text={t('Hello. Which map service covers this place: {{place}}? The one that I have ({{host}}) is of another one.', { host: what.host, place: `${at.lat.toFixed(4)}, ${at.lon.toFixed(4)}` })} />}
        {near.length > 0 && far > 0 && <p className={dim}>{many('{{n}} more is of other places./{{n}} more are of other places.', far, { n: fmtInt(far) })}</p>}
        {days && <p className={dim}>{t('It has days, from {{a}} to {{b}}. What is seen is the one that its server gives by itself. Once it is kept, you can choose the day.', { a: day(days.first), b: day(days.last) })}</p>}
        {what.draws === 'data' && near.length > 0 && !trial && <form className="grid gap-2.5" onSubmit={(e) => { e.preventDefault(); if (!busy) void bring() }}>
          {what.kind !== 'geojson' && <label className="block text-[12px] text-[var(--text-dim)]">{t('How far around the project')}<select value={radius} onChange={(e) => setRadius(Number(e.target.value))} className={`${inputClass} mt-1`}>{RADII.map((r) => <option key={r} value={r}>{metres(r, lang)}</option>)}</select></label>}
          <div><Primary type="submit" disabled={!!busy}>{t('Put it on the map')}</Primary></div>
        </form>}
        {what.also === 'wfs' && <p className={dim}>{t('It may also give its data, to be measured and not only seen.')} <button type="button" onClick={() => void look('WFS')} className="text-[var(--accent-text)] hover:underline min-h-[44px] sm:min-h-0 rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{t('Look at its data')}</button></p>}
        {(what.fees || what.terms) && <Fold label={t('What it says about using it')}><p className={`${dim} [overflow-wrap:anywhere]`}>{[...new Set([what.fees, what.terms].filter(Boolean))].join(' · ')}</p></Fold>}
      </div>}
      {bad && <div data-testid="own-bad" className="mt-4 grid gap-2.5"><p role="alert" className="text-[15px] leading-snug">{bad.text}</p>
        {bad.ask && <Ask text={bad.ask} />}</div>}
      {rest > 0 && !busy && <p className={`mt-3 ${dim}`}>{many('{{n}} file more was dropped: they go one by one./{{n}} files more were dropped: they go one by one.', rest)}</p>}
      {trial && <Keep key={`${trial.as}|${trial.name}`} trial={trial} onSystem={(i) => trial.as === 'drawing' && onTrial({ ...trial, at: i })} onPress={onPress} onLeave={leave} onKeep={async (name, all) => { const ok = await onKeep(trial, name, all); if (ok) leave(); return ok }} />}
    </div>
  )
}

/** Ready to be copied and sent. */
function Ask({ text }: { text: string }) {
  const { t } = useO(), [copied, setCopied] = useState('')
  return <div className="rounded-[8px] bg-[var(--soft)] px-3 py-2.5"><p className="text-[12px] text-[var(--text-dim)]">{t('What to ask from whoever gave it to you')}</p><p data-testid="own-ask" className="mt-1 text-[13px] leading-snug select-text [overflow-wrap:anywhere]">{text}</p><Quiet className="mt-2" onClick={() => void navigator.clipboard?.writeText(text).then(() => setCopied(text), () => undefined)}>{copied === text ? t('Copied') : t('Copy it')}</Quiet></div>
}
