// What a version asks for, in words. The same in Today and in its project.

import type { Delivery, Project } from '../../../../lib/workspace/projects/model'
import { fmtInt } from '../../ui'
import { many, type Rt } from './strings'
import type { Asks } from './today'
import { chainText } from './words'

/** Project, discipline and version, always together. */
export const versionTitle = (r: Rt, p: Project, d: Delivery): string => [p.name, chainText(r, p, d), d.label].filter(Boolean).join(' · ')

/** A long name of a project is cut, and never the discipline and the version after it. */
export const cut = (name: string, max = 48): string => (name.length > max ? `${name.slice(0, max - 1).trimEnd()}…` : name)

/** '' when it asked for nothing. How many decisions, and then what they are about, the most urgent first. */
export function asksText(r: Rt, lang: string, a: Asks, { decided, of }: { decided: number; of: number }): string {
  return [
    decided > 0 ? r('{{n}} of {{of}} decisions made', { n: fmtInt(decided), of: fmtInt(of) }) : (of > 1 || a.new + a.old > 1) && many(r('{{n}} decision/{{n}} decisions'), of, lang),
    a.back > 0 && (a.back === 1 ? r('1 issue fails again') : r('{{n}} issues fail again', { n: fmtInt(a.back) })),
    a.due > 0 && many(r('{{n}} thing you put off is due/{{n}} things you put off are due'), a.due, lang),
    a.changed > 0 && many(r('{{n}} accepted thing is not the same any more/{{n}} accepted things are not the same any more'), a.changed, lang),
    a.new > 0 && many(r('{{n}} new problem without an issue/{{n}} new problems without an issue'), a.new, lang),
    a.old > 0 && many(r('{{n}} problem nobody has decided about/{{n}} problems nobody has decided about'), a.old, lang),
    a.causes > 0 && many(r('{{n}} group of clashes to decide/{{n}} groups of clashes to decide'), a.causes, lang),
    a.close > 0 && (a.close === 1 ? r('1 issue looks fixed') : r('{{n}} issues look fixed', { n: fmtInt(a.close) })),
    a.unknown > 0 && (a.unknown === 1 ? r('1 issue needs you to look') : r('{{n}} issues need you to look', { n: fmtInt(a.unknown) })),
    a.unsure > 0 && many(r('{{n}} thing nobody can tell/{{n}} things nobody can tell'), a.unsure, lang),
  ].filter(Boolean).join(' · ')
}
