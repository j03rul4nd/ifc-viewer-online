// What is missing in a file, in plain words: the same list for who sends it and for who receives it.

import { useEffect, useState } from 'react'
import { fixGuidePath } from '../../../../lib/fix-guide-url'
import { ruleName } from '../../../../lib/workspace/projects/model'
import type { Standing } from '../../../../lib/cloud/inbox'
import { loadPlainRule } from '../round/plain-rule'
import { useI } from './strings'

const SHOWN = 4
export interface Fault { rule: string; n: number }

function useNames(lang: string): (rule: string) => string {
  const [plain, set] = useState<{ say: (rule: string) => string } | null>(null)
  useEffect(() => { let live = true; void loadPlainRule(lang).then((say) => { if (live) set({ say }) }).catch(() => undefined); return () => { live = false } }, [lang])
  return plain ? plain.say : (rule) => ruleName(rule, lang)
}

export default function Faults({ specs, rules, help }: { /** Requirements of the IDS that fail, by their name. */ specs: readonly string[]; rules: readonly Fault[]; /** With the way to the free guides. */ help?: boolean }) {
  const { t, many, lang } = useI(), name = useNames(lang), said = SHOWN - Math.min(SHOWN, specs.length), more = Math.max(0, specs.length - SHOWN) + Math.max(0, rules.length - said)
  if (!specs.length && !rules.length) return null
  return (
    <div className="mt-2 text-[13px]" data-testid="faults">
      <p className="font-medium">{t('What to fix')}</p>
      <ul className="mt-1 space-y-1 text-[var(--text-dim)]">
        {specs.slice(0, SHOWN).map((s) => <li key={s} className="[overflow-wrap:anywhere]">{t('Asked for and missing: {{name}}', { name: s })}</li>)}
        {rules.slice(0, said).map((x) => <li key={x.rule} className="[overflow-wrap:anywhere]">{name(x.rule)}: <span className="tabular-nums">{x.n}</span>{help && <> · <a className="text-[var(--accent-text)] hover:underline" href={`/${fixGuidePath(x.rule, lang)}`} target="_blank" rel="noopener">{t('How to fix it')}</a></>}</li>)}
        {more > 0 && <li>{many('And {{n}} more kind/And {{n}} more kinds', more)}</li>}
      </ul>
    </div>
  )
}

const TEXT: Record<Standing, string> = {
  sending: 'It did not arrive whole', checking: 'Being checked…', 'not-checked': 'It could not be checked by itself: a person looks at it', broken: 'It arrived damaged, or it is not an IFC',
  meets: 'It has what is asked for', fails: 'It does not have all that is asked for', accepted: 'Accepted', returned: 'Returned',
}
const GOOD: ReadonlySet<Standing> = new Set(['meets', 'accepted']), BAD: ReadonlySet<Standing> = new Set(['fails', 'returned', 'broken', 'sending'])
export function StandingText({ s, note }: { s: Standing; note?: string }) {
  const { t } = useI()
  return <p data-testid="standing" data-s={s} className="text-[13.5px] font-medium"><span aria-hidden className={GOOD.has(s) ? 'text-[var(--success)]' : BAD.has(s) ? 'text-[var(--danger)]' : 'text-[var(--text-dim)]'}>{GOOD.has(s) ? '✓' : BAD.has(s) ? '!' : '·'}</span> {t(TEXT[s])}{note && <span className="font-normal text-[var(--text-dim)]"> · {note}</span>}</p>
}
