// "Make it yours": three questions, each one can be skipped, and beside them how
// it would be. Nothing is written until the end, and it goes back in one press.

import { useEffect, useMemo, useRef, useState } from 'react'
import { useStoredCompanyBrand } from '../../../../hooks/useCompanyBrand'
import { draft as kept, keepDraft } from '../../../../lib/workspace/keep/draft'
import { guess, wordsOf } from '../../../../lib/workspace/theirs/my-words'
import { KIT, kitFields, kitMoves, KITS, kitSteps, kitWord, takeKit, takenBy, type KitId, type Picked } from '../../../../lib/workspace/theirs/kits'
import { TERMS, type Word } from '../../../../lib/workspace/theirs/terms'
import { Tick } from '../../kit/Bits'
import { useTh, type Tht } from '../../theirs/strings'
import { useTheirs } from '../../theirs/use'
import { inputClass, Primary, Quiet } from '../../ui'
import { kindName, onName } from './Fields'
import Preview from './Preview'
import type { Saved } from './save'
import { cap, oursOne } from './Words'
import type { Cells } from '../../../../lib/workspace/theirs/store'

export const kitName = (t: Tht, k: KitId): string => (k === 'architect' ? t('Architects’ office') : k === 'engineering' ? t('Engineering') : k === 'builder' ? t('Builder') : k === 'siteDirection' ? t('Site direction') : k === 'developer' ? t('Developer') : t('Building maintenance'))
export interface Half { at: 1 | 2; kit: KitId | null; steps: boolean; order: boolean; fields: string[]; words: Record<string, Word>; word: string }
export const HALF = 'make-ours'

/** What the beginning of a trade fills in, over nothing that was said already. */
function beginning(c: Cells, k: KitId, lang: string): Pick<Half, 'kit' | 'steps' | 'order' | 'fields' | 'words'> {
  const l = lang.slice(0, 2), taken = takenBy(c, k, lang), said = wordsOf(c)
  return { kit: k, steps: true, order: kitMoves(k), fields: kitFields(k, lang).filter((f) => !taken.fields.has(f.id)).map((f) => f.id), words: Object.fromEntries(KIT[k].words.flatMap((x) => { const w = kitWord(k, x, lang); return w && !said[x]?.[l] ? [[x, w] as const] : [] })) }
}
/** The trade was already said beside the logo: it is not asked as if it had not been. */
const tradeOf = (work?: string): KitId | null => { const k = work === 'site' ? 'siteDirection' : work; return KITS.find((x) => x === k) ?? null }

export default function Make({ saved, onEnd, onLogo }: { saved: Saved; onEnd: (done: boolean) => void; onLogo: () => void }) {
  const { t, lang } = useTh(), l = lang.slice(0, 2), c = useTheirs(), brand = useStoredCompanyBrand(), [h, setH] = useState<Half>(() => { const old = kept<Half>(HALF), k = tradeOf(brand?.look?.work), first: Half = { at: 1, kit: null, steps: true, order: true, fields: [], words: {}, word: '' }; if (old || !k) return old ?? first; const b = beginning(c, k, lang); return { ...first, ...b, word: b.words.issue?.one ?? '' } }), title = useRef<HTMLHeadingElement>(null)
  const set = (x: Partial<Half>): void => setH((y) => { const n = { ...y, ...x }; keepDraft(HALF, n); return n })
  useEffect(() => { title.current?.focus({ preventScroll: true }); title.current?.scrollIntoView?.({ block: 'nearest' }) }, [h.at])
  const { kit } = h, had = useMemo(() => (kit ? takenBy(c, kit, lang) : null), [c, kit, lang]), said = wordsOf(c), issue = TERMS.find((x) => x.id === 'issue')!, ours = oursOne(issue, l)[0]
  const choose = (k: KitId): void => { if (k === kit) { set({ kit: null, fields: [], words: {} }); return } const b = beginning(c, k, lang); set({ ...b, word: b.words.issue?.one ?? h.word }) }
  const written = h.word.trim(), words = { ...h.words }
  if (written && written.toLowerCase() !== ours.toLowerCase()) words.issue = h.words.issue?.one === written ? h.words.issue : { one: written, ...guess(l, written) }; else delete words.issue
  const picked: Picked = { words, steps: h.steps, order: h.order, fields: new Set(h.fields) }, next = takeKit(c, kit, picked, lang), any = Object.keys(next).length > 0
  const end = (): void => { if (saved.save(next, any ? t('It is yours now.') : t('Nothing has changed.'))) { keepDraft(HALF, null); onEnd(any) } }
  const chips = [ours, ...new Set(KITS.flatMap((k) => kitWord(k, 'issue', lang)?.one ?? []))], h2 = 'text-[20px] font-semibold leading-tight outline-none'
  return (
    <div data-testid="make-ours" className="grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,380px)] items-start">
      <div className="min-w-0">
        <p className="mb-1 text-[12px] text-[var(--text-dim)]">{t('{{n}} of {{of}}', { n: h.at, of: 2 })}{brand?.logo ? ` · ${t('Your logo is already here')}` : <> · <button type="button" onClick={onLogo} className="min-h-[var(--tap,28px)] text-[var(--accent-text)] hover:underline underline-offset-4 rounded-[6px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{t('Your logo first')}</button></>}</p>
        {h.at === 1 ? <>
          <h2 ref={title} tabIndex={-1} className={h2}>{t('What do you do?')}</h2>
          <p className="mt-1 text-[13px] text-[var(--text-dim)]">{t('A beginning of ours for each trade. You take off what you do not want, and change it whenever you like.')}</p>
          <div role="group" aria-label={t('What do you do?')} className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2">{KITS.map((k) => <button key={k} type="button" aria-pressed={kit === k} data-kit={k} onClick={() => choose(k)} className={`min-h-[56px] px-3 py-2 text-left text-[13px] font-medium rounded-[8px] [overflow-wrap:anywhere] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${kit === k ? 'bg-[var(--chosen)] ring-1 ring-inset ring-[var(--accent)]' : 'bg-[var(--soft)] hover:bg-[var(--soft-2)]'}`}>{kitName(t, k)}</button>)}</div>
          {kit && had && <div className="mt-5" data-testid="kit-list">
            {had.steps ? <p className="text-[13px] text-[var(--text-dim)] py-1.5">{t('Your steps stay as you have them.')}</p> : <Tick checked={h.steps} onChange={(steps) => set({ steps })} why={kitSteps(kit, lang).map((s) => s.name).join(' · ')}>{t('The steps of the work')}</Tick>}
            {kitFields(kit, lang).map((f) => (had.fields.has(f.id) ? null : <Tick key={f.id} checked={h.fields.includes(f.id)} onChange={(on) => set({ fields: on ? [...h.fields, f.id] : h.fields.filter((x) => x !== f.id) })} why={[kindName(t, f.kind), f.on.map((o) => onName(t, o)).join(', ')].join(' · ')}>{t('Field: {{name}}', { name: f.name })}</Tick>))}
            {!kitMoves(kit) ? null : had.order ? <p className="text-[13px] text-[var(--text-dim)] py-1.5">{t('Your first page stays as you have it.')}</p> : <Tick checked={h.order} onChange={(order) => set({ order })}>{t('What you see first in Today')}</Tick>}
            {Object.entries(h.words).filter(([k]) => k !== 'issue').map(([k, w]) => <Tick key={k} checked onChange={() => { const { [k]: _, ...rest } = h.words; set({ words: rest }) }}>{t('“{{ours}}” is called “{{theirs}}”', { ours: cap(oursOne(TERMS.find((x) => x.id === k)!, l)[0], l), theirs: w.one })}</Tick>)}
          </div>}
          <div className="mt-6 flex flex-wrap gap-2">{kit ? <Primary onClick={() => set({ at: 2 })}>{t('Next')}</Primary> : <Quiet onClick={() => set({ at: 2 })}>{t('Skip it')}</Quiet>}<Quiet onClick={() => { keepDraft(HALF, null); onEnd(false) }}>{t('Not now')}</Quiet></div>
        </> : <>
          <h2 ref={title} tabIndex={-1} className={h2}>{t('What do you call an issue?')}</h2>
          <p className="mt-1 text-[13px] text-[var(--text-dim)]">{t('Something that has to be put right. The rest of the words are in the settings.')}</p>
          <div role="group" aria-label={t('What do you call an issue?')} className="mt-4 flex flex-wrap gap-2">{chips.map((w) => { const on = (written || ours).toLowerCase() === w.toLowerCase(); return <button key={w} type="button" aria-pressed={on} onClick={() => set({ word: w === ours ? '' : w })} className={`min-h-[44px] sm:min-h-[34px] px-3.5 text-[13px] font-medium rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${on ? 'bg-[var(--chosen)] ring-1 ring-inset ring-[var(--accent)]' : 'bg-[var(--soft)] hover:bg-[var(--soft-2)]'}`}>{cap(w, l)}</button> })}</div>
          <label className="mt-4 block text-[12px] text-[var(--text-dim)]">{t('Or in your words')}<input value={h.word} maxLength={40} onChange={(e) => set({ word: e.target.value })} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); end() } }} className={`${inputClass} mt-1 max-w-[280px] block`} /></label>
          {said.issue?.[l] && <p className="mt-2 text-[13px] text-[var(--text-dim)]">{t('You already call it “{{name}}”: that one stays.', { name: said.issue[l]!.one })}</p>}
          <div className="mt-6 flex flex-wrap gap-2"><Primary onClick={end}>{any ? t('This is ours') : t('Leave it as it is')}</Primary><Quiet onClick={() => set({ at: 1 })}>{t('Back')}</Quiet></div>
        </>}
      </div>
      <Preview words={{ ...Object.fromEntries(Object.entries(said).flatMap(([k, w]) => (w[l] ? [[k, w[l]!]] : []))), ...words }} steps={kit && h.steps && !had?.steps ? kitSteps(kit, lang) : null} fields={kit ? kitFields(kit, lang).filter((f) => h.fields.includes(f.id)) : []} order={kit && h.order && !had?.order ? kit : null} />
    </div>
  )
}
