// What was really there: the photos, videos, panoramas and scans of the project,
// each one on its day. They make two lanes, and the last ones of before the day.

import { useMemo, useRef } from 'react'
import { linksOf, saidOf } from '../../../../lib/evidence/facts'
import { isScanFile } from '../../../../lib/evidence/scan'
import { useEvidence } from '../../../../lib/evidence/store'
import type { Proof } from '../../../../lib/evidence/types'
import { isoOf, todayDay, type Day } from '../../../../lib/workspace/build/days'
import { onDay, takenOf, type OnDay, type SeenKind, type Taken, type TakenOf } from '../../../../lib/workspace/build/was-there'
import type { Lane } from './lanes'
import { useB, type BuildWords } from './strings'

export const KINDS: readonly SeenKind[] = ['photo', 'video', 'panorama', 'scan']
export const kindName = ({ t }: Pick<BuildWords, 't'>, k: SeenKind): string => (k === 'photo' ? t('Photo') : k === 'video' ? t('Video') : k === 'panorama' ? t('360 photo') : t('Scan'))
export interface There {
  of: Record<SeenKind, TakenOf>; on: Record<SeenKind, OnDay>; undated: Proof[]; lanes: Lane[]
  find: (id: string) => { taken: Taken | null; proof: Proof } | null
}
export function useThere(projectId: string, day: Day, press: (id: string, day: Day | null) => void): There | null {
  const w = useB(), { t } = w, all = useEvidence(projectId), go = useRef(press); go.current = press
  const got = useMemo(() => {
    if (all === 'loading') return null
    // A clock that is ahead has no day either: nowhere else is it shown in one.
    const today = todayDay(), l = [...all.proofs, /* A scan that was brought to be laid is kept as a document. */ ...all.papers.filter(isScanFile).map((p): Proof => ({ ...p, kind: 'scan' }))], of = Object.fromEntries(KINDS.map((k) => { const x = takenOf(l, k), late = x.list.filter((q) => q.day > today); return [k, { list: x.list.filter((q) => q.day <= today), undated: [...x.undated, ...late.map((q) => q.p)] }] })) as Record<SeenKind, TakenOf>
    return l.length ? { of, undated: KINDS.flatMap((k) => of[k].undated), byId: new Map(l.map((p) => [p.id, p])), taken: new Map(KINDS.flatMap((k) => of[k].list.map((x) => [x.p.id, x] as const))) } : null
  }, [all])
  const lanes = useMemo((): Lane[] => {
    if (!got) return []
    const marks = (ks: readonly SeenKind[]): Lane['marks'] => ks.flatMap((k) => got.of[k].list.map((x) => ({ x, k }))).sort((a, b) => a.x.day - b.x.day).map(({ x, k }) => ({ id: x.p.id, day: isoOf(x.day), tone: 'plain' as const, label: `${kindName(w, k)}. ${x.p.name}`, onPress: () => go.current(x.p.id, x.day) }))
    const seen = marks(['photo', 'video', 'panorama']), scans = marks(['scan'])
    return [...(scans.length ? [{ id: 'scans', label: t('Scans'), kind: 'scans', marks: scans }] : []), ...(seen.length ? [{ id: 'photos', label: t('Photos and videos'), kind: 'photos', marks: seen }] : [])]
  }, [got, w, t])
  return useMemo(() => got && {
    of: got.of, undated: got.undated, lanes, on: Object.fromEntries(KINDS.map((k) => [k, onDay(got.of[k], day)])) as Record<SeenKind, OnDay>,
    find: (id) => { const proof = got.byId.get(id); return proof ? { proof, taken: got.taken.get(id) ?? null } : null },
  }, [got, lanes, day])
}
/** Where it was taken, in metres of its version: for its pin. Only when somebody, or the place of the photo itself, said it. */
export function spotOf(p: Proof): { x: number; y: number; d: string; storey: string } | null { const s = saidOf(p, 'where'), k = saidOf(p, 'storey')?.value; return s && k && 'd' in s && s.d && !linksOf(p).some((l) => l.value.to === 'proof' && l.value.id === p.id) ? { x: s.value.x, y: s.value.y, d: s.d, storey: k } : null }
