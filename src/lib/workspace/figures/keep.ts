// The questions somebody keeps with a name. They are of no project, also when
// they ask about one: a project that is deleted takes its rows with it, and a
// kept question has to be here to say that its project is not.

import { tellRows, untellRows, valueOf, type Row } from '../../evidence/rows'
import { NO_PROJECT } from '../work/extra'
import { readFigure, writeFigure, type FigurePlace } from './place'

export const HOME = NO_PROJECT
export type Pin = 'today' | 'project' | 'report'
export interface FigureSaid { name: string; /** What its address says after the "?". */ ask: string; pins: readonly Pin[]; gone: boolean }
export interface Kept { id: string; name: string; place: FigurePlace; ask: string; pins: readonly Pin[] }

/** Without the point that was fixed: it is the question that is kept, and not what was being read. */
export const askSaid = (p: FigurePlace): string => writeFigure({ ...p, at: '' }).split('?')[1] ?? ''
export const keptOf = (rows: readonly Row[], lang: string): Kept[] => rows.flatMap((r): Kept[] => {
  const v = r.kind === 'figure' ? valueOf(r as unknown as Row<'figure'>) : null; if (!v || v.gone || !v.name || !v.ask) return []
  const place = readFigure(`?${v.ask}`); return place.ask ? [{ id: r.id, name: v.name, ask: v.ask, place, pins: v.pins ?? [] }] : []
}).sort((a, b) => a.name.localeCompare(b.name, lang, { numeric: true, sensitivity: 'base' }))
/** The projects it asks about. */
export const projectsIn = (p: Pick<FigurePlace, 'ask' | 'beside'>): string[] => [...new Set([p.ask, ...p.beside].flatMap((a) => (a && a !== 'before' ? a.where.project ?? [] : [])))]

export const sayFigure = (by: string, id: string, set: Partial<FigureSaid>): Promise<string | null> => tellRows(HOME, by, 'person', [{ id, kind: 'figure', set }]).catch(() => null)
export const newFigure = (): string => `figure:${crypto.randomUUID()}`
export const unsayFigure = (id: string): Promise<boolean> => untellRows(HOME, id)
