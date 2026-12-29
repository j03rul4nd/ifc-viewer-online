// The fields of the company in the filter of the work, and the list in groups of
// one of them, or of its steps.

import { useMemo } from 'react'
import { allFields, ownText, ownValue, type Field } from '../../../lib/workspace/theirs/fields'
import { laneOf } from '../../../lib/workspace/theirs/steps'
import { byUrgency, NONE, type Entry, type Filter } from '../../../lib/workspace/work/work-all'
import type { Groups } from '../sections/all-work/List'
import { useA } from '../sections/all-work/strings'
import { Field as Labelled, inputClass } from '../ui'
import { useTh } from './strings'
import { laneText, lanesAt, onOf, useLanes, useTheirs } from './use'

const of = (e: Entry, f: Field): ReturnType<typeof ownValue> => ownValue(new Map([['x', e.own ?? {}]]), f, 'x')
/** The ones of what is in the list, and only when something can have them. */
export function useListFields(projectId: string): readonly Field[] { const c = useTheirs(); return useMemo(() => allFields(c).filter((f) => (!f.projectId || !projectId || f.projectId === projectId) && f.on.some((x) => x === 'problem' || x === 'task')), [c, projectId]) }

/** What a chosen value says, for its chip. */
export function useOwnSaid(fields: readonly Field[]): (own: string) => string {
  const { t, lang } = useTh()
  return (own) => { const k = own.indexOf(':'), f = fields.find((x) => x.id === own.slice(0, k)), v = own.slice(k + 1); if (!f) return t('A field that is not here any more'); return `${f.name}: ${v === NONE ? t('Not said') : v === '*' ? t('Said') : ownText(f, f.kind === 'yes' ? v === 'yes' : f.kind === 'number' ? Number(v) : v, lang, [t('Yes'), t('No')])}` }
}

const MOST = 60
export default function OwnFilter({ fields, list, filter, set, by, setBy }: { fields: readonly Field[]; list: readonly Entry[]; filter: Filter; set: (f: Partial<Filter>) => void; by: string; setBy: (by: string) => void }) {
  const { t, lang } = useTh(), lanes = useLanes(filter.project || undefined), steps = lanes.some((l) => l.name)
  const values = useMemo(() => new Map(fields.map((f) => [f.id, f.kind === 'text' || f.kind === 'person' || f.kind === 'company' ? [...new Set(list.map((e) => of(e, f)).filter((v): v is string => typeof v === 'string'))].sort((a, b) => a.localeCompare(b, lang)).slice(0, MOST) : []])), [fields, list, lang])
  const options = (f: Field): Array<[string, string]> => (f.kind === 'yes' ? [['yes', t('Yes')], ['no', t('No')]] : f.kind === 'list' ? (f.options ?? []).filter((o) => !o.off).map((o) => [o.id, o.name]) : f.kind === 'number' || f.kind === 'day' ? [['*', t('Said')]] : values.get(f.id)!.map((v) => [v, v]))
  if (!fields.length && !steps) return null
  const at = filter.own ?? '', k = at.indexOf(':')
  return <>
    <Labelled label={t('In groups of')}><select value={by} onChange={(e) => setBy(e.target.value)} className={inputClass}><option value="">{t('Day')}</option>{steps && <option value="step">{t('Step')}</option>}{fields.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></Labelled>
    {fields.map((f) => <Labelled key={f.id} label={f.name}><select value={at.slice(0, k) === f.id ? at.slice(k + 1) : ''} onChange={(e) => set({ own: e.target.value ? `${f.id}:${e.target.value}` : '' })} className={inputClass}><option value="">{t('Any')}</option>{options(f).map(([v, s]) => <option key={v} value={v}>{s}</option>)}<option value={NONE}>{t('Not said')}</option></select></Labelled>)}
  </>
}

/** The list cut by that. What has nothing said is at the end, and is there. */
export function useGroups(by: string, fields: readonly Field[], projectId: string, today: string): Groups | undefined {
  const { t, lang } = useTh(), a = useA(), lanes = useLanes(projectId || undefined), f = fields.find((x) => x.id === by), steps = by === 'step'
  return useMemo(() => {
    if (!f && !steps) return undefined
    return (l) => {
      const out = new Map<string, { when: string; name: string; list: Entry[]; n: number }>(), put = (when: string, name: string, n: number, e: Entry): void => { const g = out.get(when); if (g) g.list.push(e); else out.set(when, { when, name, list: [e], n }) }
      for (const e of l) {
        if (steps) { const own = projectId ? lanes : lanesAt(e.projectId), at = laneOf(e, own), name = laneText(a, at); put(`step ${name}`, name, own.indexOf(at), e); continue }
        const v = onOf(e) && f!.on.includes(onOf(e)!) ? of(e, f!) : null, name = v === null ? t('Not said') : ownText(f!, v, lang, [t('Yes'), t('No')])
        put(v === null ? '-' : String(v), name, v === null ? Infinity : f!.kind === 'number' ? v as number : f!.kind === 'day' ? Date.parse(v as string) : f!.kind === 'list' ? f!.options!.findIndex((o) => o.id === v) : f!.kind === 'yes' ? (v ? 0 : 1) : 0, e)
      }
      const urgent = byUrgency(today)
      return [...out.values()].sort((x, y) => (x.n === y.n ? x.name.localeCompare(y.name, lang) : x.n - y.n)).map((g) => ({ ...g, list: g.list.sort(urgent) }))
    }
  }, [f, steps, lanes, projectId, today, lang, t, a])
}

/** What is looked for in a thing besides its title: its step and what was written in its fields. */
export const wordsIn = (fields: readonly Field[], a: ReturnType<typeof useA>, lang: string) => (e: Entry): string => [e.step ? laneText(a, laneOf(e, lanesAt(e.projectId))) : '', ...(e.own ? fields.map((f) => ownText(f, of(e, f), lang, ['', ''])) : [])].filter(Boolean).join(' ')
