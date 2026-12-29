// How it would be, with what is chosen so far: the same names, columns and lines
// that will be in the workspace, before anything is kept.

import { useEffect, useMemo, useState } from 'react'
import { useStoredCompanyBrand } from '../../../../hooks/useCompanyBrand'
import { BLOCKS } from '../../../../lib/workspace/theirs/arrange'
import type { Field } from '../../../../lib/workspace/theirs/fields'
import { KIT, type KitId } from '../../../../lib/workspace/theirs/kits'
import { lanesOf, stepsOf, type Step } from '../../../../lib/workspace/theirs/steps'
import type { Word } from '../../../../lib/workspace/theirs/terms'
import { bringTurner } from '../../../../lib/workspace/theirs/my-words'
import type { Turner } from '../../../../lib/workspace/theirs/turn'
import { oursT, useTh } from '../../theirs/strings'
import { useTheirs } from '../../theirs/use'
import { ColIcon, colText } from '../all-work/pick'
import { allT, type At } from '../all-work/strings'
import { blockName } from './Order'

export default function Preview({ words, steps, fields, order }: { words: Record<string, Word>; steps: readonly Step[] | null; fields: readonly Field[]; order: KitId | null }) {
  const { t, lang } = useTh(), l = lang.slice(0, 2), c = useTheirs(), brand = useStoredCompanyBrand(), [turner, setTurner] = useState<Turner | null>(null)
  useEffect(() => { let on = true; void bringTurner().then((t) => { if (on && t) setTurner(() => t) }); return () => { on = false } }, [])
  const say = useMemo(() => { const f = turner && Object.keys(words).length ? turner(Object.fromEntries(Object.entries(words).map(([k, w]) => [k, { [l]: w }]))) : null; return (key: string): string => { const s = oursT(l, key); return f ? f(l, key, s) : s } }, [turner, JSON.stringify(words), l]) // eslint-disable-line react-hooks/exhaustive-deps
  const a: At = (x) => allT(lang, x), lanes = lanesOf(steps ?? stepsOf(c).steps), mine = fields.filter((f) => f.on.some((o) => o === 'problem' || o === 'task')), blocks = order ? KIT[order].order : BLOCKS, fold = order ? KIT[order].fold : []
  const h = 'text-[12px] text-[var(--text-dim)]'
  return (
    <aside data-testid="ours-preview" aria-label={t('How it would be')} className="min-w-0 rounded-[12px] bg-[var(--soft)] p-4 sm:p-5 space-y-5 text-[13px]">
      <div className="flex items-center gap-2 min-w-0">{brand?.logo && <img src={brand.logo} alt="" className="h-7 max-w-[120px] object-contain" />}<span className="min-w-0 truncate font-medium">{brand?.name || t('Your company')}</span></div>
      <p className="flex flex-wrap gap-x-3 gap-y-1 font-medium">{['Projects', 'Tasks', 'Issues'].map((x) => <span key={x} className="[overflow-wrap:anywhere]">{say(x)}</span>)}</p>
      <div><p className={h}>{say('New issue')}</p><ol className="mt-1.5 space-y-1">{lanes.map((x) => <li key={x.id} className="flex items-center gap-2 min-w-0"><ColIcon col={x.col} size={14} /><span className="min-w-0 [overflow-wrap:anywhere]">{x.name ?? colText(a, x.col)}</span></li>)}</ol></div>
      {mine.length > 0 && <div><p className={h}>{say('In the sheet of an issue')}</p><ul className="mt-1.5 space-y-1">{mine.map((f) => <li key={f.id} className="flex justify-between gap-3"><span className="min-w-0 [overflow-wrap:anywhere]">{f.name}</span><span className="shrink-0 text-[var(--text-dim)]">{f.kind === 'list' ? f.options?.[0]?.name : f.unit ?? ''}</span></li>)}</ul></div>}
      <div><p className={h}>{t('In Today')}</p><p className="mt-1.5 [overflow-wrap:anywhere]">{blocks.filter((b) => !fold.includes(b)).map((b) => blockName((x) => say(x), b)).join(' · ')}</p></div>
    </aside>
  )
}
