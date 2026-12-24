// The story as it is read: the newest first, and what says the same one version
// after another said once. Pure.

import type { StoryStep } from '../../../../../lib/workspace/round/story'

export interface Told { key: string; step: StoryStep; /** More of the same, the versions before it, down to the first of them. */ since?: StoryStep; /** Every version it speaks of. */ ids: string[] }
const alike = (a: StoryStep, b: StoryStep): boolean => (a.kind === 'quiet' && b.kind === 'quiet' && !a.soft === !b.soft) || (a.kind === 'gap' && b.kind === 'gap' && a.why === b.why && a.rule === b.rule && a.why !== 'no-file')

export function told(steps: readonly StoryStep[]): Told[] {
  const out: Told[] = []
  for (const [i, s] of [...steps].reverse().entries()) {
    const last = out[out.length - 1]
    if (last && alike(last.since ?? last.step, s)) { last.since = s; if (s.deliveryId) last.ids.push(s.deliveryId); continue }
    out.push({ key: `${s.kind}|${s.at}|${i}`, step: s, ids: s.deliveryId ? [s.deliveryId] : [] })
  }
  return out
}
