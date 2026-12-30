// What somebody said of the wall that was pressed, beside what the scan finds:
// each on its own page, nobody saw that they do not say the same.

import { useEffect, useState } from 'react'
import { usePlacesTurn } from '../../../../lib/evidence/rows'
import { sinceOf } from '../../../../lib/evidence/revisions'
import { builtIn } from '../../../../lib/workspace/round-built/check'
import type { Away } from '../../../../lib/workspace/round-built/changed'
import type { Plan } from '../../../../lib/evidence/plan'
import { shortName } from '../round/review/say'
import { listText } from '../round/clash/strings'
import type { BuiltOne } from '../../../../lib/workspace/round-built/said'
import type { Project } from '../../../../lib/workspace/projects/model'
import type { Compared } from './Built'
import { useS } from './strings'
import { shortText } from './words'

/** Of everything the scan finds standing: what somebody says is not built, and what was built and is not drawn any more. */
export function SaidAgainst({ project, list, plan, lang, onSee }: { project: Project; list: readonly Compared[]; plan: Plan; lang: string; onSee: (g: string) => void }) {
  const { t } = useS(), turn = usePlacesTurn(project.id), scans = list.filter((s) => s.model && !s.unsure), ds = [...new Set(plan.elements.flatMap((e) => e.d ?? []))], key = `${ds.join()}|${turn}`
  const [got, set] = useState<{ of: Map<string, BuiltOne>; away: Array<Away & { by: string }> } | null>(null)
  useEffect(() => {
    let on = true
    void Promise.all(ds.map(async (id) => { const v = project.deliveries.find((x) => x.id === id), b = v ? await builtIn(project, v) : null; return b && b !== 'blocked' ? b : null })).then((l) => {
      if (on) set({ of: new Map(l.flatMap((b) => [...(b?.of ?? [])])), away: l.flatMap((b) => (b?.away ?? []).filter((q) => !q.floor || q.floor === plan.storey.name).map((q) => ({ ...q, by: b!.of.get(q.g)?.since.by.trim() ?? '' }))) })
    }, () => {})
    return () => { on = false }
  }, [project, key]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!got || !scans.length) return null
  const named = (g: string): string => shortName(plan.elements.find((e) => e.g === g)?.n ?? '') || t('Element without a name'), not = [...new Set(scans.flatMap((s) => s.list.map((x) => x.g)))].filter((g) => got.of.get(g)?.state === 'none')
  const extra = scans.some((s) => s.more.length), away = extra ? got.away.slice(0, 3) : []
  return <>
    {not.length > 0 && <p data-testid="scan-denied" className="mt-2 max-w-[72ch] text-[13.5px]"><strong className="font-medium">{t('It stands, though somebody said that it is not built:')}</strong> {not.slice(0, 5).map((g, i) => <span key={g}>{i > 0 && ', '}<button type="button" onClick={() => onSee(g)} className="min-h-[44px] sm:min-h-[26px] text-[var(--accent-text)] hover:underline rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{named(g)}</button> ({[got.of.get(g)!.since.by.trim(), shortText(got.of.get(g)!.since.day, lang)].filter(Boolean).join(', ')})</span>)}{not.length > 5 && '…'}</p>}
    {away.length > 0 && <p data-testid="scan-away" className="mt-2 max-w-[72ch] text-[13.5px]">{t('What stands and is not on the plan may be this, that was built and this version took out: {{list}}.', { list: listText(lang, away.map((q) => [shortName(q.n) || t('Element without a name'), q.by && `(${q.by})`].filter(Boolean).join(' '))) })}</p>}
  </>
}

export default function PeopleSay({ project, d, g, scans, lang }: { project: Project; /** The version whose wall it is. */ d: string; g: string; scans: readonly Compared[]; lang: string }) {
  const { t } = useS(), turn = usePlacesTurn(project.id), v = project.deliveries.find((x) => x.id === d), [got, set] = useState<{ g: string; o: BuiltOne | null } | null>(null)
  useEffect(() => { if (!v) return; let on = true; void builtIn(project, v).then((b) => { if (on) set({ g, o: b && b !== 'blocked' ? b.of.get(g) ?? null : null }) }, () => {}); return () => { on = false } }, [project, v, g, turn])
  const o = got?.g === g ? got.o : null; if (!o) return null
  const said = { who: o.since.by.trim() || t('Somebody'), day: shortText(o.since.day, lang) }, stands = o.state === 'none' ? scans.find((s) => s.model && !s.unsure && s.list.some((x) => x.g === g)) : undefined
  return <p data-testid="people-say" className="mt-3 text-[14px] leading-relaxed max-w-[56ch]">{o.state === 'done' ? t('{{who}} said that on {{day}} it was built.', said) : o.state === 'part' ? t('{{who}} said that on {{day}} it was half built.', said) : t('{{who}} said that on {{day}} it was not built.', said)}{stands && <strong className="font-medium"> {t('But the scan {{name}}, of {{day}}, finds it standing. Look at which of the two is right.', { name: stands.o.name, day: shortText(sinceOf(stands.o), lang) })}</strong>}</p>
}
