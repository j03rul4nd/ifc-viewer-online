// What a version asks for, in words. The same in Today and in its project.

import type { Delivery, Project } from '../../../../lib/workspace/projects/model'
import { fmtInt } from '../../ui'
import { listText } from './clash/strings'
import { many, type Rt } from './strings'
import type { Asks } from './today'
import { chainText } from './words'

/** Project, discipline and version, always together. */
export const versionTitle = (r: Rt, p: Project, d: Delivery): string => [p.name, chainText(r, p, d), d.label].filter(Boolean).join(' · ')

/** A long name of a project is cut, and never the discipline and the version after it. */
export const cut = (name: string, max = 48): string => (name.length > max ? `${name.slice(0, max - 1).trimEnd()}…` : name)

/** '' when it asked for nothing. How many decisions, and of what: "19 decisions: 18 about clashes and 1 about data". */
export function asksText(r: Rt, lang: string, a: Asks, { decided, of, later = 0 }: { decided: number; of: number; /** Put off, and not in `decided`. */ later?: number }): string {
  const n = (said: string, k: number): string => many(said, k, lang), left = of - decided - later, parts = [
    a.built > 0 && r('something already built has changed'),
    a.back > 0 && (a.back === 1 ? r('1 issue fails again') : r('{{n}} issues fail again', { n: fmtInt(a.back) })),
    a.due > 0 && n(r('{{n}} thing you put off is due/{{n}} things you put off are due'), a.due),
    a.changed > 0 && n(r('{{n}} accepted thing is not the same any more/{{n}} accepted things are not the same any more'), a.changed),
    a.causes > 0 && n(r('{{n}} about clashes/{{n}} about clashes'), a.causes),
    a.data > 0 && n(r('{{n}} about data/{{n}} about data'), a.data),
    a.close > 0 && (a.close === 1 ? r('1 issue looks fixed') : r('{{n}} issues look fixed', { n: fmtInt(a.close) })),
    a.unknown > 0 && (a.unknown === 1 ? r('1 issue needs you to look') : r('{{n}} issues need you to look', { n: fmtInt(a.unknown) })),
    a.unsure > 0 && n(r('{{n}} thing nobody can tell/{{n}} things nobody can tell'), a.unsure),
  ].filter((x): x is string => !!x)
  const put = later > 0 && n(r('{{n}} for later/{{n}} for later'), later), made = [decided > 0 && r('{{n}} of {{of}} decisions made', { n: fmtInt(decided), of: fmtInt(of) }), put].filter(Boolean).join(' · ')
  if (!parts.length) return made
  const list = listText(lang, parts)
  if (made) return `${made} · ${r('still to decide: {{list}}', { list })}`
  // All of one kind: said in one breath.
  if (left === a.causes) return n(r('{{n}} decision about clashes/{{n}} decisions about clashes'), left)
  if (left === a.data) return n(r('{{n}} decision about data/{{n}} decisions about data'), left)
  return left > 1 ? r('{{x}}: {{list}}', { x: n(r('{{n}} decision/{{n}} decisions'), left), list }) : list
}
