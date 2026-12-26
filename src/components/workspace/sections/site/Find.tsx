// A thing of the work by its name: "P05", "pier P05". Of a bridge seen from above
// not everything can be pressed, and who inspects it knows how each thing is called.

import { useId, useState } from 'react'
import { inputClass } from '../../ui'
import { classText } from '../round/viewer/clash-strings'
import { useS } from './strings'

export interface Found { id: string; g: string; /** Its class. */ c?: string; name: string; /** Its kind and its part. */ part: string }
/** What holds a work up is what is looked at first: a pier has the same name as its bearings and its joints. */
const RANK: ReadonlyArray<RegExp> = [/COLUMN|PIER|ABUTMENT|WALL/i, /BEAM|SLAB|FOOTING|PILE/i], rank = (c: string): number => { const i = RANK.findIndex((x) => x.test(c)); return i < 0 ? RANK.length : i }
/** Of a bridge, a slab is not of a storey. */
export const kindText = (lang: string, c: string): string => classText(lang, /^IFCSLAB/i.test(c) ? 'IfcDeckSlab' : c, 'label')
/** "A00 (abutment)": who inspects it asks for the abutment, and the file only calls it A00. */
export const partText = (lang: string, e: { part?: string; pk?: string }): string => (e.part ? (e.pk ? `${e.part} (${classText(lang, e.pk, 'label')})` : e.part) : '')
const SHOWN = 8, bare = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
/** Every word has to be there, in its name, its kind or its part. The ones whose name begins so go first. */
export function findThings(all: readonly Found[], asked: string): Found[] {
  const words = bare(asked).split(/\s+/).filter(Boolean); if (!words.length) return []
  return all.filter((x) => { const s = bare(`${x.name} ${x.part}`); return words.every((w) => s.includes(w)) }).sort((a, b) => rank(a.c ?? '') - rank(b.c ?? '') || Number(bare(b.name).startsWith(words[0])) - Number(bare(a.name).startsWith(words[0])) || a.name.localeCompare(b.name, undefined, { numeric: true }))
}

export function FoundList({ list, onPick }: { list: readonly Found[]; onPick: (x: Found) => void }) {
  const { t } = useS(), [every, setEvery] = useState(false), button = 'w-full text-left py-1 min-h-[44px] sm:min-h-[30px] text-[14px] hover:bg-[var(--surface-2)] rounded-[5px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
  return <ul data-testid="site-found" className="mt-1.5 max-h-[320px] overflow-y-auto">{list.slice(0, every ? 200 : SHOWN).map((x) => <li key={x.id}><button type="button" onClick={() => onPick(x)} className={button}><span className="text-[var(--accent-text)]">{x.name}</span>{x.part && <span className="text-[var(--text-dim)]"> · {x.part}</span>}</button></li>)}
    {list.length > SHOWN && !every && <li><button type="button" onClick={() => setEvery(true)} className={`${button} text-[var(--accent-text)]`}>{t('Show more ({{n}})', { n: list.length - SHOWN })}</button></li>}</ul>
}

/** With its own box, where there is no other one. */
export default function Find({ all, onPick }: { all: readonly Found[]; onPick: (x: Found) => void }) {
  const { t } = useS(), id = useId(), [q, setQ] = useState(''), list = findThings(all, q)
  return <div className="mt-2 max-w-[420px]"><label htmlFor={id} className="block text-[13.5px] text-[var(--text-dim)]">{t('Look for it by its name')}</label><input id={id} data-testid="site-find" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" className={`${inputClass} mt-1`} />
    {q.trim().length > 1 && (list.length ? <FoundList list={list} onPick={(x) => { setQ(''); onPick(x) }} /> : <p role="status" className="mt-1.5 text-[13.5px]">{t('Nothing is called like that.')}</p>)}</div>
}
