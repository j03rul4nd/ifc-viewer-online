// How each kind is called, in the words of the page it comes from.

import { useMemo } from 'react'
import { BETWEEN } from '../../../lib/workspace/figures/from/of'
import type { Dim } from '../../../lib/workspace/figures/types'
import type { Issue } from '../../../lib/workspace/issues/model'
import { disciplineCode } from '../../../lib/workspace/projects/discipline-words'
import type { Project } from '../../../lib/workspace/projects/model'
import { classText } from '../../../lib/workspace/round-send/minutes-words'
import { trFor } from '../../../lib/workspace/round-send/strings'
import { personKey } from '../../../lib/workspace/round-send/person'
import type { Col } from '../../../lib/workspace/work/work-all'
import { colText } from '../sections/all-work/pick'
import { useA } from '../sections/all-work/strings'
import { statusText } from '../sections/issues/shared'
import { chainText, disciplineText } from '../sections/round/words'
import { useR } from '../sections/round/strings'
import { useTeamTx } from '../sections/team/i18n'
import { useH } from '../hours/strings'
import { useFig } from './strings'
import type { NameOf } from './words'

export function useNames(o: { projects: readonly Project[]; /** As each person writes their name; by key. */ people?: ReadonlyMap<string, string>; firms?: ReadonlyMap<string, string> }): NameOf {
  const { t, lang } = useFig(), r = useR(), a = useA(), h = useH(), tt = useTeamTx(), { projects, people, firms } = o
  return useMemo<NameOf>(() => (dim: Dim, k: string): string => {
    switch (dim) {
      case 'project': return k ? projects.find((p) => p.id === k)?.name ?? t('A project that is not here any more') : t('Of no project')
      case 'discipline': return k === BETWEEN ? t('Between disciplines') : k ? disciplineText(r, k) || disciplineText(r, disciplineCode(k)) || k : t('Of no model')
      case 'stream': { const at = k.indexOf('/'), p = projects.find((x) => x.id === k.slice(0, at)); return p ? chainText(r, p, { stream: k.slice(at + 1) || undefined }) || p.name : t('Of no model') }
      case 'state': return k === 'open' || k === 'in_progress' || k === 'resolved' || k === 'closed' ? statusText(tt, k as Issue['status']) : colText(a, k as Col)
      case 'person': return k ? people?.get(k) ?? k : t('Nobody')
      case 'company': return k ? firms?.get(k) ?? k : t('Your team')
      case 'label': return k || t('Without a label')
      case 'fate': return k === 'effective' ? h('Effective') : k === 'twice' ? h('Done twice') : k === 'open' ? h('In progress') : h('Without a task')
      case 'kind': if (/^IFC/i.test(k)) return classText(trFor(lang), k); return k === 'added' ? t('New') : k === 'changed' ? t('Moved or changed') : k === 'removed' ? t('Gone') : k
      default: return k
    }
  }, [projects, people, firms, t, lang, r, a, h, tt])
}
/** The first way somebody was written, by who they are. */
export function spelled(names: readonly string[]): ReadonlyMap<string, string> { const m = new Map<string, string>(); for (const n of names) { const k = personKey(n); if (k && !m.has(k)) m.set(k, n.trim()) } return m }
