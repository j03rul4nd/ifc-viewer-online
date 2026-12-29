// The fields of the company of a document or of a project, on its own page: a
// line for each one, and nothing when there are none.

import { useState } from 'react'
import type { On, OwnSaid } from '../../../lib/workspace/theirs/fields'
import OwnFields from './OwnFields'
import { useOwned } from './rows'
import { useTh } from './strings'
import { useFields } from './use'

export default function OwnBlock({ on, projectId, thing, name, people = [], className = '' }: { on: On; projectId: string; thing: string; name: string; people?: readonly string[]; className?: string }) {
  const { t } = useTh(), fields = useFields(on, projectId), { owned, write } = useOwned(projectId), [bad, setBad] = useState(false)
  if (!fields.length) return null
  const say = (set: OwnSaid): void => { void write(projectId, thing, set).then((ok) => setBad(!ok)) }
  return (
    <section data-testid="own-block" aria-label={t('Your fields')} className={className}>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 gap-y-1.5">
        <OwnFields fields={fields} said={owned.get(thing)} people={people} onSay={say} line={(label, value, id) => <div key={id} className="contents"><span className="max-w-[140px] text-[12px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{label}</span><div className="min-w-0">{value}</div></div>} />
      </div>
      {bad && <p role="alert" className="mt-1 text-[12px] text-[var(--danger)]">{t('It is not saved: this browser has no room left.')} <span className="sr-only">{name}</span></p>}
    </section>
  )
}
