// A graph that is asked for in the search, and the ones that are kept: their
// lines there. The figures themselves are not read for it.

import { fold } from '../../../lib/command-search/fold'
import { placesOf } from '../../../lib/evidence/rows'
import { HOME, keptOf } from '../../../lib/workspace/figures/keep'
import { writeFigure } from '../../../lib/workspace/figures/place'
import { askSaidIn } from '../../../lib/workspace/figures/read'
import type { Ask } from '../../../lib/workspace/figures/types'
import type { SearchItem } from '../search/items'
import { byText, spanSaid } from './AskBar'
import { figOf } from './strings'
import { titleOf } from './words'

const item = (key: string, label: string, hint: string, path: string): SearchItem => ({ key: `figure:${key}`, kind: 'section', label, hint, target: { type: 'path', path } })
const pathOf = (ask: Ask): string => writeFigure({ ask, beside: [] })
export async function figureItems(text: string, lang: string, projects: ReadonlyArray<{ id: string; name: string }>): Promise<{ title: string; items: SearchItem[]; /** It was asked for with words. */ asked: boolean }> {
  const f = figOf(lang), ask = askSaidIn(text, lang, projects), q = fold(text), name = (id: string): string => projects.find((p) => p.id === id)?.name ?? ''
  const { rows } = await placesOf(HOME).catch(() => ({ rows: [] })), items = q.length < 2 ? [] : keptOf(rows, lang).filter((k) => fold(k.name).includes(q)).slice(0, 3).map((k) => item(k.id, k.name, f.t('Kept'), writeFigure(k.place)))
  if (ask) items.unshift(item('asked', [titleOf(f, `${ask.of}.${ask.what}`), ...(ask.where.project ?? []).map(name)].join(' · '), [byText(f, ask.by), ask.split && byText(f, ask.split), spanSaid(f, ask.span)].filter(Boolean).join(' · '), pathOf(ask)))
  else if (q.length > 2 && fold(f.t('Graphs')).startsWith(q)) items.push(item('home', f.t('Graphs'), '', writeFigure({ ask: null, beside: [] })))
  return { title: f.t('Graphs'), items, asked: !!ask }
}
