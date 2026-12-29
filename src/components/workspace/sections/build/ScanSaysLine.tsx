// What a scan shows of what the plan says of its day. Of what it did not see it
// says so: nobody is told that something is missing because a scanner did not go in.

import { useEffect, useState } from 'react'
import { layPairs } from '../../../../lib/evidence/place'
import { paperOf } from '../../../../lib/evidence/paper'
import { siteModelOf } from '../../../../lib/evidence/site-model'
import { useMap } from '../../../../lib/evidence/store'
import type { Over, Proof } from '../../../../lib/evidence/types'
import type { Day } from '../../../../lib/workspace/build/days'
import { scanSays, type ScanSays } from '../../../../lib/workspace/build/scan-says'
import { fmtInt } from '../../ui'
import { sheetsPath } from '../site/path'
import { openWorkspace } from '../MyChecklist'
import { shortDay } from './say'
import { useB } from './strings'

export interface ScanAsk { projectId: string; /** Of a piece on a day: finished by the plan, not yet, or it does not say (or it is in the works). */ stands: (guid: string, day: Day) => boolean | null; fileOf: (delivery: string) => Promise<Blob | null>; show: (title: string, guids: readonly string[]) => void; /** Who says it: "By the plan". */ basis: string }
type Got = { floor: string; says: ScanSays } | 'reading' | 'unlaid' | 'two-points' | 'no-plan' | 'no-scan'

export async function readSays(o: Over, ask: ScanAsk, day: Day): Promise<Got> {
  const l = layPairs(o.pairs)?.placement; if (!l || o.loose) return 'unlaid'
  // Two points always fit: nobody knows how far it is from its place.
  if (!o.fit && o.pairs.length < 3) return 'two-points'
  const m = await siteModelOf(o.d, () => ask.fileOf(o.d)); if (typeof m === 'string') return 'no-plan'
  const plan = m.plans.find((x) => x.storey.key === o.storey); if (!plan) return 'no-plan'
  const p = await paperOf(o.proof, o.name, o.page); if (typeof p === 'string' || !p.scan) return 'no-scan'
  const { x0, y1, wide } = p.scan, c = Math.cos(l.rotation) * l.scale, s = Math.sin(l.rotation) * l.scale
  const here = (w: Float32Array): Float32Array => { const at = new Float32Array(w.length); for (let i = 0; i < w.length; i += 2) { const u = (w[i] - x0) / wide, v = (w[i + 1] - y1) / wide; at[i] = u * c - v * s + l.x - plan.origin[0]; at[i + 1] = u * s + v * c + l.y - plan.origin[1] } return at }
  return { floor: plan.storey.name || plan.storey.key, says: scanSays(plan, { walls: here(p.scan.walls), ground: here(p.scan.ground) }, (g) => ask.stands(g, day)) }
}

export default function ScanSaysLine({ ask, proof, day }: { ask: ScanAsk; proof: Proof; day: Day }) {
  const { t, many, lang } = useB(), map = useMap(ask.projectId), [got, set] = useState<Got[]>(['reading']), over = map === 'loading' || !map ? [] : (map.over ?? []).filter((o) => o.proof === proof.id && !o.loose), key = over.map((o) => o.id).join(), ready = map !== 'loading'
  useEffect(() => {
    if (!ready) return
    if (!over.length) { set(['unlaid']); return }
    let on = true; set(['reading'])
    void (async () => { const l: Got[] = []; for (const o of over) { l.push(await readSays(o, ask, day).catch((): Got => 'no-scan')); if (!on) return; set([...l]) } })()
    return () => { on = false }
  }, [ready, key, day]) // eslint-disable-line react-hooks/exhaustive-deps -- the plan of the works is asked for when it is read
  const line = 'mt-1 first:mt-0', press = 'underline underline-offset-4 decoration-[var(--border-strong,var(--border))] hover:decoration-current rounded-[6px] min-h-[28px] text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'
  const part = (text: string, l: readonly string[]): React.ReactNode => l.length > 0 && <li key={text}><button type="button" className={press} onClick={() => ask.show(text, l)}>{text}</button></li>
  return <div data-testid="build-scan-says" className="mt-3 pt-3 border-t border-[var(--hair,var(--border))]">{got.map((g, i) => (
    typeof g === 'string' ? <p key={i} role={g === 'reading' ? 'status' : undefined} className={`${line} text-[var(--text-dim)]`}>{g === 'reading' ? t('Looking at what the scan shows…') : g === 'unlaid' ? t('Nobody has laid this scan on a floor yet, so it cannot be put beside the plan.') : g === 'two-points' ? t('It is laid with two points, and two always fit: with a third one it can be compared.') : g === 'no-plan' ? t('The floor it was laid on could not be read.') : t('This scan could not be read.')}
      {(g === 'unlaid' || g === 'two-points') && <button type="button" className={`${press} block`} onClick={() => openWorkspace(sheetsPath(ask.projectId, over[i]?.storey ?? ''))}>{t('Lay it on a floor')}</button>}</p>
      : <div key={i} className={line}>
        <p><span className="block text-[12px] text-[var(--text-dim)]">{[ask.basis, g.floor].filter(Boolean).join(' · ')}</span>{many('{{n}} wall or column should be finished on {{day}}./{{n}} walls and columns should be finished on {{day}}.', g.says.shown.length + g.says.absent.length + g.says.unknown.length, { day: shortDay(day, lang) })}</p>
        <ul className="mt-1">{part(many('The scan shows {{n}}/The scan shows {{n}}', g.says.shown.length), g.says.shown)}{part(many('{{n}} is not there: only floor is seen/{{n}} are not there: only floor is seen', g.says.absent.length), g.says.absent)}{part(many('{{n}} cannot be known: the scan did not see around it/{{n}} cannot be known: the scan did not see around them', g.says.unknown.length), g.says.unknown)}{part(many('{{n}} is seen before its day/{{n}} are seen before their day', g.says.early.length), g.says.early)}</ul>
        {g.says.undated > 0 && <p className="mt-1 text-[12px] text-[var(--text-dim)]">{many('{{n}} more has no day, or is in the works that day./{{n}} more have no day, or are in the works that day.', g.says.undated, { n: fmtInt(g.says.undated) })}</p>}
        <p className="mt-1 text-[12px] text-[var(--text-dim)]">{t('Only the walls and columns of this floor. What is hidden is not looked for.')}</p>
      </div>))}</div>
}
