// What is said of each thing that changed and of whom it affects.
import type { AffectedItem, Way } from '../../../../../lib/workspace/round-affected/types'
import type { ClashElement } from '../../../../../lib/workspace/round-clash/types'
import type { Jt } from '../../projects/strings'
import { classText, elementText, theOne, type ClashT } from '../viewer/clash-strings'
import type { Group, What } from './affected'
import { listText } from './strings'

const ONE: Record<What, string> = {
  blocked: '{{one}} {{name}} no longer goes through its hole in “{{e}}”', crossed: '{{one}} {{name}} now crosses “{{e}}”', unlike: '{{one}} {{name}} is no longer in the same place as “{{e}}”',
  apart: '{{one}} {{name}} no longer touches “{{e}}”', gone: '{{one}} {{name}} touched “{{e}}”, which is gone', freed: '{{one}} {{name}} went through “{{e}}”, which is gone',
}
const MANY: Record<What, string> = {
  blocked: '{{n}} {{many}} no longer go through their hole in “{{e}}”', crossed: '{{n}} {{many}} now cross “{{e}}”', unlike: '{{n}} {{many}} are no longer in the same place as “{{e}}”',
  apart: '{{n}} {{many}} no longer touch “{{e}}”', gone: '{{n}} {{many}} touched “{{e}}”, which is gone', freed: '{{n}} {{many}} went through “{{e}}”, which is gone',
}
const nameOf = (e: ClashElement, lang: string): string => elementText(e) || classText(lang, e.c, 'label')

/** "20 cm", "1,25 m". */
export function metres(v: number, lang: string): string {
  return v < 1 ? `${(v * 100).toLocaleString(lang, { maximumFractionDigits: v < 0.1 ? 1 : 0 })} cm` : `${v.toLocaleString(lang, { maximumFractionDigits: 2 })} m`
}

/** On the plan, that is how it is looked at: its top is the north of the project. */
export function wayText(c: Jt, w: Way): string {
  switch (w) {
    case 'up': return c('upwards')
    case 'down': return c('downwards')
    case 0: return c('towards the top of the plan')
    case 1: return c('towards the top right of the plan')
    case 2: return c('towards the right of the plan')
    case 3: return c('towards the bottom right of the plan')
    case 4: return c('towards the bottom of the plan')
    case 5: return c('towards the bottom left of the plan')
    case 6: return c('towards the left of the plan')
    default: return c('towards the top left of the plan')
  }
}

/** Of the way it moved, only up and down are said: on the plan it is seen, and "towards the top of the plan" was read by two people as higher up. */
export function groupText(g: Group, c: Jt, tr: ClashT): { title: string; why: string } {
  const e = nameOf(g.e, tr.lang), kinds = new Set(g.items.map((i) => classText(tr.lang, i.x.c, 2))), n = g.items.length
  const said = n === 1 ? c(ONE[g.what], { one: theOne(tr.lang, g.items[0].x.c, elementText(g.items[0].x)), name: elementText(g.items[0].x), e }) : c(MANY[g.what], { n: n.toLocaleString(tr.lang), many: kinds.size === 1 ? [...kinds][0] : classText(tr.lang, 'IfcBuildingElementProxy', 2), e })
  const title = said.replace(/\s+/g, ' ').trim()
  return { title: title.charAt(0).toUpperCase() + title.slice(1), why: g.what === 'gone' || g.what === 'freed' ? '' : g.fresh ? c('“{{e}}” is new.', { e }) : g.moved ? (g.way !== 'up' && g.way !== 'down' ? c('“{{e}}” has moved {{d}}.', { e, d: metres(g.moved, tr.lang) }) : c('“{{e}}” has moved {{d}} {{way}}.', { e, d: metres(g.moved, tr.lang), way: wayText(c, g.way) })) : g.side ? c(g.side.up ? '“{{e}}” was {{a}} high and is now {{b}}.' : '“{{e}}” measured {{a}} on one side and now measures {{b}}.', { e, a: metres(g.side.was, tr.lang), b: metres(g.side.is, tr.lang) }) : c('“{{e}}” has changed.', { e }) }
}

/** The measures of one of them: how much it goes in or how far it is, and what it still has. */
export function itemText(i: AffectedItem, c: Jt, tr: ClashT): string {
  const out: string[] = []
  if (i.has === 'cross' && i.depth) out.push(c('It goes {{d}} into it.', { d: metres(i.depth, tr.lang) }))
  if (i.gap !== undefined) out.push(c('There are {{d}} between them now.', { d: metres(i.gap, tr.lang) }))
  if (i.still && i.had === 'touch') out.push(i.still.length ? c('It still touches {{list}}.', { list: listText(tr.lang, [...new Set(i.still)].slice(0, 4)) }) : c('It touches nothing else of that model.'))
  return out.join(' ')
}
