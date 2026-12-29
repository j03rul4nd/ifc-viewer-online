// The company's own texts. Only empty places and what usually goes in each one,
// never a text of ours. Beside each, how it comes out in the newest project, and
// the blanks that nothing can fill.

import { useState } from 'react'
import type { CompanyBrand } from '../../../../lib/brand/company-brand'
import type { Facts } from '../../../../lib/brand/dress'
import { keepBrand } from '../../../../lib/brand/keep'
import { DOCS, type Doc } from '../../../../lib/brand/look'
import { blanksOf, fieldWord, FIELDS, fill, MAX_TEXT, MAX_TEXTS, TEXT_KINDS, typedKey, type OwnText, type TextKind } from '../../../../lib/brand/texts'
import { draft, keepDraft } from '../../../../lib/workspace/keep/draft'
import { inputClass, Fold, Primary, Quiet } from '../../ui'
import { docText } from './Proposal'
import { useB, type Bt } from './strings'

const kindText = (t: Bt, k: TextKind): string => ({ conditions: t('Conditions'), confidentiality: t('Confidentiality'), foot: t('Foot of each page'), signature: t('Signature'), legal: t('Legal notice') })[k]
const usual = (t: Bt, k: TextKind): string => ({ conditions: t('Until when it is valid, how it is paid, what is not included.'), confidentiality: t('Who may read it, and what they may not do with it.'), foot: t('Address, telephone, tax number.'), signature: t('Name, post and licence number of who signs.'), legal: t('What your lawyer asks to have in every paper.') })[k]
const LANGS = ['en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']
const own = (l: string): string => { const n = new Intl.DisplayNames([l], { type: 'language' }).of(l) ?? l; return n.charAt(0).toLocaleUpperCase(l) + n.slice(1) }

export default function Texts({ brand, facts, onFail }: { brand: CompanyBrand; facts: Facts; onFail: (e: 'full' | 'closed' | null) => void }) {
  const { t } = useB(), l = brand.texts ?? [], [open, setOpen] = useState<OwnText | null>(() => draft<OwnText>('brand-text'))
  const edit = (x: OwnText | null): void => { setOpen(x); keepDraft('brand-text', x) }
  const save = (next: OwnText[]): void => { const r = keepBrand({ ...brand, texts: next }); onFail(r.ok ? null : r.why); if (r.ok) edit(null) }
  const add = (kind: TextKind): void => edit({ id: `${kind}-${Date.now().toString(36)}`, kind, lang: '', doc: '', text: kind === 'foot' && !l.some((x) => x.kind === 'foot') ? brand.footer ?? '' : '' })
  return (
    <section className="mt-12" data-testid="brand-texts">
      <h2 className="text-[15px] font-semibold">{t('Your texts')}</h2><p className="mt-1 mb-3 max-w-[64ch] text-[13px] text-[var(--text-dim)]">{t('Write each one once and it goes in all your papers. The project, the client and the date fill themselves.')}</p>
      <ul className="divide-y divide-[var(--border)] border-y border-[var(--border)]">{TEXT_KINDS.map((k) => { const mine = l.filter((x) => x.kind === k); return (
        <li key={k} className="py-3">
          <div className="flex items-start gap-3"><div className="flex-1 min-w-0"><h3 className="text-[13px] font-medium">{kindText(t, k)}</h3>{!mine.length && open?.kind !== k && <p className="text-[13px] text-[var(--text-dim)]">{k === 'foot' && brand.footer ? brand.footer : usual(t, k)}</p>}</div>{open?.kind !== k && l.length < MAX_TEXTS && <Quiet aria-label={mine.length ? t('Another one: {{name}}', { name: kindText(t, k) }) : t('Write: {{name}}', { name: kindText(t, k) })} onClick={() => add(k)}>{mine.length ? t('Another one') : t('Write it')}</Quiet>}</div>
          {mine.filter((x) => x.id !== open?.id).map((x) => <button key={x.id} type="button" onClick={() => edit(x)} className="mt-1 block w-full min-h-[44px] sm:min-h-[28px] py-1 text-left rounded-[6px] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><span className="block text-[13px] line-clamp-2 whitespace-pre-line [overflow-wrap:anywhere]">{x.text}</span>{(x.lang || x.doc) && <span className="block text-[12px] text-[var(--text-dim)]">{[x.lang && own(x.lang), x.doc && docText(t, x.doc)].filter(Boolean).join(' · ')}</span>}</button>)}
          {open?.kind === k && <Writing key={open.id} x={open} facts={facts} company={brand.name} onChange={edit} onSave={() => save([...l.filter((y) => y.id !== open.id), ...(open.text.trim() ? [open] : [])])} onDelete={l.some((y) => y.id === open.id) ? () => save(l.filter((y) => y.id !== open.id)) : undefined} onClose={() => edit(null)} hint={usual(t, k)} label={kindText(t, k)} />}
        </li>) })}</ul>
    </section>
  )
}

function Writing({ x, facts, company, onChange, onSave, onDelete, onClose, hint, label }: { x: OwnText; facts: Facts; company: string; onChange: (x: OwnText) => void; onSave: () => void; onDelete?: () => void; onClose: () => void; hint: string; label: string }) {
  const { t, lang, many } = useB(), [el, setEl] = useState<HTMLTextAreaElement | null>(null), to = x.lang || lang
  const unknown = blanksOf(x.text, to).filter((b) => !b.field).map((b) => b.said), seen = fill(x.text, { project: facts.project, client: facts.client, version: facts.version, date: facts.date, who: facts.who, company, document: t('Report') }, to, Object.fromEntries(unknown.map((u) => [typedKey(u), '……'])))
  const put = (w: string): void => { const at = el?.selectionStart ?? x.text.length, end = el?.selectionEnd ?? at, s = `{${w}}`; onChange({ ...x, text: x.text.slice(0, at) + s + x.text.slice(end) }); requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(at + s.length, at + s.length) }) }
  return (
    <div className="mt-2 grid gap-3" data-testid="brand-writing">
      <textarea ref={setEl} autoFocus rows={4} maxLength={MAX_TEXT} aria-label={label} placeholder={hint} value={x.text} onChange={(e) => onChange({ ...x, text: e.target.value })} className={`${inputClass} !h-auto py-2 leading-relaxed`} />
      <div className="flex flex-wrap items-center gap-1.5"><span className="mr-1 text-[12px] text-[var(--text-dim)]">{t('It fills itself:')}</span>{FIELDS.map((f) => <Quiet key={f} onClick={() => put(fieldWord(f, to))}>{fieldWord(f, to)}</Quiet>)}</div>
      {/\{/.test(x.text) && <div className="text-[13px]"><p className="text-[12px] text-[var(--text-dim)]">{t('It will say')}</p><p className="mt-0.5 whitespace-pre-line [overflow-wrap:anywhere]" data-testid="brand-filled">{seen.text}</p></div>}
      {unknown.length > 0 && <p role="status" className="text-[13px]">{many('Nothing here knows what to put in “{{names}}”. You will be asked before printing./Nothing here knows what to put in: {{names}}. You will be asked before printing.', unknown.length, { names: unknown.join(', ') })}</p>}
      <Fold label={t('Only for some papers')} open={!!(x.lang || x.doc)}><div className="flex flex-wrap gap-3">
        <select aria-label={t('Language of the paper')} className={`${inputClass} sm:!w-[200px]`} value={x.lang} onChange={(e) => onChange({ ...x, lang: e.target.value })}><option value="">{t('In any language')}</option>{LANGS.map((l) => <option key={l} value={l}>{own(l)}</option>)}</select>
        <select aria-label={t('Which paper')} className={`${inputClass} sm:!w-[240px]`} value={x.doc} onChange={(e) => onChange({ ...x, doc: e.target.value as Doc | '' })}><option value="">{t('In any paper')}</option>{DOCS.map((d) => <option key={d} value={d}>{docText(t, d)}</option>)}</select></div></Fold>
      <div className="flex flex-wrap gap-2"><Primary onClick={onSave} disabled={!x.text.trim() && !onDelete}>{t('Keep it')}</Primary><Quiet onClick={onClose}>{t('Cancel')}</Quiet>{onDelete && <Quiet onClick={onDelete}>{t('Delete')}</Quiet>}</div>
    </div>
  )
}
