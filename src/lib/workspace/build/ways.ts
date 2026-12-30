// ─── The ways that a file has of saying its days ──────────────────────────────
// Planned and real; one schedule or several. When two schedules speak of the same
// pieces and none of them says that it is the plan, it is asked and not guessed. Pure.

import type { Which } from './pieces'
import type { BuildFile, ScheduleKind } from './types'

export interface Way { key: string; which: Which; /** Its place in `schedules`; none: all of them together. */ schedule?: number; name: string; kind: ScheduleKind }

export function waysOf(f: BuildFile): { ways: Way[]; first: string; ask: boolean } {
  const work = f.tasks.map((t) => !t.title && !!(t.plan || t.real)), of = new Map<number, Set<number>>()
  for (const l of [f.out, f.into]) for (let i = 0; i < l.length; i += 2) if (work[l[i]]) for (const s of f.tasks[l[i]].in) { const o = of.get(s); if (o) o.add(l[i + 1]); else of.set(s, new Set([l[i + 1]])) }
  const has = (which: Which, s?: number): boolean => f.tasks.some((t, i) => work[i] && !!t[which] && (s === undefined || t.in.includes(s)))
  const both = (s?: number): Way[] => (['plan', 'real'] as const).flatMap((which) => (has(which, s) ? [{ key: `${which}${s === undefined ? '' : `:${s}`}`, which, ...(s === undefined ? {} : { schedule: s }), name: s === undefined ? '' : f.schedules[s].n, kind: s === undefined ? '' as const : f.schedules[s].kind }] : []))
  const l = [...of.keys()].sort((a, b) => a - b), again = l.some((a, i) => l.slice(i + 1).some((b) => { const y = of.get(b)!; for (const x of of.get(a)!) if (y.has(x)) return true; return false }))
  // One, or several that share the work among them: they are one plan.
  if (!again) { const ways = both(); return { ways, first: ways[0]?.key ?? '', ask: false } }
  const ways = l.flatMap((s) => both(s)), plan = ways.filter((w) => w.kind === 'planned' && w.which === 'plan')
  return { ways, first: plan.length === 1 ? plan[0].key : '', ask: plan.length !== 1 }
}
