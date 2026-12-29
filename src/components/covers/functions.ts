// ─── What each function does, in one sentence and one picture ─────────────────
// With the person's own model when there is something true to show; if not, with
// the example, that says that it is one. What is not finished is not here: the
// menu does not offer it either (workspace/registry, NOT_YET and SAMPLE_ONLY).

import type { CoverOf } from '../../lib/covers/recipes'
import type { Issue } from '../../lib/workspace/issues/model'
import { newest } from '../../lib/workspace/projects/lines'
import { latest, previous, type Project } from '../../lib/workspace/projects/model'
import type { SectionId } from '../workspace/registry'

export type Example = 'project' | 'compare' | 'rules' | 'clashes' | 'issues' | 'photos'
export type FunctionId = 'compare' | 'rules' | 'clashes' | 'issues' | 'photos' | 'projects' | 'files' | 'scenes' | 'work' | 'jobs' | 'quality' | 'value' | 'pages' | 'minutes'
export interface Fn {
  /** English texts of ./strings. Without a title, whoever shows it says its name. */
  title?: string
  says: string
  example: Example
  /** What could be shown of a project, the best first. The first one with something in it wins. */
  real: (p: Project, issues: readonly Issue[]) => CoverOf[]
  /** Its picture is put on a page, as the client sees it. */
  page?: true
}
const whole = (p: Project): CoverOf[] => (p.deliveries.length ? [{ kind: 'project', project: p }] : [])
/** The last one that came goes first. A tool is told from the one beside it by its picture: a file is one model, a view is a floor from inside. */
const lately = (p: Project) => [...newest(p)].sort((a, b) => b.at.localeCompare(a.at))

export const FUNCTIONS: Record<FunctionId, Fn> = {
  compare: { title: 'Compare two versions', says: 'What is new, gone or changed, in colour on the model.', example: 'compare', real: (p) => lately(p).filter((d) => previous(p, d.id)).map((delivery) => ({ kind: 'changes', project: p, delivery })) },
  rules: { title: 'Check against your rules', says: 'What does not meet your rules, in red on the model.', example: 'rules', /* With the general check nobody has asked for anything yet: red would be a lie. */ real: (p) => (p.check.kind !== 'ids' ? [] : lately(p).filter((d) => d.errors + d.warnings > 0)).map((delivery) => ({ kind: 'rules', project: p, delivery })) },
  clashes: { title: 'Clashes between models', says: 'Where a pipe goes through a beam, before it happens on site.', example: 'clashes', real: (p) => [{ kind: 'clash', project: p }] },
  issues: { says: 'Each thing to fix, with its picture, its person and its date.', example: 'issues', real: (p, issues) => issues.filter((i) => i.projectId === p.id && (i.elements.length || i.clash)).slice(-2).reverse().map((issue) => ({ kind: 'issue', project: p, issue })) },
  photos: { title: 'Photos on the plan', says: 'Each photo of the site, on the floor where it was taken.', example: 'photos', real: (p) => { const d = lately(p)[0]; return d ? [{ kind: 'storey', project: p, delivery: d, photos: true }] : [] } },
  projects: { says: 'All the versions of each model, and what is left to do.', example: 'project', real: whole },
  files: { says: 'Models, drawings and papers of each job, in one place.', example: 'project', real: (p) => lately(p).slice(0, 1).map((delivery) => ({ kind: 'version', project: p, delivery })) },
  scenes: { says: 'Open a model in 3D and save the views you will show.', example: 'project', real: (p) => [...lately(p).slice(0, 1).map((delivery): CoverOf => ({ kind: 'storey', project: p, delivery })), ...whole(p)] },
  work: { says: 'Who does what, and by when.', example: 'issues', real: (p, i) => [...FUNCTIONS.issues.real(p, i), ...whole(p)] },
  jobs: { says: 'Check all the models of a folder in one go.', example: 'project', real: whole },
  quality: { says: 'Which versions reach the minimum you ask for, and which do not.', example: 'rules', real: (p) => FUNCTIONS.rules.real(p, []) },
  value: { says: 'What was done this month in each project, counted.', example: 'compare', real: (p, i) => [...FUNCTIONS.compare.real(p, i), ...whole(p)] },
  pages: { says: 'A page for your client, with your brand and what you choose.', example: 'project', real: whole, page: true },
  minutes: { title: 'Report for the client', says: 'Models, rules, clashes and issues, on one sheet with your logo.', example: 'project', real: whole, page: true },
}
export const functionOf = (id: SectionId): FunctionId | null => (id in FUNCTIONS ? id as FunctionId : null)

/** The project it is shown with: the one on the screen or, without one, the last that got a version. The example of the app is not the person's. */
export function mineOf(projects: readonly Project[], here?: Project): Project | undefined {
  here ??= projects.find((p) => typeof location !== 'undefined' && location.pathname.includes(`/projects/${p.id}`))
  if (here) return here.example ? undefined : here
  return projects.filter((p) => !p.example && !p.archived && p.deliveries.length).sort((a, b) => (latest(b)?.at ?? '').localeCompare(latest(a)?.at ?? ''))[0]
}

// Only their addresses: none is asked for until its card is on the screen, and its clip until it plays.
const FILES = import.meta.glob<string>('./examples/*.{webp,mp4}', { query: '?url', import: 'default', eager: true })
export const exampleOf = (e: Example, theme: 'light' | 'dark'): { image: string; clip: string } => ({ image: FILES[`./examples/${e}-${theme}.webp`], clip: FILES[`./examples/${e}-${theme}.mp4`] })
