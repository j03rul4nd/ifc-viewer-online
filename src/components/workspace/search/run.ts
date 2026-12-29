// What choosing a palette result or a quick-access entry does.

import type { SectionActions, SectionId } from '../registry'
import { openWorkspace } from '../sections/MyChecklist'
import { recordVisit, type QuickEntry } from '../../../lib/workspace/quick-access'
import type { SearchItem, SearchTarget } from './items'
import type { Piece } from './pieces'

export interface Runner extends SectionActions {
  /** Starts the tour of the page the person is on, when there is one. */
  pageTour: () => void
  /** Shows a piece of a model over the page. */
  piece?: (of: Piece) => void
}

export function runTarget(target: SearchTarget, r: Runner): void {
  switch (target.type) {
    case 'section': return r.go(target.id)
    case 'project': return r.openProject(target.id)
    case 'file': return target.project ? r.openProject(target.project) : r.go('projects')
    case 'issue': return openWorkspace(`issues/${target.n}`)
    case 'path': return openWorkspace(target.path)
    case 'tour': return r.tour(target.id)
    case 'do': return target.run()
    // The box answers these two by itself.
    case 'pick': case 'fill': return
    case 'piece': return r.piece?.(target.piece)
    case 'action':
      switch (target.id) {
        case 'addFiles': return r.go('files')
        case 'newTask': return openWorkspace('work/new')
        case 'newScene': return r.go('scenes')
        case 'newPage': return openWorkspace('pages/new')
        case 'newJob': r.go('jobs'); return r.newJob()
        case 'topUp': return r.topUp()
        case 'delivery': return r.go('delivery')
        case 'invite': return r.go('team')
        case 'contact': return r.contact('bug')
        case 'question': return r.contact('question')
        case 'tour': return r.pageTour()
      }
  }
}

/** Runs an item; files are logged as visits here (sections and projects log themselves on arrival). */
export function runItem(item: SearchItem, r: Runner): void {
  if (item.target.type === 'file') recordVisit({ kind: 'file', id: item.label, label: item.label, parent: item.target.project ?? undefined })
  runTarget(item.target, r)
}

/** The target a stored quick-access entry opens. */
export function entryTarget(e: QuickEntry): SearchTarget {
  if (e.kind === 'section') return { type: 'section', id: e.id as SectionId }
  if (e.kind === 'project') return { type: 'project', id: e.id }
  if (e.kind === 'view') return { type: 'path', path: e.id }
  return { type: 'file', project: e.parent ?? null }
}
