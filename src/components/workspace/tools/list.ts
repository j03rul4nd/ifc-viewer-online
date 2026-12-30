// ─── The tools, by what somebody wants to do ──────────────────────────────────
// What is not one of the five places of the menu is here, once. A section that is
// added to the registry and is not here fails in tools.test.ts: nobody could find it.

import type { FunctionId } from '../../covers/functions'
import { latest, type Project } from '../../../lib/workspace/projects/model'
import type { SectionDef, SectionId } from '../registry'
import { roundPath } from '../sections/round/view'
import { sitePath } from '../sections/site/path'

export type Goal = 'check' | 'site' | 'show' | 'order' | 'others'
export const GOALS: ReadonlyArray<{ id: Goal; title: string }> = [
  { id: 'check', title: /* w */ 'Check the model' },
  { id: 'site', title: /* w */ 'Follow the site' },
  { id: 'show', title: /* w */ 'Show how it is going' },
  { id: 'order', title: /* w */ 'Keep things in order' },
  { id: 'others', title: /* w */ 'Work with other companies and programs' },
]

export interface Tool {
  id: string
  goal: Goal
  /** Its clip and its sentence. Without one, the icon and the line of its section. */
  fn?: FunctionId
  /** Its line, when it has no clip. */
  says?: string
  section?: SectionId
  /** It is done inside a project: that is where it opens. */
  inProject?: 'compare' | ((p: Project) => string)
}

const TOOLS: readonly Tool[] = [
  { id: 'compare', goal: 'check', fn: 'compare', inProject: 'compare' },
  { id: 'clashes', goal: 'check', fn: 'clashes', inProject: (p) => { const d = latest(p); return d ? `${roundPath(p.id, d.id)}?view=clashes` : `projects/${p.id}` } },
  { id: 'jobs', goal: 'check', fn: 'jobs', section: 'jobs' },
  { id: 'quality', goal: 'check', fn: 'quality', section: 'quality' },
  { id: 'delivery', goal: 'check', section: 'delivery', says: /* w */ 'What came in, checked and answered.' },
  { id: 'photos', goal: 'site', fn: 'photos', inProject: (p) => sitePath(p.id) },
  { id: 'minutes', goal: 'show', fn: 'minutes', inProject: (p) => `projects/${p.id}?tab=minutes` },
  { id: 'scenes', goal: 'show', fn: 'scenes', section: 'scenes' },
  { id: 'pages', goal: 'show', fn: 'pages', section: 'pages' },
  { id: 'mail', goal: 'show', section: 'mail', says: /* w */ 'News of the project for your client, by mail.' },
  { id: 'files', goal: 'order', fn: 'files', section: 'files' },
  { id: 'workflows', goal: 'order', section: 'workflows', says: /* w */ 'The usual jobs, step by step.' },
  { id: 'certificates', goal: 'order', section: 'certificates', says: /* w */ 'Proof that a version was checked, with its date.' },
  { id: 'automations', goal: 'order', section: 'automations', says: /* w */ 'What repeats itself, done on its own.' },
  { id: 'value', goal: 'show', fn: 'value', section: 'value' },
  { id: 'data', goal: 'show', section: 'data', says: /* w */ 'Sensors and tables that feed your models.' },
  { id: 'reception', goal: 'others', section: 'reception', says: /* w */ 'Others send you their models, already checked.' },
  { id: 'integrations', goal: 'others', section: 'integrations', says: /* w */ 'Connect the programs you already use.' },
  { id: 'api', goal: 'others', section: 'api', says: /* w */ 'For your programmers.' },
  { id: 'middleware', goal: 'others', section: 'middleware', says: /* w */ 'Your data, sent to other systems.' },
  { id: 'ai', goal: 'others', section: 'ai', says: /* w */ 'What is left to spend on AI.' },
]
export const ALL_TOOLS = TOOLS

/** The ones for this person: the sections that they may open, and never one that is only a design. */
export function toolsFor(visible: readonly SectionDef[], site: boolean): Array<Tool & { def?: SectionDef }> {
  return TOOLS.flatMap((t) => {
    if (!t.section) return t.id === 'photos' && !site ? [] : [t]
    const def = visible.find((s) => s.id === t.section)
    return def && !def.soon ? [{ ...t, def }] : []
  })
}
