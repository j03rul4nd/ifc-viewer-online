// What would change, before it does: their logo on both grounds, the colours that
// were read, what had to be moved to be read (with both colours), a true piece of
// the workspace in light and in dark, and a cover. Everything can be another.

import { useMemo, useState } from 'react'
import { MAX_NAME, type CompanyBrand } from '../../../../lib/brand/company-brand'
import { GROUNDS, movedOf, nearState, THEMES } from '../../../../lib/brand/accent'
import { coversOf } from '../../../../lib/brand/covers/six'
import type { Facts } from '../../../../lib/brand/dress'
import { COVERED, WORKS, type Doc, type Work } from '../../../../lib/brand/look'
import { inputClass, Field, Fold, Primary, Quiet, Toggle } from '../../ui'
import { Tick } from '../../kit/Bits'
import CoverSeen from './CoverSeen'
import { another, brandOf, type Draft } from './draft'
import Piece, { Mark } from './Piece'
import { useB, type Bt } from './strings'

export const workText = (t: Bt, w: Work): string => ({ architect: t('Architecture'), engineering: t('Engineering'), builder: t('Construction company'), site: t('Site management'), developer: t('Developer'), facilities: t('Building maintenance') })[w]
export const docText = (t: Bt, d: Doc): string => ({ client: t('Reports for the client'), minutes: t('Minutes of a version'), visit: t('Site visit reports'), issues: t('Lists of issues'), check: t('Checks of a model') })[d]
const ring = 'has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--focus-ring)]'
const Swatch = ({ hex }: { hex: string }) => <span aria-hidden className="inline-block align-[-2px] w-[14px] h-[14px] rounded-full border border-[var(--border-control)]" style={{ background: hex }} />

export default function Proposal({ draft: d, onChange, was, facts, title, busy, wrong, yes, onYes, onNo }: { draft: Draft; onChange: (d: Draft) => void; was: CompanyBrand | null; facts: Facts; title: string; busy: boolean; wrong: string; yes: string; onYes: () => void; onNo: () => void }) {
  const { t, lang } = useB(), [hand, setHand] = useState(false), brand = useMemo(() => brandOf(d, was), [d, was]), moved = useMemo(() => movedOf(d.accent), [d.accent]), state = nearState(d.accent), set = (c: Partial<Draft>): void => onChange({ ...d, ...c })
  const group = 'min-w-0', legend = 'mb-2 text-[13px] font-semibold'
  return (
    <div data-testid="brand-proposal">
      <div className="grid gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)] items-start">
        <div className="grid gap-7 min-w-0">
          <div className="grid gap-4 sm:grid-cols-2">{THEMES.map((x) => <figure key={x} className="min-w-0"><Piece theme={x} accent={d.accent} name={d.name} logo={d.logo} look={d} /><figcaption className="mt-1.5 text-[12px] text-[var(--text-dim)]">{x === 'light' ? t('In light') : t('In dark')}</figcaption></figure>)}</div>
          <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
            <Field label={t('Name')} hint={d.name.trim() ? undefined : t('It goes on the covers. Without it, only the logo.')}><input className={inputClass} value={d.name} maxLength={MAX_NAME} autoComplete="organization" onChange={(e) => set({ name: e.target.value })} /></Field>
            <Field label={d.guess ? t('What do you do? It chooses your covers.') : t('What you do')}><select className={inputClass} value={d.work} onChange={(e) => { const work = e.target.value as Work; set({ work, guess: false, cover: d.cover && coversOf(work)[0] }) }}>{WORKS.map((w) => <option key={w} value={w}>{workText(t, w)}</option>)}</select></Field>
          </div>
          <fieldset className={group}><legend className={legend}>{t('Main colour')}</legend>
            <div className="flex flex-wrap items-center gap-2">{[...new Set([...d.accents, d.accent])].map((c) => <label key={c} title={c} className={`w-[44px] h-[44px] sm:w-[34px] sm:h-[34px] grid place-items-center rounded-full cursor-pointer border-2 ${c === d.accent ? 'border-[var(--text)]' : 'border-transparent'} ${ring}`}><input type="radio" name="brand-accent" className="sr-only" aria-label={c} checked={c === d.accent} onChange={() => set({ accent: c })} /><span aria-hidden className="w-[28px] h-[28px] rounded-full border border-[var(--border-control)]" style={{ background: c }} /></label>)}
              {hand ? <input type="color" autoFocus aria-label={t('Another colour')} value={d.accent} onChange={(e) => set({ accent: e.target.value })} className="h-[44px] sm:h-[34px] w-[56px] rounded-[8px] border border-[var(--border-control)] bg-transparent" /> : <Quiet onClick={() => setHand(true)}>{t('Another colour')}</Quiet>}</div>
            {moved.length > 0 && <ul data-testid="brand-moved" className="mt-3 grid gap-1.5 text-[13px] text-[var(--text-dim)]">{moved.map((m) => <li key={m.theme}><Swatch hex={m.from} /> <span aria-hidden>→</span> <Swatch hex={m.to} /> <span className="ml-1">{m.only ? (m.theme === 'light' ? t('In light, text in your colour is a bit darker, so that it can be read.') : t('In dark, text in your colour is a bit lighter, so that it can be read.')) : m.theme === 'light' ? t('In light, your colour is a bit darker, so that it can be read.') : t('In dark, your colour is a bit lighter, so that it can be read.')}</span></li>)}</ul>}
            {state === 'danger' && <p className="mt-2 text-[13px] text-[var(--text-dim)]">{t('Your colour is close to the one of the serious problems. They keep theirs, with their sign and their word.')}</p>}
            {d.busy && <p className="mt-2 text-[13px] text-[var(--text-dim)]">{t('Your logo is on a photo: its colours are the ones of the photo, so the buttons are in ink. With the logo alone it would be better.')}</p>}
            {!!d.took && (d.took.code > 0 || d.took.out > 0) && <p className="mt-2 text-[13px] text-[var(--text-dim)]" data-testid="brand-took">{t('The file had more than a drawing in it (code or links to other sites). Only the drawing was kept.')}</p>}
          </fieldset>
          {d.logo && <figure className="min-w-0"><div className="grid grid-cols-2 gap-3">{THEMES.map((x) => <div key={x} className="h-[96px] grid place-items-center p-4 rounded-[8px] border border-[var(--border)]" style={{ background: x === 'light' ? '#ffffff' : GROUNDS.dark.bg }}><Mark logo={d.logo!} look={d} ground={x === 'light' ? '#ffffff' : GROUNDS.dark.bg} className="max-h-[56px] max-w-full" /></div>)}</div><figcaption className="mt-1.5 text-[12px] text-[var(--text-dim)]">{t('Your logo on white and on dark')}</figcaption></figure>}{/* theme-allow-color: paper */}
          <Fold label={t('Where it goes')} open={!d.workspace || d.on.length < COVERED.length}>
            <label className="flex items-center gap-3 py-2 cursor-pointer"><Toggle checked={d.workspace} onChange={(workspace) => set({ workspace })} label={t('Also in the workspace')} /><span aria-hidden className="text-[13px]">{t('Also in the workspace')}</span></label>
            <p className="mt-2 text-[13px] text-[var(--text-dim)]">{t('With a cover:')}</p>{COVERED.map((x) => <Tick key={x} checked={d.on.includes(x)} onChange={(v) => set({ on: v ? [...d.on, x] : d.on.filter((y) => y !== x) })}>{docText(t, x)}</Tick>)}
          </Fold>
        </div>
        <fieldset className={group}><legend className={legend}>{t('Cover')}</legend>
          {d.cover ? <CoverSeen brand={brand} facts={facts} title={title} lang={lang} label={t('How the cover looks')} className="shadow-[var(--shadow-card,0_1px_3px_rgb(0_0_0/.12))]" /> : <p className="py-10 text-center text-[13px] text-[var(--text-dim)]">{t('Your papers go without a cover.')}</p>}
          <div className="mt-3 grid grid-cols-3 gap-2">{[...coversOf(d.work), ''].map((c, i) => <label key={c || '-'} className={`relative block rounded-[6px] p-1 cursor-pointer border-2 ${c === d.cover ? 'border-[var(--text)]' : 'border-transparent'} ${ring}`}><input type="radio" name="brand-cover" className="sr-only" checked={c === d.cover} aria-label={c ? t('Cover {{n}}', { n: i + 1 }) : t('Without a cover')} onChange={() => set({ cover: c })} />{c ? <CoverSeen brand={{ ...brand, look: { ...brand.look!, cover: c } }} facts={facts} title={title} lang={lang} label={t('Cover {{n}}', { n: i + 1 })} /> : <span aria-hidden className="grid place-items-center text-center w-full aspect-[210/297] border border-dashed border-[var(--border-control)] p-1 text-[12px] leading-tight text-[var(--text-dim)]">{t('Without a cover')}</span>}</label>)}</div>
        </fieldset>
      </div>
      <div className="sticky z-10 bottom-[calc(60px+env(safe-area-inset-bottom))] md:bottom-0 mt-8 py-3 flex flex-wrap items-center gap-2 border-t border-[var(--border)] bg-[var(--bg)]">
        <Primary busy={busy && t('Saving…')} onClick={onYes} disabled={!d.name.trim() && !d.logo}>{yes}</Primary><Quiet onClick={() => onChange(another(d))}>{t('Another')}</Quiet><Quiet onClick={onNo}>{t('Leave it as it is')}</Quiet>
        {wrong && <p role="alert" className="basis-full text-[13px] text-[var(--danger)]">{wrong}</p>}
      </div>
    </div>
  )
}
