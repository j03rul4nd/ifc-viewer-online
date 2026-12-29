// A map of one's own: its address is read and tried on the place of the project
// before anything is kept, and when it does not work it says why.

import { useEffect, useRef, useState } from 'react'
import { hideKeys, keepKeys, keysOf, readGround, shareGround, tryGround, type NoGround, type OwnGround as Own, type Layer, type Tried } from '../../../../lib/evidence/own-ground'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { inputClass, Primary, Quiet } from '../../ui'
import HelpButton from '../../help/HelpButton'
import { useS } from './strings'

const size = '!h-[44px] sm:!h-[34px]'
export function noGroundText(t: ReturnType<typeof useS>['t'], why: NoGround): string {
  switch (why) {
    case 'not-a-map': return t('This is not the address of a map we can read. It can be one of tiles with {z}, {x} and {y}, a WMTS, a WMS or an ArcGIS service.')
    case 'not-https': return t('This address starts with http, and a browser only lets a page use https. Ask for the https one.')
    case 'offline': return t('There is no connection, so it cannot be tried now.')
    case 'silent': return t('That server does not answer, or it answers with a fault of its own.')
    case 'not-from-a-web': return t('That map works, but its server does not let web pages read it. Whoever runs it can allow it.')
    case 'unclear': return t('That server answers, but the browser does not let us see what it says. The key may be missing or wrong, the address may not be right, or it may not let web pages use its map.')
    case 'key': return t('That server asks for a key, or does not accept this one.')
    case 'other-crs': return t('That map only comes in other coordinates. It has to be in web Mercator, EPSG:3857.')
    case 'not-here': return t('It works, but it has nothing at the place of this project.')
    default: return t('That server answers, but not with a picture of a map.')
  }
}

/** Its key again, in a browser that does not have it. */
export function KeyAgain({ ground, onDone }: { ground: Own; onDone: () => void }) {
  const { t } = useS(), n = keysOf(ground.url), [keys, setKeys] = useState<string[]>(() => Array<string>(n).fill('')), [bad, setBad] = useState(false)
  return (
    <form className="mt-1 mb-2 pl-[26px] text-[13px]" onSubmit={(e) => { e.preventDefault(); if (keepKeys(ground.url, keys.map((k) => k.trim()))) onDone(); else setBad(true) }}>
      <p className="leading-snug text-[var(--text-dim)]">{t('Its key is not in this browser: keys do not travel with the project.')}</p>
      {keys.map((k, i) => <input key={i} type="password" autoComplete="off" value={k} onChange={(e) => setKeys(keys.map((x, j) => (j === i ? e.target.value : x)))} aria-label={n > 1 ? t('Key {{n}}', { n: i + 1 }) : t('Key')} placeholder={n > 1 ? t('Key {{n}}', { n: i + 1 }) : t('Key')} className={`${inputClass} mt-1.5 w-full`} />)}
      {bad && <p role="alert" className="mt-1 text-[var(--danger)]">{t('This browser could not keep the key.')}</p>}
      <Quiet type="submit" className={`mt-1.5 ${size}`} disabled={keys.some((k) => !k.trim())}>{t('Use this key')}</Quiet>
    </form>
  )
}

export default function OwnGround({ at, onKeep, onLeave }: { at: { lat: number; lon: number }; onKeep: (g: Own) => Promise<boolean>; onLeave: () => void }) {
  const { t, many } = useS(), [text, setText] = useState(''), [busy, setBusy] = useState(false), [why, setWhy] = useState<NoGround | null>(null), [read, setRead] = useState<{ layers: Layer[]; attribution: string } | null>(null), [found, setFound] = useState<{ layer: Layer; tried: Tried; picture: string } | null>(null), [name, setName] = useState(''), [credit, setCredit] = useState(''), [rest, setRest] = useState(false), [unsaved, setUnsaved] = useState(false), turn = useRef(0), first = useRef<HTMLInputElement>(null)
  useEffect(() => { first.current?.focus(); return () => { turn.current = -1 } }, [])
  useEffect(() => () => { if (found) URL.revokeObjectURL(found.picture) }, [found])
  /** Only the last one that was asked for counts. */
  const run = async (what: () => Promise<void>): Promise<void> => { setBusy(true); setWhy(null); setFound(null); await what().catch(() => setWhy('silent')); setBusy(false) }
  const test = async (layer: Layer, from: string, n: number): Promise<void> => {
    const r = await tryGround(layer, at)
    if (turn.current !== n) return
    if (typeof r === 'string') { setWhy(r); return }
    setFound({ layer, tried: r, picture: URL.createObjectURL(r.picture) })
    setName(layer.title || host(layer.template)); setCredit(from || host(layer.template))
  }
  const look = (): void => { const n = ++turn.current; setRead(null); void run(async () => { const r = await readGround(text); if (turn.current !== n) return; if (typeof r === 'string') { setWhy(r); return } setRead(r); if (r.layers.length === 1) await test(r.layers[0], r.attribution, n) }) }
  const keep = async (): Promise<void> => {
    if (!found) return
    const { url, keys } = hideKeys(found.layer.template), g: Own = { id: `own-${crypto.randomUUID()}`, name: name.trim() || host(url), url, attribution: credit.trim() || host(url), maxZoom: found.tried.maxZoom, side: found.tried.side, ...(found.layer.levels ? { levels: found.layer.levels } : {}), at: new Date().toISOString(), by: loadPerson() }
    if (!keepKeys(url, keys) || !(await onKeep(g))) { setUnsaved(true); return }
    if (rest) shareGround(g, true)
  }
  const label = 'block mt-2.5 text-[13px] text-[var(--text-dim)]'
  return (
    <div data-testid="site-own-ground" className="mt-2 pt-3 border-t border-[var(--border)]">
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim() && !busy) look() }}>
        <div data-help-host className="text-[13px] text-[var(--text-dim)]"><span className="flex items-center gap-1"><label htmlFor="own-ground-at">{t('Address of the map')}</label><HelpButton id="ground" name={t('Address of the map')} /></span><input id="own-ground-at" ref={first} value={text} onChange={(e) => { setText(e.target.value); setWhy(null) }} autoComplete="off" spellCheck={false} placeholder="https://…/{z}/{x}/{y}.png" className={`${inputClass} mt-1 w-full`} /></div>
        <div className="mt-2 flex flex-wrap gap-2"><Quiet type="submit" className={size} disabled={busy || !text.trim()}>{busy ? t('Trying it…') : t('Try it')}</Quiet><Quiet type="button" className={size} onClick={onLeave}>{t('Leave it')}</Quiet></div>
      </form>
      {why && <p role="alert" data-testid="site-own-why" className="mt-2.5 text-[13.5px] leading-snug">{noGroundText(t, why)}</p>}
      {read && read.layers.length > 1 && <label className={label}>{many('It has {{n}} map. Which one?/It has {{n}} maps. Which one?', read.layers.length)}<select defaultValue="" disabled={busy} onChange={(e) => { const l = read.layers[Number(e.target.value)], n = ++turn.current; if (l) void run(() => test(l, read.attribution, n)) }} className={`${inputClass} mt-1 w-full`}><option value="" disabled>{t('Choose')}</option>{read.layers.map((l, i) => <option key={`${l.name}${i}`} value={i}>{l.title || l.name}</option>)}</select></label>}
      {found && <form className="mt-3" onSubmit={(e) => { e.preventDefault(); void keep() }}>
        <img src={found.picture} alt={t('A piece of this map, where the project is')} className="block w-full h-[130px] object-cover rounded-[8px] border border-[var(--border)] bg-[var(--surface-2)]" />
        <label className={label}>{t('Name')}<input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className={`${inputClass} mt-1 w-full`} /></label>
        <label className={label}>{t('Whose it is, to be named on the map')}<input value={credit} maxLength={200} onChange={(e) => setCredit(e.target.value)} className={`${inputClass} mt-1 w-full`} /></label>
        <label className="mt-2 flex items-start gap-2 min-h-[44px] sm:min-h-[30px] py-1 text-[13.5px] cursor-pointer"><input type="checkbox" checked={rest} onChange={(e) => setRest(e.target.checked)} className="mt-0.5 accent-[var(--accent)]" />{t('Use it in my other projects too')}</label>
        {hideKeys(found.layer.template).keys.length > 0 && <p className="text-[12.5px] leading-snug text-[var(--text-dim)]">{t('Its key stays in this browser. It does not go into copies or links.')}</p>}
        {unsaved && <p role="alert" className="mt-1 text-[13px] text-[var(--danger)]">{t('It could not be saved, and nothing changed. Try again.')}</p>}
        <Primary type="submit" className={`mt-2 ${size}`}>{t('Keep this map')}</Primary>
      </form>}
    </div>
  )
}
const host = (url: string): string => { try { return new URL(url.replace(/[{}]/g, '')).hostname } catch { return '' } }
