// What is built, only of a zone that somebody drew on the plan. It is another way
// of looking at the same pieces: what is said of them is the same.

import { useEffect, useMemo } from 'react'
import type { ModelSnapshot } from '../../../../lib/compare/types'
import { usedTexts } from '../../../../lib/evidence/level-refs'
import { levelsOf } from '../../../../lib/evidence/levels'
import { usePlaces } from '../../../../lib/evidence/rows'
import { useEvidence, useMap } from '../../../../lib/evidence/store'
import { streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import type { Floor } from '../../../../lib/workspace/round-built/pieces'
import { zoned, type Zoned } from '../../../../lib/workspace/round-built/zone'
import { Field, inputClass } from '../../ui'
import { useS } from './strings'
import { useModels } from './useModels'

export default function ZonePick({ project, d, snap, floors, value, onValue, onZone }: { project: Project; d: Delivery; snap: ModelSnapshot; floors: readonly Floor[]; /** Id of the zone, or ''. */ value: string; onValue: (id: string) => void; /** Null: the whole model, or it is not known yet. */ onZone: (z: Zoned | null) => void }) {
  const { t } = useS(), map = useMap(project.id), places = usePlaces(project.id), evidence = useEvidence(project.id), models = useModels(project, places === 'loading' ? null : places.rows)
  const levels = useMemo(() => {
    if (map === 'loading' || places === 'loading' || evidence === 'loading' || !models.whole) return null
    const used = usedTexts([...evidence.proofs, ...evidence.papers], map)
    return levelsOf(project.id, places.rows, models.versions.flatMap((v) => { const m = models.got.get(v.id); return m && typeof m === 'object' ? [{ stream: streamOf(v), storeys: m.storeys }] : [] }), used.all, used.live)
  }, [project.id, map, places, evidence, models])
  const zones = map === 'loading' ? [] : map?.zones ?? [], one = zones.find((z) => z.id === value), move = models.move(streamOf(d))
  const got = useMemo((): Zoned | null => {
    if (!one || !levels) return null
    const at = levels.resolve({ text: one.storey, level: one.level })
    return zoned(floors, snap, one.ring, (f) => (at === 'two' ? f === one.storey : levels.resolve({ text: f }) === at || f === one.storey), move)
  }, [one, levels, floors, snap, move])
  useEffect(() => { onZone(got) }, [got, onZone])
  // One that somebody removed meanwhile.
  useEffect(() => { if (value && map !== 'loading' && !one) onValue('') }, [value, map, one, onValue])
  if (!zones.length) return null
  return <Field label={t('Which part')} className="mb-4 w-full max-w-[320px]"><select data-testid="done-zone" value={value} onChange={(e) => onValue(e.target.value)} className={inputClass}><option value="">{t('The whole model')}</option>{zones.map((z) => <option key={z.id} value={z.id}>{[z.name, z.storey].filter(Boolean).join(' · ')}</option>)}</select></Field>
}
