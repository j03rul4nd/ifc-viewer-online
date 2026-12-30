// Made-up things for the bar, to see lanes and pins with nothing behind them:
// `&made=1` in the address, only in development. Nothing of this is of a project.

import { isoOf, type Day } from '../../../../lib/workspace/build/days'
import type { BuildFile } from '../../../../lib/workspace/build/types'
import type { Theirs } from './lanes'

export const wantsMade = (): boolean => import.meta.env.DEV && new URLSearchParams(location.search).get('made') === '1'
export function madeUp(f: BuildFile, first: Day, last: Day): Theirs {
  const span = last - first, at = (k: number): string => isoOf(first + Math.round(span * k)), say = (what: string) => (): void => { console.info(`[made up] ${what}`) }
  const issues = [.12, .3, .31, .52, .53, .535, .74, .9].map((k, i) => ({ id: `mi${i}`, day: at(k), tone: (['closed', 'closed', 'open', 'open', 'open', 'closed', 'open', 'open'] as const)[i], label: `made-up issue ${i + 1}`, onPress: say(`issue ${i + 1}`) }))
  const notes = [.2, .44, .6, .61, .8].map((k, i) => ({ id: `mn${i}`, day: at(k), tone: i === 1 ? 'mine' as const : 'plain' as const, label: `made-up note ${i + 1}`, onPress: say(`note ${i + 1}`), ...(i === 3 ? { to: at(.7) } : {}) }))
  const weeks = Array.from({ length: Math.ceil(span / 7) }, (_, i) => Math.max(0, Math.round(4 * Math.sin(i / 3) + 3))), things = f.things.flatMap((t) => (t.shape ? [t] : [])), some = (i: number): string => things[Math.floor((things.length * (i + 1)) / 14)]?.g ?? ''
  return {
    lanes: [
      { id: 'issues', label: 'made-up issues', kind: 'issues', weeks, marks: issues },
      { id: 'notes', label: 'made-up stages', kind: 'notes', marks: [], bands: [{ id: 'b1', label: 'foundations', sub: '4 of 9 done', from: at(.02), to: at(.28), onPress: say('stage 1'), onMove: (a, b) => console.info('[made up] stage moved', a, b) }, { id: 'b2', label: 'deck', sub: '0 of 3 done', from: at(.35), to: at(.8), onPress: say('stage 2'), onMove: (a, b) => console.info('[made up] stage moved', a, b) }] },
      { id: 'mine', label: 'made-up notes', kind: 'notes', marks: notes },
    ],
    pins: [...issues, ...notes].map((m, i) => ({ id: m.id, at: { model: '', guid: some(i) }, tone: m.tone, label: m.label, onPress: m.onPress, kind: i < issues.length ? 'issues' as const : 'notes' as const })),
    faces: [{ id: 'a', day: at(.4), initials: 'MA', name: 'made-up Marta', onPress: say('face') }],
  }
}
